import type { Prisma } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { buildScopeFilter, recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'
import {
  cancelProviderMeeting,
  createProviderMeeting,
  getProviderStatus,
  syncProviderAttendance,
  updateProviderMeeting,
  type VcProvider,
} from '../services/vcProviderService.js'

export const virtualClassroomRouter = Router()

const BLOCKED_CREATOR_ROLES = new Set(['SIOS_LEARNER', 'STUDENT', 'PARENT', 'SIOS_PARENT'])
const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'SIOS_STATE', 'DISTRICT_ADMIN', 'BLOCK_ADMIN', 'SIOS_CENTRE'])

function isBlockedStudentOrParent(roleCodes: string[]): boolean {
  const hasAdmin = roleCodes.some((r) => ADMIN_ROLES.has(r))
  if (hasAdmin) return false
  return roleCodes.some((r) => BLOCKED_CREATOR_ROLES.has(r))
}

function isStudentOnly(roleCodes: string[]): boolean {
  return (
    roleCodes.includes('SIOS_LEARNER') &&
    !roleCodes.some((r) => ADMIN_ROLES.has(r) || r === 'SIOS_TEACHER')
  )
}

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/

const createVcSchema = z
  .object({
    title: z.string().trim().min(3, 'Event Title must be at least 3 characters.').max(160),
    provider: z.enum(['GOOGLE_MEET', 'ZOOM', 'MS_TEAMS']),
    courseId: z.string().trim().optional().nullable(),
    gradeId: z.string().trim().min(1, 'Class is required.'),
    subjectId: z.string().trim().min(1, 'Subject is required.'),
    schoolId: z.string().trim().optional().nullable(),
    academicSessionId: z.string().trim().optional().nullable(),
    sessionDate: z.string().trim().min(1, 'Date is required.'),
    startTime: z.string().trim().regex(timeRegex, 'Start Time must be in HH:mm format.'),
    endTime: z.string().trim().regex(timeRegex, 'End Time must be in HH:mm format.'),
    generationMode: z.enum(['AUTO_API', 'MANUAL_LINK']).default('MANUAL_LINK'),
    meetingUrl: z.string().trim().optional(),
  })
  .superRefine((d, ctx) => {
    const [sh, sm] = d.startTime.split(':').map(Number)
    const [eh, em] = d.endTime.split(':').map(Number)
    const diff = eh * 60 + em - (sh * 60 + sm)
    if (diff <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'End Time must be after Start Time.',
        path: ['endTime'],
      })
    } else if (diff < 15) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Session duration must be at least 15 minutes.',
        path: ['endTime'],
      })
    } else if (diff > 480) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Session duration cannot exceed 8 hours (480 minutes).',
        path: ['endTime'],
      })
    }
  })

const updateVcSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    courseId: z.string().trim().optional().nullable(),
    gradeId: z.string().trim().min(1).optional(),
    subjectId: z.string().trim().min(1).optional(),
    schoolId: z.string().trim().optional().nullable(),
    sessionDate: z.string().trim().optional(),
    startTime: z.string().trim().regex(timeRegex).optional(),
    endTime: z.string().trim().regex(timeRegex).optional(),
    meetingUrl: z.string().trim().optional(),
    status: z.enum(['SCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED']).optional(),
  })
  .refine((d) => !d.startTime || !d.endTime || d.endTime > d.startTime, {
    message: 'End Time must be after Start Time.',
    path: ['endTime'],
  })

export function computeEffectiveVcStatus(
  storedStatus: string,
  sessionDate: Date,
  startTime: string,
  endTime: string,
): 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED' {
  if (storedStatus === 'CANCELLED' || storedStatus === 'COMPLETED') return storedStatus
  const now = new Date()
  const yyyy = sessionDate.getUTCFullYear()
  const mm = String(sessionDate.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(sessionDate.getUTCDate()).padStart(2, '0')
  const start = new Date(`${yyyy}-${mm}-${dd}T${startTime}:00+05:30`)
  const end = new Date(`${yyyy}-${mm}-${dd}T${endTime}:00+05:30`)
  const joinWindowStart = new Date(start.getTime() - 10 * 60 * 1000)

  if (now >= joinWindowStart && now <= end) return 'LIVE'
  if (now > end) return 'COMPLETED'
  return 'SCHEDULED'
}

async function notifyMappedStudents(params: {
  organizationId: string
  sessionId: string
  title: string
  gradeId: string
  subjectId: string
  schoolId: string | null
  sessionDate: Date
  startTime: string
  endTime: string
  eventType: 'SCHEDULED' | 'UPDATED' | 'CANCELLED'
}) {
  const enrollments = await prisma.studentEnrollment.findMany({
    where: {
      gradeId: params.gradeId,
      status: 'ACTIVE',
      ...(params.schoolId ? { schoolId: params.schoolId } : {}),
      student: {
        status: 'ACTIVE',
        userId: { not: null },
      },
    },
    select: {
      student: {
        select: {
          userId: true,
          subjectMappings: { select: { subjectId: true } },
        },
      },
    },
    take: 500,
  })

  const userIds = Array.from(
    new Set(
      enrollments
        .filter((e) => {
          const subs = e.student.subjectMappings
          return subs.length === 0 || subs.some((m) => m.subjectId === params.subjectId)
        })
        .map((e) => e.student.userId)
        .filter((id): id is string => Boolean(id)),
    ),
  )

  if (userIds.length === 0) return 0

  const dateLabel = params.sessionDate.toISOString().slice(0, 10)
  const verb =
    params.eventType === 'SCHEDULED'
      ? 'New Virtual Class Scheduled'
      : params.eventType === 'UPDATED'
        ? 'Virtual Class Updated'
        : 'Virtual Class Cancelled'
  const body =
    params.eventType === 'CANCELLED'
      ? `The virtual class "${params.title}" scheduled for ${dateLabel} (${params.startTime}–${params.endTime}) has been cancelled.`
      : `"${params.title}" is scheduled on ${dateLabel} from ${params.startTime} to ${params.endTime}.`

  await prisma.notificationRecord.createMany({
    data: userIds.map((userId) => ({
      organizationId: params.organizationId,
      userId,
      title: verb,
      body,
      category: 'VIRTUAL_CLASSROOM',
      customFields: { sessionId: params.sessionId, eventType: params.eventType },
    })),
  })

  return userIds.length
}

/**
 * GET /api/vc/meta - Dropdown options & provider status
 */
virtualClassroomRouter.get('/meta', requireAuth, requirePermission('vc:view'), async (req, res) => {
  const auth = req.auth!
  const scope = buildScopeFilter(auth)

  const [courses, grades, subjects, centres, academicSessions] = await Promise.all([
    prisma.course.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { title: 'asc' },
      select: { id: true, code: true, title: true, subjectId: true },
    }),
    prisma.grade.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, code: true, name: true },
    }),
    prisma.subject.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true },
    }),
    prisma.school.findMany({
      where: {
        status: 'ACTIVE',
        ...(scope.schoolId ? { id: scope.schoolId } : {}),
        ...(scope.districtId ? { districtId: scope.districtId } : {}),
        ...(scope.blockId ? { blockId: scope.blockId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, udiseCode: true },
      take: 500,
    }),
    prisma.academicSession.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
      select: { id: true, code: true, name: true, isCurrent: true },
    }),
  ])

  res.json({
    ok: true,
    courses,
    grades,
    subjects,
    centres,
    academicSessions,
    providers: getProviderStatus(),
  })
})

/**
 * GET /api/vc - List VC sessions (scoped to mapped student courses/classes if student)
 */
virtualClassroomRouter.get('/', requireAuth, requirePermission('vc:view'), async (req, res) => {
  const auth = req.auth!
  const scope = buildScopeFilter(auth)

  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20))
  const courseId = String(req.query.courseId ?? '').trim()
  const gradeId = String(req.query.gradeId ?? '').trim()
  const subjectId = String(req.query.subjectId ?? '').trim()
  const provider = String(req.query.provider ?? '').trim()
  const status = String(req.query.status ?? '').trim()
  const search = String(req.query.search ?? '').trim()

  const where: Prisma.VirtualClassroomSessionWhereInput = {}
  if (courseId) where.courseId = courseId
  if (gradeId) where.gradeId = gradeId
  if (subjectId) where.subjectId = subjectId
  if (provider) where.provider = provider
  if (status && status !== 'ALL') where.status = status
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { hostName: { contains: search, mode: 'insensitive' } },
      { subject: { name: { contains: search, mode: 'insensitive' } } },
    ]
  }

  if (isStudentOnly(auth.roleCodes)) {
    const student = await prisma.studentProfile.findUnique({
      where: { userId: auth.userId },
      include: {
        enrollments: { where: { status: 'ACTIVE' }, take: 1, orderBy: { createdAt: 'desc' } },
        subjectMappings: { select: { subjectId: true } },
        courseEnrollments: { select: { courseId: true } },
      },
    })

    if (!student) {
      res.json({ ok: true, total: 0, page, limit, items: [] })
      return
    }

    const activeEnrollment = student.enrollments[0]
    if (activeEnrollment?.gradeId) {
      where.gradeId = activeEnrollment.gradeId
    }
    const mappedSubjectIds = student.subjectMappings.map((s) => s.subjectId)
    if (mappedSubjectIds.length > 0 && !subjectId) {
      where.subjectId = { in: mappedSubjectIds }
    }
    if (activeEnrollment?.schoolId) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        { OR: [{ schoolId: null }, { schoolId: activeEnrollment.schoolId }] },
      ]
    }
  } else if (scope.schoolId) {
    where.OR = [{ schoolId: null }, { schoolId: scope.schoolId }]
  }

  const [total, rows] = await Promise.all([
    prisma.virtualClassroomSession.count({ where }),
    prisma.virtualClassroomSession.findMany({
      where,
      orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        course: { select: { id: true, code: true, title: true } },
        grade: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        school: { select: { id: true, name: true } },
        academicSession: { select: { id: true, name: true } },
        _count: { select: { attendances: true } },
      },
    }),
  ])

  const hideHostUrl = isStudentOnly(auth.roleCodes)

  const items = rows.map((r) => ({
    id: r.id,
    title: r.title,
    provider: r.provider,
    courseId: r.courseId,
    courseTitle: r.course?.title ?? null,
    gradeId: r.gradeId,
    gradeName: r.grade.name,
    subjectId: r.subjectId,
    subjectName: r.subject.name,
    schoolId: r.schoolId,
    centreName: r.school?.name ?? 'All Centres',
    academicSessionId: r.academicSessionId,
    academicSessionName: r.academicSession?.name ?? null,
    sessionDate: r.sessionDate.toISOString().slice(0, 10),
    startTime: r.startTime,
    endTime: r.endTime,
    meetingUrl: r.meetingUrl,
    hostStartUrl: hideHostUrl ? null : r.hostStartUrl,
    passcode: r.passcode,
    generationMode: r.generationMode,
    status: computeEffectiveVcStatus(r.status, r.sessionDate, r.startTime, r.endTime),
    hostName: r.hostName ?? 'Administrator',
    attendanceCount: r._count.attendances,
    createdAt: r.createdAt.toISOString(),
  }))

  res.json({ ok: true, total, page, limit, items })
})

/**
 * POST /api/vc - Schedule a new VC session (blocked for Students & Parents)
 */
virtualClassroomRouter.post('/', requireAuth, requirePermission('vc:create'), async (req, res) => {
  const auth = req.auth!
  if (isBlockedStudentOrParent(auth.roleCodes)) {
    res.status(403).json({
      ok: false,
      error: 'Students and parents are not permitted to create Virtual Classroom sessions.',
    })
    return
  }

  const parsed = createVcSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid VC session payload.' })
    return
  }

  const d = parsed.data
  const sessionDate = new Date(`${d.sessionDate}T00:00:00.000Z`)
  if (Number.isNaN(sessionDate.getTime())) {
    res.status(400).json({ ok: false, error: 'Invalid session date.' })
    return
  }

  const startIst = new Date(`${d.sessionDate}T${d.startTime}:00+05:30`)
  if (startIst.getTime() < Date.now() - 5 * 60 * 1000) {
    res.status(400).json({ ok: false, error: 'Session Date & Start Time cannot be in the past.' })
    return
  }

  let meetingResult
  try {
    meetingResult = await createProviderMeeting({
      provider: d.provider,
      title: d.title,
      sessionDate,
      startTime: d.startTime,
      endTime: d.endTime,
      generationMode: d.generationMode,
      manualMeetingUrl: d.meetingUrl,
    })
  } catch (err) {
    res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Meeting generation failed.' })
    return
  }

  const actor = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: { email: true, profile: { select: { displayName: true, firstName: true, lastName: true } } },
  })
  const hostName =
    actor?.profile?.displayName ||
    [actor?.profile?.firstName, actor?.profile?.lastName].filter(Boolean).join(' ') ||
    actor?.email ||
    auth.email

  const created = await prisma.virtualClassroomSession.create({
    data: {
      title: d.title,
      provider: d.provider,
      courseId: d.courseId || null,
      gradeId: d.gradeId,
      subjectId: d.subjectId,
      schoolId: d.schoolId || null,
      academicSessionId: d.academicSessionId || null,
      sessionDate,
      startTime: d.startTime,
      endTime: d.endTime,
      meetingUrl: meetingResult.meetingUrl,
      hostStartUrl: meetingResult.hostStartUrl ?? null,
      externalMeetingId: meetingResult.externalMeetingId ?? null,
      passcode: meetingResult.passcode ?? null,
      generationMode: meetingResult.generationMode,
      status: 'SCHEDULED',
      hostUserId: auth.userId,
      hostName,
      createdBy: auth.userId,
      updatedBy: auth.userId,
    },
  })

  const notifiedCount = await notifyMappedStudents({
    organizationId: auth.organizationId,
    sessionId: created.id,
    title: created.title,
    gradeId: created.gradeId,
    subjectId: created.subjectId,
    schoolId: created.schoolId,
    sessionDate: created.sessionDate,
    startTime: created.startTime,
    endTime: created.endTime,
    eventType: 'SCHEDULED',
  }).catch(() => 0)

  await recordAuditEvent({
    req,
    module: 'virtual-classroom',
    action: 'CREATE_VC_SESSION',
    recordId: created.id,
    updatedValue: {
      title: created.title,
      provider: created.provider,
      sessionDate: d.sessionDate,
      startTime: created.startTime,
      endTime: created.endTime,
      notifiedStudents: notifiedCount,
    },
  })

  res.status(201).json({ ok: true, id: created.id, meetingUrl: created.meetingUrl, notifiedCount })
})

/**
 * PATCH /api/vc/:id - Update or cancel a VC session
 */
virtualClassroomRouter.patch('/:id', requireAuth, requirePermission('vc:edit'), async (req, res) => {
  const auth = req.auth!
  if (isBlockedStudentOrParent(auth.roleCodes)) {
    res.status(403).json({
      ok: false,
      error: 'Students and parents are not permitted to update Virtual Classroom sessions.',
    })
    return
  }

  const id = String(req.params.id)
  const existing = await prisma.virtualClassroomSession.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Virtual Classroom session not found.' })
    return
  }

  const parsed = updateVcSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' })
    return
  }

  const d = parsed.data
  const nextDate = d.sessionDate ? new Date(`${d.sessionDate}T00:00:00.000Z`) : existing.sessionDate
  const nextStart = d.startTime ?? existing.startTime
  const nextEnd = d.endTime ?? existing.endTime
  if (nextEnd <= nextStart) {
    res.status(400).json({ ok: false, error: 'End Time must be after Start Time.' })
    return
  }

  if (d.status === 'CANCELLED' && existing.status !== 'CANCELLED') {
    await cancelProviderMeeting(existing.provider as VcProvider, existing.externalMeetingId)
  } else {
    await updateProviderMeeting({
      provider: existing.provider as VcProvider,
      externalMeetingId: existing.externalMeetingId,
      title: d.title ?? existing.title,
      sessionDate: nextDate,
      startTime: nextStart,
      endTime: nextEnd,
    })
  }

  const updated = await prisma.virtualClassroomSession.update({
    where: { id },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.courseId !== undefined ? { courseId: d.courseId || null } : {}),
      ...(d.gradeId !== undefined ? { gradeId: d.gradeId } : {}),
      ...(d.subjectId !== undefined ? { subjectId: d.subjectId } : {}),
      ...(d.schoolId !== undefined ? { schoolId: d.schoolId || null } : {}),
      ...(d.sessionDate !== undefined ? { sessionDate: nextDate } : {}),
      ...(d.startTime !== undefined ? { startTime: d.startTime } : {}),
      ...(d.endTime !== undefined ? { endTime: d.endTime } : {}),
      ...(d.meetingUrl !== undefined ? { meetingUrl: d.meetingUrl } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      updatedBy: auth.userId,
    },
  })

  await notifyMappedStudents({
    organizationId: auth.organizationId,
    sessionId: updated.id,
    title: updated.title,
    gradeId: updated.gradeId,
    subjectId: updated.subjectId,
    schoolId: updated.schoolId,
    sessionDate: updated.sessionDate,
    startTime: updated.startTime,
    endTime: updated.endTime,
    eventType: updated.status === 'CANCELLED' ? 'CANCELLED' : 'UPDATED',
  }).catch(() => 0)

  await recordAuditEvent({
    req,
    module: 'virtual-classroom',
    action: updated.status === 'CANCELLED' ? 'CANCEL_VC_SESSION' : 'UPDATE_VC_SESSION',
    recordId: updated.id,
    previousValue: { title: existing.title, status: existing.status, startTime: existing.startTime },
    updatedValue: { title: updated.title, status: updated.status, startTime: updated.startTime },
  })

  res.json({ ok: true, id: updated.id, status: updated.status })
})

/**
 * DELETE /api/vc/:id - Delete a VC session
 */
virtualClassroomRouter.delete('/:id', requireAuth, requirePermission('vc:delete'), async (req, res) => {
  const auth = req.auth!
  if (isBlockedStudentOrParent(auth.roleCodes)) {
    res.status(403).json({ ok: false, error: 'Students and parents cannot delete VC sessions.' })
    return
  }

  const id = String(req.params.id)
  const existing = await prisma.virtualClassroomSession.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Virtual Classroom session not found.' })
    return
  }

  await cancelProviderMeeting(existing.provider as VcProvider, existing.externalMeetingId)
  await notifyMappedStudents({
    organizationId: auth.organizationId,
    sessionId: existing.id,
    title: existing.title,
    gradeId: existing.gradeId,
    subjectId: existing.subjectId,
    schoolId: existing.schoolId,
    sessionDate: existing.sessionDate,
    startTime: existing.startTime,
    endTime: existing.endTime,
    eventType: 'CANCELLED',
  }).catch(() => 0)

  await prisma.virtualClassroomSession.delete({ where: { id } })

  await recordAuditEvent({
    req,
    module: 'virtual-classroom',
    action: 'DELETE_VC_SESSION',
    recordId: id,
    previousValue: { title: existing.title, provider: existing.provider },
  })

  res.json({ ok: true })
})

/**
 * POST /api/vc/:id/join - Record student/user join attendance and return meetingUrl
 */
virtualClassroomRouter.post('/:id/join', requireAuth, requirePermission('vc:view'), async (req, res) => {
  const auth = req.auth!
  const id = String(req.params.id)
  const session = await prisma.virtualClassroomSession.findUnique({ where: { id } })
  if (!session) {
    res.status(404).json({ ok: false, error: 'Virtual Classroom session not found.' })
    return
  }
  if (session.status === 'CANCELLED') {
    res.status(400).json({ ok: false, error: 'This Virtual Classroom session has been cancelled.' })
    return
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: auth.userId },
    select: { id: true },
  })

  await prisma.virtualClassroomAttendance.upsert({
    where: { sessionId_userId: { sessionId: id, userId: auth.userId } },
    create: {
      sessionId: id,
      userId: auth.userId,
      studentId: student?.id ?? null,
      platform: 'WEB',
      syncSource: 'PORTAL_JOIN',
    },
    update: {
      joinedAt: new Date(),
      platform: 'WEB',
    },
  })

  res.json({ ok: true, meetingUrl: session.meetingUrl, provider: session.provider })
})

/**
 * GET /api/vc/:id/attendance - View attendance records for a VC session
 */
virtualClassroomRouter.get('/:id/attendance', requireAuth, requirePermission('vc:view'), async (req, res) => {
  const id = String(req.params.id)
  const rows = await prisma.virtualClassroomAttendance.findMany({
    where: { sessionId: id },
    orderBy: { joinedAt: 'desc' },
    include: {
      user: {
        select: {
          email: true,
          profile: { select: { displayName: true, firstName: true, lastName: true } },
          siosLearner: { select: { usid: true } },
        },
      },
    },
  })

  const items = rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    studentId: r.studentId,
    usid: r.user.siosLearner?.usid ?? null,
    studentName:
      r.user.profile?.displayName ||
      [r.user.profile?.firstName, r.user.profile?.lastName].filter(Boolean).join(' ') ||
      r.user.email,
    email: r.user.email,
    platform: r.platform,
    joinedAt: r.joinedAt.toISOString(),
    leftAt: r.leftAt?.toISOString() ?? null,
    durationMinutes: r.durationMinutes,
    syncSource: r.syncSource,
  }))

  res.json({ ok: true, total: items.length, items })
})

/**
 * POST /api/vc/:id/sync-attendance - Sync attendance from Zoom or MS Teams API when supported
 */
virtualClassroomRouter.post('/:id/sync-attendance', requireAuth, requirePermission('vc:edit'), async (req, res) => {
  const auth = req.auth!
  if (isBlockedStudentOrParent(auth.roleCodes)) {
    res.status(403).json({ ok: false, error: 'Not authorized to sync VC attendance.' })
    return
  }

  const id = String(req.params.id)
  const session = await prisma.virtualClassroomSession.findUnique({ where: { id } })
  if (!session) {
    res.status(404).json({ ok: false, error: 'Virtual Classroom session not found.' })
    return
  }

  const result = await syncProviderAttendance(session.provider as VcProvider, session.externalMeetingId)
  let matchedCount = 0

  if (result.synced && result.participants.length > 0) {
    for (const p of result.participants) {
      if (!p.email) continue
      const user = await prisma.user.findUnique({
        where: { email: p.email.toLowerCase() },
        select: { id: true, siosLearner: { select: { id: true } } },
      })
      if (!user) continue
      await prisma.virtualClassroomAttendance.upsert({
        where: { sessionId_userId: { sessionId: id, userId: user.id } },
        create: {
          sessionId: id,
          userId: user.id,
          studentId: user.siosLearner?.id ?? null,
          platform: 'WEB',
          joinedAt: p.joinedAt,
          leftAt: p.leftAt ?? null,
          durationMinutes: p.durationMinutes ?? null,
          syncSource: p.syncSource,
        },
        update: {
          leftAt: p.leftAt ?? undefined,
          durationMinutes: p.durationMinutes ?? undefined,
          syncSource: p.syncSource,
        },
      })
      matchedCount++
    }
  }

  res.json({
    ok: true,
    synced: result.synced,
    reason: result.reason ?? null,
    matchedCount,
  })
})
