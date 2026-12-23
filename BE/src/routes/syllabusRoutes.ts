import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { getCentreOfferedScope } from '../lib/centreScope.js'
import { recordAuditEvent, requirePermission } from '../middleware/rbac.js'

export const syllabusRouter = Router()

function slugCode(input: string, maxLen = 12): string {
  return (
    input
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, maxLen) || 'ITEM'
  )
}

syllabusRouter.get('/meta', requirePermission('syllabus:view'), async (req, res) => {
  const centreScope = await getCentreOfferedScope(req)
  const [sessions, grades, subjects, languages] = await Promise.all([
    prisma.academicSession.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, code: true, name: true, isCurrent: true },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
    }),
    prisma.grade.findMany({
      where: {
        status: 'ACTIVE',
        ...(centreScope.isCentreScoped && centreScope.offeredGradeIds.length > 0
          ? { id: { in: centreScope.offeredGradeIds } }
          : {}),
      },
      select: { id: true, code: true, name: true, displayOrder: true },
      orderBy: { displayOrder: 'asc' },
    }),
    prisma.subject.findMany({
      where: {
        status: 'ACTIVE',
        ...(centreScope.isCentreScoped && centreScope.offeredSubjectIds.length > 0
          ? { id: { in: centreScope.offeredSubjectIds } }
          : {}),
      },
      select: {
        id: true,
        code: true,
        name: true,
        category: { select: { name: true } },
        subjectType: { select: { code: true, name: true } },
        classMappings: { select: { gradeId: true } },
      },
      orderBy: { code: 'asc' },
    }),
    prisma.language.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, code: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ])

  res.json({
    ok: true,
    sessions,
    grades,
    subjects: subjects.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      categoryName: s.category?.name ?? null,
      subjectTypeCode: s.subjectType?.code ?? null,
      subjectTypeName: s.subjectType?.name ?? null,
      gradeIds: s.classMappings.map((m) => m.gradeId),
    })),
    languages,
  })
})

syllabusRouter.get('/tree', requirePermission('syllabus:view'), async (req, res) => {
  const gradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId.trim() : ''
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : ''
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : ''
  const centreScope = await getCentreOfferedScope(req)

  const chapters = await prisma.syllabusChapter.findMany({
    where: {
      deletedAt: null,
      ...(gradeId
        ? { gradeId }
        : centreScope.isCentreScoped && centreScope.offeredGradeIds.length > 0
          ? { gradeId: { in: centreScope.offeredGradeIds } }
          : {}),
      ...(subjectId
        ? { subjectId }
        : centreScope.isCentreScoped && centreScope.offeredSubjectIds.length > 0
          ? { subjectId: { in: centreScope.offeredSubjectIds } }
          : {}),
    },
    include: {
      grade: { select: { id: true, code: true, name: true } },
      subject: { select: { id: true, code: true, name: true } },
      topics: {
        where: { deletedAt: null },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          subtopics: {
            where: { deletedAt: null },
            orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
          },
          _count: { select: { contentItems: true, learningOutcomes: true } },
        },
      },
      _count: { select: { contentItems: true, learningOutcomes: true } },
    },
    orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
  })

  const filtered = search
    ? chapters.filter((ch) => {
        if (ch.title.toLowerCase().includes(search) || ch.code.toLowerCase().includes(search)) return true
        return ch.topics.some(
          (t) =>
            t.title.toLowerCase().includes(search) ||
            t.subtopics.some((s) => s.title.toLowerCase().includes(search)),
        )
      })
    : chapters

  res.json({ ok: true, items: filtered })
})

const chapterSchema = z.object({
  gradeId: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(500).optional(),
  displayOrder: z.coerce.number().int().min(1).max(999).default(1),
})

syllabusRouter.post('/chapters', requirePermission('syllabus:create'), async (req, res) => {
  const parsed = chapterSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid chapter payload' })
    return
  }
  const { gradeId, subjectId, title, description, displayOrder } = parsed.data
  const subject = await prisma.subject.findUnique({ where: { id: subjectId }, select: { code: true } })
  const prefix = subject?.code ?? 'CH'
  const count = await prisma.syllabusChapter.count({ where: { gradeId, subjectId } })
  const code = `${prefix}-CH${count + 1}-${Date.now().toString(36).slice(-3).toUpperCase()}`

  const created = await prisma.syllabusChapter.create({
    data: { gradeId, subjectId, code, title, description: description || null, displayOrder },
    include: {
      grade: { select: { id: true, code: true, name: true } },
      subject: { select: { id: true, code: true, name: true } },
    },
  })

  await recordAuditEvent({
    req,
    module: 'syllabus',
    action: 'CREATE_CHAPTER',
    recordId: created.id,
    updatedValue: { code: created.code, title: created.title, grade: created.grade.name, subject: created.subject.name },
  })
  res.status(201).json({ ok: true, item: created })
})

syllabusRouter.patch('/chapters/:id', requirePermission('syllabus:edit'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    title: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    displayOrder: z.coerce.number().int().min(1).max(999).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid chapter update payload' })
    return
  }
  const existing = await prisma.syllabusChapter.findUnique({ where: { id } })
  if (!existing || existing.deletedAt) {
    res.status(404).json({ ok: false, error: 'Chapter not found' })
    return
  }
  const updated = await prisma.syllabusChapter.update({
    where: { id },
    data: parsed.data,
  })
  await recordAuditEvent({
    req,
    module: 'syllabus',
    action: 'UPDATE_CHAPTER',
    recordId: id,
    previousValue: { title: existing.title, status: existing.status },
    updatedValue: { title: updated.title, status: updated.status },
  })
  res.json({ ok: true, item: updated })
})

syllabusRouter.delete('/chapters/:id', requirePermission('syllabus:delete'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.syllabusChapter.findUnique({ where: { id } })
  if (!existing || existing.deletedAt) {
    res.status(404).json({ ok: false, error: 'Chapter not found' })
    return
  }
  await prisma.syllabusChapter.update({
    where: { id },
    data: { deletedAt: new Date(), status: 'ARCHIVED' },
  })
  await recordAuditEvent({
    req,
    module: 'syllabus',
    action: 'DELETE_CHAPTER',
    recordId: id,
    previousValue: { code: existing.code, title: existing.title },
  })
  res.json({ ok: true })
})

syllabusRouter.post('/topics', requirePermission('syllabus:create'), async (req, res) => {
  const schema = z.object({
    chapterId: z.string().min(1),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(500).optional(),
    displayOrder: z.coerce.number().int().min(1).max(999).default(1),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid topic payload' })
    return
  }
  const chapter = await prisma.syllabusChapter.findUnique({ where: { id: parsed.data.chapterId } })
  if (!chapter || chapter.deletedAt) {
    res.status(404).json({ ok: false, error: 'Chapter not found' })
    return
  }
  const count = await prisma.syllabusTopic.count({ where: { chapterId: chapter.id } })
  const code = `${slugCode(chapter.code, 16)}-T${count + 1}-${Date.now().toString(36).slice(-3).toUpperCase()}`
  const created = await prisma.syllabusTopic.create({
    data: {
      chapterId: chapter.id,
      code,
      title: parsed.data.title,
      description: parsed.data.description || null,
      displayOrder: parsed.data.displayOrder,
    },
  })
  await recordAuditEvent({
    req,
    module: 'syllabus',
    action: 'CREATE_TOPIC',
    recordId: created.id,
    updatedValue: { code: created.code, title: created.title, chapter: chapter.title },
  })
  res.status(201).json({ ok: true, item: created })
})

syllabusRouter.patch('/topics/:id', requirePermission('syllabus:edit'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    title: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    displayOrder: z.coerce.number().int().min(1).max(999).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid topic update payload' })
    return
  }
  const updated = await prisma.syllabusTopic.update({ where: { id }, data: parsed.data })
  await recordAuditEvent({ req, module: 'syllabus', action: 'UPDATE_TOPIC', recordId: id, updatedValue: parsed.data })
  res.json({ ok: true, item: updated })
})

syllabusRouter.delete('/topics/:id', requirePermission('syllabus:delete'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.syllabusTopic.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Topic not found' })
    return
  }
  await prisma.syllabusTopic.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } })
  await recordAuditEvent({ req, module: 'syllabus', action: 'DELETE_TOPIC', recordId: id, previousValue: { title: existing.title } })
  res.json({ ok: true })
})

syllabusRouter.post('/subtopics', requirePermission('syllabus:create'), async (req, res) => {
  const schema = z.object({
    topicId: z.string().min(1),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(500).optional(),
    displayOrder: z.coerce.number().int().min(1).max(999).default(1),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid subtopic payload' })
    return
  }
  const topic = await prisma.syllabusTopic.findUnique({ where: { id: parsed.data.topicId } })
  if (!topic || topic.deletedAt) {
    res.status(404).json({ ok: false, error: 'Topic not found' })
    return
  }
  const count = await prisma.syllabusSubtopic.count({ where: { topicId: topic.id } })
  const code = `${slugCode(topic.code, 18)}-S${count + 1}-${Date.now().toString(36).slice(-3).toUpperCase()}`
  const created = await prisma.syllabusSubtopic.create({
    data: {
      topicId: topic.id,
      code,
      title: parsed.data.title,
      description: parsed.data.description || null,
      displayOrder: parsed.data.displayOrder,
    },
  })
  await recordAuditEvent({
    req,
    module: 'syllabus',
    action: 'CREATE_SUBTOPIC',
    recordId: created.id,
    updatedValue: { code: created.code, title: created.title, topic: topic.title },
  })
  res.status(201).json({ ok: true, item: created })
})

syllabusRouter.patch('/subtopics/:id', requirePermission('syllabus:edit'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    title: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    displayOrder: z.coerce.number().int().min(1).max(999).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid subtopic update payload' })
    return
  }
  const updated = await prisma.syllabusSubtopic.update({ where: { id }, data: parsed.data })
  await recordAuditEvent({ req, module: 'syllabus', action: 'UPDATE_SUBTOPIC', recordId: id, updatedValue: parsed.data })
  res.json({ ok: true, item: updated })
})

syllabusRouter.delete('/subtopics/:id', requirePermission('syllabus:delete'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.syllabusSubtopic.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Subtopic not found' })
    return
  }
  await prisma.syllabusSubtopic.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } })
  await recordAuditEvent({ req, module: 'syllabus', action: 'DELETE_SUBTOPIC', recordId: id, previousValue: { title: existing.title } })
  res.json({ ok: true })
})

syllabusRouter.get('/outcomes', requirePermission('syllabus:view'), async (req, res) => {
  const gradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId.trim() : ''
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : ''
  const chapterId = typeof req.query.chapterId === 'string' ? req.query.chapterId.trim() : ''
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : ''

  const outcomes = await prisma.syllabusLearningOutcome.findMany({
    where: {
      deletedAt: null,
      ...(gradeId ? { gradeId } : {}),
      ...(subjectId ? { subjectId } : {}),
      ...(chapterId ? { chapterId } : {}),
    },
    include: {
      grade: { select: { id: true, code: true, name: true } },
      subject: { select: { id: true, code: true, name: true } },
      chapter: { select: { id: true, code: true, title: true } },
      topic: { select: { id: true, code: true, title: true } },
      subtopic: { select: { id: true, code: true, title: true } },
      _count: { select: { contentLinks: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const items = search
    ? outcomes.filter(
        (lo) =>
          lo.code.toLowerCase().includes(search) ||
          lo.description.toLowerCase().includes(search) ||
          (lo.bloomLevel ?? '').toLowerCase().includes(search),
      )
    : outcomes

  res.json({ ok: true, items })
})

syllabusRouter.post('/outcomes', requirePermission('syllabus:create'), async (req, res) => {
  const schema = z.object({
    gradeId: z.string().min(1),
    subjectId: z.string().min(1),
    chapterId: z.string().optional().nullable(),
    topicId: z.string().optional().nullable(),
    subtopicId: z.string().optional().nullable(),
    description: z.string().trim().min(5).max(500),
    bloomLevel: z.string().trim().max(40).optional().nullable(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid learning outcome payload' })
    return
  }
  const subject = await prisma.subject.findUnique({ where: { id: parsed.data.subjectId }, select: { code: true } })
  const count = await prisma.syllabusLearningOutcome.count({ where: { subjectId: parsed.data.subjectId } })
  const code = `LO-${subject?.code ?? 'SUB'}-${String(count + 1).padStart(2, '0')}-${Date.now().toString(36).slice(-2).toUpperCase()}`

  const created = await prisma.syllabusLearningOutcome.create({
    data: {
      gradeId: parsed.data.gradeId,
      subjectId: parsed.data.subjectId,
      chapterId: parsed.data.chapterId || null,
      topicId: parsed.data.topicId || null,
      subtopicId: parsed.data.subtopicId || null,
      code,
      description: parsed.data.description,
      bloomLevel: parsed.data.bloomLevel || null,
    },
    include: {
      grade: { select: { id: true, code: true, name: true } },
      subject: { select: { id: true, code: true, name: true } },
      chapter: { select: { id: true, code: true, title: true } },
      topic: { select: { id: true, code: true, title: true } },
      subtopic: { select: { id: true, code: true, title: true } },
    },
  })

  await recordAuditEvent({
    req,
    module: 'syllabus',
    action: 'CREATE_LEARNING_OUTCOME',
    recordId: created.id,
    updatedValue: { code: created.code, description: created.description },
  })
  res.status(201).json({ ok: true, item: created })
})

syllabusRouter.patch('/outcomes/:id', requirePermission('syllabus:edit'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    chapterId: z.string().nullable().optional(),
    topicId: z.string().nullable().optional(),
    subtopicId: z.string().nullable().optional(),
    description: z.string().trim().min(5).max(500).optional(),
    bloomLevel: z.string().trim().max(40).nullable().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid learning outcome update payload' })
    return
  }
  const updated = await prisma.syllabusLearningOutcome.update({ where: { id }, data: parsed.data })
  await recordAuditEvent({ req, module: 'syllabus', action: 'UPDATE_LEARNING_OUTCOME', recordId: id, updatedValue: parsed.data })
  res.json({ ok: true, item: updated })
})

syllabusRouter.delete('/outcomes/:id', requirePermission('syllabus:delete'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.syllabusLearningOutcome.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Learning outcome not found' })
    return
  }
  await prisma.syllabusLearningOutcome.update({
    where: { id },
    data: { deletedAt: new Date(), status: 'ARCHIVED' },
  })
  await recordAuditEvent({ req, module: 'syllabus', action: 'DELETE_LEARNING_OUTCOME', recordId: id, previousValue: { code: existing.code } })
  res.json({ ok: true })
})
