import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { getCentreOfferedScope } from '../lib/centreScope.js'
import { recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'
import { ensureMaterialIndexed } from '../services/pdfRagService.js'

export const contentLibraryRouter = Router()

const LIBRARY_UPLOAD_DIR = path.resolve('data', 'uploads', 'content-library')
mkdirSync(LIBRARY_UPLOAD_DIR, { recursive: true })

const BLOCKED_EXECUTABLE_EXTS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.msi',
  '.sh',
  '.dll',
  '.scr',
  '.vbs',
  '.ps1',
  '.com',
  '.pif',
  '.app',
  '.jar',
])

const libraryUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, LIBRARY_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')
      cb(null, `${Date.now()}-${safeName}`)
    },
  }),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    if (BLOCKED_EXECUTABLE_EXTS.has(ext)) {
      cb(new Error(`Executable files (${ext}) are blocked for security. Upload PDF, DOC, PPT, Image, Video, Audio, or E-Book files.`))
      return
    }
    cb(null, true)
  },
})

function autoCode(name: string, prefix = ''): string {
  const slug = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 14)
  return prefix ? `${prefix}-${slug}` : slug || `CAT-${Date.now().toString(36).toUpperCase()}`
}

/* ------------------------------------------------------------------ */
/* Content Categories                                                 */
/* ------------------------------------------------------------------ */

contentLibraryRouter.get('/categories', requirePermission('content:view'), async (req, res) => {
  const includeDeleted = req.query.includeDeleted === 'true'
  const items = await prisma.contentCategory.findMany({
    where: includeDeleted ? {} : { deletedAt: null },
    include: { _count: { select: { contentItems: true } } },
    orderBy: [{ deletedAt: 'asc' }, { name: 'asc' }],
  })
  res.json({ ok: true, items })
})

contentLibraryRouter.post('/categories', requirePermission('content:create'), async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(300).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid category payload' })
    return
  }
  let code = autoCode(parsed.data.name)
  const dup = await prisma.contentCategory.findUnique({ where: { code } })
  if (dup) code = `${code}-${Date.now().toString(36).slice(-3).toUpperCase()}`

  const created = await prisma.contentCategory.create({
    data: { code, name: parsed.data.name, description: parsed.data.description || null },
  })
  await recordAuditEvent({ req, module: 'content', action: 'CREATE_CONTENT_CATEGORY', recordId: created.id, updatedValue: { code: created.code, name: created.name } })
  res.status(201).json({ ok: true, item: created })
})

contentLibraryRouter.patch('/categories/:id', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(300).nullable().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid category update' })
    return
  }
  const updated = await prisma.contentCategory.update({ where: { id }, data: parsed.data })
  await recordAuditEvent({ req, module: 'content', action: 'UPDATE_CONTENT_CATEGORY', recordId: id, updatedValue: parsed.data })
  res.json({ ok: true, item: updated })
})

contentLibraryRouter.delete('/categories/:id', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.contentCategory.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Category not found' })
    return
  }
  await prisma.contentCategory.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } })
  await recordAuditEvent({ req, module: 'content', action: 'DELETE_CONTENT_CATEGORY', recordId: id, previousValue: { name: existing.name } })
  res.json({ ok: true })
})

contentLibraryRouter.post('/categories/:id/restore', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const restored = await prisma.contentCategory.update({
    where: { id },
    data: { deletedAt: null, status: 'ACTIVE' },
  })
  await recordAuditEvent({ req, module: 'content', action: 'RESTORE_CONTENT_CATEGORY', recordId: id, updatedValue: { name: restored.name } })
  res.json({ ok: true, item: restored })
})

/* ------------------------------------------------------------------ */
/* Content Types                                                      */
/* ------------------------------------------------------------------ */

contentLibraryRouter.get('/types', requirePermission('content:view'), async (req, res) => {
  const includeDeleted = req.query.includeDeleted === 'true'
  const items = await prisma.contentType.findMany({
    where: includeDeleted ? {} : { deletedAt: null },
    include: { _count: { select: { contentItems: true } } },
    orderBy: [{ deletedAt: 'asc' }, { name: 'asc' }],
  })
  res.json({ ok: true, items })
})

contentLibraryRouter.post('/types', requirePermission('content:create'), async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(100),
    allowedExtensions: z.array(z.string().trim().min(2)).default([]),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid content type payload' })
    return
  }
  let code = autoCode(parsed.data.name)
  const dup = await prisma.contentType.findUnique({ where: { code } })
  if (dup) code = `${code}-${Date.now().toString(36).slice(-3).toUpperCase()}`

  const created = await prisma.contentType.create({
    data: { code, name: parsed.data.name, allowedExtensions: parsed.data.allowedExtensions },
  })
  await recordAuditEvent({ req, module: 'content', action: 'CREATE_CONTENT_TYPE', recordId: created.id, updatedValue: { code: created.code, name: created.name } })
  res.status(201).json({ ok: true, item: created })
})

contentLibraryRouter.patch('/types/:id', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    allowedExtensions: z.array(z.string().trim().min(2)).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid content type update' })
    return
  }
  const updated = await prisma.contentType.update({ where: { id }, data: parsed.data })
  await recordAuditEvent({ req, module: 'content', action: 'UPDATE_CONTENT_TYPE', recordId: id, updatedValue: parsed.data })
  res.json({ ok: true, item: updated })
})

contentLibraryRouter.delete('/types/:id', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.contentType.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Content type not found' })
    return
  }
  await prisma.contentType.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } })
  await recordAuditEvent({ req, module: 'content', action: 'DELETE_CONTENT_TYPE', recordId: id, previousValue: { name: existing.name } })
  res.json({ ok: true })
})

contentLibraryRouter.post('/types/:id/restore', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const restored = await prisma.contentType.update({
    where: { id },
    data: { deletedAt: null, status: 'ACTIVE' },
  })
  await recordAuditEvent({ req, module: 'content', action: 'RESTORE_CONTENT_TYPE', recordId: id, updatedValue: { name: restored.name } })
  res.json({ ok: true, item: restored })
})

/* ------------------------------------------------------------------ */
/* Content Items, File Upload, Versions & Approval                    */
/* ------------------------------------------------------------------ */

contentLibraryRouter.get('/items', requirePermission('content:view'), async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : ''
  const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : ''
  const gradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId.trim() : ''
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : ''
  const chapterId = typeof req.query.chapterId === 'string' ? req.query.chapterId.trim() : ''
  const topicId = typeof req.query.topicId === 'string' ? req.query.topicId.trim() : ''
  const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId.trim() : ''
  const contentTypeId = typeof req.query.contentTypeId === 'string' ? req.query.contentTypeId.trim() : ''
  const language = typeof req.query.language === 'string' ? req.query.language.trim() : ''
  const reviewStage = typeof req.query.reviewStage === 'string' ? req.query.reviewStage.trim() : ''
  const includeDeleted = req.query.includeDeleted === 'true'
  const centreScope = await getCentreOfferedScope(req)

  if (centreScope.isCentreScoped && centreScope.offeredSubjectIds.length === 0) {
    res.json({ ok: true, items: [] })
    return
  }

  const rows = await prisma.contentItem.findMany({
    where: {
      ...(includeDeleted && !centreScope.isCentreScoped ? {} : { deletedAt: null }),
      ...(centreScope.isCentreScoped ? { status: 'ACTIVE' } : {}),
      ...(sessionId ? { academicSessionId: sessionId } : {}),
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
      ...(chapterId ? { chapterId } : {}),
      ...(topicId ? { topicId } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(contentTypeId ? { contentTypeId } : {}),
      ...(language ? { language } : {}),
      ...(reviewStage ? { reviewStage } : {}),
    },
    include: {
      academicSession: { select: { id: true, code: true, name: true } },
      grade: { select: { id: true, code: true, name: true } },
      subject: { select: { id: true, code: true, name: true } },
      chapter: { select: { id: true, code: true, title: true } },
      topic: { select: { id: true, code: true, title: true } },
      subtopic: { select: { id: true, code: true, title: true } },
      category: { select: { id: true, code: true, name: true } },
      contentType: { select: { id: true, code: true, name: true } },
      learningOutcomes: {
        include: { learningOutcome: { select: { id: true, code: true, description: true, bloomLevel: true } } },
      },
      versions: { orderBy: { versionNumber: 'desc' } },
    },
    orderBy: { updatedAt: 'desc' },
  })

  const items = q
    ? rows.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          (r.description ?? '').toLowerCase().includes(q) ||
          r.tags.some((t) => t.toLowerCase().includes(q)) ||
          r.learningOutcomes.some((lo) => lo.learningOutcome.code.toLowerCase().includes(q) || lo.learningOutcome.description.toLowerCase().includes(q)),
      )
    : rows

  res.json({ ok: true, items })
})

contentLibraryRouter.post('/items', requirePermission('content:create'), (req, res) => {
  libraryUpload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ ok: false, error: uploadErr.message || 'File upload failed' })
      return
    }
    if (!req.file) {
      res.status(400).json({ ok: false, error: 'Please select a file to upload (PDF, DOC, PPT, Image, Video, Audio, E-Book).' })
      return
    }

    const schema = z.object({
      title: z.string().trim().min(2).max(200),
      description: z.string().trim().max(1000).optional(),
      language: z.string().trim().min(1).max(30).default('en'),
      tags: z.string().optional(),
      academicSessionId: z.string().optional(),
      gradeId: z.string().min(1),
      subjectId: z.string().min(1),
      chapterId: z.string().optional(),
      topicId: z.string().optional(),
      subtopicId: z.string().optional(),
      categoryId: z.string().optional(),
      contentTypeId: z.string().optional(),
      learningOutcomeIds: z.string().optional(),
      reviewStage: z.enum(['DRAFT', 'PENDING_REVIEW', 'APPROVED']).default('APPROVED'),
    })

    const parsed = schema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: 'Invalid content details. Title, Course/Grade, and Subject are required.' })
      return
    }

    const d = parsed.data
    const tags = d.tags
      ? d.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : []

    let loIds: string[] = []
    if (d.learningOutcomeIds) {
      try {
        const arr = JSON.parse(d.learningOutcomeIds)
        if (Array.isArray(arr)) loIds = arr.filter((x): x is string => typeof x === 'string' && x.length > 0)
      } catch {
        loIds = d.learningOutcomeIds
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
      }
    }

    const fileUrl = `/api/content-library/files/${encodeURIComponent(req.file.filename)}`
    const code = `CNT-${Date.now().toString(36).toUpperCase()}`
    const uploader = req.auth?.email ?? 'system'

    const created = await prisma.contentItem.create({
      data: {
        code,
        title: d.title,
        description: d.description || null,
        language: d.language,
        tags,
        academicSessionId: d.academicSessionId || null,
        gradeId: d.gradeId,
        subjectId: d.subjectId,
        chapterId: d.chapterId || null,
        topicId: d.topicId || null,
        subtopicId: d.subtopicId || null,
        categoryId: d.categoryId || null,
        contentTypeId: d.contentTypeId || null,
        reviewStage: d.reviewStage,
        currentVersion: 1,
        fileUrl,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype || 'application/octet-stream',
        fileSize: req.file.size,
        createdBy: uploader,
        versions: {
          create: {
            versionNumber: 1,
            versionLabel: 'v1.0',
            fileUrl,
            fileName: req.file.originalname,
            mimeType: req.file.mimetype || 'application/octet-stream',
            fileSize: req.file.size,
            changeNote: 'Initial upload',
            uploadedBy: uploader,
          },
        },
        ...(loIds.length > 0
          ? {
              learningOutcomes: {
                create: loIds.map((learningOutcomeId) => ({ learningOutcomeId })),
              },
            }
          : {}),
      },
      include: {
        grade: { select: { code: true, name: true } },
        subject: { select: { code: true, name: true } },
        versions: true,
      },
    })

    await recordAuditEvent({
      req,
      module: 'content',
      action: 'UPLOAD_CONTENT_ITEM',
      recordId: created.id,
      updatedValue: {
        code: created.code,
        title: created.title,
        fileName: created.fileName,
        grade: created.grade.name,
        subject: created.subject.name,
      },
    })

    // Auto-index uploaded PDFs in background so AI Tutor answers instantly on first question
    if (created.mimeType === 'application/pdf' || /\.pdf$/i.test(created.fileName)) {
      void ensureMaterialIndexed({
        id: created.id,
        title: created.title,
        fileName: created.fileName,
        fileUrl: created.fileUrl,
        mimeType: created.mimeType,
      }).catch(() => undefined)
    }

    res.status(201).json({ ok: true, item: created })
  })
})

contentLibraryRouter.patch('/items/:id', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    language: z.string().trim().min(1).max(30).optional(),
    tags: z.array(z.string().trim()).optional(),
    academicSessionId: z.string().nullable().optional(),
    gradeId: z.string().optional(),
    subjectId: z.string().optional(),
    chapterId: z.string().nullable().optional(),
    topicId: z.string().nullable().optional(),
    subtopicId: z.string().nullable().optional(),
    categoryId: z.string().nullable().optional(),
    contentTypeId: z.string().nullable().optional(),
    learningOutcomeIds: z.array(z.string()).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid content update payload' })
    return
  }

  const { learningOutcomeIds, ...rest } = parsed.data
  const existing = await prisma.contentItem.findUnique({ where: { id } })
  if (!existing || existing.deletedAt) {
    res.status(404).json({ ok: false, error: 'Content item not found' })
    return
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (learningOutcomeIds !== undefined) {
      await tx.contentLearningOutcome.deleteMany({ where: { contentItemId: id } })
      if (learningOutcomeIds.length > 0) {
        await tx.contentLearningOutcome.createMany({
          data: learningOutcomeIds.map((learningOutcomeId) => ({ contentItemId: id, learningOutcomeId })),
          skipDuplicates: true,
        })
      }
    }
    return tx.contentItem.update({
      where: { id },
      data: rest,
    })
  })

  const onlyStatusToggle = Object.keys(rest).length === 1 && rest.status !== undefined && learningOutcomeIds === undefined
  await recordAuditEvent({
    req,
    module: 'content',
    action: onlyStatusToggle ? 'TOGGLE_CONTENT_STATUS' : 'UPDATE_CONTENT_ITEM',
    recordId: id,
    previousValue: { code: existing.code, title: existing.title, status: existing.status },
    updatedValue: { code: existing.code, title: updated.title, status: updated.status },
  })
  res.json({ ok: true, item: updated })
})

contentLibraryRouter.post('/items/:id/versions', requirePermission('content:create'), (req, res) => {
  libraryUpload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ ok: false, error: uploadErr.message || 'Version upload failed' })
      return
    }
    if (!req.file) {
      res.status(400).json({ ok: false, error: 'Please select a file for the new version.' })
      return
    }

    const id = String(req.params.id)
    const existing = await prisma.contentItem.findUnique({ where: { id } })
    if (!existing || existing.deletedAt) {
      res.status(404).json({ ok: false, error: 'Content item not found' })
      return
    }

    const changeNote = typeof req.body.changeNote === 'string' ? req.body.changeNote.trim() : 'Updated file version'
    const nextVersion = existing.currentVersion + 1
    const versionLabel = `v${nextVersion}.0`
    const fileUrl = `/api/content-library/files/${encodeURIComponent(req.file.filename)}`
    const uploader = req.auth?.email ?? 'system'

    const updated = await prisma.contentItem.update({
      where: { id },
      data: {
        currentVersion: nextVersion,
        fileUrl,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype || 'application/octet-stream',
        fileSize: req.file.size,
        reviewStage: 'APPROVED',
        versions: {
          create: {
            versionNumber: nextVersion,
            versionLabel,
            fileUrl,
            fileName: req.file.originalname,
            mimeType: req.file.mimetype || 'application/octet-stream',
            fileSize: req.file.size,
            changeNote,
            uploadedBy: uploader,
          },
        },
      },
      include: { versions: { orderBy: { versionNumber: 'desc' } } },
    })

    await recordAuditEvent({
      req,
      module: 'content',
      action: 'UPLOAD_CONTENT_VERSION',
      recordId: id,
      updatedValue: { title: existing.title, version: versionLabel, fileName: req.file.originalname, changeNote },
    })
    res.json({ ok: true, item: updated })
  })
})

contentLibraryRouter.post('/items/:id/review', requirePermission('content:approve'), async (req, res) => {
  const id = String(req.params.id)
  const schema = z.object({
    decision: z.enum(['APPROVED', 'REJECTED', 'PENDING_REVIEW']),
    remark: z.string().trim().max(400).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid review decision' })
    return
  }
  const existing = await prisma.contentItem.findUnique({ where: { id } })
  if (!existing || existing.deletedAt) {
    res.status(404).json({ ok: false, error: 'Content item not found' })
    return
  }

  const updated = await prisma.contentItem.update({
    where: { id },
    data: {
      reviewStage: parsed.data.decision,
      approvalRemark: parsed.data.remark || null,
      reviewedBy: req.auth?.email ?? 'reviewer',
      reviewedAt: new Date(),
    },
  })

  await recordAuditEvent({
    req,
    module: 'content',
    action: `REVIEW_CONTENT_${parsed.data.decision}`,
    recordId: id,
    previousValue: { reviewStage: existing.reviewStage },
    updatedValue: { reviewStage: updated.reviewStage, remark: parsed.data.remark ?? '' },
  })
  res.json({ ok: true, item: updated })
})

contentLibraryRouter.delete('/items/:id', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.contentItem.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Content item not found' })
    return
  }
  await prisma.contentItem.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } })
  await recordAuditEvent({ req, module: 'content', action: 'DELETE_CONTENT_ITEM', recordId: id, previousValue: { title: existing.title } })
  res.json({ ok: true })
})

contentLibraryRouter.post('/items/:id/restore', requirePermission('content:create'), async (req, res) => {
  const id = String(req.params.id)
  const restored = await prisma.contentItem.update({
    where: { id },
    data: { deletedAt: null, status: 'ACTIVE' },
  })
  await recordAuditEvent({ req, module: 'content', action: 'RESTORE_CONTENT_ITEM', recordId: id, updatedValue: { title: restored.title } })
  res.json({ ok: true, item: restored })
})

contentLibraryRouter.get('/files/:filename', requireAuth, async (req, res) => {
  const safeFile = path.basename(String(req.params.filename))
  const filePath = path.join(LIBRARY_UPLOAD_DIR, safeFile)
  if (!existsSync(filePath)) {
    res.status(404).json({ ok: false, error: 'File not found' })
    return
  }

  const stat = statSync(filePath)
  const ext = path.extname(safeFile).toLowerCase()
  const mimeMap: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.ogg': 'audio/ogg',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.epub': 'application/epub+zip',
  }
  const contentType = mimeMap[ext] || 'application/octet-stream'

  const range = req.headers.range
  if (range) {
    const [startStr, endStr] = range.replace(/bytes=/, '').split('-')
    const start = Number(startStr) || 0
    const end = endStr ? Math.min(Number(endStr), stat.size - 1) : stat.size - 1
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
    })
    createReadStream(filePath, { start, end }).pipe(res)
    return
  }

  res.writeHead(200, {
    'Content-Length': stat.size,
    'Content-Type': contentType,
    'Content-Disposition': `inline; filename="${safeFile}"`,
  })
  createReadStream(filePath).pipe(res)
})
