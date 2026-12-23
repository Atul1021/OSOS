import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { verify } from 'argon2'
import cookieParser from 'cookie-parser'
import { Router, type NextFunction, type Request, type Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import type { Prisma, PrismaClient } from '@prisma/client'
import { z } from 'zod'
import { localizedQuestions, localizedUnit, offlineLessonHtml, pilotIds as ids, pilotLocale, pilotText, type PilotLocale } from './pilotContent.js'

const roleSchema = z.enum(['LEARNER', 'CENTRE', 'TEACHER', 'STATE'])
const sessionCookie = 'learniq_sios_pilot'
const sessionLengthMs = 8 * 60 * 60 * 1000
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')
const applicationSchema = z.object({ evidenceType: z.enum(['TRANSFER_CERTIFICATE', 'PARENT_REQUEST', 'STATE_REGISTRY']) })
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(1).max(128) })
const scoreSchema = z.object({ answers: z.tuple([z.number().int().min(0).max(2), z.number().int().min(0).max(2)]) })

type Actor = {
  userId: string
  email: string
  role: z.infer<typeof roleSchema>
  schoolId: string | null
  studentId: string | null
  tokenHash: string
}

class RequestError extends Error {
  constructor(readonly status: number, readonly key: Parameters<typeof pilotText>[1]) { super(key) }
}

function route(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res, next).catch((error: unknown) => {
      if (error instanceof z.ZodError) res.status(400).json({ error: pilotText(pilotLocale(req.query.lang), 'invalidFields') })
      else if (error instanceof RequestError) res.status(error.status).json({ error: pilotText(pilotLocale(req.query.lang), error.key) })
      else next(error)
    })
  }
}

function recordId(req: Request) {
  return z.string().min(1).max(128).parse(req.params.id)
}

function actorFor(res: Response, ...roles: Actor['role'][]): Actor {
  const actor: Actor = res.locals.siosActor
  if (roles.length && !roles.includes(actor.role)) throw new RequestError(403, 'roleDenied')
  return actor
}

function scopeFor(actor: Actor): Prisma.SiosApplicationWhereInput {
  if (actor.role === 'STATE') return { school: { organizationId: ids.organization } }
  if (!actor.schoolId) throw new RequestError(403, 'centreRequired')
  if (actor.role === 'LEARNER') {
    if (!actor.studentId) throw new RequestError(403, 'learnerRequired')
    return { schoolId: actor.schoolId, studentId: actor.studentId }
  }
  return { schoolId: actor.schoolId }
}

function centreName(locale: PilotLocale, id: string, name: string) {
  if (id === ids.centreA) return pilotText(locale, 'centreA')
  if (id === ids.centreB) return pilotText(locale, 'centreB')
  return name
}

function assessmentResult(locale: PilotLocale, score: number | null, responses: { questionId: string; isCorrect: boolean }[]) {
  return { score, feedback: localizedQuestions(locale).map((question) => ({
    id: question.id,
    correct: responses.find((response) => response.questionId === question.id)?.isCorrect ?? false,
    explanation: question.explanation,
  })) }
}

function audit(db: Prisma.TransactionClient, actor: Actor, action: string, recordId: string) {
  return db.auditLog.create({ data: {
    organizationId: ids.organization, userId: actor.userId, activeRole: actor.role,
    action, module: 'SIOS_PILOT', recordId,
  } })
}

export function createPilotRouter(db: PrismaClient) {
  const router = Router()
  router.use(cookieParser(), (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    res.set('Content-Language', pilotLocale(req.query.lang))
    if (req.method === 'POST' && (req.get('Sec-Fetch-Site') === 'cross-site' || !req.is('application/json'))) {
      res.status(403).json({ error: pilotText(pilotLocale(req.query.lang), 'badRequestSource') })
      return
    }
    next()
  })

  async function assignmentFor(userId: string) {
    return db.userRoleAssignment.findFirst({
      where: {
        userId, organizationId: ids.organization, status: 'ACTIVE',
        effectiveFrom: { lte: new Date() },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: new Date() } }],
        user: { status: 'ACTIVE' }, role: { status: 'ACTIVE', category: 'SIOS' },
      },
      include: { role: true, scopes: true, user: { select: { email: true, siosLearner: { select: { id: true } } } } },
    })
  }

  router.post('/login', rateLimit({
    windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
    handler: (req, res) => { res.status(429).json({ error: pilotText(pilotLocale(req.query.lang), 'rateLimited') }) },
  }), route(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body)
    const user = await db.user.findUnique({ where: { email } })
    if (!user || !(await verify(user.passwordHash, password)) || !(await assignmentFor(user.id))) {
      throw new RequestError(401, 'invalidLogin')
    }
    const token = randomBytes(32).toString('base64url')
    await db.refreshSession.create({ data: {
      userId: user.id, tokenHash: hashToken(token), familyId: randomUUID(),
      expiresAt: new Date(Date.now() + sessionLengthMs),
    } })
    res.cookie(sessionCookie, token, {
      path: '/api/sios', httpOnly: true, sameSite: 'strict',
      secure: req.secure || process.env.NODE_ENV === 'production', maxAge: sessionLengthMs,
    }).json({ ok: true })
  }))

  router.use(route(async (req, res, next) => {
    const token = req.cookies[sessionCookie]
    if (typeof token !== 'string' || token.length !== 43) throw new RequestError(401, 'signInRequired')
    const tokenHash = hashToken(token)
    const session = await db.refreshSession.findUnique({ where: { tokenHash } })
    if (!session || session.revokedAt || session.expiresAt <= new Date()) throw new RequestError(401, 'sessionExpired')
    const assignment = await assignmentFor(session.userId)
    const role = roleSchema.safeParse(assignment?.role.code.replace(/^SIOS_/, ''))
    if (!assignment || !role.success) throw new RequestError(403, 'roleRequired')
    res.locals.siosActor = {
      userId: assignment.userId, email: assignment.user.email, role: role.data,
      schoolId: assignment.scopes[0]?.schoolId ?? null,
      studentId: assignment.user.siosLearner?.id ?? null, tokenHash,
    } satisfies Actor
    next()
  }))

  router.post('/logout', route(async (_req, res) => {
    const actor = actorFor(res)
    await db.refreshSession.update({ where: { tokenHash: actor.tokenHash }, data: { revokedAt: new Date() } })
    res.clearCookie(sessionCookie, { path: '/api/sios' }).json({ ok: true })
  }))

  router.get('/workspace', route(async (req, res) => {
    const locale = pilotLocale(req.query.lang)
    const actor = actorFor(res)
    const applications = await db.siosApplication.findMany({
      where: scopeFor(actor), orderBy: { createdAt: 'desc' },
      include: {
        school: { select: { id: true, name: true } },
        student: { select: {
          cohortLabel: true, studentCode: true,
          enrollments: { where: { academicSessionId: ids.session }, select: { rollCode: true }, take: 1 },
          siosAttendance: { where: { lessonId: ids.lesson }, select: { markedAt: true } },
          assessmentAttempts: { where: { assessmentId: ids.assessment, submittedAt: { not: null } }, select: { totalScore: true } },
        } },
      },
    })
    const release = await db.siosUnit.findUniqueOrThrow({ where: { lessonId: ids.lesson } })
    const tickets = actor.role === 'STATE' || actor.role === 'CENTRE' ? await db.helpdeskTicket.findMany({
      where: { module: 'SIOS_PILOT', school: { organizationId: ids.organization }, ...(actor.role === 'CENTRE' ? { schoolId: actor.schoolId } : {}) },
      select: { id: true, ticketNo: true, issueTitle: true, status: true, slaDueAt: true, resolvedAt: true, school: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    }) : []
    const school = actor.schoolId ? await db.school.findUnique({ where: { id: actor.schoolId }, select: { name: true } }) : null
    res.json({
      account: { email: actor.email, role: actor.role, centre: school ? centreName(locale, actor.schoolId!, school.name) : null },
      applications: applications.map(({ id, status, usid, evidenceType, school, student }) => ({
        id, status, usid, evidenceType, centre: centreName(locale, school.id, school.name),
        label: student.studentCode === 'SYNTHETIC-SIOS-LEARNER-01' ? pilotText(locale, 'learnerLabel') : student.cohortLabel,
        bseRoll: student.enrollments[0]?.rollCode ?? null,
        attendedAt: student.siosAttendance[0]?.markedAt ?? null, score: student.assessmentAttempts[0]?.totalScore ?? null,
      })),
      unitStatus: release.status,
      unit: actor.role !== 'LEARNER' || (release.status === 'PUBLISHED' && applications.some((app) => app.status === 'VERIFIED')) ? localizedUnit(locale) : null,
      tickets: tickets.map(({ school, ...ticket }) => ({ ...ticket, school: school ? { name: centreName(locale, school.id, school.name) } : null })),
    })
  }))

  router.get('/applications/:id', route(async (req, res) => {
    const actor = actorFor(res)
    const application = await db.siosApplication.findFirst({
      where: { ...scopeFor(actor), id: recordId(req) },
      select: { id: true, status: true, usid: true, student: { select: { cohortLabel: true } } },
    })
    if (!application) throw new RequestError(404, 'applicationUnavailable')
    res.json(application)
  }))

  router.post('/applications', route(async (req, res) => {
    const actor = actorFor(res, 'LEARNER')
    const { evidenceType } = applicationSchema.parse(req.body)
    scopeFor(actor)
    const application = await db.siosApplication.upsert({
      where: { studentId: actor.studentId! }, update: {},
      create: { studentId: actor.studentId!, schoolId: actor.schoolId!, evidenceType },
      select: { id: true },
    })
    res.status(201).json(application)
  }))

  router.post('/applications/:id/verify', route(async (req, res) => {
    const actor = actorFor(res, 'CENTRE')
    z.object({ evidenceReviewed: z.literal(true) }).parse(req.body)
    const scope = scopeFor(actor)
    await db.$transaction(async (tx) => {
      const app = await tx.siosApplication.findFirst({ where: { ...scope, id: recordId(req) } })
      if (!app) throw new RequestError(404, 'applicationUnavailable')
      const { count } = await tx.siosApplication.updateMany({
        where: { id: app.id, status: 'SUBMITTED' },
        data: { status: 'VERIFIED', usid: `DEMO-OD-${randomUUID().slice(0, 13).replace('-', '').toUpperCase()}`, verifiedAt: new Date() },
      })
      if (!count) return
      await tx.studentEnrollment.create({ data: { studentId: app.studentId, schoolId: app.schoolId, gradeId: ids.grade, academicSessionId: ids.session } })
      await tx.courseEnrollment.create({ data: { studentId: app.studentId, courseId: ids.course } })
      await audit(tx, actor, 'SIOS_APPLICATION_VERIFIED', app.id)
    })
    res.json({ ok: true })
  }))

  router.post('/applications/:id/bse-roll', route(async (req, res) => {
    const actor = actorFor(res, 'CENTRE')
    const { roll } = z.object({ roll: z.string().regex(/^DEMO-[A-Z0-9-]{3,24}$/) }).parse(req.body)
    const app = await db.siosApplication.findFirst({ where: { ...scopeFor(actor), id: recordId(req), status: 'VERIFIED' } })
    if (!app) throw new RequestError(404, 'verifiedUnavailable')
    await db.$transaction(async (tx) => {
      await tx.studentEnrollment.updateMany({ where: { schoolId: app.schoolId, studentId: app.studentId, academicSessionId: ids.session }, data: { rollCode: roll } })
      await audit(tx, actor, 'SIOS_SYNTHETIC_BSE_ROLL_MAPPED', app.id)
    })
    res.json({ ok: true })
  }))

  router.post('/unit/release', route(async (req, res) => {
    const { action } = z.object({ action: z.enum(['submit', 'approve', 'publish']) }).parse(req.body)
    const actor = actorFor(res, action === 'submit' ? 'TEACHER' : 'STATE')
    const steps = {
      submit: { from: 'DRAFT', to: 'IN_REVIEW' },
      approve: { from: 'IN_REVIEW', to: 'APPROVED' },
      publish: { from: 'APPROVED', to: 'PUBLISHED' },
    } as const
    await db.$transaction(async (tx) => {
      const { from, to } = steps[action]
      const now = new Date()
      const result = await tx.siosUnit.updateMany({
        where: { lessonId: ids.lesson, status: from },
        data: { status: to, ...(action === 'approve' ? { reviewedAt: now } : {}), ...(action === 'publish' ? { publishedAt: now } : {}) },
      })
      if (!result.count) throw new RequestError(409, 'releaseChanged')
      await audit(tx, actor, `SIOS_UNIT_${to}`, ids.lesson)
    })
    res.json({ ok: true })
  }))

  async function enrolledLearner(res: Response) {
    const actor = actorFor(res, 'LEARNER')
    const application = await db.siosApplication.findFirst({ where: { ...scopeFor(actor), status: 'VERIFIED' } })
    const release = await db.siosUnit.findUnique({ where: { lessonId: ids.lesson } })
    if (!application || release?.status !== 'PUBLISHED') throw new RequestError(403, 'enrolmentRequired')
    return application.studentId
  }

  router.get('/unit/offline', route(async (req, res) => {
    await enrolledLearner(res)
    const locale = pilotLocale(req.query.lang)
    res.attachment(`grade-10-linear-equations-${locale}.html`).type('html').send(offlineLessonHtml(locale))
  }))

  router.post('/unit/attendance', route(async (_req, res) => {
    const studentId = await enrolledLearner(res)
    const attendance = await db.siosAttendance.upsert({
      where: { studentId_lessonId: { studentId, lessonId: ids.lesson } },
      update: {}, create: { studentId, lessonId: ids.lesson }, select: { markedAt: true },
    })
    res.json(attendance)
  }))

  router.get('/unit/assessment', route(async (req, res) => {
    await enrolledLearner(res)
    res.json(localizedQuestions(pilotLocale(req.query.lang)).map(({ id, prompt, options }) => ({ id, prompt, options })))
  }))

  router.get('/unit/assessment/result', route(async (req, res) => {
    const studentId = await enrolledLearner(res)
    const result = await db.assessmentAttempt.findUnique({
      where: { id: `${ids.assessment}:${studentId}` },
      include: { responses: true },
    })
    if (!result) throw new RequestError(404, 'resultUnavailable')
    res.json(assessmentResult(pilotLocale(req.query.lang), result.totalScore, result.responses))
  }))

  router.post('/unit/assessment', route(async (req, res) => {
    const locale = pilotLocale(req.query.lang)
    const questions = localizedQuestions(locale)
    const studentId = await enrolledLearner(res)
    const { answers } = scoreSchema.parse(req.body)
    const attendance = await db.siosAttendance.findUnique({ where: { studentId_lessonId: { studentId, lessonId: ids.lesson } } })
    if (!attendance) throw new RequestError(409, 'attendanceRequired')
    const id = `${ids.assessment}:${studentId}`
    const correctCount = answers.filter((answer, index) => answer === questions[index].correct).length
    const result = await db.$transaction(async (tx) => {
      const existing = await tx.assessmentAttempt.findUnique({ where: { id }, include: { responses: true } })
      if (existing) return existing
      const now = new Date()
      const attempt = await tx.assessmentAttempt.create({ data: {
        id, assessmentId: ids.assessment, studentId, submittedAt: now, totalScore: 100 * correctCount / questions.length,
        responses: { create: questions.map((question, index) => ({
          questionId: question.id, answerJson: answers[index], isCorrect: answers[index] === question.correct,
        })) },
      }, include: { responses: true } })
      await tx.lessonProgress.upsert({
        where: { lessonId_studentId: { lessonId: ids.lesson, studentId } },
        create: { lessonId: ids.lesson, studentId, progressPct: 100, completedAt: now },
        update: { progressPct: 100, completedAt: now },
      })
      return attempt
    }).catch(async (err: { code?: string }) => {
      if (err.code !== 'P2002') throw err
      return db.assessmentAttempt.findUniqueOrThrow({ where: { id }, include: { responses: true } })
    })
    res.json(assessmentResult(locale, result.totalScore, result.responses))
  }))

  router.post('/tickets', route(async (req, res) => {
    const actor = actorFor(res, 'CENTRE')
    scopeFor(actor)
    const { title } = z.object({ title: z.string().trim().min(5).max(120) }).parse(req.body)
    const ticket = await db.helpdeskTicket.create({ data: {
      ticketNo: `SIOS-DEMO-${randomUUID().slice(0, 8).toUpperCase()}`, schoolId: actor.schoolId,
      module: 'SIOS_PILOT', issueTitle: title, requesterRole: actor.role, slaDueAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    }, select: { id: true, ticketNo: true } })
    res.status(201).json(ticket)
  }))

  router.post('/tickets/:id/resolve', route(async (req, res) => {
    const actor = actorFor(res, 'STATE')
    const { note } = z.object({ note: z.string().trim().min(5).max(300) }).parse(req.body)
    await db.$transaction(async (tx) => {
      const { count } = await tx.helpdeskTicket.updateMany({
        where: { id: recordId(req), module: 'SIOS_PILOT', status: 'OPEN', school: { organizationId: ids.organization } },
        data: { status: 'RESOLVED', lastReply: note, resolvedAt: new Date() },
      })
      if (!count) throw new RequestError(404, 'ticketUnavailable')
      await audit(tx, actor, 'SIOS_TICKET_RESOLVED', recordId(req))
    })
    res.json({ ok: true })
  }))

  return router
}
