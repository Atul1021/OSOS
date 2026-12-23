import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'

export const contentRouter = Router()

const CONTENT_UPLOAD_DIR = path.resolve('data', 'uploads', 'content')
mkdirSync(CONTENT_UPLOAD_DIR, { recursive: true })

const contentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, CONTENT_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')
      cb(null, `${Date.now()}-${safeName}`)
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
})

const STAGES = ['STORYBOARD', 'SCRIPTING', 'CONTENT_DRAFT', 'FINAL_APPROVED'] as const

const createPackSchema = z.object({
  subject: z.string().trim().min(2).max(100),
  lessonCount: z.coerce.number().int().min(1).max(100).default(1),
  sampleTitle: z.string().trim().min(3).max(200),
  learningOutcome: z.string().trim().min(3).max(250),
  durationMins: z.coerce.number().int().min(5).max(30).default(15),
  languages: z.array(z.string().min(2)).min(1).default(['or', 'en']),
  formats: z.array(z.string().min(2)).min(1).default(['MP4 HD', 'ePUB', 'SCORM 1.2']),
  hasIslInterpreter: z.boolean().default(true),
  hasCaptions: z.boolean().default(true),
})

const reviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REQUEST_CHANGES']).default('APPROVE'),
  writtenApprovalRef: z.string().trim().max(100).optional(),
  feedbackNotes: z.string().trim().max(400).optional(),
})

const progressSchema = z.object({
  lastPositionSec: z.number().min(0).default(0),
  progressPct: z.number().min(0).max(100).default(0),
  completed: z.boolean().default(false),
  scormVersion: z.enum(['NATIVE', 'SCORM_1_2', 'SCORM_2004']).default('NATIVE'),
  lessonLocation: z.string().max(255).default(''),
  suspendData: z.string().max(4096).default(''),
  lessonStatus: z.enum(['not attempted', 'incomplete', 'completed', 'passed', 'failed']).default('incomplete'),
  scoreRaw: z.number().min(0).max(100).nullable().optional(),
})

/**
 * GET /api/content/catalog - List Grade 10 e-content packs (filterable by stage/subject)
 */
contentRouter.get('/catalog', requirePermission('content:view'), async (req, res) => {
  const stage = typeof req.query.stage === 'string' && req.query.stage !== 'ALL' ? req.query.stage : undefined
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : ''

  const allPacks = await prisma.portalSubjectPack.findMany({
    orderBy: [{ sortOrder: 'asc' }, { subject: 'asc' }],
  })
  const assetStates = await prisma.portalSyncState.findMany({
    where: { key: { startsWith: 'asset:' } },
  })
  const assetByPack = new Map<string, { filename: string; mimeType: string }>()
  for (const st of assetStates) {
    const packId = st.key.replace(/^asset:/, '')
    const meta = st.metadata as { filename?: string; mimeType?: string } | null
    if (meta?.filename) {
      assetByPack.set(packId, { filename: meta.filename, mimeType: meta.mimeType ?? 'video/mp4' })
    }
  }
  const defaultSample = path.join(CONTENT_UPLOAD_DIR, 'sios-odia-sample.mp4')
  if (!assetByPack.has('sios-odia') && existsSync(defaultSample)) {
    assetByPack.set('sios-odia', { filename: 'sios-odia-sample.mp4', mimeType: 'video/mp4' })
  }

  const filtered = allPacks.filter((p) => {
    if (stage && p.reviewStage !== stage) return false
    if (q) {
      return (
        p.subject.toLowerCase().includes(q) ||
        p.sampleTitle.toLowerCase().includes(q) ||
        p.learningOutcome.toLowerCase().includes(q)
      )
    }
    return true
  })

  const totalLessons = allPacks.reduce((acc, p) => acc + p.lessonCount, 0)
  const approvedCount = allPacks.filter((p) => p.reviewStage === 'FINAL_APPROVED').length
  const inReviewCount = allPacks.filter((p) => p.reviewStage !== 'FINAL_APPROVED').length

  res.json({
    ok: true,
    stats: {
      totalSubjects: allPacks.length,
      totalLessons,
      approvedPacks: approvedCount,
      inReviewPacks: inReviewCount,
    },
    items: filtered.map((p) => {
      const asset = assetByPack.get(p.id)
      return {
        ...p,
        mediaUrl: asset ? `/api/content/packs/${encodeURIComponent(p.id)}/stream` : null,
        mediaMimeType: asset?.mimeType ?? null,
      }
    }),
  })
})

/**
 * POST /api/content/packs - Create a new Grade 10 lesson / e-content pack
 */
contentRouter.post('/packs', requirePermission('content:create'), async (req, res) => {
  const parsed = createPackSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid content pack payload' })
    return
  }

  const maxOrder = await prisma.portalSubjectPack.aggregate({ _max: { sortOrder: true } })
  const created = await prisma.portalSubjectPack.create({
    data: {
      id: `sios-pack-${Date.now()}`,
      subject: parsed.data.subject,
      lessonCount: parsed.data.lessonCount,
      languages: parsed.data.languages,
      sampleTitle: parsed.data.sampleTitle,
      learningOutcome: parsed.data.learningOutcome,
      durationMins: parsed.data.durationMins,
      formats: parsed.data.formats,
      hasIslInterpreter: parsed.data.hasIslInterpreter,
      hasCaptions: parsed.data.hasCaptions,
      reviewStage: 'STORYBOARD',
      slaDays: 3,
      sortOrder: (maxOrder._max.sortOrder ?? 13) + 1,
    },
  })

  await recordAuditEvent({
    req,
    module: 'content',
    action: 'CREATE_CONTENT_PACK',
    recordId: created.id,
    updatedValue: { subject: created.subject, sampleTitle: created.sampleTitle, stage: created.reviewStage },
  })

  res.status(201).json({ ok: true, item: created })
})

/**
 * POST /api/content/packs/:id/review - 4-Stage Committee Approval / Revision
 */
contentRouter.post('/packs/:id/review', requirePermission('content:approve'), async (req, res) => {
  const id = String(req.params.id)
  const parsed = reviewSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid review payload' })
    return
  }

  const existing = await prisma.portalSubjectPack.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Content pack not found' })
    return
  }

  const currentIdx = STAGES.indexOf(existing.reviewStage as (typeof STAGES)[number])
  let nextStage = existing.reviewStage
  let nextSla = existing.slaDays

  if (parsed.data.decision === 'REQUEST_CHANGES') {
    nextStage = STAGES[Math.max(0, currentIdx - 1)] ?? 'STORYBOARD'
    nextSla = nextStage === 'CONTENT_DRAFT' ? 4 : 3
  } else {
    if (currentIdx >= STAGES.length - 1) {
      res.status(400).json({ ok: false, error: 'Content pack is already FINAL_APPROVED.' })
      return
    }
    const candidate = STAGES[currentIdx + 1]
    if (candidate === 'FINAL_APPROVED' && !parsed.data.writtenApprovalRef?.trim()) {
      res.status(400).json({
        ok: false,
        error: 'Mandatory SIOS/BSE Special Committee written approval reference is required for Final Content approval.',
      })
      return
    }
    nextStage = candidate
    nextSla = nextStage === 'CONTENT_DRAFT' ? 4 : 3
  }

  const updated = await prisma.portalSubjectPack.update({
    where: { id },
    data: { reviewStage: nextStage, slaDays: nextSla },
  })

  await recordAuditEvent({
    req,
    module: 'content',
    action: parsed.data.decision === 'APPROVE' ? 'APPROVE_CONTENT_STAGE' : 'REQUEST_CONTENT_CHANGES',
    recordId: id,
    previousValue: { stage: existing.reviewStage },
    updatedValue: {
      stage: updated.reviewStage,
      writtenApprovalRef: parsed.data.writtenApprovalRef ?? null,
      feedbackNotes: parsed.data.feedbackNotes ?? null,
    },
  })

  res.json({ ok: true, item: updated })
})

/**
 * POST /api/content/packs/:id/upload - Upload media/SCORM zip/ePUB asset for a lesson pack
 */
contentRouter.post('/packs/:id/upload', requirePermission('content:create'), (req, res) => {
  contentUpload.single('asset')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ ok: false, error: err.message || 'Asset upload failed' })
      return
    }
    if (!req.file) {
      res.status(400).json({ ok: false, error: 'Please select an MP4, PDF, ePUB, HTML, or SCORM .zip file.' })
      return
    }
    const id = String(req.params.id)
    const existing = await prisma.portalSubjectPack.findUnique({ where: { id } })
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Content pack not found' })
      return
    }

    const ext = path.extname(req.file.originalname).replace('.', '').toUpperCase() || 'FILE'
    const tag = ext === 'ZIP' ? 'SCORM 1.2' : ext
    const nextFormats = Array.from(new Set([...existing.formats, tag]))

    const updated = await prisma.portalSubjectPack.update({
      where: { id },
      data: { formats: nextFormats },
    })

    await prisma.portalSyncState.upsert({
      where: { key: `asset:${id}` },
      update: {
        lastSyncAt: new Date(),
        metadata: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype || 'video/mp4',
        },
      },
      create: {
        key: `asset:${id}`,
        lastSyncAt: new Date(),
        metadata: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype || 'video/mp4',
        },
      },
    })

    await recordAuditEvent({
      req,
      module: 'content',
      action: 'UPLOAD_CONTENT_ASSET',
      recordId: id,
      updatedValue: { filename: req.file.originalname, sizeBytes: req.file.size, formatTag: tag },
    })

    res.status(201).json({
      ok: true,
      item: {
        ...updated,
        mediaUrl: `/api/content/packs/${encodeURIComponent(id)}/stream`,
        mediaMimeType: req.file.mimetype || 'video/mp4',
      },
      file: { originalName: req.file.originalname, sizeBytes: req.file.size, formatTag: tag },
    })
  })
})

/**
 * GET /api/content/packs/:id/stream - HTTP Range streaming for uploaded MP4 / media assets
 */
contentRouter.get('/packs/:id/stream', requireAuth, async (req, res) => {
  const id = String(req.params.id)
  const assetState = await prisma.portalSyncState.findUnique({ where: { key: `asset:${id}` } })
  const meta = assetState?.metadata as { filename?: string; mimeType?: string } | null

  let filename = meta?.filename
  let mimeType = meta?.mimeType || 'video/mp4'
  if (!filename && id === 'sios-odia') {
    filename = 'sios-odia-sample.mp4'
    mimeType = 'video/mp4'
  }
  if (!filename) {
    res.status(404).json({ ok: false, error: 'No media file attached to this pack.' })
    return
  }

  const filePath = path.resolve(CONTENT_UPLOAD_DIR, path.basename(filename))
  if (!existsSync(filePath)) {
    res.status(404).json({ ok: false, error: 'Media file not found on storage.' })
    return
  }

  const stat = statSync(filePath)
  const total = stat.size
  const range = req.headers.range

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-')
    const start = Number.parseInt(parts[0] || '0', 10)
    const end = parts[1] ? Number.parseInt(parts[1], 10) : total - 1
    if (Number.isNaN(start) || start >= total || end >= total) {
      res.status(416).set('Content-Range', `bytes */${total}`).end()
      return
    }
    const chunkSize = end - start + 1
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': mimeType,
    })
    createReadStream(filePath, { start, end }).pipe(res)
    return
  }

  res.writeHead(200, {
    'Content-Length': total,
    'Content-Type': mimeType,
    'Accept-Ranges': 'bytes',
  })
  createReadStream(filePath).pipe(res)
})

/**
 * GET /api/content/progress/:packId - Fetch learner's saved Native + SCORM resume state
 */
contentRouter.get('/progress/:packId', requireAuth, async (req, res) => {
  const auth = req.auth!
  const packId = String(req.params.packId)
  const key = `progress:${auth.userId}:${packId}`

  const state = await prisma.portalSyncState.findUnique({ where: { key } })
  res.json({
    ok: true,
    packId,
    progress: state?.metadata ?? {
      lastPositionSec: 0,
      progressPct: 0,
      completed: false,
      scormVersion: 'NATIVE',
      lessonLocation: '',
      suspendData: '',
      lessonStatus: 'not attempted',
      scoreRaw: null,
    },
  })
})

/**
 * POST /api/content/progress/:packId - Persist Native + SCORM 1.2/2004 bookmark & completion state
 */
contentRouter.post('/progress/:packId', requireAuth, async (req, res) => {
  const auth = req.auth!
  const packId = String(req.params.packId)
  const parsed = progressSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid progress payload' })
    return
  }

  const key = `progress:${auth.userId}:${packId}`
  const saved = await prisma.portalSyncState.upsert({
    where: { key },
    update: { lastSyncAt: new Date(), metadata: parsed.data },
    create: { key, lastSyncAt: new Date(), metadata: parsed.data },
  })

  res.json({ ok: true, packId, lastSyncAt: saved.lastSyncAt, progress: saved.metadata })
})
