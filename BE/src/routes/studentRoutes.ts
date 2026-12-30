import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { Router, type NextFunction, type Request, type Response } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { getCentreOfferedScope } from '../lib/centreScope.js'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'

const assignmentUploadDir = path.resolve('data', 'uploads', 'assignments')
mkdirSync(assignmentUploadDir, { recursive: true })

const assignmentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, assignmentUploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase()
      cb(null, `${Date.now()}-${randomUUID()}${ext}`)
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    const allowedExt = new Set(['.pdf', '.jpg', '.jpeg', '.png'])
    const allowedMime = new Set(['application/pdf', 'image/jpeg', 'image/png'])
    if (allowedExt.has(ext) && allowedMime.has(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Only PDF, JPG, and PNG files are allowed.'))
    }
  },
})

function handleAssignmentUpload(req: Request, res: Response, next: NextFunction): void {
  const ct = req.headers['content-type'] ?? ''
  if (!ct.includes('multipart/form-data')) {
    next()
    return
  }
  assignmentUpload.single('file')(req, res, (err: unknown) => {
    if (err) {
      const msg =
        err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
          ? 'File size must not exceed 10 MB.'
          : err instanceof Error
            ? err.message
            : 'Invalid file upload'
      res.status(400).json({ ok: false, error: msg })
      return
    }
    next()
  })
}

function requireAnyPermission(...permissionCodes: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const auth = req.auth
    if (!auth) {
      res.status(401).json({ ok: false, error: 'Authentication required' })
      return
    }
    if (auth.roleCodes.includes('SUPER_ADMIN') || permissionCodes.some((code) => auth.permissions.has(code))) {
      next()
      return
    }
    res.status(403).json({ ok: false, error: `Missing required permission (${permissionCodes.join(' or ')})` })
  }
}

export const studentRouter = Router()
studentRouter.use(requireAuth)

interface StudentContext {
  userId: string
  studentId: string | null
  fullName: string
  studentCode: string | null
  gradeId: string | null
  gradeName: string | null
  schoolId: string | null
  schoolName: string | null
  schoolCode: string | null
  subjectIds: string[]
  compulsoryMap: Map<string, boolean>
}

async function resolveStudentContext(req: Request): Promise<StudentContext> {
  const userId = req.auth!.userId
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      email: true,
      profile: { select: { firstName: true, lastName: true, displayName: true } },
    },
  })

  const profile = await prisma.studentProfile.findFirst({
    where: { userId },
    include: {
      enrollments: {
        orderBy: [{ createdAt: 'desc' }],
        take: 1,
        include: {
          grade: { select: { id: true, name: true, code: true } },
          school: { select: { id: true, name: true, udiseCode: true } },
        },
      },
      subjectMappings: {
        select: { subjectId: true, gradeId: true, isCompulsory: true },
      },
    },
  })

  const activeEnrolment = profile?.enrollments[0]
  let gradeId = activeEnrolment?.gradeId ?? profile?.subjectMappings[0]?.gradeId ?? null
  let gradeName = activeEnrolment?.grade?.name ?? null
  if (profile?.courseLevel === 'SECONDARY_X' && (!gradeId || gradeId === 'grade-9')) {
    const g10 = await prisma.grade.findFirst({ where: { code: 'G10' }, select: { id: true, name: true } })
    if (g10) {
      gradeId = g10.id
      gradeName = g10.name
    }
  }
  if (!gradeName && gradeId) {
    const g = await prisma.grade.findUnique({ where: { id: gradeId }, select: { name: true } })
    gradeName = g?.name ?? null
  }
  if (!gradeName && profile?.courseLevel) {
    gradeName =
      profile.courseLevel === 'SECONDARY_X'
        ? 'Class X'
        : profile.courseLevel === 'PREPARATORY'
          ? 'Preparatory'
          : profile.courseLevel.replace(/_/g, ' ')
  }

  let schoolId = activeEnrolment?.schoolId ?? null
  let schoolName = activeEnrolment?.school?.name ?? null
  let schoolCode = activeEnrolment?.school?.udiseCode ?? null
  if (!schoolName && profile?.customFields && typeof profile.customFields === 'object') {
    const approval = (profile.customFields as Record<string, unknown>)._approval as
      | { schoolId?: string | null; schoolName?: string | null }
      | undefined
    if (approval?.schoolId) {
      const sch = await prisma.school.findUnique({
        where: { id: approval.schoolId },
        select: { id: true, name: true, udiseCode: true },
      })
      if (sch) {
        schoolId = sch.id
        schoolName = sch.name
        schoolCode = sch.udiseCode
      }
    }
  }
  if (!schoolName && profile?.id) {
    const scopeRow = await prisma.accessScope.findFirst({
      where: {
        assignment: { userId },
        schoolId: { not: null },
      },
      select: { schoolId: true },
    })
    if (scopeRow?.schoolId) {
      const sch = await prisma.school.findUnique({
        where: { id: scopeRow.schoolId },
        select: { id: true, name: true, udiseCode: true },
      })
      if (sch) {
        schoolId = sch.id
        schoolName = sch.name
        schoolCode = sch.udiseCode
      }
    }
  }

  const compulsoryMap = new Map<string, boolean>()
  const subjectIds: string[] = []
  for (const m of profile?.subjectMappings ?? []) {
    subjectIds.push(m.subjectId)
    compulsoryMap.set(m.subjectId, m.isCompulsory)
  }

  const realName =
    user?.profile?.displayName?.trim() ||
    [user?.profile?.firstName, user?.profile?.lastName].filter(Boolean).join(' ').trim() ||
    user?.username ||
    user?.email ||
    'Student'

  return {
    userId,
    studentId: profile?.id ?? null,
    fullName: realName,
    studentCode: profile?.usid ?? profile?.studentCode ?? null,
    gradeId,
    gradeName,
    schoolId,
    schoolName,
    schoolCode,
    subjectIds,
    compulsoryMap,
  }
}

function buildStudentContentScope(ctx: StudentContext) {
  return {
    ...(ctx.gradeId ? { gradeId: ctx.gradeId } : {}),
    ...(ctx.subjectIds.length > 0 ? { subjectId: { in: ctx.subjectIds } } : {}),
  }
}

// ============================================================================
// STUDENT PORTAL ENDPOINTS
// ============================================================================

studentRouter.get('/workspace', async (req, res) => {
  const ctx = await resolveStudentContext(req)
  const scope = buildStudentContentScope(ctx)

  const subjectsWhere =
    ctx.subjectIds.length > 0
      ? { id: { in: ctx.subjectIds }, status: 'ACTIVE' as const }
      : ctx.gradeId
        ? {
          status: 'ACTIVE' as const,
          classMappings: { some: { gradeId: ctx.gradeId } },
        }
        : { status: 'ACTIVE' as const }

  const [subjects, chapters, outcomes, materials] = await Promise.all([
    prisma.subject.findMany({
      where: subjectsWhere,
      orderBy: [{ name: 'asc' }],
      select: { id: true, code: true, name: true, category: true },
    }),
    prisma.syllabusChapter.findMany({
      where: scope,
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        topics: {
          orderBy: [{ displayOrder: 'asc' }],
          include: {
            subtopics: { orderBy: [{ displayOrder: 'asc' }] },
          },
        },
      },
    }),
    prisma.syllabusLearningOutcome.findMany({
      where: scope,
      orderBy: [{ code: 'asc' }],
      select: {
        id: true,
        code: true,
        subjectId: true,
        chapterId: true,
        description: true,
        bloomLevel: true,
      },
    }),
    prisma.contentItem.findMany({
      where: {
        ...scope,
        deletedAt: null,
        status: 'ACTIVE',
      },
      orderBy: [{ createdAt: 'desc' }],
      select: {
        id: true,
        code: true,
        title: true,
        description: true,
        language: true,
        subjectId: true,
        chapterId: true,
        topicId: true,
        fileName: true,
        fileUrl: true,
        mimeType: true,
        fileSize: true,
        createdAt: true,
        contentType: { select: { id: true, name: true } },
      },
    }),
  ])

  const progressRows =
    materials.length > 0
      ? await prisma.contentItemProgress.findMany({
        where: {
          userId: req.auth!.userId,
          contentItemId: { in: materials.map((m) => m.id) },
        },
        select: {
          contentItemId: true,
          scormVersion: true,
          lessonLocation: true,
          lessonStatus: true,
          suspendData: true,
          scoreRaw: true,
          lastPositionSec: true,
          maxPositionSec: true,
          durationSec: true,
          progressPct: true,
          totalTimeSec: true,
          exitReason: true,
          completedAt: true,
          lastAccessedAt: true,
        },
      })
      : []
  const progressByItemId = new Map(progressRows.map((p) => [p.contentItemId, p]))

  const groupedSubjects = subjects.map((subj) => ({
    id: subj.id,
    code: subj.code,
    name: subj.name,
    category: subj.category,
    isCompulsory: ctx.compulsoryMap.get(subj.id) ?? false,
    chapters: chapters.filter((c) => c.subjectId === subj.id),
    learningOutcomes: outcomes.filter((lo) => lo.subjectId === subj.id),
    materials: materials
      .filter((m) => m.subjectId === subj.id)
      .map((m) => ({
        ...m,
        progress: progressByItemId.get(m.id) ?? null,
      })),
  }))

  res.json({
    ok: true,
    profile: {
      fullName: ctx.fullName,
      studentCode: ctx.studentCode,
      gradeId: ctx.gradeId,
      gradeName: ctx.gradeName,
      schoolId: ctx.schoolId,
      schoolName: ctx.schoolName,
      schoolCode: ctx.schoolCode,
    },
    subjects: groupedSubjects,
  })
})

const scormProgressSchema = z.object({
  scormVersion: z.enum(['SCORM_1_2', 'SCORM_2004']).optional(),
  lessonLocation: z.string().max(255).optional(),
  lessonStatus: z.enum(['not attempted', 'incomplete', 'completed', 'passed']).optional(),
  suspendData: z.string().max(4096).optional(),
  scoreRaw: z.number().min(0).max(100).nullable().optional(),
  lastPositionSec: z.number().min(0).max(86400).optional(),
  durationSec: z.number().min(0).max(86400).optional(),
  progressPct: z.number().int().min(0).max(100).optional(),
  addSessionTimeSec: z.number().int().min(0).max(3600).optional(),
  exitReason: z.enum(['suspend', 'logout', '']).optional(),
})

const handleGetMaterialProgress = async (req: Request, res: Response) => {
  const userId = req.auth!.userId
  const contentItemId = String(req.params.itemId)
  const record = await prisma.contentItemProgress.findUnique({
    where: { contentItemId_userId: { contentItemId, userId } },
  })
  res.json({
    ok: true,
    contentItemId,
    progress: record ?? {
      contentItemId,
      scormVersion: 'SCORM_1_2',
      lessonLocation: '',
      lessonStatus: 'not attempted',
      suspendData: '',
      scoreRaw: null,
      lastPositionSec: 0,
      maxPositionSec: 0,
      durationSec: 0,
      progressPct: 0,
      totalTimeSec: 0,
      exitReason: '',
      completedAt: null,
      lastAccessedAt: null,
    },
  })
}

const handleSaveMaterialProgress = async (req: Request, res: Response) => {
  const userId = req.auth!.userId
  const contentItemId = String(req.params.itemId)
  const parsed = scormProgressSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid SCORM progress payload' })
    return
  }

  const itemExists = await prisma.contentItem.findUnique({
    where: { id: contentItemId },
    select: { id: true },
  })
  if (!itemExists) {
    res.status(404).json({ ok: false, error: 'Content item not found' })
    return
  }

  const existing = await prisma.contentItemProgress.findUnique({
    where: { contentItemId_userId: { contentItemId, userId } },
  })
  const ctx = await resolveStudentContext(req)
  const data = parsed.data

  const lastPositionSec = data.lastPositionSec ?? existing?.lastPositionSec ?? 0
  const durationSec =
    data.durationSec && data.durationSec > 0 ? data.durationSec : (existing?.durationSec ?? 0)
  const maxPositionSec = Math.max(existing?.maxPositionSec ?? 0, lastPositionSec)

  const computedPct =
    durationSec > 0 ? Math.min(100, Math.round((maxPositionSec / durationSec) * 100)) : 0
  const progressPct = Math.max(
    existing?.progressPct ?? 0,
    data.progressPct ?? 0,
    computedPct,
  )

  const alreadyComplete =
    existing?.lessonStatus === 'completed' || existing?.lessonStatus === 'passed'
  const requestedComplete =
    data.lessonStatus === 'completed' || data.lessonStatus === 'passed'
  const nextStatus = alreadyComplete
    ? existing!.lessonStatus
    : requestedComplete || progressPct >= 90
      ? 'completed'
      : lastPositionSec > 0 || (data.addSessionTimeSec ?? 0) > 0 || data.lessonStatus === 'incomplete'
        ? 'incomplete'
        : (existing?.lessonStatus ?? 'not attempted')

  const completedAt =
    nextStatus === 'completed' || nextStatus === 'passed'
      ? (existing?.completedAt ?? new Date())
      : null

  const lessonLocation =
    data.lessonLocation !== undefined
      ? data.lessonLocation
      : String(Math.floor(lastPositionSec))

  const nextTotalTimeSec = (existing?.totalTimeSec ?? 0) + (data.addSessionTimeSec ?? 0)
  const nextSessionTimeSec = data.addSessionTimeSec ?? existing?.sessionTimeSec ?? 0

  const saved = await prisma.contentItemProgress.upsert({
    where: { contentItemId_userId: { contentItemId, userId } },
    create: {
      contentItemId,
      userId,
      studentId: ctx.studentCode || null,
      scormVersion: data.scormVersion ?? 'SCORM_1_2',
      lessonLocation,
      lessonStatus: nextStatus,
      suspendData: data.suspendData ?? '',
      scoreRaw: data.scoreRaw ?? null,
      lastPositionSec,
      maxPositionSec,
      durationSec,
      progressPct: nextStatus === 'completed' && progressPct < 100 && durationSec > 0 && lastPositionSec >= durationSec - 1 ? 100 : progressPct,
      sessionTimeSec: nextSessionTimeSec,
      totalTimeSec: nextTotalTimeSec,
      exitReason: data.exitReason ?? 'suspend',
      completedAt,
      lastAccessedAt: new Date(),
      createdBy: userId,
      updatedBy: userId,
    },
    update: {
      studentId: ctx.studentCode || existing?.studentId || null,
      scormVersion: data.scormVersion ?? existing?.scormVersion ?? 'SCORM_1_2',
      lessonLocation,
      lessonStatus: nextStatus,
      suspendData: data.suspendData !== undefined ? data.suspendData : (existing?.suspendData ?? ''),
      scoreRaw: data.scoreRaw !== undefined ? data.scoreRaw : (existing?.scoreRaw ?? null),
      lastPositionSec,
      maxPositionSec,
      durationSec,
      progressPct: nextStatus === 'completed' && progressPct < 100 && durationSec > 0 && lastPositionSec >= durationSec - 1 ? 100 : progressPct,
      sessionTimeSec: nextSessionTimeSec,
      totalTimeSec: nextTotalTimeSec,
      exitReason: data.exitReason ?? existing?.exitReason ?? 'suspend',
      completedAt,
      lastAccessedAt: new Date(),
      updatedBy: userId,
    },
  })

  res.json({ ok: true, contentItemId, progress: saved })
}

studentRouter.get('/materials/:itemId/progress', handleGetMaterialProgress)
studentRouter.put('/materials/:itemId/progress', handleSaveMaterialProgress)
studentRouter.post('/materials/:itemId/progress', handleSaveMaterialProgress)

studentRouter.get('/quizzes', async (req, res) => {
  const ctx = await resolveStudentContext(req)
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : ''
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'ALL'
  const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'createdAt'
  const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc'
  const page = Math.max(1, Number(req.query.page) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10))

  const scope = buildStudentContentScope(ctx)
  const where = {
    status: 'PUBLISHED',
    ...scope,
    ...(subjectId ? { subjectId } : {}),
    ...(ctx.schoolId ? { OR: [{ schoolId: null }, { schoolId: ctx.schoolId }] } : {}),
    ...(q
      ? {
        OR: [
          { title: { contains: q, mode: 'insensitive' as const } },
          { code: { contains: q, mode: 'insensitive' as const } },
        ],
      }
      : {}),
  }

  const orderBy =
    sortBy === 'title'
      ? { title: sortDir as 'asc' | 'desc' }
      : sortBy === 'dueDate'
        ? { dueDate: sortDir as 'asc' | 'desc' }
        : { createdAt: sortDir as 'asc' | 'desc' }

  const allQuizzes = await prisma.studentQuiz.findMany({
    where,
    orderBy,
    include: {
      subject: { select: { id: true, code: true, name: true } },
      grade: { select: { id: true, name: true } },
      chapter: { select: { id: true, title: true } },
      school: { select: { id: true, name: true, udiseCode: true } },
      questions: { select: { id: true, marks: true } },
      attempts: {
        where: { userId: ctx.userId },
        orderBy: [{ submittedAt: 'desc' }],
        take: 1,
      },
    },
  })

  const mapped = allQuizzes
    .map((quiz) => {
      const latestAttempt = quiz.attempts[0] ?? null
      const totalMarks = quiz.questions.reduce((acc, item) => acc + item.marks, 0)
      return {
        id: quiz.id,
        code: quiz.code,
        title: quiz.title,
        description: quiz.description,
        grade: quiz.grade,
        subject: quiz.subject,
        chapter: quiz.chapter,
        durationMins: quiz.durationMins,
        passingPercent: quiz.passingPercent,
        dueDate: quiz.dueDate,
        questionsCount: quiz.questions.length,
        totalMarks,
        latestAttempt,
        completed: Boolean(latestAttempt),
      }
    })
    .filter((item) => {
      if (statusFilter === 'PENDING') return !item.completed
      if (statusFilter === 'COMPLETED') return item.completed
      return true
    })

  const total = mapped.length
  const items = mapped.slice((page - 1) * pageSize, page * pageSize)
  res.json({ ok: true, items, total, page, pageSize })
})

studentRouter.get('/quizzes/:id', async (req, res) => {
  const ctx = await resolveStudentContext(req)
  const quiz = await prisma.studentQuiz.findUnique({
    where: { id: req.params.id },
    include: {
      subject: { select: { id: true, code: true, name: true } },
      grade: { select: { id: true, name: true } },
      chapter: { select: { id: true, title: true } },
      school: { select: { id: true, name: true, udiseCode: true } },
      topic: { select: { id: true, title: true } },
      questions: {
        orderBy: [{ displayOrder: 'asc' }],
        select: {
          id: true,
          questionType: true,
          displayOrder: true,
          prompt: true,
          options: true,
          marks: true,
        },
      },
      attempts: {
        where: { userId: ctx.userId },
        orderBy: [{ submittedAt: 'desc' }],
        take: 1,
      },
    },
  })
  if (!quiz) {
    res.status(404).json({ ok: false, error: 'Quiz not found' })
    return
  }
  res.json({ ok: true, item: quiz })
})

studentRouter.post('/quizzes/:id/attempt', async (req, res) => {
  const ctx = await resolveStudentContext(req)
  const schema = z.object({
    answers: z.array(z.union([z.number().int().min(-1).max(20), z.array(z.number().int().min(0).max(20)), z.string()])),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid quiz answers payload' })
    return
  }

  const quiz = await prisma.studentQuiz.findUnique({
    where: { id: req.params.id },
    include: {
      questions: { orderBy: [{ displayOrder: 'asc' }] },
    },
  })
  if (!quiz || quiz.questions.length === 0) {
    res.status(404).json({ ok: false, error: 'Quiz or questions not found' })
    return
  }

  let score = 0
  let totalMarks = 0
  const breakdown = quiz.questions.map((q, idx) => {
    totalMarks += q.marks
    const rawAns = parsed.data.answers[idx]
    const qType = q.questionType || 'SINGLE_CHOICE'
    let isCorrect = false

    if (qType === 'MULTI_CHOICE') {
      const expected = Array.isArray(q.correctIndices) ? (q.correctIndices as number[]) : [q.correctIndex]
      const expectedSet = [...new Set(expected)].sort((a, b) => a - b)
      const selectedSet = Array.isArray(rawAns) ? [...new Set(rawAns)].sort((a, b) => a - b) : []
      isCorrect =
        expectedSet.length > 0 &&
        expectedSet.length === selectedSet.length &&
        expectedSet.every((v, i) => v === selectedSet[i])
    } else if (qType === 'TEXT') {
      const given = typeof rawAns === 'string' ? rawAns.trim().toLowerCase() : ''
      const expected = (q.expectedAnswer ?? '').trim().toLowerCase()
      isCorrect = expected ? given === expected : given.length > 0
    } else {
      const selected = typeof rawAns === 'number' ? rawAns : -1
      isCorrect = selected === q.correctIndex
    }

    if (isCorrect) score += q.marks
    return {
      questionId: q.id,
      questionType: qType,
      selectedAnswer: rawAns ?? null,
      selectedIndex: typeof rawAns === 'number' ? rawAns : -1,
      correctIndex: q.correctIndex,
      correctIndices: q.correctIndices ?? null,
      expectedAnswer: q.expectedAnswer ?? null,
      isCorrect,
      explanation: q.explanation,
    }
  })

  const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0
  const passed = percentage >= quiz.passingPercent

  const attempt = await prisma.studentQuizAttempt.create({
    data: {
      quizId: quiz.id,
      userId: ctx.userId,
      studentId: ctx.studentId,
      createdBy: ctx.userId,
      answers: parsed.data.answers,
      score,
      totalMarks,
      percentage,
      passed,
    },
  })

  res.status(201).json({ ok: true, attempt, breakdown })
})

studentRouter.get('/assignments', async (req, res) => {
  const ctx = await resolveStudentContext(req)
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : ''
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'ALL'
  const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'createdAt'
  const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc'
  const page = Math.max(1, Number(req.query.page) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10))

  const scope = buildStudentContentScope(ctx)
  const where = {
    status: 'PUBLISHED',
    ...scope,
    ...(subjectId ? { subjectId } : {}),
    ...(ctx.schoolId ? { OR: [{ schoolId: null }, { schoolId: ctx.schoolId }] } : {}),
    ...(q
      ? {
        OR: [
          { title: { contains: q, mode: 'insensitive' as const } },
          { code: { contains: q, mode: 'insensitive' as const } },
        ],
      }
      : {}),
  }

  const orderBy =
    sortBy === 'title'
      ? { title: sortDir as 'asc' | 'desc' }
      : sortBy === 'dueDate'
        ? { dueDate: sortDir as 'asc' | 'desc' }
        : { createdAt: sortDir as 'asc' | 'desc' }

  const allAssignments = await prisma.studentHomework.findMany({
    where,
    orderBy,
    include: {
      subject: { select: { id: true, code: true, name: true } },
      grade: { select: { id: true, name: true } },
      chapter: { select: { id: true, title: true } },
      school: { select: { id: true, name: true, udiseCode: true } },
      questions: {
        orderBy: [{ displayOrder: 'asc' }],
        select: {
          id: true,
          questionType: true,
          displayOrder: true,
          prompt: true,
          options: true,
          marks: true,
        },
      },
      submissions: {
        where: { userId: ctx.userId },
        take: 1,
        include: {
          history: {
            orderBy: [{ createdAt: 'desc' }],
          },
        },
      },
    },
  })

  const now = new Date()
  const mapped = allAssignments
    .map((hw) => {
      const submission = hw.submissions[0] ?? null
      const dueExpired = Boolean(hw.dueDate && now > new Date(hw.dueDate))
      const rawStatus = submission?.status ?? 'PENDING'
      const submissionStatus =
        (rawStatus === 'PENDING' || rawStatus === 'DRAFT' || rawStatus === 'REVISION_NEEDED') && dueExpired
          ? 'DUE_EXPIRED'
          : rawStatus
      return {
        id: hw.id,
        code: hw.code,
        title: hw.title,
        description: hw.description,
        instructions: hw.instructions,
        submissionMode: hw.submissionMode,
        creationMode: hw.creationMode,
        attachmentUrl: hw.attachmentUrl,
        attachmentName: hw.attachmentName,
        attachmentMime: hw.attachmentMime,
        attachmentSize: hw.attachmentSize,
        grade: hw.grade,
        subject: hw.subject,
        chapter: hw.chapter,
        school: hw.school,
        maxMarks: hw.maxMarks,
        dueDate: hw.dueDate,
        dueExpired,
        questions: hw.questions,
        submission: submission
          ? {
            ...submission,
            attachmentPath: undefined,
          }
          : null,
        submissionStatus,
      }
    })
    .filter((item) => {
      if (statusFilter === 'ALL') return true
      return item.submissionStatus === statusFilter
    })

  const total = mapped.length
  const items = mapped.slice((page - 1) * pageSize, page * pageSize)
  res.json({ ok: true, items, total, page, pageSize })
})

studentRouter.post('/assignments/:id/submit', handleAssignmentUpload, async (req, res) => {
  const ctx = await resolveStudentContext(req)
  const hw = await prisma.studentHomework.findUnique({
    where: { id: String(req.params.id) },
    include: { questions: { orderBy: [{ displayOrder: 'asc' }] } },
  })
  if (!hw) {
    res.status(404).json({ ok: false, error: 'Assignment not found' })
    return
  }

  if (hw.dueDate && new Date() > new Date(hw.dueDate)) {
    res.status(400).json({ ok: false, error: 'Assignment due date has expired. Submissions are no longer accepted.' })
    return
  }

  let parsedAnswers: unknown = undefined
  if (typeof req.body.answers === 'string' && req.body.answers.trim()) {
    try {
      parsedAnswers = JSON.parse(req.body.answers)
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid answers format' })
      return
    }
  } else if (Array.isArray(req.body.answers)) {
    parsedAnswers = req.body.answers
  }

  const schema = z.object({
    action: z.enum(['DRAFT', 'SUBMIT']).default('SUBMIT'),
    submissionMode: z.enum(['HANDWRITTEN', 'SYSTEM']).default('HANDWRITTEN'),
    responseText: z.string().trim().max(5000).optional().default(''),
  })
  const parsed = schema.safeParse({
    action: req.body.action,
    submissionMode: req.body.submissionMode,
    responseText: req.body.responseText,
  })
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid submission' })
    return
  }

  const { action, submissionMode, responseText } = parsed.data
  if (hw.submissionMode !== 'BOTH' && hw.submissionMode !== submissionMode) {
    res.status(400).json({ ok: false, error: `This assignment only accepts ${hw.submissionMode} submissions.` })
    return
  }

  const existing = await prisma.studentHomeworkSubmission.findUnique({
    where: { homeworkId_userId: { homeworkId: hw.id, userId: ctx.userId } },
  })
  if (existing && (existing.status === 'SUBMITTED' || existing.status === 'EVALUATED')) {
    res.status(400).json({ ok: false, error: 'This assignment has already been submitted.' })
    return
  }

  const uploadedFile = req.file
  const finalAttachmentPath = uploadedFile?.path ?? existing?.attachmentPath ?? null
  const finalAttachmentName = uploadedFile?.originalname ?? existing?.attachmentName ?? null
  const finalAttachmentMime = uploadedFile?.mimetype ?? existing?.attachmentMime ?? null
  const finalAttachmentSize = uploadedFile?.size ?? existing?.attachmentSize ?? null

  if (action === 'SUBMIT') {
    if (submissionMode === 'HANDWRITTEN' && !finalAttachmentPath) {
      res.status(400).json({ ok: false, error: 'Please upload a scanned assignment file (PDF, JPG, or PNG).' })
      return
    }
    if (submissionMode === 'SYSTEM') {
      if (hw.questions.length > 0) {
        const ansArr = Array.isArray(parsedAnswers) ? parsedAnswers : []
        const hasAny = ansArr.some((a) =>
          Array.isArray(a) ? a.length > 0 : typeof a === 'number' ? a >= 0 : typeof a === 'string' && a.trim().length > 0,
        )
        if (!hasAny) {
          res.status(400).json({ ok: false, error: 'Please answer at least one question before submitting.' })
          return
        }
      } else if (responseText.trim().length < 3) {
        res.status(400).json({ ok: false, error: 'Please write your assignment response before submitting.' })
        return
      }
    }
  }

  const nextStatus = action === 'DRAFT' ? 'DRAFT' : 'SUBMITTED'
  const now = new Date()
  const submission = await prisma.studentHomeworkSubmission.upsert({
    where: { homeworkId_userId: { homeworkId: hw.id, userId: ctx.userId } },
    update: {
      submissionMode,
      responseText,
      answers: parsedAnswers !== undefined ? (parsedAnswers as object) : existing?.answers ?? undefined,
      attachmentPath: finalAttachmentPath,
      attachmentName: finalAttachmentName,
      attachmentMime: finalAttachmentMime,
      attachmentSize: finalAttachmentSize,
      status: nextStatus,
      draftSavedAt: action === 'DRAFT' ? now : existing?.draftSavedAt ?? null,
      submittedAt: action === 'SUBMIT' ? now : existing?.submittedAt ?? now,
      updatedBy: ctx.userId,
    },
    create: {
      homeworkId: hw.id,
      userId: ctx.userId,
      studentId: ctx.studentId,
      submissionMode,
      responseText,
      answers: parsedAnswers !== undefined ? (parsedAnswers as object) : undefined,
      attachmentPath: finalAttachmentPath,
      attachmentName: finalAttachmentName,
      attachmentMime: finalAttachmentMime,
      attachmentSize: finalAttachmentSize,
      status: nextStatus,
      draftSavedAt: action === 'DRAFT' ? now : null,
      submittedAt: now,
      createdBy: ctx.userId,
      updatedBy: ctx.userId,
    },
  })

  const attachmentUrl = finalAttachmentPath ? `/api/student/assignments/submissions/${submission.id}/file` : null
  if (attachmentUrl && submission.attachmentUrl !== attachmentUrl) {
    await prisma.studentHomeworkSubmission.update({
      where: { id: submission.id },
      data: { attachmentUrl },
    })
    submission.attachmentUrl = attachmentUrl
  }

  await prisma.studentHomeworkHistory.create({
    data: {
      homeworkId: hw.id,
      submissionId: submission.id,
      userId: ctx.userId,
      studentId: ctx.studentId,
      action: action === 'DRAFT' ? 'DRAFT_SAVED' : 'SUBMITTED',
      status: nextStatus,
      actorUserId: ctx.userId,
      actorRole: 'STUDENT',
      note:
        action === 'DRAFT'
          ? `Saved ${submissionMode.toLowerCase()} draft`
          : `Submitted ${submissionMode.toLowerCase()} assignment${finalAttachmentName ? ` (${finalAttachmentName})` : ''}`,
    },
  })

  res.status(201).json({
    ok: true,
    submission: { ...submission, attachmentPath: undefined },
  })
})

studentRouter.get('/assignments/submissions/:submissionId/file', async (req, res) => {
  const submission = await prisma.studentHomeworkSubmission.findUnique({
    where: { id: String(req.params.submissionId) },
  })
  if (!submission || !submission.attachmentPath) {
    res.status(404).json({ ok: false, error: 'Attachment not found' })
    return
  }
  const auth = req.auth!
  const isOwner = submission.userId === auth.userId
  const isStaff =
    auth.roleCodes.includes('SUPER_ADMIN') ||
    auth.permissions.has('enrolment:view') ||
    auth.permissions.has('assessments:manage') ||
    auth.permissions.has('assessments:view')
  if (!isOwner && !isStaff) {
    res.status(403).json({ ok: false, error: 'Access denied' })
    return
  }
  if (!existsSync(submission.attachmentPath)) {
    res.status(404).json({ ok: false, error: 'Stored file not found on server' })
    return
  }
  res.setHeader('Content-Type', submission.attachmentMime || 'application/octet-stream')
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${(submission.attachmentName || 'assignment').replace(/"/g, '')}"`,
  )
  res.sendFile(path.resolve(submission.attachmentPath))
})

studentRouter.get('/progress', async (req, res) => {
  const ctx = await resolveStudentContext(req)
  const scope = buildStudentContentScope(ctx)

  const subjectsWhere =
    ctx.subjectIds.length > 0
      ? { id: { in: ctx.subjectIds }, status: 'ACTIVE' as const }
      : ctx.gradeId
        ? { status: 'ACTIVE' as const, classMappings: { some: { gradeId: ctx.gradeId } } }
        : { status: 'ACTIVE' as const }

  const [subjects, quizzes, homeworks, materials] = await Promise.all([
    prisma.subject.findMany({
      where: subjectsWhere,
      orderBy: [{ name: 'asc' }],
      select: { id: true, code: true, name: true },
    }),
    prisma.studentQuiz.findMany({
      where: { status: 'PUBLISHED', ...scope },
      include: {
        attempts: { where: { userId: ctx.userId }, orderBy: [{ submittedAt: 'desc' }], take: 1 },
      },
    }),
    prisma.studentHomework.findMany({
      where: { status: 'PUBLISHED', ...scope },
      include: {
        submissions: { where: { userId: ctx.userId }, take: 1 },
      },
    }),
    prisma.contentItem.findMany({
      where: { ...scope, deletedAt: null, status: 'ACTIVE' },
      select: { id: true, subjectId: true },
    }),
  ])

  const bySubject = subjects.map((subj) => {
    const subjQuizzes = quizzes.filter((q) => q.subjectId === subj.id)
    const attemptedQuizzes = subjQuizzes.filter((q) => q.attempts.length > 0)
    const avgQuizPercent =
      attemptedQuizzes.length > 0
        ? Math.round(attemptedQuizzes.reduce((acc, q) => acc + (q.attempts[0]?.percentage ?? 0), 0) / attemptedQuizzes.length)
        : 0

    const subjHw = homeworks.filter((h) => h.subjectId === subj.id)
    const submittedHw = subjHw.filter((h) => h.submissions.length > 0)
    const evaluatedHw = subjHw.filter((h) => h.submissions[0]?.status === 'EVALUATED')

    const totalTasks = subjQuizzes.length + subjHw.length
    const completedTasks = attemptedQuizzes.length + submittedHw.length
    const completionPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

    return {
      subjectId: subj.id,
      subjectCode: subj.code,
      subjectName: subj.name,
      quizzesTotal: subjQuizzes.length,
      quizzesCompleted: attemptedQuizzes.length,
      avgQuizPercent,
      assignmentsTotal: subjHw.length,
      assignmentsSubmitted: submittedHw.length,
      assignmentsEvaluated: evaluatedHw.length,
      materialsCount: materials.filter((m) => m.subjectId === subj.id).length,
      completionPercent,
    }
  })

  const totalQuizzes = quizzes.length
  const completedQuizzes = quizzes.filter((q) => q.attempts.length > 0).length
  const totalAssignments = homeworks.length
  const submittedAssignments = homeworks.filter((h) => h.submissions.length > 0).length
  const overallAvgQuiz =
    completedQuizzes > 0
      ? Math.round(
        quizzes
          .filter((q) => q.attempts.length > 0)
          .reduce((acc, q) => acc + (q.attempts[0]?.percentage ?? 0), 0) / completedQuizzes,
      )
      : 0

  res.json({
    ok: true,
    summary: {
      totalQuizzes,
      completedQuizzes,
      overallAvgQuiz,
      totalAssignments,
      submittedAssignments,
      totalMaterials: materials.length,
    },
    subjects: bySubject,
  })
})

// ============================================================================
// ADMIN / STUDY CENTRE QUIZZES & ASSIGNMENTS MANAGEMENT
// ============================================================================

studentRouter.get('/manage/quizzes', requirePermission('enrolment:view'), async (req, res) => {
  const centreScope = await getCentreOfferedScope(req)
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  const gradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId : ''
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : ''
  const status = typeof req.query.status === 'string' ? req.query.status : ''
  const page = Math.max(1, Number(req.query.page) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10))

  const where = {
    ...(gradeId ? { gradeId } : {}),
    ...(subjectId ? { subjectId } : {}),
    ...(status ? { status } : {}),
    ...(centreScope.isCentreScoped
      ? {
        ...(centreScope.offeredGradeIds.length > 0 ? { gradeId: { in: centreScope.offeredGradeIds } } : {}),
        ...(centreScope.offeredSubjectIds.length > 0 ? { subjectId: { in: centreScope.offeredSubjectIds } } : {}),
      }
      : {}),
    ...(q
      ? {
        OR: [
          { title: { contains: q, mode: 'insensitive' as const } },
          { code: { contains: q, mode: 'insensitive' as const } },
        ],
      }
      : {}),
  }

  const [total, items] = await Promise.all([
    prisma.studentQuiz.count({ where }),
    prisma.studentQuiz.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        grade: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        chapter: { select: { id: true, title: true } },
        topic: { select: { id: true, title: true } },
        questions: { orderBy: [{ displayOrder: 'asc' }] },
        _count: { select: { attempts: true } },
      },
    }),
  ])

  res.json({ ok: true, items, total, page, pageSize })
})

studentRouter.post('/manage/quizzes', requirePermission('enrolment:create'), async (req, res) => {
  const inlineQuestionSchema = z.object({
    questionType: z.enum(['SINGLE_CHOICE', 'MULTI_CHOICE', 'TEXT']).default('SINGLE_CHOICE'),
    prompt: z.string().trim().min(3).max(500),
    options: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
    correctIndex: z.number().int().min(0).max(5).default(0),
    correctIndices: z.array(z.number().int().min(0).max(5)).default([]),
    expectedAnswer: z.string().trim().max(400).optional().nullable(),
    marks: z.number().int().min(1).max(20).default(1),
    explanation: z.string().trim().max(400).optional(),
  })
  const schema = z
    .object({
      title: z.string().trim().min(3).max(160),
      description: z.string().trim().max(500).optional(),
      gradeId: z.string().min(1),
      subjectId: z.string().min(1),
      chapterId: z.string().optional().nullable(),
      topicId: z.string().optional().nullable(),
      durationMins: z.number().int().min(1).max(180).default(15),
      passingPercent: z.number().int().min(1).max(100).default(50),
      dueDate: z.string().optional().nullable(),
      status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
      uniformMarks: z.number().int().min(1).max(20).optional().nullable(),
      autoSelect: z
        .object({
          enabled: z.boolean(),
          count: z.number().int().min(1).max(100),
          questionBankId: z.string().optional().nullable(),
          subjectId: z.string().optional().nullable(),
          chapterId: z.string().optional().nullable(),
          topicId: z.string().optional().nullable(),
          difficulty: z.string().optional().nullable(),
        })
        .optional(),
      selectedBankQuestions: z
        .array(
          z.object({
            questionId: z.string().min(1),
            marks: z.number().int().min(1).max(20).optional(),
          }),
        )
        .default([]),
      questionIds: z.array(z.string().min(1)).default([]),
      questions: z.array(inlineQuestionSchema).default([]),
      saveToBankId: z.string().optional().nullable(),
    })
    .refine(
      (d) =>
        Boolean(d.autoSelect?.enabled) ||
        d.selectedBankQuestions.length + d.questionIds.length + d.questions.length >= 1,
      {
        message: 'Add at least 1 question (Auto-select, Question Bank, or inline)',
      },
    )
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid quiz payload' })
    return
  }

  const bankQuestionsData: Array<{
    sourceQuestionId: string | null
    questionType: string
    prompt: string
    options: string[]
    correctIndex: number
    correctIndices: number[] | null
    expectedAnswer: string | null
    marks: number
    explanation: string | null
  }> = []

  const mapBankQuestion = (q: any, overrideMarks?: number) => {
    const ver = q?.versions?.[0]
    if (!q || !ver) return null
    const qType = ver.questionType || 'SINGLE_CHOICE'
    const opts = ver.options.map((o: any) => o.label)
    if (qType !== 'TEXT' && opts.length < 2) return null
    const correctIdx = Math.max(
      0,
      ver.options.findIndex((o: any) => o.isCorrect),
    )
    const multiIdxs = Array.isArray(ver.correctIndices)
      ? (ver.correctIndices as number[])
      : ver.options.reduce((acc: number[], o: any, idx: number) => (o.isCorrect ? [...acc, idx] : acc), [])
    return {
      sourceQuestionId: q.id,
      questionType: qType,
      prompt: ver.stem,
      options: opts,
      correctIndex: correctIdx,
      correctIndices: qType === 'MULTI_CHOICE' ? multiIdxs : null,
      expectedAnswer: qType === 'TEXT' ? ver.expectedAnswer || null : null,
      marks: overrideMarks ?? parsed.data.uniformMarks ?? ver.marks ?? 1,
      explanation: ver.explanation || null,
    }
  }

  if (parsed.data.autoSelect?.enabled) {
    const a = parsed.data.autoSelect
    const subFilter = a.subjectId || parsed.data.subjectId
    const pool = await prisma.question.findMany({
      where: {
        status: 'ACTIVE',
        ...(a.questionBankId ? { questionBankId: a.questionBankId } : {}),
        ...(subFilter ? { OR: [{ subjectId: subFilter }, { bank: { subjectId: subFilter } }] } : {}),
        ...(a.chapterId ? { chapterId: a.chapterId } : {}),
        ...(a.topicId ? { topicId: a.topicId } : {}),
        ...(a.difficulty ? { versions: { some: { difficulty: a.difficulty } } } : {}),
      },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: { options: true },
        },
      },
    })
    // Fisher-Yates shuffle to pick N random questions
    const shuffled = [...pool]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
        ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    for (const q of shuffled.slice(0, a.count)) {
      const mapped = mapBankQuestion(q)
      if (mapped) bankQuestionsData.push(mapped)
    }
    if (bankQuestionsData.length === 0) {
      res.status(400).json({ ok: false, error: 'No matching questions found in Question Bank for Auto-select' })
      return
    }
  } else {
    const manualList =
      parsed.data.selectedBankQuestions.length > 0
        ? parsed.data.selectedBankQuestions
        : parsed.data.questionIds.map((questionId) => ({ questionId, marks: undefined }))

    if (manualList.length > 0) {
      const ids = manualList.map((x) => x.questionId)
      const bankQuestions = await prisma.question.findMany({
        where: { id: { in: ids }, status: 'ACTIVE' },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
            include: { options: true },
          },
        },
      })
      const byId = new Map(bankQuestions.map((q) => [q.id, q]))
      for (const entry of manualList) {
        const mapped = mapBankQuestion(byId.get(entry.questionId), entry.marks)
        if (mapped) bankQuestionsData.push(mapped)
      }
    }
  }

  if (parsed.data.saveToBankId && parsed.data.questions.length > 0) {
    const bank = await prisma.questionBank.findFirst({
      where: { id: parsed.data.saveToBankId, status: 'ACTIVE' },
      select: { id: true },
    })
    if (bank) {
      for (const q of parsed.data.questions) {
        const isMulti = q.questionType === 'MULTI_CHOICE'
        const isText = q.questionType === 'TEXT'
        await prisma.question.create({
          data: {
            questionBankId: bank.id,
            questionType: q.questionType,
            gradeId: parsed.data.gradeId,
            subjectId: parsed.data.subjectId,
            chapterId: parsed.data.chapterId || null,
            topicId: parsed.data.topicId || null,
            createdBy: req.auth!.userId,
            updatedBy: req.auth!.userId,
            versions: {
              create: {
                versionNumber: 1,
                questionType: q.questionType,
                stem: q.prompt,
                difficulty: 'MEDIUM',
                marks: parsed.data.uniformMarks ?? q.marks,
                correctIndices: isMulti ? q.correctIndices : undefined,
                expectedAnswer: isText ? q.expectedAnswer || null : null,
                explanation: q.explanation || null,
                createdBy: req.auth!.userId,
                updatedBy: req.auth!.userId,
                options: isText
                  ? undefined
                  : {
                    create: q.options.map((label, idx) => ({
                      label,
                      isCorrect: isMulti ? q.correctIndices.includes(idx) : idx === q.correctIndex,
                      createdBy: req.auth!.userId,
                      updatedBy: req.auth!.userId,
                    })),
                  },
              },
            },
          },
        })
      }
    }
  }

  const allQuestions = [
    ...bankQuestionsData,
    ...parsed.data.questions.map((q) => ({
      sourceQuestionId: null,
      questionType: q.questionType,
      prompt: q.prompt,
      options: q.questionType === 'TEXT' ? [] : q.options,
      correctIndex: q.correctIndex,
      correctIndices: q.questionType === 'MULTI_CHOICE' ? q.correctIndices : null,
      expectedAnswer: q.questionType === 'TEXT' ? q.expectedAnswer || null : null,
      marks: parsed.data.uniformMarks ?? q.marks,
      explanation: q.explanation || null,
    })),
  ]

  if (allQuestions.length === 0) {
    res.status(400).json({ ok: false, error: 'No valid questions provided' })
    return
  }

  const centreScope = await getCentreOfferedScope(req)
  const code = `QZ-${Date.now().toString(36).toUpperCase()}`
  const created = await prisma.studentQuiz.create({
    data: {
      code,
      title: parsed.data.title,
      description: parsed.data.description || null,
      gradeId: parsed.data.gradeId,
      subjectId: parsed.data.subjectId,
      chapterId: parsed.data.chapterId || null,
      topicId: parsed.data.topicId || null,
      schoolId: centreScope.isCentreScoped ? centreScope.schoolId : null,
      durationMins: parsed.data.durationMins,
      passingPercent: parsed.data.passingPercent,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      status: parsed.data.status,
      createdBy: req.auth!.userId,
      updatedBy: req.auth!.userId,
      questions: {
        create: allQuestions.map((q, idx) => ({
          sourceQuestionId: q.sourceQuestionId,
          questionType: q.questionType,
          displayOrder: idx + 1,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          correctIndices: q.correctIndices ?? undefined,
          expectedAnswer: q.expectedAnswer,
          marks: q.marks,
          explanation: q.explanation,
          createdBy: req.auth!.userId,
          updatedBy: req.auth!.userId,
        })),
      },
    },
    include: {
      grade: { select: { id: true, name: true, code: true } },
      subject: { select: { id: true, name: true, code: true } },
      topic: { select: { id: true, title: true } },
      questions: true,
    },
  })

  await recordAuditEvent({
    req,
    action: 'CREATE_QUIZ',
    module: 'student-assessments',
    recordId: created.id,
    updatedValue: { title: created.title, code: created.code, questionsCount: created.questions.length },
  })

  res.status(201).json({ ok: true, item: created })
})

studentRouter.delete('/manage/quizzes/:id', requirePermission('enrolment:delete'), async (req, res) => {
  const id = String(req.params.id)
  await prisma.studentQuiz.delete({ where: { id } })
  await recordAuditEvent({
    req,
    action: 'DELETE_QUIZ',
    module: 'student-assessments',
    recordId: id,
  })
  res.json({ ok: true })
})

// ============================================================================
// QUESTION BANK & REUSABLE QUESTIONS MANAGEMENT
// ============================================================================

studentRouter.get('/manage/question-banks', requirePermission('enrolment:view'), async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  const gradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId : ''
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : ''

  const items = await prisma.questionBank.findMany({
    where: {
      status: 'ACTIVE',
      ...(gradeId ? { gradeId } : {}),
      ...(subjectId ? { subjectId } : {}),
      ...(q
        ? {
          OR: [
            { title: { contains: q, mode: 'insensitive' as const } },
            { code: { contains: q, mode: 'insensitive' as const } },
          ],
        }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }],
    include: {
      grade: { select: { id: true, name: true, code: true } },
      subject: { select: { id: true, name: true, code: true } },
      _count: { select: { questions: { where: { status: 'ACTIVE' } } } },
    },
  })

  res.json({ ok: true, items, total: items.length })
})

studentRouter.post('/manage/question-banks', requirePermission('enrolment:create'), async (req, res) => {
  const schema = z.object({
    title: z.string().trim().min(2).max(140),
    description: z.string().trim().max(400).optional(),
    gradeId: z.string().optional().nullable(),
    subjectId: z.string().min(1, 'Subject is required for a Question Bank'),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid question bank payload' })
    return
  }

  const code = `QB-${Date.now().toString(36).toUpperCase()}`
  const created = await prisma.questionBank.create({
    data: {
      code,
      title: parsed.data.title,
      description: parsed.data.description || null,
      gradeId: parsed.data.gradeId || null,
      subjectId: parsed.data.subjectId || null,
      createdBy: req.auth!.userId,
      updatedBy: req.auth!.userId,
    },
    include: {
      grade: { select: { id: true, name: true, code: true } },
      subject: { select: { id: true, name: true, code: true } },
      _count: { select: { questions: { where: { status: 'ACTIVE' } } } },
    },
  })

  await recordAuditEvent({
    req,
    action: 'CREATE_QUESTION_BANK',
    module: 'student-assessments',
    recordId: created.id,
    updatedValue: { title: created.title, code: created.code },
  })

  res.status(201).json({ ok: true, item: created })
})

studentRouter.delete('/manage/question-banks/:id', requirePermission('enrolment:delete'), async (req, res) => {
  const id = String(req.params.id)
  await prisma.questionBank.update({
    where: { id },
    data: { status: 'ARCHIVED', updatedBy: req.auth!.userId },
  })
  await recordAuditEvent({
    req,
    action: 'ARCHIVE_QUESTION_BANK',
    module: 'student-assessments',
    recordId: id,
  })
  res.json({ ok: true })
})

studentRouter.get('/manage/questions', requirePermission('enrolment:view'), async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  const questionBankId = typeof req.query.questionBankId === 'string' ? req.query.questionBankId : ''
  const gradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId : ''
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : ''
  const chapterId = typeof req.query.chapterId === 'string' ? req.query.chapterId : ''
  const topicId = typeof req.query.topicId === 'string' ? req.query.topicId : ''
  const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : ''
  const page = Math.max(1, Number(req.query.page) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10))

  const where = {
    status: 'ACTIVE' as const,
    ...(questionBankId ? { questionBankId } : {}),
    ...(gradeId ? { gradeId } : {}),
    ...(subjectId ? { OR: [{ subjectId }, { bank: { subjectId } }] } : {}),
    ...(chapterId ? { chapterId } : {}),
    ...(topicId ? { topicId } : {}),
    ...(q || difficulty
      ? {
        versions: {
          some: {
            ...(difficulty ? { difficulty } : {}),
            ...(q ? { stem: { contains: q, mode: 'insensitive' as const } } : {}),
          },
        },
      }
      : {}),
  }

  const [total, rawItems] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        bank: {
          select: {
            id: true,
            code: true,
            title: true,
            subjectId: true,
            subject: { select: { id: true, name: true, code: true } },
          },
        },
        grade: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        chapter: { select: { id: true, title: true } },
        topic: { select: { id: true, title: true } },
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: { options: true },
        },
      },
    }),
  ])

  const items = rawItems.map((item) => {
    const ver = item.versions[0]
    const options = ver?.options.map((o) => o.label) ?? []
    const correctIndex = ver ? Math.max(0, ver.options.findIndex((o) => o.isCorrect)) : 0
    return {
      id: item.id,
      questionBankId: item.questionBankId,
      bank: item.bank,
      gradeId: item.gradeId,
      grade: item.grade,
      subjectId: item.subjectId,
      subject: item.subject,
      chapterId: item.chapterId,
      chapter: item.chapter,
      topicId: item.topicId,
      topic: item.topic,
      questionType: ver?.questionType ?? item.questionType ?? 'SINGLE_CHOICE',
      stem: ver?.stem ?? '',
      difficulty: ver?.difficulty ?? 'MEDIUM',
      marks: ver?.marks ?? 1,
      hint: ver?.hint ?? '',
      explanation: ver?.explanation ?? '',
      options,
      correctIndex,
      correctIndices: Array.isArray(ver?.correctIndices) ? (ver.correctIndices as number[]) : [correctIndex],
      expectedAnswer: ver?.expectedAnswer ?? '',
      versionNumber: ver?.versionNumber ?? 1,
      createdAt: item.createdAt,
    }
  })

  res.json({ ok: true, items, total, page, pageSize })
})

studentRouter.post('/manage/questions', requirePermission('enrolment:create'), async (req, res) => {
  const schema = z.object({
    questionBankId: z.string().optional().nullable(),
    gradeId: z.string().optional().nullable(),
    subjectId: z.string().optional().nullable(),
    chapterId: z.string().optional().nullable(),
    topicId: z.string().optional().nullable(),
    questionType: z.enum(['SINGLE_CHOICE', 'MULTI_CHOICE', 'TEXT', 'MCQ', 'SHORT_ANSWER', 'DIAGNOSTIC']).default('SINGLE_CHOICE'),
    stem: z.string().trim().min(3).max(500),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
    marks: z.number().int().min(1).max(20).default(1),
    hint: z.string().trim().max(400).optional(),
    explanation: z.string().trim().max(400).optional(),
    options: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
    correctIndex: z.number().int().min(0).max(5).default(0),
    correctIndices: z.array(z.number().int().min(0).max(5)).default([]),
    expectedAnswer: z.string().trim().max(400).optional().nullable(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid question payload' })
    return
  }

  let resolvedBankId = parsed.data.questionBankId || ''
  let parentBank: { subjectId: string | null; gradeId: string | null } | null = null

  if (resolvedBankId) {
    parentBank = await prisma.questionBank.findUnique({
      where: { id: resolvedBankId },
      select: { subjectId: true, gradeId: true },
    })
    if (!parentBank) {
      res.status(404).json({ ok: false, error: 'Question bank not found' })
      return
    }
  } else {
    if (!parsed.data.subjectId) {
      res.status(400).json({ ok: false, error: 'Please select a Subject (or a Question Bank).' })
      return
    }
    const existingBank = await prisma.questionBank.findFirst({
      where: {
        status: 'ACTIVE',
        subjectId: parsed.data.subjectId,
        ...(parsed.data.gradeId ? { gradeId: parsed.data.gradeId } : {}),
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, subjectId: true, gradeId: true },
    })
    if (existingBank) {
      resolvedBankId = existingBank.id
      parentBank = { subjectId: existingBank.subjectId, gradeId: existingBank.gradeId }
    } else {
      const [subj, gr] = await Promise.all([
        prisma.subject.findUnique({ where: { id: parsed.data.subjectId }, select: { name: true, code: true } }),
        parsed.data.gradeId
          ? prisma.grade.findUnique({ where: { id: parsed.data.gradeId }, select: { name: true } })
          : Promise.resolve(null),
      ])
      const bankTitle = `${gr?.name ? `${gr.name} — ` : ''}${subj?.name ?? 'Subject'} Question Bank`
      const codeSuffix = `${Date.now().toString(36).slice(-5).toUpperCase()}`
      const autoBank = await prisma.questionBank.create({
        data: {
          code: `QB-${(subj?.code ?? 'GEN').replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase()}-${codeSuffix}`,
          title: bankTitle,
          description: 'Auto-created default question bank for this subject.',
          gradeId: parsed.data.gradeId || null,
          subjectId: parsed.data.subjectId,
          status: 'ACTIVE',
          createdBy: req.auth!.userId,
          updatedBy: req.auth!.userId,
        },
        select: { id: true, subjectId: true, gradeId: true },
      })
      resolvedBankId = autoBank.id
      parentBank = { subjectId: autoBank.subjectId, gradeId: autoBank.gradeId }
    }
  }

  const normType =
    parsed.data.questionType === 'MCQ'
      ? 'SINGLE_CHOICE'
      : parsed.data.questionType === 'SHORT_ANSWER'
        ? 'TEXT'
        : parsed.data.questionType
  const isText = normType === 'TEXT'
  const isMulti = normType === 'MULTI_CHOICE'

  const created = await prisma.question.create({
    data: {
      questionBankId: resolvedBankId,
      questionType: normType,
      gradeId: parsed.data.gradeId || parentBank.gradeId || null,
      subjectId: parsed.data.subjectId || parentBank.subjectId || null,
      chapterId: parsed.data.chapterId || null,
      topicId: parsed.data.topicId || null,
      createdBy: req.auth!.userId,
      updatedBy: req.auth!.userId,
      versions: {
        create: {
          versionNumber: 1,
          questionType: normType,
          stem: parsed.data.stem,
          difficulty: parsed.data.difficulty,
          marks: parsed.data.marks,
          correctIndices: isMulti ? parsed.data.correctIndices : undefined,
          expectedAnswer: isText ? parsed.data.expectedAnswer || null : null,
          hint: parsed.data.hint || null,
          explanation: parsed.data.explanation || null,
          createdBy: req.auth!.userId,
          updatedBy: req.auth!.userId,
          options: isText
            ? undefined
            : {
              create: parsed.data.options.map((label, idx) => ({
                label,
                isCorrect: isMulti ? parsed.data.correctIndices.includes(idx) : idx === parsed.data.correctIndex,
                createdBy: req.auth!.userId,
                updatedBy: req.auth!.userId,
              })),
            },
        },
      },
    },
    include: {
      bank: { select: { id: true, code: true, title: true } },
      grade: { select: { id: true, name: true, code: true } },
      subject: { select: { id: true, name: true, code: true } },
      chapter: { select: { id: true, title: true } },
      topic: { select: { id: true, title: true } },
      versions: { orderBy: { versionNumber: 'desc' }, take: 1, include: { options: true } },
    },
  })

  await recordAuditEvent({
    req,
    action: 'CREATE_QUESTION',
    module: 'student-assessments',
    recordId: created.id,
    updatedValue: { questionBankId: created.questionBankId, stem: parsed.data.stem },
  })

  res.status(201).json({ ok: true, item: created })
})

studentRouter.patch('/manage/questions/:id', requirePermission('enrolment:edit'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    questionBankId: z.string().min(1).optional(),
    gradeId: z.string().optional().nullable(),
    subjectId: z.string().optional().nullable(),
    chapterId: z.string().optional().nullable(),
    topicId: z.string().optional().nullable(),
    questionType: z.enum(['SINGLE_CHOICE', 'MULTI_CHOICE', 'TEXT']).default('SINGLE_CHOICE'),
    stem: z.string().trim().min(3).max(500),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
    marks: z.number().int().min(1).max(20).default(1),
    hint: z.string().trim().max(400).optional(),
    explanation: z.string().trim().max(400).optional(),
    options: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
    correctIndex: z.number().int().min(0).max(5).default(0),
    correctIndices: z.array(z.number().int().min(0).max(5)).default([]),
    expectedAnswer: z.string().trim().max(400).optional().nullable(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid question payload' })
    return
  }

  const existing = await prisma.question.findUnique({
    where: { id },
    include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
  })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Question not found' })
    return
  }

  const nextVer = (existing.versions[0]?.versionNumber ?? 0) + 1
  const isText = parsed.data.questionType === 'TEXT'
  const isMulti = parsed.data.questionType === 'MULTI_CHOICE'

  const updated = await prisma.question.update({
    where: { id },
    data: {
      ...(parsed.data.questionBankId ? { questionBankId: parsed.data.questionBankId } : {}),
      questionType: parsed.data.questionType,
      gradeId: parsed.data.gradeId !== undefined ? parsed.data.gradeId || null : existing.gradeId,
      subjectId: parsed.data.subjectId !== undefined ? parsed.data.subjectId || null : existing.subjectId,
      chapterId: parsed.data.chapterId !== undefined ? parsed.data.chapterId || null : existing.chapterId,
      topicId: parsed.data.topicId !== undefined ? parsed.data.topicId || null : existing.topicId,
      updatedBy: req.auth!.userId,
      versions: {
        create: {
          versionNumber: nextVer,
          questionType: parsed.data.questionType,
          stem: parsed.data.stem,
          difficulty: parsed.data.difficulty,
          marks: parsed.data.marks,
          correctIndices: isMulti ? parsed.data.correctIndices : undefined,
          expectedAnswer: isText ? parsed.data.expectedAnswer || null : null,
          hint: parsed.data.hint || null,
          explanation: parsed.data.explanation || null,
          createdBy: req.auth!.userId,
          updatedBy: req.auth!.userId,
          options: isText
            ? undefined
            : {
              create: parsed.data.options.map((label, idx) => ({
                label,
                isCorrect: isMulti ? parsed.data.correctIndices.includes(idx) : idx === parsed.data.correctIndex,
                createdBy: req.auth!.userId,
                updatedBy: req.auth!.userId,
              })),
            },
        },
      },
    },
    include: {
      bank: { select: { id: true, code: true, title: true } },
      grade: { select: { id: true, name: true, code: true } },
      subject: { select: { id: true, name: true, code: true } },
      chapter: { select: { id: true, title: true } },
      topic: { select: { id: true, title: true } },
      versions: { orderBy: { versionNumber: 'desc' }, take: 1, include: { options: true } },
    },
  })

  await recordAuditEvent({
    req,
    action: 'UPDATE_QUESTION',
    module: 'student-assessments',
    recordId: id,
    updatedValue: { versionNumber: nextVer, stem: parsed.data.stem },
  })

  res.json({ ok: true, item: updated })
})

studentRouter.delete('/manage/questions/:id', requirePermission('enrolment:delete'), async (req, res) => {
  const id = String(req.params.id)
  await prisma.question.update({
    where: { id },
    data: { status: 'ARCHIVED', updatedBy: req.auth!.userId },
  })
  await recordAuditEvent({
    req,
    action: 'ARCHIVE_QUESTION',
    module: 'student-assessments',
    recordId: id,
  })
  res.json({ ok: true })
})

studentRouter.get(
  '/manage/centres',
  requireAnyPermission('enrolment:view', 'assessments:manage', 'assessments:view'),
  async (req, res) => {
    const centreScope = await getCentreOfferedScope(req)
    const items = await prisma.school.findMany({
      where: {
        status: 'ACTIVE',
        ...(centreScope.isCentreScoped && centreScope.schoolId ? { id: centreScope.schoolId } : {}),
      },
      orderBy: [{ name: 'asc' }],
      select: { id: true, name: true, udiseCode: true },
      take: 500,
    })
    res.json({
      ok: true,
      items,
      isCentreScoped: centreScope.isCentreScoped,
      mySchoolId: centreScope.schoolId,
    })
  },
)

studentRouter.get(
  '/manage/assignments',
  requireAnyPermission('enrolment:view', 'assessments:manage', 'assessments:view'),
  async (req, res) => {
    const centreScope = await getCentreOfferedScope(req)
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const gradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId : ''
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : ''
    const schoolId = typeof req.query.schoolId === 'string' ? req.query.schoolId : ''
    const submissionMode = typeof req.query.submissionMode === 'string' ? req.query.submissionMode : ''
    const status = typeof req.query.status === 'string' ? req.query.status : ''
    const page = Math.max(1, Number(req.query.page) || 1)
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10))

    const where = {
      ...(gradeId ? { gradeId } : {}),
      ...(subjectId ? { subjectId } : {}),
      ...(schoolId === 'STATEWIDE' ? { schoolId: null } : schoolId ? { schoolId } : {}),
      ...(submissionMode ? { submissionMode } : {}),
      ...(status ? { status } : {}),
      ...(centreScope.isCentreScoped
        ? {
          ...(centreScope.offeredGradeIds.length > 0 ? { gradeId: { in: centreScope.offeredGradeIds } } : {}),
          ...(centreScope.offeredSubjectIds.length > 0 ? { subjectId: { in: centreScope.offeredSubjectIds } } : {}),
          ...(centreScope.schoolId ? { OR: [{ schoolId: null }, { schoolId: centreScope.schoolId }] } : {}),
        }
        : {}),
      ...(q
        ? {
          OR: [
            { title: { contains: q, mode: 'insensitive' as const } },
            { code: { contains: q, mode: 'insensitive' as const } },
          ],
        }
        : {}),
    }

    const [total, items] = await Promise.all([
      prisma.studentHomework.count({ where }),
      prisma.studentHomework.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          grade: { select: { id: true, name: true, code: true } },
          subject: { select: { id: true, name: true, code: true } },
          chapter: { select: { id: true, title: true } },
          school: { select: { id: true, name: true, udiseCode: true } },
          questions: { orderBy: [{ displayOrder: 'asc' }] },
          _count: { select: { submissions: true } },
        },
      }),
    ])

    res.json({ ok: true, items, total, page, pageSize })
  })

studentRouter.get('/assignments/:id/file', async (req, res) => {
  const hw = await prisma.studentHomework.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, attachmentPath: true, attachmentMime: true, attachmentName: true },
  })
  if (!hw || !hw.attachmentPath) {
    res.status(404).json({ ok: false, error: 'Assignment file not found' })
    return
  }
  const absPath = path.resolve(hw.attachmentPath)
  if (!absPath.startsWith(assignmentUploadDir)) {
    res.status(403).json({ ok: false, error: 'Access denied' })
    return
  }
  res.setHeader('Content-Type', hw.attachmentMime || 'application/octet-stream')
  res.setHeader('Content-Disposition', `inline; filename="${(hw.attachmentName || 'assignment').replace(/"/g, '')}"`)
  res.sendFile(absPath)
})

studentRouter.post(
  '/manage/assignments',
  requireAnyPermission('enrolment:create', 'assessments:create', 'assessments:manage'),
  handleAssignmentUpload,
  async (req, res) => {
    const questionSchema = z.object({
      questionType: z.enum(['SINGLE_CHOICE', 'MULTI_CHOICE', 'TEXT']).default('TEXT'),
      prompt: z.string().trim().min(3).max(500),
      options: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
      correctIndex: z.number().int().min(0).max(5).default(0),
      correctIndices: z.array(z.number().int().min(0).max(5)).default([]),
      expectedAnswer: z.string().trim().max(400).optional().nullable(),
      marks: z.coerce.number().int().min(1).max(20).default(1),
    })

    let rawQuestions: unknown = req.body.questions
    if (typeof rawQuestions === 'string' && rawQuestions.trim()) {
      try {
        rawQuestions = JSON.parse(rawQuestions)
      } catch {
        res.status(400).json({ ok: false, error: 'Invalid questions JSON' })
        return
      }
    } else if (!Array.isArray(rawQuestions)) {
      rawQuestions = []
    }

    const schema = z.object({
      title: z.string().trim().min(3).max(160),
      description: z.string().trim().max(1000).optional(),
      instructions: z.string().trim().max(1500).optional(),
      submissionMode: z.enum(['HANDWRITTEN', 'SYSTEM', 'BOTH']).default('BOTH'),
      creationMode: z.enum(['MANUAL', 'UPLOAD']).default('MANUAL'),
      gradeId: z.string().min(1),
      subjectId: z.string().min(1),
      chapterId: z.string().optional().nullable(),
      schoolId: z.string().optional().nullable(),
      maxMarks: z.coerce.number().int().min(1).max(500).default(10),
      dueDate: z.string().optional().nullable(),
      status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
      questions: z.array(questionSchema).default([]),
    })
    const parsed = schema.safeParse({
      ...req.body,
      questions: rawQuestions,
    })
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid assignment payload' })
      return
    }

    const uploadedFile = req.file
    if (parsed.data.creationMode === 'UPLOAD' && !uploadedFile) {
      res.status(400).json({ ok: false, error: 'Please upload an assignment file (PDF, JPG, or PNG).' })
      return
    }

    const computedMaxMarks =
      parsed.data.creationMode === 'MANUAL' && parsed.data.questions.length > 0
        ? parsed.data.questions.reduce((sum, q) => sum + (q.marks || 1), 0)
        : parsed.data.maxMarks

    const centreScope = await getCentreOfferedScope(req)
    const code = `HW-${Date.now().toString(36).toUpperCase()}`
    const created = await prisma.studentHomework.create({
      data: {
        code,
        title: parsed.data.title,
        description: parsed.data.description || null,
        instructions: parsed.data.instructions || null,
        submissionMode: parsed.data.submissionMode,
        creationMode: parsed.data.creationMode,
        attachmentPath: uploadedFile?.path ?? null,
        attachmentName: uploadedFile?.originalname ?? null,
        attachmentMime: uploadedFile?.mimetype ?? null,
        attachmentSize: uploadedFile?.size ?? null,
        gradeId: parsed.data.gradeId,
        subjectId: parsed.data.subjectId,
        chapterId: parsed.data.chapterId || null,
        schoolId: centreScope.isCentreScoped ? centreScope.schoolId : parsed.data.schoolId || null,
        maxMarks: computedMaxMarks,
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
        status: parsed.data.status,
        createdBy: req.auth!.userId,
        updatedBy: req.auth!.userId,
        questions:
          parsed.data.questions.length > 0
            ? {
              create: parsed.data.questions.map((q, idx) => ({
                questionType: q.questionType,
                displayOrder: idx + 1,
                prompt: q.prompt,
                options: q.questionType === 'TEXT' ? [] : q.options,
                correctIndex: q.correctIndex,
                correctIndices: q.questionType === 'MULTI_CHOICE' ? q.correctIndices : undefined,
                expectedAnswer: q.questionType === 'TEXT' ? q.expectedAnswer || null : null,
                marks: q.marks,
                createdBy: req.auth!.userId,
                updatedBy: req.auth!.userId,
              })),
            }
            : undefined,
      },
      include: {
        grade: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        school: { select: { id: true, name: true, udiseCode: true } },
        questions: true,
      },
    })

    await recordAuditEvent({
      req,
      action: 'CREATE_ASSIGNMENT',
      module: 'student-assessments',
      recordId: created.id,
      updatedValue: { title: created.title, code: created.code },
    })

    res.status(201).json({ ok: true, item: created })
  })

studentRouter.delete('/manage/assignments/:id', requirePermission('enrolment:delete'), async (req, res) => {
  const id = String(req.params.id)
  await prisma.studentHomework.delete({ where: { id } })
  await recordAuditEvent({
    req,
    action: 'DELETE_ASSIGNMENT',
    module: 'student-assessments',
    recordId: id,
  })
  res.json({ ok: true })
})

studentRouter.get(
  '/manage/assignments/:id/submissions',
  requireAnyPermission('enrolment:view', 'assessments:manage', 'assessments:view'),
  async (req, res) => {
    const homeworkId = String(req.params.id)
    const hw = await prisma.studentHomework.findUnique({
      where: { id: homeworkId },
      include: {
        grade: { select: { name: true } },
        subject: { select: { name: true, code: true } },
        school: { select: { id: true, name: true, udiseCode: true } },
        questions: { orderBy: [{ displayOrder: 'asc' }] },
      },
    })
    const submissions = await prisma.studentHomeworkSubmission.findMany({
      where: { homeworkId },
      orderBy: [{ submittedAt: 'desc' }],
      include: {
        history: { orderBy: [{ createdAt: 'desc' }] },
      },
    })
    const userIds = submissions.map((s) => s.userId)
    const [users, profiles] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, username: true, email: true, profile: { select: { displayName: true, firstName: true, lastName: true } } },
      }),
      prisma.studentProfile.findMany({
        where: { userId: { in: userIds } },
        select: { userId: true, studentCode: true },
      }),
    ])
    const userMap = new Map(users.map((u) => [u.id, u]))
    const profileMap = new Map(profiles.map((p) => [p.userId, p]))
    res.json({
      ok: true,
      homework: hw,
      items: submissions.map((s) => {
        const u = userMap.get(s.userId)
        const sp = profileMap.get(s.userId)
        const fullName =
          u?.profile?.displayName ||
          [u?.profile?.firstName, u?.profile?.lastName].filter(Boolean).join(' ') ||
          u?.username ||
          u?.email ||
          'Student'
        return {
          ...s,
          attachmentPath: undefined,
          studentName: fullName,
          studentEmail: u?.email ?? '',
          studentUsid: sp?.studentCode ?? s.studentId ?? '—',
          studentClass: hw?.grade?.name ?? '—',
          subjectName: hw?.subject?.name ?? '—',
          studentCentre: hw?.school?.name ?? 'All Centres (Statewide)',
        }
      }),
    })
  },
)

studentRouter.post(
  '/manage/submissions/:submissionId/evaluate',
  requireAnyPermission('enrolment:edit', 'assessments:manage'),
  async (req, res) => {
    const submissionId = String(req.params.submissionId)
    const schema = z.object({
      marksAwarded: z.number().int().min(0).max(100),
      feedback: z.string().trim().max(1000).optional(),
      status: z.enum(['EVALUATED', 'REVISION_NEEDED']).default('EVALUATED'),
      annotations: z.record(z.string(), z.array(z.unknown())).nullable().optional(),
    })
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid evaluation payload' })
      return
    }

    const updated = await prisma.studentHomeworkSubmission.update({
      where: { id: submissionId },
      data: {
        marksAwarded: parsed.data.marksAwarded,
        feedback: parsed.data.feedback || null,
        status: parsed.data.status,
        ...(parsed.data.annotations !== undefined ? { annotations: parsed.data.annotations as any } : {}),
        evaluatedBy: req.auth!.userId,
        evaluatedAt: new Date(),
        updatedBy: req.auth!.userId,
      },
    })

    await prisma.studentHomeworkHistory.create({
      data: {
        homeworkId: updated.homeworkId,
        submissionId: updated.id,
        userId: updated.userId,
        studentId: updated.studentId,
        action: parsed.data.status,
        status: parsed.data.status,
        marksAwarded: parsed.data.marksAwarded,
        feedback: parsed.data.feedback || null,
        actorUserId: req.auth!.userId,
        actorRole: req.auth!.roleCodes[0] ?? 'EVALUATOR',
        note: `Marks updated to ${parsed.data.marksAwarded} (${parsed.data.status === 'REVISION_NEEDED' ? 'Revision Needed' : parsed.data.status === 'EVALUATED' ? 'Evaluated' : parsed.data.status})`,
      },
    })

    res.json({ ok: true, item: { ...updated, attachmentPath: undefined } })
  },
)
