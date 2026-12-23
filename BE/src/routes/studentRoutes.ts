import { Router, type Request } from 'express'
import { z } from 'zod'
import { getCentreOfferedScope } from '../lib/centreScope.js'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'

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
    select: { id: true, username: true, email: true },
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
  const gradeId = activeEnrolment?.gradeId ?? profile?.subjectMappings[0]?.gradeId ?? null
  const compulsoryMap = new Map<string, boolean>()
  const subjectIds: string[] = []
  for (const m of profile?.subjectMappings ?? []) {
    subjectIds.push(m.subjectId)
    compulsoryMap.set(m.subjectId, m.isCompulsory)
  }

  return {
    userId,
    studentId: profile?.id ?? null,
    fullName: profile?.cohortLabel || user?.username || user?.email || 'Student',
    studentCode: profile?.usid ?? profile?.studentCode ?? null,
    gradeId,
    gradeName: activeEnrolment?.grade?.name ?? null,
    schoolId: activeEnrolment?.schoolId ?? null,
    schoolName: activeEnrolment?.school?.name ?? null,
    schoolCode: activeEnrolment?.school?.udiseCode ?? null,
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
        mimeType: true,
        fileSize: true,
        createdAt: true,
        contentType: { select: { id: true, name: true } },
      },
    }),
  ])

  const groupedSubjects = subjects.map((subj) => ({
    id: subj.id,
    code: subj.code,
    name: subj.name,
    category: subj.category,
    isCompulsory: ctx.compulsoryMap.get(subj.id) ?? false,
    chapters: chapters.filter((c) => c.subjectId === subj.id),
    learningOutcomes: outcomes.filter((lo) => lo.subjectId === subj.id),
    materials: materials.filter((m) => m.subjectId === subj.id),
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
      questions: {
        orderBy: [{ displayOrder: 'asc' }],
        select: {
          id: true,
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
    answers: z.array(z.number().int().min(-1).max(20)),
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
    const selected = parsed.data.answers[idx] ?? -1
    const isCorrect = selected === q.correctIndex
    if (isCorrect) score += q.marks
    return {
      questionId: q.id,
      selectedIndex: selected,
      correctIndex: q.correctIndex,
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
      submissions: {
        where: { userId: ctx.userId },
        take: 1,
      },
    },
  })

  const mapped = allAssignments
    .map((hw) => {
      const submission = hw.submissions[0] ?? null
      const submissionStatus = submission?.status ?? 'PENDING'
      return {
        id: hw.id,
        code: hw.code,
        title: hw.title,
        instructions: hw.instructions,
        grade: hw.grade,
        subject: hw.subject,
        chapter: hw.chapter,
        maxMarks: hw.maxMarks,
        dueDate: hw.dueDate,
        submission,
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

studentRouter.post('/assignments/:id/submit', async (req, res) => {
  const ctx = await resolveStudentContext(req)
  const schema = z.object({
    responseText: z.string().trim().min(3, 'Please write your answer or submission notes.').max(5000),
    attachmentName: z.string().trim().max(240).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid submission' })
    return
  }

  const hw = await prisma.studentHomework.findUnique({ where: { id: req.params.id } })
  if (!hw) {
    res.status(404).json({ ok: false, error: 'Assignment not found' })
    return
  }

  const submission = await prisma.studentHomeworkSubmission.upsert({
    where: { homeworkId_userId: { homeworkId: hw.id, userId: ctx.userId } },
    update: {
      responseText: parsed.data.responseText,
      attachmentName: parsed.data.attachmentName ?? null,
      status: 'SUBMITTED',
      submittedAt: new Date(),
    },
    create: {
      homeworkId: hw.id,
      userId: ctx.userId,
      studentId: ctx.studentId,
      responseText: parsed.data.responseText,
      attachmentName: parsed.data.attachmentName ?? null,
      status: 'SUBMITTED',
    },
  })

  res.status(201).json({ ok: true, submission })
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
        questions: { orderBy: [{ displayOrder: 'asc' }] },
        _count: { select: { attempts: true } },
      },
    }),
  ])

  res.json({ ok: true, items, total, page, pageSize })
})

studentRouter.post('/manage/quizzes', requirePermission('enrolment:create'), async (req, res) => {
  const schema = z.object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(500).optional(),
    gradeId: z.string().min(1),
    subjectId: z.string().min(1),
    chapterId: z.string().optional().nullable(),
    durationMins: z.number().int().min(1).max(180).default(15),
    passingPercent: z.number().int().min(1).max(100).default(50),
    dueDate: z.string().optional().nullable(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
    questions: z
      .array(
        z.object({
          prompt: z.string().trim().min(3).max(500),
          options: z.array(z.string().trim().min(1).max(200)).min(2).max(6),
          correctIndex: z.number().int().min(0).max(5),
          marks: z.number().int().min(1).max(20).default(1),
          explanation: z.string().trim().max(400).optional(),
        }),
      )
      .min(1),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid quiz payload' })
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
      schoolId: centreScope.isCentreScoped ? centreScope.schoolId : null,
      durationMins: parsed.data.durationMins,
      passingPercent: parsed.data.passingPercent,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      status: parsed.data.status,
      createdBy: req.auth!.userId,
      questions: {
        create: parsed.data.questions.map((q, idx) => ({
          displayOrder: idx + 1,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          marks: q.marks,
          explanation: q.explanation || null,
        })),
      },
    },
    include: {
      grade: { select: { id: true, name: true, code: true } },
      subject: { select: { id: true, name: true, code: true } },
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

studentRouter.get('/manage/assignments', requirePermission('enrolment:view'), async (req, res) => {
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
        _count: { select: { submissions: true } },
      },
    }),
  ])

  res.json({ ok: true, items, total, page, pageSize })
})

studentRouter.post('/manage/assignments', requirePermission('enrolment:create'), async (req, res) => {
  const schema = z.object({
    title: z.string().trim().min(3).max(160),
    instructions: z.string().trim().max(1500).optional(),
    gradeId: z.string().min(1),
    subjectId: z.string().min(1),
    chapterId: z.string().optional().nullable(),
    maxMarks: z.number().int().min(1).max(100).default(10),
    dueDate: z.string().optional().nullable(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid assignment payload' })
    return
  }

  const centreScope = await getCentreOfferedScope(req)
  const code = `HW-${Date.now().toString(36).toUpperCase()}`
  const created = await prisma.studentHomework.create({
    data: {
      code,
      title: parsed.data.title,
      instructions: parsed.data.instructions || null,
      gradeId: parsed.data.gradeId,
      subjectId: parsed.data.subjectId,
      chapterId: parsed.data.chapterId || null,
      schoolId: centreScope.isCentreScoped ? centreScope.schoolId : null,
      maxMarks: parsed.data.maxMarks,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      status: parsed.data.status,
      createdBy: req.auth!.userId,
    },
    include: {
      grade: { select: { id: true, name: true, code: true } },
      subject: { select: { id: true, name: true, code: true } },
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

studentRouter.get('/manage/assignments/:id/submissions', requirePermission('enrolment:view'), async (req, res) => {
  const homeworkId = String(req.params.id)
  const submissions = await prisma.studentHomeworkSubmission.findMany({
    where: { homeworkId },
    orderBy: [{ submittedAt: 'desc' }],
  })
  const userIds = submissions.map((s) => s.userId)
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, username: true, email: true },
  })
  const userMap = new Map(users.map((u) => [u.id, u]))
  res.json({
    ok: true,
    items: submissions.map((s) => {
      const u = userMap.get(s.userId)
      return {
        ...s,
        studentName: u?.username || u?.email || 'Student',
        studentEmail: u?.email ?? '',
      }
    }),
  })
})

studentRouter.post('/manage/submissions/:submissionId/evaluate', requirePermission('enrolment:edit'), async (req, res) => {
  const submissionId = String(req.params.submissionId)
  const schema = z.object({
    marksAwarded: z.number().int().min(0).max(100),
    feedback: z.string().trim().max(1000).optional(),
    status: z.enum(['EVALUATED', 'REVISION_NEEDED']).default('EVALUATED'),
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
      evaluatedBy: req.auth!.userId,
      evaluatedAt: new Date(),
    },
  })

  res.json({ ok: true, item: updated })
})
