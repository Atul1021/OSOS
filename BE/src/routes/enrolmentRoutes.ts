import { randomInt } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { encryptPii, maskPii } from '../lib/piiCrypto.js'
import { prisma } from '../lib/prisma.js'
import { buildScopeFilter, recordAuditEvent, requirePermission } from '../middleware/rbac.js'
import { sendTransactionalSms } from '../services/smsService.js'

export const enrolmentRouter = Router()

const UPLOAD_DIR = path.resolve('data', 'uploads', 'enrolments')
mkdirSync(UPLOAD_DIR, { recursive: true })

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')
      cb(null, `${Date.now()}-${safeName}`)
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
    if (allowed.includes(file.mimetype)) cb(null, true)
    else cb(new Error('Only PDF, PNG, JPG, or WEBP files are allowed'))
  },
})

const documentTypes = [
  'AADHAAR',
  'PAN',
  'VOTER_ID',
  'DRIVING_LICENSE',
  'CLASS_4_TC',
  'MLC_UNDERTAKING',
  'PARENT_REQUEST',
  'UDISE',
  'APAAR',
  'STATE_REGISTRY',
] as const

const createSchema = z.object({
  applicantName: z.string().trim().min(2).max(120),
  role: z.enum(['LEARNER', 'TEACHER']).default('LEARNER'),
  centreName: z.string().trim().min(2).max(150),
  district: z.string().trim().min(2).max(80),
  documentType: z.enum(documentTypes),
  documentRef: z.string().trim().min(3).max(80).optional(),
})

function serialize(row: {
  id: string
  applicantName: string
  role: string
  centreName: string
  district: string
  documentType: string
  documentRef: string
  uploadedFileJson: unknown
  status: string
  usid: string | null
  bseRollNo: string | null
  submittedAt: Date
}) {
  return {
    id: row.id,
    applicantName: row.applicantName,
    role: row.role,
    centreName: row.centreName,
    district: row.district,
    documentType: row.documentType,
    documentRef: row.documentRef,
    uploadedFile: row.uploadedFileJson ?? null,
    status: row.status,
    usid: row.usid,
    bseRollNo: row.bseRollNo,
    submittedAt: row.submittedAt.toISOString(),
  }
}

/**
 * GET /api/enrolments - List enrolments with search, status filter, pagination & geo-scope
 */
enrolmentRouter.get('/', requirePermission('enrolment:view'), async (req, res) => {
  const auth = req.auth!
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  const status = typeof req.query.status === 'string' ? req.query.status : 'ALL'
  const page = Math.max(1, Number(req.query.page ?? 1) || 1)
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 20) || 20))

  const filter = buildScopeFilter(auth)
  let scopedDistrictName: string | undefined
  let scopedCentreName: string | undefined

  if (filter.schoolId) {
    const centre = await prisma.school.findUnique({ where: { id: filter.schoolId }, select: { name: true } })
    if (centre) scopedCentreName = centre.name
  } else if (filter.districtId) {
    const dist = await prisma.district.findUnique({ where: { id: filter.districtId }, select: { name: true } })
    if (dist) scopedDistrictName = dist.name
  }

  const where: Record<string, unknown> = {
    ...(scopedDistrictName ? { district: { contains: scopedDistrictName, mode: 'insensitive' } } : {}),
    ...(scopedCentreName ? { centreName: { contains: scopedCentreName, mode: 'insensitive' } } : {}),
    ...(status === 'BSE_MAPPED'
      ? { bseRollNo: { not: null } }
      : status !== 'ALL'
        ? { status }
        : {}),
    ...(q
      ? {
          OR: [
            { applicantName: { contains: q, mode: 'insensitive' } },
            { usid: { contains: q, mode: 'insensitive' } },
            { bseRollNo: { contains: q, mode: 'insensitive' } },
            { centreName: { contains: q, mode: 'insensitive' } },
            { district: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const [total, items, allForStats] = await Promise.all([
    prisma.portalEnrolment.count({ where }),
    prisma.portalEnrolment.findMany({
      where,
      omit: { mobileDobEncrypted: true, mobileDocumentEncrypted: true },
      orderBy: { submittedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.portalEnrolment.findMany({
      select: { status: true, bseRollNo: true },
    }),
  ])

  const stats = {
    total: allForStats.length,
    submitted: allForStats.filter((r) => r.status === 'SUBMITTED').length,
    verified: allForStats.filter((r) => r.status === 'VERIFIED').length,
    bseMapped: allForStats.filter((r) => Boolean(r.bseRollNo)).length,
    rejected: allForStats.filter((r) => r.status === 'REJECTED' || r.status === 'REVISION_REQUESTED').length,
  }

  res.json({ ok: true, total, page, pageSize, stats, items: items.map(serialize) })
})

/**
 * POST /api/enrolments - Submit student/teacher registration + document upload (with duplicate check)
 */
enrolmentRouter.post('/', requirePermission('enrolment:create'), (req, res) => {
  upload.single('document')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ ok: false, error: uploadErr.message || 'Document upload failed' })
      return
    }

    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid registration payload' })
      return
    }

    if (!req.file && !parsed.data.documentRef) {
      res.status(400).json({ ok: false, error: 'Please upload a verification document or provide a document reference.' })
      return
    }

    const rawRef = parsed.data.documentRef || req.file!.originalname
    const maskedRef = parsed.data.documentRef ? maskPii(parsed.data.documentRef) : req.file!.originalname

    const duplicate = await prisma.portalEnrolment.findFirst({
      where: {
        applicantName: { equals: parsed.data.applicantName, mode: 'insensitive' },
        documentType: parsed.data.documentType,
        documentRef: maskedRef,
        status: { in: ['SUBMITTED', 'VERIFIED'] },
      },
    })

    if (duplicate) {
      res.status(409).json({
        ok: false,
        error: `Duplicate registration detected for ${parsed.data.applicantName} with ${parsed.data.documentType} (${maskedRef}).`,
      })
      return
    }

    const uploadedFile = req.file
      ? {
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          storedPath: path.relative(process.cwd(), req.file.path),
        }
      : undefined

    const created = await prisma.portalEnrolment.create({
      data: {
        id: `enr-${Date.now()}-${randomInt(100, 999)}`,
        applicantName: parsed.data.applicantName,
        role: parsed.data.role,
        centreName: parsed.data.centreName,
        district: parsed.data.district,
        documentType: parsed.data.documentType,
        documentRef: maskedRef,
        documentRefEncrypted: encryptPii(rawRef),
        uploadedFileJson: uploadedFile,
        status: 'SUBMITTED',
      },
    })

    await recordAuditEvent({
      req,
      module: 'enrolment',
      action: 'CREATE_ENROLMENT',
      recordId: created.id,
      updatedValue: {
        applicantName: created.applicantName,
        district: created.district,
        centreName: created.centreName,
        documentType: created.documentType,
      },
    })

    res.status(201).json({ ok: true, item: serialize(created) })
  })
})

/**
 * POST /api/enrolments/bulk - Bulk student onboarding
 */
enrolmentRouter.post('/bulk', requirePermission('enrolment:manage'), async (req, res) => {
  const schema = z.object({
    rows: z.array(createSchema).min(1).max(200),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid bulk onboarding rows' })
    return
  }

  let createdCount = 0
  const skipped: { applicantName: string; reason: string }[] = []

  for (const row of parsed.data.rows) {
    const rawRef = row.documentRef ?? 'BULK-DOC'
    const maskedRef = maskPii(rawRef)
    const dup = await prisma.portalEnrolment.findFirst({
      where: {
        applicantName: { equals: row.applicantName, mode: 'insensitive' },
        documentType: row.documentType,
        documentRef: maskedRef,
      },
    })
    if (dup) {
      skipped.push({ applicantName: row.applicantName, reason: 'Duplicate record' })
      continue
    }
    await prisma.portalEnrolment.create({
      data: {
        id: `enr-${Date.now()}-${randomInt(1000, 9999)}`,
        applicantName: row.applicantName,
        role: row.role,
        centreName: row.centreName,
        district: row.district,
        documentType: row.documentType,
        documentRef: maskedRef,
        documentRefEncrypted: encryptPii(rawRef),
        status: 'SUBMITTED',
      },
    })
    createdCount++
  }

  await recordAuditEvent({
    req,
    module: 'enrolment',
    action: 'BULK_ENROLMENT',
    updatedValue: { createdCount, skippedCount: skipped.length },
  })

  res.status(201).json({ ok: true, createdCount, skipped })
})

/**
 * POST /api/enrolments/:id/verify - Verify documents & issue USID, or Reject / Request Revision
 */
enrolmentRouter.post('/:id/verify', requirePermission('enrolment:approve'), async (req, res) => {
  const id = String(req.params.id)
  const parsed = z
    .object({
      decision: z.enum(['APPROVE', 'REJECT', 'REVISION_REQUESTED']).default('APPROVE'),
      remarks: z.string().trim().max(300).optional(),
    })
    .safeParse(req.body ?? {})

  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid verification payload' })
    return
  }

  const existing = await prisma.portalEnrolment.findUnique({
    where: { id },
    omit: { mobileDobEncrypted: true, mobileDocumentEncrypted: true },
  })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Enrolment record not found' })
    return
  }

  if (parsed.data.decision !== 'APPROVE') {
    const updated = await prisma.portalEnrolment.update({
      where: { id },
      data: { status: parsed.data.decision },
    })
    await recordAuditEvent({
      req,
      module: 'enrolment',
      action: parsed.data.decision === 'REJECT' ? 'REJECT_ENROLMENT' : 'REVISION_ENROLMENT',
      recordId: id,
      previousValue: { status: existing.status },
      updatedValue: { status: updated.status, remarks: parsed.data.remarks ?? null },
    })
    res.json({ ok: true, item: serialize(updated) })
    return
  }

  const prefix = existing.role === 'TEACHER' ? 'OD-TCH-2026' : 'OD-SIOS-2026'
  const usid = existing.usid ?? `${prefix}-${String(randomInt(10000, 99999))}`

  const updated = await prisma.portalEnrolment.update({
    where: { id },
    data: { status: 'VERIFIED', usid },
  })

  const sms = await sendTransactionalSms('9876543210', 'USID_ISSUED', { usid })

  await recordAuditEvent({
    req,
    module: 'enrolment',
    action: 'VERIFY_ENROLMENT_USID',
    recordId: id,
    previousValue: { status: existing.status, usid: existing.usid },
    updatedValue: { status: updated.status, usid: updated.usid },
  })

  res.json({ ok: true, item: serialize(updated), sms })
})

/**
 * POST /api/enrolments/:id/bse-roll - Map verified USID to BSE Roll No.
 */
enrolmentRouter.post('/:id/bse-roll', requirePermission('enrolment:manage'), async (req, res) => {
  const id = String(req.params.id)
  const parsed = z.object({ bseRollNo: z.string().trim().min(3).max(40).toUpperCase() }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid BSE Roll No. (minimum 3 characters).' })
    return
  }

  const existing = await prisma.portalEnrolment.findUnique({
    where: { id },
    omit: { mobileDobEncrypted: true, mobileDocumentEncrypted: true },
  })
  if (!existing || existing.status !== 'VERIFIED' || !existing.usid) {
    res.status(400).json({ ok: false, error: 'Student must be verified with a USID before BSE Roll mapping.' })
    return
  }

  const dup = await prisma.portalEnrolment.findFirst({
    where: { bseRollNo: parsed.data.bseRollNo, id: { not: id } },
  })
  if (dup) {
    res.status(409).json({ ok: false, error: `BSE Roll No. '${parsed.data.bseRollNo}' is already mapped to another student.` })
    return
  }

  const updated = await prisma.portalEnrolment.update({
    where: { id },
    data: { bseRollNo: parsed.data.bseRollNo },
  })

  await recordAuditEvent({
    req,
    module: 'enrolment',
    action: 'MAP_BSE_ROLL',
    recordId: id,
    previousValue: { bseRollNo: existing.bseRollNo },
    updatedValue: { usid: updated.usid, bseRollNo: updated.bseRollNo },
  })

  res.json({ ok: true, item: serialize(updated) })
})

/**
 * POST /api/enrolments/bse-bulk - Bulk map USIDs to BSE Roll Numbers
 */
enrolmentRouter.post('/bse-bulk', requirePermission('enrolment:manage'), async (req, res) => {
  const schema = z.object({
    mappings: z.array(z.object({ usid: z.string().trim().min(3), bseRollNo: z.string().trim().min(3).toUpperCase() })).min(1).max(500),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid bulk BSE mapping payload' })
    return
  }

  let mappedCount = 0
  const failed: { usid: string; reason: string }[] = []

  for (const row of parsed.data.mappings) {
    const target = await prisma.portalEnrolment.findFirst({
      where: { usid: row.usid, status: 'VERIFIED' },
    })
    if (!target) {
      failed.push({ usid: row.usid, reason: 'Verified USID not found' })
      continue
    }
    const dup = await prisma.portalEnrolment.findFirst({
      where: { bseRollNo: row.bseRollNo, id: { not: target.id } },
    })
    if (dup) {
      failed.push({ usid: row.usid, reason: `Duplicate BSE Roll ${row.bseRollNo}` })
      continue
    }
    await prisma.portalEnrolment.update({
      where: { id: target.id },
      data: { bseRollNo: row.bseRollNo },
    })
    mappedCount++
  }

  await recordAuditEvent({
    req,
    module: 'enrolment',
    action: 'BULK_BSE_MAP',
    updatedValue: { mappedCount, failedCount: failed.length },
  })

  res.json({ ok: true, mappedCount, failed })
})
