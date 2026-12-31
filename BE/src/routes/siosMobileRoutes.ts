import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { hash, verify } from 'argon2'
import { Prisma } from '@prisma/client'
import { Router, type Request, type RequestHandler, type Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import multer from 'multer'
import { z } from 'zod'
import { encryptPii, maskPii } from '../lib/piiCrypto.js'
import { prisma } from '../lib/prisma.js'
import { computeEffectiveVcStatus } from './virtualClassroomRoutes.js'
import { activeSiosRole, mobileSessionPrefix, tokenHash } from '../lib/siosMobileAccess.js'
import { sendTransactionalSms } from '../services/smsService.js'

export const siosMobileRouter = Router()

const minute = 60_000
const purposeSchema = z.enum(['sign-in', 'enrollment'])
const mobileSchema = z.string().regex(/^[6-9][0-9]{9}$/)
const otpRequestSchema = z.object({ mobile: mobileSchema, purpose: purposeSchema })
const verifyOtpSchema = otpRequestSchema.extend({
  requestId: z.string().uuid(),
  code: z.string().regex(/^[0-9]{6}$/),
})
const documentTypes = ['AADHAAR', 'PAN', 'VOTER_ID', 'DRIVING_LICENSE', 'CLASS_4_TC',
  'MLC_UNDERTAKING', 'PARENT_REQUEST', 'UDISE', 'APAAR', 'STATE_REGISTRY'] as const
const enrollmentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  mobile: mobileSchema,
  dob: z.string().date().refine((value) => value < new Date().toISOString().slice(0, 10)),
  district: z.string().trim().min(2).max(80),
  centre: z.string().trim().min(2).max(120),
  documentType: z.enum(documentTypes),
  documentRef: z.string().trim().max(80).optional(),
  consent: z.literal('true'),
})
const maxDocumentBytes = 5 * 1024 * 1024
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxDocumentBytes, files: 1, fields: 8, fieldSize: 1024 },
}).single('document')

class MobileError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code) }
}

function route(handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch((error: unknown) => {
      if (error instanceof MobileError) res.status(error.status).json({ code: error.code })
      else if (error instanceof z.ZodError) res.status(400).json({ code: 'INVALID_FIELDS' })
      else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        res.status(409).json({ code: 'ACCOUNT_EXISTS' })
      } else next(error)
    })
  }
}

function privateHash(value: string) {
  const key = process.env.SIOS_MOBILE_SECRET || process.env.JWT_ACCESS_SECRET
  if (!key || key.length < 16) throw new MobileError(503, 'SERVICE_UNAVAILABLE')
  return createHmac('sha256', key).update(value).digest('hex')
}

function mobileHash(mobile: string) {
  return privateHash(`mobile-number:${mobile}`)
}

function otpHash(requestId: string, code: string) {
  return privateHash(`mobile-otp:${requestId}:${code}`)
}

function bearer(req: Request) {
  const token = /^Bearer ([\w-]{43})$/.exec(req.get('Authorization') ?? '')?.[1]
  if (!token) throw new MobileError(401, 'SIGN_IN_REQUIRED')
  return token
}

const studentInclude = {
  profile: true,
  siosLearner: { include: { siosApplication: { include: { school: true } } } },
} satisfies Prisma.UserInclude

async function studentFor(id: string) {
  const student = await prisma.user.findFirst({
    where: { id, roleAssignments: { some: activeSiosRole('SIOS_LEARNER') } },
    include: studentInclude,
  })
  if (!student) throw new MobileError(403, 'STUDENT_ACCOUNT_REQUIRED')
  return student
}

async function studentProfile(student: Prisma.UserGetPayload<{ include: typeof studentInclude }>) {
  const enrollment = await prisma.portalEnrolment.findUnique({
    where: { mobileUserId: student.id },
    select: { id: true, status: true, usid: true, bseRollNo: true, centreName: true, district: true },
  })
  const pilot = student.siosLearner?.siosApplication
  return {
    name: student.profile?.displayName || student.siosLearner?.cohortLabel || '',
    centreName: enrollment?.centreName ?? pilot?.school.name ?? null,
    district: enrollment?.district ?? null,
    usid: enrollment?.usid ?? pilot?.usid ?? null,
    bseRollNo: enrollment?.bseRollNo ?? null,
    applicationId: enrollment?.id ?? pilot?.id ?? null,
    applicationStatus: enrollment?.status ?? pilot?.status ?? null,
  }
}

async function openSession(db: Prisma.TransactionClient, userId: string) {
  const token = randomBytes(32).toString('base64url')
  await db.refreshSession.create({
    data: {
      userId, tokenHash: tokenHash(token), familyId: mobileSessionPrefix + randomUUID(),
      expiresAt: new Date(Date.now() + 8 * 60 * minute),
    },
  })
  return token
}

function activeSession(req: Request) {
  return {
    tokenHash: tokenHash(bearer(req)),
    familyId: { startsWith: mobileSessionPrefix },
    revokedAt: null,
    expiresAt: { gt: new Date() },
  }
}

const authLimiter = rateLimit({
  windowMs: 15 * minute,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { code: 'TRY_LATER' },
})

siosMobileRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

siosMobileRouter.post('/otp/request', authLimiter, route(async (req, res) => {
  const { mobile, purpose } = otpRequestSchema.parse(req.body)
  if (!process.env.SMS_GATEWAY_URL?.trim() || !process.env.SMS_GATEWAY_KEY?.trim()) {
    throw new MobileError(503, 'SMS_UNAVAILABLE')
  }

  const phoneHash = mobileHash(mobile)
  const requestId = randomUUID()
  const code = String(randomInt(1_000_000)).padStart(6, '0')
  const now = new Date()
  const prior = await prisma.siosMobileOtp.findUnique({ where: { phoneHash } })
  const inWindow = prior && now.getTime() - prior.windowStartedAt.getTime() < 60 * minute
  if (prior && (now.getTime() - prior.lastSentAt.getTime() < minute || (inWindow && prior.sendCount >= 5))) {
    throw new MobileError(429, 'TRY_LATER')
  }

  const data = {
    requestId, purpose, codeHash: otpHash(requestId, code),
    lastSentAt: now, expiresAt: new Date(now.getTime() + 10 * minute),
    windowStartedAt: inWindow ? prior.windowStartedAt : now,
    sendCount: inWindow ? prior.sendCount + 1 : 1,
    attempts: 0, usedAt: null, grantHash: null, grantExpiresAt: null,
  }
  if (prior) {
    const result = await prisma.siosMobileOtp.updateMany({
      where: { phoneHash, requestId: prior.requestId }, data,
    })
    if (!result.count) throw new MobileError(429, 'TRY_LATER')
  } else {
    try {
      await prisma.siosMobileOtp.create({ data: { phoneHash, ...data } })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new MobileError(429, 'TRY_LATER')
      }
      throw error
    }
  }

  try {
    const result = await sendTransactionalSms(mobile, 'OTP', { otp: code })
    if (!result.ok || result.provider !== 'gateway-rest') throw new Error('Gateway unavailable')
  } catch {
    await prisma.siosMobileOtp.updateMany({
      where: { phoneHash, requestId }, data: { expiresAt: now },
    })
    throw new MobileError(503, 'SMS_UNAVAILABLE')
  }
  res.json({ requestId, resendAfterSeconds: 60 })
}))

siosMobileRouter.post('/otp/verify', authLimiter, route(async (req, res) => {
  const { mobile, purpose, requestId, code } = verifyOtpSchema.parse(req.body)
  const now = new Date()
  const phoneHash = mobileHash(mobile)
  const where = { phoneHash, requestId, purpose, usedAt: null, expiresAt: { gt: now }, attempts: { lt: 5 } }
  const codeHash = otpHash(requestId, code)
  const grant = purpose === 'enrollment' ? randomBytes(32).toString('base64url') : null
  const consumed = await prisma.siosMobileOtp.updateMany({
    where: { ...where, codeHash },
    data: {
      usedAt: now,
      grantHash: grant ? tokenHash(grant) : null,
      grantExpiresAt: grant ? new Date(now.getTime() + 30 * minute) : null,
    },
  })
  if (!consumed.count) {
    await prisma.siosMobileOtp.updateMany({ where, data: { attempts: { increment: 1 } } })
    throw new MobileError(401, 'INVALID_OTP')
  }

  const profile = await prisma.userProfile.findUnique({ where: { mobilePhoneHash: phoneHash } })
  if (grant) {
    if (profile) throw new MobileError(409, 'ACCOUNT_EXISTS')
    return res.json({ verificationToken: grant })
  }

  if (!profile) throw new MobileError(403, 'STUDENT_ACCOUNT_REQUIRED')
  const student = await studentFor(profile.userId)
  const details = await studentProfile(student)
  return res.json({ token: await openSession(prisma, student.id), student: details })
}))

siosMobileRouter.post('/password', authLimiter, route(async (req, res) => {
  const { email, password } = z.object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(128),
  }).parse(req.body)
  const account = await prisma.user.findUnique({ where: { email } })
  if (!account || (account.lockedUntil && account.lockedUntil > new Date()) || !await verify(account.passwordHash, password)) {
    throw new MobileError(401, 'INVALID_LOGIN')
  }
  const expired = Date.now() - account.passwordChangedAt.getTime() > 90 * 24 * 60 * minute
  if (account.mustChangePassword || account.mfaEnabled || expired) throw new MobileError(403, 'USE_PORTAL_PASSWORD')
  const student = await studentFor(account.id)
  const details = await studentProfile(student)
  res.json({ token: await openSession(prisma, student.id), student: details })
}))

siosMobileRouter.get('/session', route(async (req, res) => {
  const session = await prisma.refreshSession.findFirst({ where: activeSession(req) })
  if (!session) throw new MobileError(401, 'SIGN_IN_REQUIRED')
  res.json({ student: await studentProfile(await studentFor(session.userId)) })
}))

siosMobileRouter.post('/logout', route(async (req, res) => {
  await prisma.refreshSession.updateMany({ where: activeSession(req), data: { revokedAt: new Date() } })
  res.json({ ok: true })
}))

function validDocument(file: Express.Multer.File) {
  const bytes = file.buffer
  const prefix = bytes.subarray(0, 12).toString('hex')
  switch (file.mimetype) {
    case 'application/pdf': return bytes.subarray(0, 5).toString() === '%PDF-'
    case 'image/jpeg': return prefix.startsWith('ffd8ff')
    case 'image/png': return prefix.startsWith('89504e470d0a1a0a')
    case 'image/webp': return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
    default: return false
  }
}

siosMobileRouter.post('/enrollments', authLimiter, route(async (req, res) => {
  if (process.env.NODE_ENV === 'production' && !process.env.PII_ENCRYPTION_KEY?.trim()) {
    throw new MobileError(503, 'SERVICE_UNAVAILABLE')
  }
  const grantHash = tokenHash(bearer(req))
  const now = new Date()
  const challenge = await prisma.siosMobileOtp.findUnique({ where: { grantHash } })
  if (!challenge?.grantExpiresAt || challenge.grantExpiresAt <= now) throw new MobileError(401, 'VERIFY_MOBILE')
  await new Promise<void>((resolve, reject) => {
    upload(req, res, (error: unknown) => {
      if (error) reject(new MobileError(400, 'INVALID_DOCUMENT'))
      else resolve()
    })
  })
  const data = enrollmentSchema.parse(req.body)
  if (mobileHash(data.mobile) !== challenge.phoneHash) throw new MobileError(401, 'VERIFY_MOBILE')

  const isNumberPath = data.documentType === 'UDISE' || data.documentType === 'APAAR'
  const referencePattern = data.documentType === 'UDISE' ? /^\d{11}$/ : /^\d{12}$/
  if (isNumberPath ? !referencePattern.test(data.documentRef ?? '') : !req.file || !validDocument(req.file)) {
    throw new MobileError(400, 'INVALID_DOCUMENT')
  }
  const mobileDocumentEncrypted = req.file ? encryptPii(req.file.buffer.toString('base64')) : null
  const documentReference = isNumberPath ? data.documentRef! : 'Document attached'
  const passwordHash = await hash(randomBytes(32).toString('base64url'))
  const result = await prisma.$transaction(async (tx) => {
    const reservation = await tx.siosMobileOtp.updateMany({
      where: { grantHash, phoneHash: challenge.phoneHash, grantExpiresAt: { gt: new Date() } },
      data: { grantHash: null, grantExpiresAt: null },
    })
    if (!reservation.count) throw new MobileError(401, 'VERIFY_MOBILE')
    const organization = await tx.organization.upsert({
      where: { code: 'SIOS-ODISHA' },
      update: {},
      create: { code: 'SIOS-ODISHA', name: 'Directorate of SIOS, Odisha', orgType: 'STATE_DEPT', stateCode: 'OD' },
    })
    const role = await tx.role.upsert({
      where: { code: 'SIOS_LEARNER' },
      update: {},
      create: { organizationId: organization.id, code: 'SIOS_LEARNER', category: 'SIOS', name: 'Learner' },
    })
    if (role.status !== 'ACTIVE' || role.category !== 'SIOS') throw new MobileError(503, 'SERVICE_UNAVAILABLE')
    const student = await tx.user.create({
      data: {
        email: `mobile-${randomUUID()}@students.sios.invalid`,
        passwordHash, status: 'ACTIVE',
        profile: {
          create: {
            firstName: data.name.split(/\s+/)[0],
            lastName: data.name.split(/\s+/).slice(1).join(' '),
            displayName: data.name,
            phone: maskPii(data.mobile),
            phoneEncrypted: encryptPii(data.mobile),
            mobilePhoneHash: challenge.phoneHash,
          },
        },
        roleAssignments: { create: { organizationId: role.organizationId ?? organization.id, roleId: role.id } },
        memberships: { create: { organizationId: role.organizationId ?? organization.id, isPrimary: true } },
      },
    })
    const enrollment = await tx.portalEnrolment.create({
      data: {
        id: randomUUID(), applicantName: data.name, role: 'LEARNER',
        centreName: data.centre, district: data.district,
        status: 'SUBMITTED', documentType: data.documentType,
        documentRef: isNumberPath ? maskPii(documentReference) : documentReference,
        documentRefEncrypted: isNumberPath ? encryptPii(documentReference) : null,
        uploadedFileJson: req.file ? { originalName: 'eligibility-document', mimeType: req.file.mimetype, sizeBytes: req.file.size } : undefined,
        mobileUserId: student.id,
        mobileDobEncrypted: encryptPii(data.dob),
        mobileDocumentEncrypted,
      },
      select: { id: true, status: true },
    })
    return {
      token: await openSession(tx, student.id),
      student: {
        name: data.name, district: data.district, centreName: data.centre, usid: null, bseRollNo: null,
        applicationId: enrollment.id, applicationStatus: enrollment.status,
      },
    }
  })
  res.status(201).json(result)
}))

siosMobileRouter.get('/virtual-classrooms', route(async (req, res) => {
  const session = await prisma.refreshSession.findFirst({ where: activeSession(req) })
  if (!session) throw new MobileError(401, 'SIGN_IN_REQUIRED')

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    include: {
      enrollments: { where: { status: 'ACTIVE' }, take: 1, orderBy: { createdAt: 'desc' } },
      subjectMappings: { select: { subjectId: true } },
    },
  })

  if (!student) {
    res.json({ ok: true, items: [] })
    return
  }

  const activeEnrollment = student.enrollments[0]
  const subjectIds = student.subjectMappings.map((m) => m.subjectId)

  const rows = await prisma.virtualClassroomSession.findMany({
    where: {
      status: { not: 'CANCELLED' },
      ...(activeEnrollment?.gradeId ? { gradeId: activeEnrollment.gradeId } : {}),
      ...(subjectIds.length > 0 ? { subjectId: { in: subjectIds } } : {}),
      ...(activeEnrollment?.schoolId
        ? { OR: [{ schoolId: null }, { schoolId: activeEnrollment.schoolId }] }
        : {}),
    },
    orderBy: [{ sessionDate: 'asc' }, { startTime: 'asc' }],
    take: 50,
    include: {
      course: { select: { title: true } },
      grade: { select: { name: true } },
      subject: { select: { name: true } },
      school: { select: { name: true } },
    },
  })

  const items = rows.map((r) => {
    const effectiveStatus = computeEffectiveVcStatus(r.status, r.sessionDate, r.startTime, r.endTime)
    return {
      id: r.id,
      title: r.title,
      provider: r.provider,
      courseTitle: r.course?.title ?? null,
      gradeName: r.grade.name,
      subjectName: r.subject.name,
      centreName: r.school?.name ?? 'All Centres',
      sessionDate: r.sessionDate.toISOString().slice(0, 10),
      startTime: r.startTime,
      endTime: r.endTime,
      meetingUrl: r.meetingUrl,
      passcode: r.passcode,
      status: effectiveStatus,
      canJoin: effectiveStatus === 'LIVE' || effectiveStatus === 'SCHEDULED',
    }
  })

  res.json({ ok: true, items })
}))

siosMobileRouter.post('/virtual-classrooms/:id/join', route(async (req, res) => {
  const session = await prisma.refreshSession.findFirst({ where: activeSession(req) })
  if (!session) throw new MobileError(401, 'SIGN_IN_REQUIRED')

  const vcId = String(req.params.id)
  const vc = await prisma.virtualClassroomSession.findUnique({ where: { id: vcId } })
  if (!vc || vc.status === 'CANCELLED') {
    throw new MobileError(404, 'SESSION_UNAVAILABLE')
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: session.userId },
    select: { id: true },
  })

  await prisma.virtualClassroomAttendance.upsert({
    where: { sessionId_userId: { sessionId: vcId, userId: session.userId } },
    create: {
      sessionId: vcId,
      userId: session.userId,
      studentId: student?.id ?? null,
      platform: 'ANDROID',
      syncSource: 'PORTAL_JOIN',
    },
    update: {
      joinedAt: new Date(),
      platform: 'ANDROID',
    },
  })

  res.json({ ok: true, meetingUrl: vc.meetingUrl, provider: vc.provider })
}))
