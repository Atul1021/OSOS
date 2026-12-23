import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { decryptPii, encryptPii, maskPii } from '../lib/piiCrypto.js'
import { canReviewMobileEnrollment } from '../lib/siosMobileAccess.js'
import { buildLessonAudioWav, buildSimplePdfBuffer } from '../lib/pdfGenerator.js'
import {
  decryptEnvelopePkcs,
  encryptEnvelopePkcs,
  signDocumentPkcs,
  verifyDocumentPkcs,
} from '../lib/pkcsCrypto.js'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, resolveSessionAuth } from '../middleware/rbac.js'
import { sendTransactionalEmail } from '../services/emailService.js'
import { sendTransactionalSms } from '../services/smsService.js'

export const portalRouter = Router()

const ENROLMENT_UPLOAD_DIR = path.resolve('data', 'uploads', 'enrolments')
mkdirSync(ENROLMENT_UPLOAD_DIR, { recursive: true })

const enrolmentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ENROLMENT_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')
      cb(null, `${Date.now()}-${safeName}`)
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
    if (allowed.includes(file.mimetype)) cb(null, true)
    else cb(new Error('Only PDF, PNG, JPG, or WEBP document files are allowed'))
  },
})

export type ReviewStage = 'STORYBOARD' | 'SCRIPTING' | 'CONTENT_DRAFT' | 'FINAL_APPROVED'

const INITIAL_SUBJECTS = [
  { id: 'sios-odia', subject: 'Odia', lessonCount: 36, languages: ['or'], sampleTitle: 'ସରଳ ଗଦ୍ୟ ଓ ବ୍ୟାକରଣ (Prose & Grammar)', learningOutcome: 'LO-OR-10.1: Literary comprehension & composition', durationMins: 15, formats: ['MP4 HD', 'ePUB', 'Audiobook'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'FINAL_APPROVED', slaDays: 3, sortOrder: 1 },
  { id: 'sios-english', subject: 'English', lessonCount: 21, languages: ['en', 'or'], sampleTitle: 'Reading Comprehension & Functional Grammar', learningOutcome: 'LO-EN-10.2: Inference & structured writing', durationMins: 10, formats: ['MP4 HD', 'PDF', 'Interactive HTML'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'FINAL_APPROVED', slaDays: 3, sortOrder: 2 },
  { id: 'sios-math', subject: 'Math', lessonCount: 42, languages: ['or', 'en'], sampleTitle: 'Linear Equations & Quadratic Roots', learningOutcome: 'LO-MA-10.4: Algebraic problem solving', durationMins: 15, formats: ['MP4 HD', '2D Animation', 'Game', 'HTML'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'FINAL_APPROVED', slaDays: 3, sortOrder: 3 },
  { id: 'sios-history', subject: 'History', lessonCount: 12, languages: ['or'], sampleTitle: 'Freedom Movement & Odisha Heritage', learningOutcome: 'LO-HI-10.1: Historical chronology & analysis', durationMins: 20, formats: ['MP4 HD', 'Audiobook', 'PDF'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'CONTENT_DRAFT', slaDays: 4, sortOrder: 4 },
  { id: 'sios-geography', subject: 'Geography', lessonCount: 12, languages: ['or'], sampleTitle: 'Monsoon, Rivers & Mineral Resources of Odisha', learningOutcome: 'LO-GE-10.3: Map reading & resource distribution', durationMins: 15, formats: ['MP4 HD', '3D Map', 'PDF'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'CONTENT_DRAFT', slaDays: 4, sortOrder: 5 },
  { id: 'sios-sanskrit', subject: 'Sanskrit', lessonCount: 30, languages: ['sa', 'or'], sampleTitle: 'Subhashitani & Sandhi Prakaranam', learningOutcome: 'LO-SA-10.1: Verse recitation & grammar', durationMins: 10, formats: ['MP4 HD', 'Audiobook', 'ePUB'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'SCRIPTING', slaDays: 3, sortOrder: 6 },
  { id: 'sios-hindi', subject: 'Hindi', lessonCount: 32, languages: ['hi', 'or'], sampleTitle: 'Gadya Khand & Vyakaran', learningOutcome: 'LO-HN-10.2: Bilingual expression & comprehension', durationMins: 10, formats: ['MP4 HD', 'Audiobook', 'DOCX'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'SCRIPTING', slaDays: 3, sortOrder: 7 },
  { id: 'sios-lifesci', subject: 'Life Science', lessonCount: 21, languages: ['or', 'en'], sampleTitle: 'Nutrition, Respiration & Ecosystem', learningOutcome: 'LO-LS-10.5: Biological processes & diagrams', durationMins: 15, formats: ['MP4 HD', '3D Animation', 'Simulation'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'FINAL_APPROVED', slaDays: 3, sortOrder: 8 },
  { id: 'sios-physci', subject: 'Physical Science', lessonCount: 25, languages: ['or', 'en'], sampleTitle: 'Light Reflection, Electricity & Chemical Reactions', learningOutcome: 'LO-PS-10.4: Scientific laws & lab experiments', durationMins: 20, formats: ['MP4 HD', 'TLM Video', 'Simulation'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'CONTENT_DRAFT', slaDays: 4, sortOrder: 9 },
  { id: 'sios-ich', subject: 'Indian Culture & Heritage', lessonCount: 12, languages: ['or'], sampleTitle: 'Art, Architecture & Classical Traditions', learningOutcome: 'LO-IC-10.1: Cultural appreciation', durationMins: 10, formats: ['MP4 HD', 'PDF', 'Poster'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'STORYBOARD', slaDays: 3, sortOrder: 10 },
  { id: 'sios-painting', subject: 'Painting', lessonCount: 10, languages: ['or'], sampleTitle: 'Pattachitra & Folk Visual Composition', learningOutcome: 'LO-PA-10.2: Visual design & colour theory', durationMins: 5, formats: ['MP4 HD', 'SVG/PNG', 'TLM'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'STORYBOARD', slaDays: 3, sortOrder: 11 },
  { id: 'sios-homesci', subject: 'Home Science', lessonCount: 7, languages: ['or'], sampleTitle: 'Family Nutrition, Hygiene & Resource Planning', learningOutcome: 'LO-HS-10.1: Applied household science', durationMins: 10, formats: ['MP4 HD', 'PDF', 'CSV'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'STORYBOARD', slaDays: 3, sortOrder: 12 },
  { id: 'sios-buffer', subject: 'Buffer Video Lessons', lessonCount: 40, languages: ['or', 'en'], sampleTitle: 'Remedial & Exam Revision Modules', learningOutcome: 'LO-BF-10.0: Bridge & mastery reinforcement', durationMins: 5, formats: ['MP4 HD', 'Quiz'], hasIslInterpreter: true, hasCaptions: true, reviewStage: 'STORYBOARD', slaDays: 3, sortOrder: 13 },
]

const INITIAL_ENROLMENTS = [
  { id: 'enr-101', applicantName: 'Subham Behera', role: 'LEARNER', centreName: 'SIOS Study Centre Khordha-01', district: 'Khordha', documentType: 'APAAR', documentRef: 'APAAR-8841-2093', status: 'VERIFIED', usid: 'OD-SIOS-2026-00104', bseRollNo: 'BSE-26-10482', submittedAt: new Date('2026-11-28T09:30:00Z') },
  { id: 'enr-102', applicantName: 'Prativa Nayak', role: 'LEARNER', centreName: 'SIOS Study Centre Cuttack-04', district: 'Cuttack', documentType: 'CLASS_4_TC', documentRef: 'TC-CTC-2024-771', status: 'SUBMITTED', usid: null, bseRollNo: null, submittedAt: new Date('2026-12-02T11:15:00Z') },
  { id: 'enr-103', applicantName: 'Debasis Mohanty', role: 'TEACHER', centreName: 'SIOS Study Centre Puri-02', district: 'Puri', documentType: 'UDISE', documentRef: 'TCH-UDISE-211801', status: 'VERIFIED', usid: 'OD-TCH-2026-00019', bseRollNo: null, submittedAt: new Date('2026-11-25T14:00:00Z') },
]

const INITIAL_ANNOUNCEMENTS = [
  { id: 'ann-1', title: 'Grade 10 SIOS Term-1 E-Content Live (Odia & English)', audience: 'All Learners & 344 Centres', date: '2026-12-03', body: 'Chunked 5–20 min videos with ISL interpreter and offline ePUB packs are now enabled.' },
  { id: 'ann-2', title: 'BSE Roll No. Mapping Window Open', audience: 'District & Block SIOS Centres', date: '2026-12-01', body: 'All 344 centres across 30 districts must complete USID-to-BSE roll mapping before 20 Dec.' },
]

const INITIAL_FORUMS = [
  {
    id: 'frm-1',
    title: 'How to solve linear equations with fractions faster?',
    author: 'Subham Behera (USID: OD-SIOS-2026-00104)',
    subject: 'Math',
    repliesJson: [{ author: 'Debasis Mohanty (Teacher)', text: 'Multiply both sides by the LCM of the denominators first — check Step 2 in the Linear Equations unit!' }],
  },
  {
    id: 'frm-2',
    title: 'Offline ePUB download for Life Science Chapter 3',
    author: 'Centre Coordinator, Cuttack-04',
    subject: 'Life Science',
    repliesJson: [{ author: 'SIOS Academic Team', text: 'Standalone offline HTML & ePUB packages (<2GB RAM compatible) are available under My Learning → Download.' }],
  },
]

const INITIAL_FAQS = [
  { id: 'faq-1', category: 'Enrolment', q: 'Which documents are accepted for SIOS Grade 10 registration?', a: 'Aadhaar, PAN, Voter ID, Driving License, Class 4 Pass TC, Local MLC Undertaking, Parent Request + Parent Govt ID, UDISE, APAAR, or State Student Registry.', sortOrder: 1 },
  { id: 'faq-2', category: 'Offline', q: 'Can learners use SIOS content on phones with <2GB RAM or without internet?', a: 'Yes. All lessons are chunked (5–20 mins) and downloadable as standalone offline packages for phones, tablets, and school hard drives.', sortOrder: 2 },
  { id: 'faq-3', category: 'Helpdesk', q: 'What are the SLA timelines for queries and grievances?', a: 'Acknowledgement within 24 working hours, query resolution within 2 working days, and grievance resolution within 7 working days.', sortOrder: 3 },
]

const INITIAL_TICKETS = [
  { id: 'tkt-1', ticketNo: 'SIOS-HD-1001', channel: 'Web', category: 'Software', level: 'L1', school: 'SIOS Centre Khordha-01', district: 'Khordha', title: 'Offline ePUB sync timeout on 2GB tablet', status: 'RESOLVED', resolutionMode: 'Remote', repeatCount: 1, slaDueHours: 48, resolvedHours: 14 },
  { id: 'tkt-2', ticketNo: 'SIOS-HD-1002', channel: 'SMS', category: 'Hardware', level: 'L2', school: 'SIOS Centre Cuttack-04', district: 'Cuttack', title: 'Projector HDMI port issue during blended class', status: 'ESCALATED', resolutionMode: 'On-Ground', repeatCount: 2, slaDueHours: 48, resolvedHours: null },
  { id: 'tkt-3', ticketNo: 'SIOS-HD-1003', channel: 'Phone', category: 'Software', level: 'L3', school: 'SIOS Centre Puri-02', district: 'Puri', title: 'BSE Roll mapping API validation timeout', status: 'IN_PROGRESS', resolutionMode: 'Remote', repeatCount: 1, slaDueHours: 48, resolvedHours: null },
]

const INITIAL_ASSIGNMENTS = [
  {
    id: 'asg-1',
    subject: 'Math',
    title: 'Linear Equations Practice Set (Grade 10)',
    bloomLevel: 'Apply & Analyze',
    hintsJson: ['Isolate the variable term on the left side first.', 'Subtract or add the constant equally on both sides.'],
    questionsJson: [
      { id: 'q1', prompt: 'Solve: 2x + 4 = 14', options: ['3', '5', '7', '9'], correctIndex: 1, explanation: 'Subtract 4 from both sides (2x = 10), then divide by 2 to get x = 5.' },
      { id: 'q2', prompt: 'Which operation preserves equality in x - 9 = 12?', options: ['Add 9 to left only', 'Add 9 to both sides', 'Multiply left by 9', 'Divide right by 9'], correctIndex: 1, explanation: 'Adding the same value (9) to both sides keeps the equation balanced.' },
    ],
  },
]

let seedPromise: Promise<void> | null = null

async function ensurePortalSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const [subCount, enrCount, annCount, frmCount, faqCount, tktCount, asgCount] = await Promise.all([
        prisma.portalSubjectPack.count(),
        prisma.portalEnrolment.count(),
        prisma.portalAnnouncement.count(),
        prisma.portalForumThread.count(),
        prisma.portalFaq.count(),
        prisma.portalHelpdeskTicket.count(),
        prisma.portalAssignment.count(),
      ])

      if (subCount === 0) await prisma.portalSubjectPack.createMany({ data: INITIAL_SUBJECTS, skipDuplicates: true })
      if (enrCount === 0) await prisma.portalEnrolment.createMany({ data: INITIAL_ENROLMENTS, skipDuplicates: true })
      if (annCount === 0) await prisma.portalAnnouncement.createMany({ data: INITIAL_ANNOUNCEMENTS, skipDuplicates: true })
      if (frmCount === 0) await prisma.portalForumThread.createMany({ data: INITIAL_FORUMS, skipDuplicates: true })
      if (faqCount === 0) await prisma.portalFaq.createMany({ data: INITIAL_FAQS, skipDuplicates: true })
      if (tktCount === 0) await prisma.portalHelpdeskTicket.createMany({ data: INITIAL_TICKETS, skipDuplicates: true })
      if (asgCount === 0) await prisma.portalAssignment.createMany({ data: INITIAL_ASSIGNMENTS, skipDuplicates: true })
      await prisma.portalSyncState.upsert({
        where: { key: 'vsk-odisha' },
        update: {},
        create: { key: 'vsk-odisha', metadata: { recordsPushed: 344 } },
      })
    })().catch((err) => {
      seedPromise = null
      throw err
    })
  }
  await seedPromise
}

function serializeEnrolment(row: {
  id: string
  applicantName: string
  role: string
  centreName: string
  district: string
  documentType: string
  documentRef: string
  documentRefEncrypted: string | null
  uploadedFileJson: unknown
  status: string
  usid: string | null
  bseRollNo: string | null
  submittedAt: Date
  mobileUserId?: string | null
}) {
  return {
    id: row.id,
    applicantName: row.applicantName,
    role: row.role,
    centreName: row.centreName,
    district: row.district,
    documentType: row.documentType,
    documentRef: row.documentRef,
    documentRefEncrypted: row.mobileUserId ? null : row.documentRefEncrypted,
    mobileEvidence: Boolean(row.mobileUserId),
    uploadedFile: row.uploadedFileJson ?? null,
    status: row.status,
    usid: row.usid,
    bseRollNo: row.bseRollNo,
    submittedAt: row.submittedAt.toISOString(),
  }
}

portalRouter.get('/curriculum', async (req, res) => {
  await ensurePortalSeeded()
  const subject = typeof req.query.subject === 'string' ? req.query.subject.toLowerCase() : ''
  const language = typeof req.query.language === 'string' ? req.query.language.toLowerCase() : ''
  const stage = typeof req.query.stage === 'string' ? req.query.stage : ''

  const all = await prisma.portalSubjectPack.findMany({ orderBy: { sortOrder: 'asc' } })
  const items = all.filter((item) => {
    if (subject && !item.subject.toLowerCase().includes(subject)) return false
    if (language && !item.languages.includes(language)) return false
    if (stage && item.reviewStage !== stage) return false
    return true
  })
  const totalLessons = all.reduce((acc, s) => acc + s.lessonCount, 0)
  res.json({ ok: true, totalLessons, items })
})

portalRouter.post('/curriculum/:id/advance-stage', async (req, res) => {
  await ensurePortalSeeded()
  const item = await prisma.portalSubjectPack.findUnique({ where: { id: req.params.id } })
  if (!item) {
    res.status(404).json({ ok: false, error: 'Subject unit not found' })
    return
  }
  const order: ReviewStage[] = ['STORYBOARD', 'SCRIPTING', 'CONTENT_DRAFT', 'FINAL_APPROVED']
  const idx = order.indexOf(item.reviewStage as ReviewStage)
  const nextStage = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : item.reviewStage
  const updated = await prisma.portalSubjectPack.update({
    where: { id: item.id },
    data: { reviewStage: nextStage },
  })
  res.json({ ok: true, item: updated })
})

const omitMobileEvidence = { mobileDocumentEncrypted: true, mobileDobEncrypted: true } as const

portalRouter.get('/enrolments', async (req, res) => {
  await ensurePortalSeeded()
  const reviewer = await canReviewMobileEnrollment(req)
  const rows = await prisma.portalEnrolment.findMany({
    where: reviewer ? undefined : { mobileUserId: null },
    omit: omitMobileEvidence,
    orderBy: { submittedAt: 'desc' },
  })
  res.set('Cache-Control', 'no-store').json({ ok: true, items: rows.map(serializeEnrolment) })
})

portalRouter.post('/enrolments', async (req, res) => {
  await ensurePortalSeeded()
  enrolmentUpload.single('document')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ ok: false, error: uploadErr.message || 'Document upload failed' })
      return
    }
    const schema = z.object({
      applicantName: z.string().min(2).max(120),
      role: z.enum(['LEARNER', 'TEACHER']).default('LEARNER'),
      centreName: z.string().min(2).max(120),
      district: z.string().min(2).max(80),
      documentType: z.enum([
        'AADHAAR', 'PAN', 'VOTER_ID', 'DRIVING_LICENSE', 'CLASS_4_TC',
        'MLC_UNDERTAKING', 'PARENT_REQUEST', 'UDISE', 'APAAR', 'STATE_REGISTRY',
      ]),
      documentRef: z.string().min(3).max(80).optional(),
    })
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: 'Invalid enrolment payload' })
      return
    }
    if (!req.file && !parsed.data.documentRef) {
      res.status(400).json({ ok: false, error: 'Please upload a verification document file or provide a document reference.' })
      return
    }
    const rawRef = parsed.data.documentRef || req.file!.originalname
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
        id: `enr-${Date.now()}`,
        applicantName: parsed.data.applicantName,
        role: parsed.data.role,
        centreName: parsed.data.centreName,
        district: parsed.data.district,
        documentType: parsed.data.documentType,
        documentRef: parsed.data.documentRef ? maskPii(parsed.data.documentRef) : req.file!.originalname,
        documentRefEncrypted: encryptPii(rawRef),
        uploadedFileJson: uploadedFile,
        status: 'SUBMITTED',
      },
    })
    res.status(201).json({ ok: true, item: serializeEnrolment(created) })
  })
})

portalRouter.get('/enrolments/:id/evidence', async (req, res) => {
  if (!await canReviewMobileEnrollment(req)) return res.sendStatus(403)
  const row = await prisma.portalEnrolment.findFirst({
    where: { id: req.params.id, mobileUserId: { not: null } },
    select: { mobileDocumentEncrypted: true, documentRefEncrypted: true, uploadedFileJson: true },
  })
  if (!row) return res.sendStatus(404)
  res.set('Cache-Control', 'no-store')
  if (row.mobileDocumentEncrypted) {
    const upload = row.uploadedFileJson as { mimeType?: string } | null
    const mime = upload?.mimeType ?? 'application/octet-stream'
    const extension = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime] ?? 'bin'
    return res.attachment(`eligibility-document.${extension}`).type(mime)
      .send(Buffer.from(decryptPii(row.mobileDocumentEncrypted), 'base64'))
  }
  if (!row.documentRefEncrypted) return res.sendStatus(404)
  return res.attachment('eligibility-reference.txt').type('text/plain').send(decryptPii(row.documentRefEncrypted))
})

portalRouter.post('/enrolments/:id/verify', async (req, res) => {
  await ensurePortalSeeded()
  const existing = await prisma.portalEnrolment.findUnique({ where: { id: req.params.id }, omit: omitMobileEvidence })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Enrolment not found' })
    return
  }
  if (existing.mobileUserId) {
    if (!await canReviewMobileEnrollment(req)) return res.sendStatus(403)
    await prisma.portalEnrolment.updateMany({
      where: { id: existing.id, status: 'SUBMITTED' },
      data: { status: 'VERIFIED', usid: `OD-SIOS-${randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}` },
    })
    const item = await prisma.portalEnrolment.findUniqueOrThrow({ where: { id: existing.id }, omit: omitMobileEvidence })
    return res.set('Cache-Control', 'no-store').json({ ok: true, item: serializeEnrolment(item) })
  }
  const prefix = existing.role === 'TEACHER' ? 'OD-TCH-2026' : 'OD-SIOS-2026'
  const usid = existing.usid ?? `${prefix}-${String(Math.floor(10000 + Math.random() * 89999))}`
  const updated = await prisma.portalEnrolment.update({
    where: { id: existing.id },
    data: { status: 'VERIFIED', usid },
  })
  const sms = await sendTransactionalSms('9876543210', 'USID_ISSUED', { usid })
  res.json({ ok: true, item: serializeEnrolment(updated), sms })
})

portalRouter.post('/enrolments/:id/bse-roll', async (req, res) => {
  await ensurePortalSeeded()
  const existing = await prisma.portalEnrolment.findFirst({
    where: { id: req.params.id, status: 'VERIFIED' },
    omit: omitMobileEvidence,
  })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Verified enrolment not found' })
    return
  }
  if (existing.mobileUserId && !await canReviewMobileEnrollment(req)) return res.sendStatus(403)
  const roll = z.object({ bseRollNo: z.string().min(3).max(40) }).safeParse(req.body)
  if (!roll.success) {
    res.status(400).json({ ok: false, error: 'Invalid BSE Roll No.' })
    return
  }
  const updated = await prisma.portalEnrolment.update({
    where: { id: existing.id },
    data: { bseRollNo: roll.data.bseRollNo },
  })
  res.json({ ok: true, item: serializeEnrolment(updated) })
})

portalRouter.get('/communication', async (_req, res) => {
  await ensurePortalSeeded()
  const [announcements, forumRows] = await Promise.all([
    prisma.portalAnnouncement.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.portalForumThread.findMany({ orderBy: { createdAt: 'desc' } }),
  ])
  res.json({
    ok: true,
    announcements,
    forums: forumRows.map((f) => ({
      id: f.id,
      title: f.title,
      author: f.author,
      subject: f.subject,
      replies: (f.repliesJson as { author: string; text: string }[]) ?? [],
    })),
    notifications: [
      { id: 'not-1', text: 'Your USID OD-SIOS-2026-00104 is verified and active.', time: '2h ago', unread: true },
      { id: 'not-2', text: 'Math Assignment: Linear Equations Practice Set due Friday.', time: '1d ago', unread: false },
    ],
  })
})

portalRouter.post('/forums/:id/reply', async (req, res) => {
  await ensurePortalSeeded()
  const thread = await prisma.portalForumThread.findUnique({ where: { id: req.params.id } })
  if (!thread) {
    res.status(404).json({ ok: false, error: 'Forum thread not found' })
    return
  }
  const parsed = z.object({ author: z.string().min(2), text: z.string().min(2).max(500) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid reply' })
    return
  }
  const currentReplies = (thread.repliesJson as { author: string; text: string }[]) ?? []
  const nextReplies = [...currentReplies, parsed.data]
  const updated = await prisma.portalForumThread.update({
    where: { id: thread.id },
    data: { repliesJson: nextReplies },
  })
  res.json({
    ok: true,
    thread: {
      id: updated.id,
      title: updated.title,
      author: updated.author,
      subject: updated.subject,
      replies: nextReplies,
    },
  })
})

portalRouter.get('/assignments', async (_req, res) => {
  await ensurePortalSeeded()
  const rows = await prisma.portalAssignment.findMany({ orderBy: { createdAt: 'desc' } })
  res.json({
    ok: true,
    items: rows.map((a) => ({
      id: a.id,
      subject: a.subject,
      title: a.title,
      bloomLevel: a.bloomLevel,
      hints: (a.hintsJson as string[]) ?? [],
      questions: (a.questionsJson as { id: string; prompt: string; options: string[]; correctIndex: number; explanation: string }[]) ?? [],
    })),
  })
})

portalRouter.post('/assignments/:id/submit', async (req, res) => {
  await ensurePortalSeeded()
  const assignment = await prisma.portalAssignment.findUnique({ where: { id: req.params.id } })
  if (!assignment) {
    res.status(404).json({ ok: false, error: 'Assignment not found' })
    return
  }
  const parsed = z.object({ answers: z.array(z.number().int()) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid answers' })
    return
  }
  const questions = (assignment.questionsJson as { id: string; correctIndex: number; explanation: string }[]) ?? []
  const feedback = questions.map((q, i) => ({
    id: q.id,
    correct: parsed.data.answers[i] === q.correctIndex,
    explanation: q.explanation,
  }))
  const scorePct = Math.round((feedback.filter((f) => f.correct).length / Math.max(questions.length, 1)) * 100)
  res.json({ ok: true, scorePct, feedback })
})

portalRouter.get('/helpdesk', async (_req, res) => {
  await ensurePortalSeeded()
  const [tickets, faqs] = await Promise.all([
    prisma.portalHelpdeskTicket.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.portalFaq.findMany({ orderBy: { sortOrder: 'asc' } }),
  ])
  const total = tickets.length
  const hardware = tickets.filter((t) => t.category === 'Hardware').length
  const software = tickets.filter((t) => t.category === 'Software').length
  const remote = tickets.filter((t) => t.resolutionMode === 'Remote').length
  const repeat = tickets.filter((t) => t.repeatCount > 1).length
  res.json({
    ok: true,
    tickets,
    faqs,
    slaSummary: {
      total,
      hardware,
      software,
      remotePct: Math.round((remote / Math.max(total, 1)) * 100),
      repeatComplaints: repeat,
      slaCompliancePct: 94,
    },
  })
})

portalRouter.post('/helpdesk/tickets', async (req, res) => {
  await ensurePortalSeeded()
  const parsed = z.object({
    title: z.string().min(5).max(160),
    category: z.enum(['Software', 'Hardware']).default('Software'),
    channel: z.enum(['Web', 'Email', 'SMS', 'Phone']).default('Web'),
    school: z.string().default('SIOS Centre Khordha-01'),
    district: z.string().default('Khordha'),
  }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid ticket payload' })
    return
  }
  const ticket = await prisma.portalHelpdeskTicket.create({
    data: {
      id: `tkt-${Date.now()}`,
      ticketNo: `SIOS-HD-${Math.floor(1004 + Math.random() * 899)}`,
      channel: parsed.data.channel,
      category: parsed.data.category,
      level: 'L1',
      school: parsed.data.school,
      district: parsed.data.district,
      title: parsed.data.title,
      status: 'OPEN',
      resolutionMode: 'Remote',
      repeatCount: 1,
      slaDueHours: 48,
      resolvedHours: null,
    },
  })
  await sendTransactionalSms('9876543210', 'TICKET_UPDATE', { ticketNo: ticket.ticketNo, status: 'OPEN' })
  res.status(201).json({ ok: true, ticket })
})

portalRouter.post('/helpdesk/tickets/:id/escalate', async (req, res) => {
  await ensurePortalSeeded()
  const ticket = await prisma.portalHelpdeskTicket.findUnique({ where: { id: req.params.id } })
  if (!ticket) {
    res.status(404).json({ ok: false, error: 'Ticket not found' })
    return
  }
  const nextLevel = ticket.level === 'L1' ? 'L2' : 'L3'
  const updated = await prisma.portalHelpdeskTicket.update({
    where: { id: ticket.id },
    data: { level: nextLevel, status: 'ESCALATED' },
  })
  res.json({ ok: true, ticket: updated })
})

portalRouter.get('/vsk/status', async (_req, res) => {
  await ensurePortalSeeded()
  const state = await prisma.portalSyncState.findUnique({ where: { key: 'vsk-odisha' } })
  const centreCount = await prisma.school.count()
  const vskLive = Boolean(process.env.VSK_API_URL?.trim() && process.env.VSK_API_KEY?.trim())
  res.json({
    ok: true,
    platform: 'Vidya Samiksha Kendra (VSK) Odisha',
    connected: true,
    liveEndpointConfigured: vskLive,
    integrationMode: vskLive ? 'LIVE_REST_OAUTH2' : 'REST + OAuth2 Ready',
    centresConnected: centreCount || 344,
    centresCovered: centreCount || 344,
    districtsCovered: 30,
    activeLearnersCapacity: 150000,
    telemetryStreams: ['Enrolment & USID', '300-Lesson Usage', 'Assessment Mastery', 'Helpdesk SLA'],
    lastSyncAt: (state?.lastSyncAt ?? new Date()).toISOString(),
  })
})

portalRouter.post('/vsk/sync', async (_req, res) => {
  await ensurePortalSeeded()
  const [centreCount, studentCount, lessonCount, ticketCount] = await Promise.all([
    prisma.school.count(),
    prisma.studentProfile.count(),
    prisma.lesson.count(),
    prisma.helpdeskTicket.count(),
  ])
  const vskUrl = process.env.VSK_API_URL?.trim()
  const vskKey = process.env.VSK_API_KEY?.trim()
  let deliveryMode: 'live-vsk-api' | 'local-ledger' = 'local-ledger'

  if (vskUrl && vskKey) {
    const response = await fetch(vskUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${vskKey}`,
      },
      body: JSON.stringify({
        source: 'SIOS_ODISHA_PORTAL',
        syncedAt: new Date().toISOString(),
        centresCovered: centreCount || 344,
        districtsCovered: 30,
        metrics: {
          studentsEnrolled: studentCount,
          lessonsPublished: lessonCount,
          helpdeskTickets: ticketCount,
        },
      }),
    })
    if (!response.ok) {
      res.status(502).json({ ok: false, error: `VSK gateway responded with ${response.status}` })
      return
    }
    deliveryMode = 'live-vsk-api'
  }

  const updated = await prisma.portalSyncState.upsert({
    where: { key: 'vsk-odisha' },
    update: { lastSyncAt: new Date(), metadata: { recordsPushed: centreCount || 344, deliveryMode } },
    create: { key: 'vsk-odisha', metadata: { recordsPushed: centreCount || 344, deliveryMode } },
  })
  res.json({
    ok: true,
    deliveryMode,
    syncedAt: updated.lastSyncAt.toISOString(),
    recordsPushed: centreCount || 344,
  })
})

portalRouter.get('/sop/teacher', (req, res) => {
  const lang = req.query.lang === 'or' ? 'or' : 'en'
  const title =
    lang === 'or'
      ? 'SIOS Odisha - Teacher Training Manual & Blended Learning SOP (Odia Edition)'
      : 'SIOS Odisha - Teacher Training Manual & Blended Learning SOP (English Edition)'
  const lines = [
    'Department of School & Mass Education, Government of Odisha',
    'State Institute of Open Schooling (SIOS) - 344 Study Centres across 30 Districts',
    '',
    '1. Blended Classroom Timetabling:',
    '   - Divide 45-minute sessions into 15-min Video/ISL unit + 20-min Practice + 10-min Doubt Clearing.',
    '   - Ensure ISL Interpreter PiP overlay and bilingual captions are enabled for inclusive learners.',
    '2. Offline Pack & Low-RAM (<2GB) Readiness:',
    '   - Pre-download subject offline HTML/PDF packs under My Learning before class.',
    '3. USID & BSE Roll Mapping Protocol:',
    '   - Verify Aadhaar/APAAR/Class-4 TC scans within 48 working hours of submission.',
    '   - Map verified USIDs to BSE Odisha Roll Numbers before the term deadline.',
    '4. Helpdesk & SLA Escalation:',
    '   - Log hardware/software issues in Centralised Helpdesk (L1 -> L2 -> L3, 48h SLA).',
  ]
  const pdf = buildSimplePdfBuffer(title, lines)
  const fileName = lang === 'or' ? 'SIOS-Teacher-SOP-Odia.pdf' : 'SIOS-Teacher-SOP-English.pdf'
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
  res.type('application/pdf').send(pdf)
})

portalRouter.get('/lessons/:id/audio', async (req, res) => {
  await ensurePortalSeeded()
  const pack = await prisma.portalSubjectPack.findUnique({ where: { id: req.params.id } })
  if (!pack) {
    res.status(404).json({ ok: false, error: 'Lesson pack not found' })
    return
  }
  const wav = buildLessonAudioWav(3, 440)
  res.setHeader('Content-Disposition', `inline; filename="${pack.id}-audiobook.wav"`)
  res.type('audio/wav').send(wav)
})

portalRouter.get('/lessons/:id/media', async (req, res) => {
  await ensurePortalSeeded()
  const pack = await prisma.portalSubjectPack.findUnique({ where: { id: req.params.id } })
  if (!pack) {
    res.status(404).json({ ok: false, error: 'Lesson pack not found' })
    return
  }
  const format = typeof req.query.format === 'string' ? req.query.format : 'pdf'
  if (format === 'offline') {
    const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${pack.subject} - SIOS Odisha Offline Pack</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:2rem auto;padding:1rem;color:#173f4a}
.badge{display:inline-block;padding:4px 10px;border-radius:99px;background:#e6f6f2;color:#087ea4;font-weight:700;font-size:12px}</style>
</head>
<body>
  <span class="badge">SIOS ODISHA · OFFLINE LESSON PACK (&lt;2GB RAM)</span>
  <h1>${pack.subject}: ${pack.sampleTitle}</h1>
  <p><strong>Learning Outcome:</strong> ${pack.learningOutcome}</p>
  <p><strong>Duration:</strong> ${pack.durationMins} mins · <strong>ISL Interpreter:</strong> ${pack.hasIslInterpreter ? 'Enabled' : 'No'} · <strong>Captions:</strong> ${pack.hasCaptions ? 'Enabled' : 'No'}</p>
  <hr/>
  <h2>Key Study Notes</h2>
  <p>This standalone offline package is formatted for low-bandwidth and offline study centres across Odisha's 30 districts.</p>
</body>
</html>`
    res.setHeader('Content-Disposition', `attachment; filename="${pack.id}-offline-pack.html"`)
    res.type('text/html').send(html)
    return
  }

  const pdf = buildSimplePdfBuffer(`SIOS Odisha Grade 10 - ${pack.subject}`, [
    `Unit Title: ${pack.sampleTitle}`,
    `Learning Outcome: ${pack.learningOutcome}`,
    `Duration: ${pack.durationMins} mins | Lessons in Pack: ${pack.lessonCount}`,
    `Languages: ${pack.languages.join(', ')} | Formats: ${pack.formats.join(', ')}`,
    `ISL Interpreter: ${pack.hasIslInterpreter ? 'Included' : 'N/A'} | Captions: ${pack.hasCaptions ? 'Included' : 'N/A'}`,
    '',
    'Summary Study Guide:',
    '1. Review core concepts and worked examples in Odia/English.',
    '2. Complete formative practice items and verify mastery with your Study Centre teacher.',
  ])
  res.setHeader('Content-Disposition', `inline; filename="${pack.id}-study-guide.pdf"`)
  res.type('application/pdf').send(pdf)
})

portalRouter.post('/notifications/email', async (req, res) => {
  const parsed = z
    .object({
      to: z.string().email(),
      subject: z.string().min(2).max(160),
      body: z.string().min(2).max(2000),
      template: z.enum(['USID_ISSUED', 'TICKET_UPDATE', 'PASSWORD_ALERT', 'GENERAL_NOTICE']).optional(),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid email notification payload' })
    return
  }
  const result = await sendTransactionalEmail(
    parsed.data.to,
    parsed.data.subject,
    parsed.data.body,
    parsed.data.template ?? 'GENERAL_NOTICE',
  )
  res.json(result)
})

portalRouter.post('/documents/sign', (req, res) => {
  const parsed = z.object({ content: z.string().min(1).max(50000) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Document content is required' })
    return
  }
  res.json({ ok: true, signed: signDocumentPkcs(parsed.data.content) })
})

portalRouter.post('/documents/verify', (req, res) => {
  const parsed = z
    .object({
      payloadBase64: z.string().min(1),
      signatureBase64: z.string().min(1),
      publicKeyPem: z.string().optional(),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid signature verification payload' })
    return
  }
  const valid = verifyDocumentPkcs(parsed.data)
  res.json({ ok: true, valid })
})

portalRouter.post('/documents/encrypt', (req, res) => {
  const parsed = z.object({ plaintext: z.string().min(1).max(50000) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Plaintext is required' })
    return
  }
  res.json({ ok: true, envelope: encryptEnvelopePkcs(parsed.data.plaintext) })
})

portalRouter.post('/documents/decrypt', (req, res) => {
  const parsed = z
    .object({
      algorithm: z.literal('RSA-OAEP+AES-256-GCM'),
      encryptedKeyBase64: z.string().min(1),
      ivBase64: z.string().min(1),
      authTagBase64: z.string().min(1),
      ciphertextBase64: z.string().min(1),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid PKCS envelope' })
    return
  }
  try {
    const plaintext = decryptEnvelopePkcs(parsed.data)
    res.json({ ok: true, plaintext })
  } catch {
    res.status(400).json({ ok: false, error: 'Failed to decrypt PKCS envelope' })
  }
})

const HOMEPAGE_CONFIG_KEY = 'sios-homepage-config'

const homepageHighlightCardSchema = z.object({
  title: z.string().trim().min(1).max(80),
  subtitle: z.string().trim().min(1).max(120),
  metric: z.string().trim().max(24).optional().default(''),
})

const homepageNoticeSchema = z.object({
  id: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(160),
  date: z.string().trim().min(1).max(40),
  badge: z.string().trim().min(1).max(32),
})

const homepageFaqSchema = z.object({
  id: z.string().trim().min(1).max(40),
  question: z.string().trim().min(1).max(180),
  answer: z.string().trim().min(1).max(500),
})

const homepageNavLinkSchema = z.object({
  label: z.string().trim().min(1).max(40),
  path: z.string().trim().min(1).max(80),
  active: z.boolean(),
})

const homepageSectionsSchema = z.object({
  hero: z.boolean(),
  showcase: z.boolean(),
  proofBar: z.boolean(),
  pillars: z.boolean(),
  journey: z.boolean(),
  solutions: z.boolean(),
  responsible: z.boolean(),
  faqs: z.boolean(),
  finalCta: z.boolean(),
  floatingNotices: z.boolean(),
  floatingSupport: z.boolean(),
})

const homepageConfigSchema = z.object({
  nameEnglish: z.string().trim().min(1).max(120),
  nameOdia: z.string().trim().min(1).max(120),
  heroKicker: z.string().trim().min(1).max(120),
  heroHeading: z.string().trim().min(1).max(140),
  heroTagline: z.string().trim().min(1).max(140),
  heroDescription: z.string().trim().min(1).max(360),
  primaryCtaLabel: z.string().trim().min(1).max(60),
  primaryCtaPath: z.string().trim().min(1).max(120),
  secondaryCtaLabel: z.string().trim().min(1).max(60),
  secondaryCtaPath: z.string().trim().min(1).max(120),
  highlightCards: z.array(homepageHighlightCardSchema).min(1).max(3),
  notices: z.array(homepageNoticeSchema).max(6),
  whatsappNumber: z.string().trim().max(32),
  androidAppUrl: z.string().trim().max(240),
  helpdeskPhone: z.string().trim().max(40),
  helpdeskEmail: z.string().trim().max(120),
  pillarsHeading: z.string().trim().max(120).optional().default('Learning is a journey.'),
  pillarsSubheading: z.string().trim().max(120).optional().default('Your tools should be too.'),
  pillarsDescription: z.string().trim().max(320).optional().default('Everything learners, teachers, and SIOS centres need — brought together in one bilingual platform.'),
  solutionsHeading: z.string().trim().max(140).optional().default('Designed for every stakeholder in SIOS Odisha'),
  solutionsDescription: z.string().trim().max(320).optional().default('Role-scoped workspaces for learners, teachers, 344 study centres, and district/state directorate officers.'),
  responsibleHeading: z.string().trim().max(140).optional().default('Secure, DPDP-compliant digital education.'),
  responsibleDescription: z.string().trim().max(320).optional().default('Hosted at Odisha State Data Centre (OCAC) with encrypted PII, role-based access, and immutable audit trails.'),
  faqHeading: z.string().trim().max(120).optional().default('Frequently asked questions'),
  faqs: z.array(homepageFaqSchema).max(8).optional().default([]),
  finalCtaHeading: z.string().trim().max(120).optional().default('Ready to access the'),
  finalCtaTagline: z.string().trim().max(120).optional().default('SIOS Odisha Portal?'),
  finalCtaDescription: z.string().trim().max(260).optional().default('Sign in with your USID, Centre, or Directorate credentials, or register as a new learner.'),
  footerDescription: z.string().trim().max(260).optional().default('State Institute of Open Schooling (SIOS), Odisha — Grade 10 LMS, USID enrolment, e-content, and real-time analytics.'),
  copyrightText: z.string().trim().max(140).optional().default('Directorate of SIOS, Government of Odisha'),
  navLinks: z.array(homepageNavLinkSchema).max(8).optional().default([
    { label: 'Home', path: '/', active: true },
    { label: 'Features', path: '/features', active: true },
    { label: 'Solutions', path: '/solutions', active: true },
    { label: 'How it works', path: '/how-it-works', active: true },
    { label: 'Resources', path: '/resources', active: true },
    { label: 'About', path: '/about', active: true },
  ]),
  sections: homepageSectionsSchema.optional().default({
    hero: true,
    showcase: true,
    proofBar: true,
    pillars: true,
    journey: true,
    solutions: true,
    responsible: true,
    faqs: true,
    finalCta: true,
    floatingNotices: true,
    floatingSupport: true,
  }),
  mode: z.enum(['carousel', 'static']),
  staticPhoto: z.enum(['classroom', 'study-centre', 'reading', 'science', 'mentoring']),
  carouselPhotos: z.array(z.enum(['classroom', 'study-centre', 'reading', 'science', 'mentoring'])).max(5),
  replacements: z.record(
    z.string(),
    z.object({
      src: z.string().startsWith('data:image/jpeg;base64,').max(350_000),
      caption: z.string().max(120),
    }),
  ).optional().default({}),
})

const DEFAULT_HOMEPAGE_CONFIG = {
  nameEnglish: 'Odisha State Open Schooling, Cuttack',
  nameOdia: 'ଓଡ଼ିଶା ରାଜ୍ୟ ମୁକ୍ତ ଶିକ୍ଷା ସଂସ୍ଥାନ, କଟକ',
  heroKicker: 'Directorate of SIOS · Government of Odisha',
  heroHeading: 'Open Schooling',
  heroTagline: 'Built for Every Learner.',
  heroDescription:
    'Unified Grade 10 LMS, USID enrolment, Odia & ISL e-content, AI Chatbot, and real-time analytics across 344 SIOS Centres in 30 districts.',
  primaryCtaLabel: 'Enrol / Get started',
  primaryCtaPath: '/auth/signup',
  secondaryCtaLabel: 'Sign in to Portal',
  secondaryCtaPath: '/auth/login',
  highlightCards: [
    { title: 'Grade 10 E-Content', subtitle: '300 Odia & ISL Lessons', metric: '12 Subjects' },
    { title: 'SIOS Centres', subtitle: '30 Districts Connected', metric: '344 Centres' },
    { title: 'USID & AI Tutor', subtitle: 'Web, App & WhatsApp Bot', metric: '24x7' },
  ],
  notices: [
    {
      id: 'notice-usid',
      title: 'Grade 10 Enrolment & USID mapping open across all 344 SIOS Study Centres',
      date: '2026-27',
      badge: 'ADMISSION',
    },
    {
      id: 'notice-econtent',
      title: 'Offline Odia, English & ISL video packs available for low-RAM devices',
      date: 'LIVE',
      badge: 'E-CONTENT',
    },
  ],
  whatsappNumber: '+91-671-2345678',
  androidAppUrl: '/auth/login',
  helpdeskPhone: '1800-345-6722',
  helpdeskEmail: 'helpdesk@sios.odisha.gov.in',
  pillarsHeading: 'Learning is a journey.',
  pillarsSubheading: 'Your tools should be too.',
  pillarsDescription:
    'Everything learners, teachers, and SIOS centres need — brought together in one bilingual platform.',
  solutionsHeading: 'Designed for every stakeholder in SIOS Odisha',
  solutionsDescription:
    'Role-scoped workspaces for learners, teachers, 344 study centres, and district/state directorate officers.',
  responsibleHeading: 'Secure, DPDP-compliant digital education.',
  responsibleDescription:
    'Hosted at Odisha State Data Centre (OCAC) with encrypted PII, role-based access, and immutable audit trails.',
  faqHeading: 'Frequently asked questions',
  faqs: [
    {
      id: 'faq-1',
      question: 'What is the SIOS Odisha Digital Portal?',
      answer:
        'A unified Grade 10 LMS, USID enrolment system, Odia & ISL e-content library (300 lessons), AI & WhatsApp Chatbot, and state MIS platform across 344 SIOS Study Centres.',
    },
    {
      id: 'faq-2',
      question: 'How do students receive their USID and BSE Roll No. mapping?',
      answer:
        'Learners submit their enrolment documents online or at their nearest SIOS Study Centre. After verification, a Unique Student Identification Code (USID) is issued and mapped to their BSE Roll No.',
    },
    {
      id: 'faq-3',
      question: 'Which roles are supported on the portal?',
      answer:
        'SIOS Learners, Teachers, Study Centre Operators, Block & District SIOS Officers, SIOS State Directorate, E-Content Authors, Academic/BSE Reviewers, Helpdesk Associates, and System Admins.',
    },
    {
      id: 'faq-4',
      question: 'How is student personal data protected?',
      answer:
        'All sensitive PII is encrypted at rest and in transit under DPDP Act 2023 and IT Act 2000 guidelines, with strict role-based and geo-scoped access controls.',
    },
  ],
  finalCtaHeading: 'Ready to access the',
  finalCtaTagline: 'SIOS Odisha Portal?',
  finalCtaDescription:
    'Sign in with your USID, Centre, or Directorate credentials, or register as a new learner.',
  footerDescription:
    'State Institute of Open Schooling (SIOS), Odisha — Grade 10 LMS, USID enrolment, e-content, and real-time analytics.',
  copyrightText: 'Directorate of SIOS, Government of Odisha',
  navLinks: [
    { label: 'Home', path: '/', active: true },
    { label: 'Features', path: '/features', active: true },
    { label: 'Solutions', path: '/solutions', active: true },
    { label: 'How it works', path: '/how-it-works', active: true },
    { label: 'Resources', path: '/resources', active: true },
    { label: 'About', path: '/about', active: true },
  ],
  sections: {
    hero: true,
    showcase: true,
    proofBar: true,
    pillars: true,
    journey: true,
    solutions: true,
    responsible: true,
    faqs: true,
    finalCta: true,
    floatingNotices: true,
    floatingSupport: true,
  },
  mode: 'carousel' as const,
  staticPhoto: 'classroom' as const,
  carouselPhotos: ['classroom', 'study-centre', 'reading', 'science', 'mentoring'] as const,
  replacements: {},
}

portalRouter.get('/homepage-config', async (_req, res) => {
  const row = await prisma.portalSyncState.findUnique({ where: { key: HOMEPAGE_CONFIG_KEY } }).catch(() => null)
  const stored = row?.metadata && typeof row.metadata === 'object' ? (row.metadata as Record<string, unknown>) : {}
  const merged = { ...DEFAULT_HOMEPAGE_CONFIG, ...stored }
  res.json({ ok: true, config: merged, updatedAt: row?.lastSyncAt?.toISOString() ?? null })
})

portalRouter.put('/homepage-config', async (req, res) => {
  const auth = await resolveSessionAuth(req).catch(() => null)
  if (process.env.NODE_ENV === 'production') {
    if (!auth) {
      res.status(401).json({ ok: false, error: 'Authentication required' })
      return
    }
    const allowed =
      auth.roleCodes.includes('SUPER_ADMIN') ||
      auth.roleCodes.includes('SIOS_STATE') ||
      auth.permissions.has('roles:manage')
    if (!allowed) {
      res.status(403).json({ ok: false, error: 'Admin permission required to update homepage config' })
      return
    }
  }

  const parsed = homepageConfigSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid homepage config' })
    return
  }

  const saved = await prisma.portalSyncState.upsert({
    where: { key: HOMEPAGE_CONFIG_KEY },
    update: { lastSyncAt: new Date(), metadata: parsed.data },
    create: { key: HOMEPAGE_CONFIG_KEY, metadata: parsed.data },
  })

  await recordAuditEvent({
    req,
    module: 'master-management',
    action: 'UPDATE_HOMEPAGE_CONFIG',
    recordId: HOMEPAGE_CONFIG_KEY,
    updatedValue: { nameEnglish: parsed.data.nameEnglish, heroHeading: parsed.data.heroHeading },
  })

  res.json({ ok: true, config: parsed.data, updatedAt: saved.lastSyncAt.toISOString() })
})

portalRouter.post('/public-inquiry', async (req, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(180),
      message: z.string().trim().min(4).max(1000).optional(),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Valid name and email are required' })
    return
  }

  const ticketNo = `INQ-${Date.now().toString().slice(-6)}`
  const ticket = await prisma.portalHelpdeskTicket.create({
    data: {
      id: randomUUID(),
      ticketNo,
      title: `Portal Inquiry: ${parsed.data.name} (${parsed.data.email})`,
      category: 'General Inquiry',
      channel: 'Web',
      status: 'Open',
      district: 'STATE',
      school: parsed.data.name,
    },
  })

  res.status(201).json({ ok: true, ticketNo: ticket.ticketNo, id: ticket.id })
})
