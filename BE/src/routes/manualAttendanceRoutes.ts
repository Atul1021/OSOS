import type { Prisma } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { buildScopeFilter, recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'

export const manualAttendanceRouter = Router()

const attendanceStatusSchema = z.enum(['PRESENT', 'ABSENT', 'LEAVE'])

const saveAttendanceSchema = z.object({
  academicSessionId: z.string().trim().min(1, 'Academic Session is required.'),
  schoolId: z.string().trim().min(1, 'Centre is required.'),
  gradeId: z.string().trim().min(1, 'Class is required.'),
  subjectId: z.string().trim().optional().nullable(),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Attendance Date must be YYYY-MM-DD.'),
  mode: z.enum(['CREATE', 'UPDATE', 'UPSERT']).default('UPSERT'),
  items: z
    .array(
      z.object({
        studentId: z.string().trim().min(1),
        status: attendanceStatusSchema,
      }),
    )
    .min(1, 'Mark attendance for at least one student.')
    .max(500),
})

function hasPerm(auth: NonNullable<Express.Request['auth']>, code: string): boolean {
  return auth.roleCodes.includes('SUPER_ADMIN') || auth.permissions.has(code)
}

function parseDateOnly(yyyyMmDd: string): Date {
  return new Date(`${yyyyMmDd}T00:00:00.000Z`)
}

function getTodayDateOnly(): string {
  const now = new Date()
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000)
  return ist.toISOString().slice(0, 10)
}

export function validateAttendanceDateAgainstSession(
  dateStr: string,
  session: { startDate: Date; endDate: Date } | null,
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return 'Invalid attendance date format.'
  }
  const today = getTodayDateOnly()
  if (dateStr > today) {
    return 'Attendance date cannot be in the future.'
  }
  if (session) {
    const startStr = session.startDate.toISOString().slice(0, 10)
    const endStr = session.endDate.toISOString().slice(0, 10)
    if (dateStr < startStr) {
      return `Attendance date cannot be before academic session start date (${startStr}).`
    }
    if (dateStr > endStr) {
      return `Attendance date cannot be after academic session end date (${endStr}).`
    }
  }
  return null
}

async function resolveActorName(userId: string, fallbackEmail: string): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      profile: { select: { displayName: true, firstName: true, lastName: true } },
    },
  })
  return (
    user?.profile?.displayName ||
    [user?.profile?.firstName, user?.profile?.lastName].filter(Boolean).join(' ') ||
    user?.email ||
    fallbackEmail
  )
}

/**
 * GET /api/manual-attendance/filters - Cascading dropdown options
 */
manualAttendanceRouter.get('/filters', requireAuth, requirePermission('attendance:view'), async (req, res) => {
  const auth = req.auth!
  const scope = buildScopeFilter(auth)
  const stateId = typeof req.query.stateId === 'string' ? req.query.stateId.trim() : ''
  const districtId = typeof req.query.districtId === 'string' ? req.query.districtId.trim() : ''
  const blockId = typeof req.query.blockId === 'string' ? req.query.blockId.trim() : ''

  const effectiveStateId = scope.stateId ?? (stateId || undefined)
  const effectiveDistrictId = scope.districtId ?? (districtId || undefined)
  const effectiveBlockId = scope.blockId ?? (blockId || undefined)
  const effectiveSchoolId = scope.schoolId ?? undefined

  const [academicSessions, states, districts, blocks, centres, grades, subjects] = await Promise.all([
    prisma.academicSession.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
      select: { id: true, code: true, name: true, startDate: true, endDate: true, isCurrent: true },
    }),
    prisma.state.findMany({
      where: {
        status: 'ACTIVE',
        ...(scope.stateId ? { id: scope.stateId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.district.findMany({
      where: {
        status: 'ACTIVE',
        ...(scope.districtId ? { id: scope.districtId } : {}),
        ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    effectiveDistrictId
      ? prisma.block.findMany({
          where: {
            status: 'ACTIVE',
            districtId: effectiveDistrictId,
            ...(scope.blockId ? { id: scope.blockId } : {}),
          },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, districtId: true },
        })
      : Promise.resolve([]),
    prisma.school.findMany({
      where: {
        status: 'ACTIVE',
        ...(effectiveSchoolId ? { id: effectiveSchoolId } : {}),
        ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
        ...(effectiveDistrictId ? { districtId: effectiveDistrictId } : {}),
        ...(effectiveBlockId ? { blockId: effectiveBlockId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, udiseCode: true, centreCode: true, districtId: true, blockId: true },
      take: 500,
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
  ])

  res.json({
    ok: true,
    academicSessions: academicSessions.map((s) => ({
      ...s,
      startDate: s.startDate.toISOString().slice(0, 10),
      endDate: s.endDate.toISOString().slice(0, 10),
    })),
    states,
    districts,
    blocks,
    centres,
    grades,
    subjects,
  })
})

/**
 * GET /api/manual-attendance/students - Paginated student list for marking/editing attendance
 */
manualAttendanceRouter.get('/students', requireAuth, requirePermission('attendance:view'), async (req, res) => {
  const auth = req.auth!
  const scope = buildScopeFilter(auth)

  const academicSessionId = String(req.query.academicSessionId ?? '').trim()
  const schoolId = scope.schoolId ?? String(req.query.schoolId ?? '').trim()
  const gradeId = String(req.query.gradeId ?? '').trim()
  const rawSubjectId = String(req.query.subjectId ?? '').trim()
  const subjectId = rawSubjectId && rawSubjectId !== 'ALL' ? rawSubjectId : null
  const attendanceDateStr = String(req.query.attendanceDate ?? getTodayDateOnly()).trim()
  const search = String(req.query.search ?? '').trim()
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20))

  if (!academicSessionId || !schoolId || !gradeId) {
    res.status(400).json({
      ok: false,
      error: 'Academic Session, Centre, and Class are required.',
    })
    return
  }

  const session = await prisma.academicSession.findUnique({
    where: { id: academicSessionId },
    select: { id: true, name: true, startDate: true, endDate: true },
  })
  if (!session) {
    res.status(404).json({ ok: false, error: 'Academic Session not found.' })
    return
  }

  const dateErr = validateAttendanceDateAgainstSession(attendanceDateStr, session)
  if (dateErr) {
    res.status(400).json({ ok: false, error: dateErr })
    return
  }

  const enrollmentWhere: Prisma.StudentEnrollmentWhereInput = {
    academicSessionId,
    schoolId,
    gradeId,
    status: 'ACTIVE',
    student: {
      status: 'ACTIVE',
      ...(subjectId
        ? {
            OR: [
              { subjectMappings: { some: { subjectId } } },
              { subjectMappings: { none: {} } },
            ],
          }
        : {}),
      ...(search
        ? {
            AND: [
              {
                OR: [
                  { usid: { contains: search, mode: 'insensitive' } },
                  { studentCode: { contains: search, mode: 'insensitive' } },
                  { fatherName: { contains: search, mode: 'insensitive' } },
                  { cohortLabel: { contains: search, mode: 'insensitive' } },
                  {
                    user: {
                      profile: {
                        OR: [
                          { firstName: { contains: search, mode: 'insensitive' } },
                          { lastName: { contains: search, mode: 'insensitive' } },
                          { displayName: { contains: search, mode: 'insensitive' } },
                        ],
                      },
                    },
                  },
                ],
              },
            ],
          }
        : {}),
    },
  }

  const attendanceDate = parseDateOnly(attendanceDateStr)

  const [total, enrollments] = await Promise.all([
    prisma.studentEnrollment.count({ where: enrollmentWhere }),
    prisma.studentEnrollment.findMany({
      where: enrollmentWhere,
      orderBy: [{ student: { usid: 'asc' } }, { createdAt: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        student: {
          select: {
            id: true,
            usid: true,
            studentCode: true,
            cohortLabel: true,
            fatherName: true,
            user: {
              select: {
                profile: {
                  select: { firstName: true, middleName: true, lastName: true, displayName: true },
                },
              },
            },
            manualAttendances: {
              where: { schoolId, subjectId: (subjectId ?? null) as never, attendanceDate },
              take: 1,
            },
          },
        },
      },
    }),
  ])

  const existingAny = await prisma.manualAttendance.count({
    where: {
      academicSessionId,
      schoolId,
      gradeId,
      subjectId: (subjectId ?? null) as never,
      attendanceDate,
    },
  })

  const items = enrollments.map((e) => {
    const p = e.student.user?.profile
    const studentName =
      p?.displayName ||
      [p?.firstName, p?.middleName, p?.lastName].filter(Boolean).join(' ') ||
      e.student.cohortLabel
    const att = e.student.manualAttendances[0] ?? null

    return {
      studentId: e.student.id,
      usid: e.student.usid ?? e.student.studentCode,
      studentName,
      fatherName: e.student.fatherName ?? '—',
      attendanceId: att?.id ?? null,
      status: (att?.status as 'PRESENT' | 'ABSENT' | 'LEAVE' | undefined) ?? null,
      markedByName: att?.updatedByName ?? att?.markedByName ?? null,
      entryDate: att?.entryDate?.toISOString() ?? null,
      updatedAt: att?.updatedAt?.toISOString() ?? null,
    }
  })

  res.json({
    ok: true,
    total,
    page,
    limit,
    alreadyMarked: existingAny > 0,
    attendanceDate: attendanceDateStr,
    items,
  })
})

/**
 * POST /api/manual-attendance/save - Save or update date-wise manual attendance (duplicate-safe)
 */
manualAttendanceRouter.post('/save', requireAuth, async (req, res) => {
  const auth = req.auth!
  const parsed = saveAttendanceSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid attendance payload.' })
    return
  }

  const d = parsed.data
  const session = await prisma.academicSession.findUnique({
    where: { id: d.academicSessionId },
    select: { id: true, startDate: true, endDate: true },
  })
  if (!session) {
    res.status(404).json({ ok: false, error: 'Academic Session not found.' })
    return
  }

  const dateErr = validateAttendanceDateAgainstSession(d.attendanceDate, session)
  if (dateErr) {
    res.status(400).json({ ok: false, error: dateErr })
    return
  }

  const school = await prisma.school.findUnique({
    where: { id: d.schoolId },
    select: { id: true, districtId: true, blockId: true },
  })
  if (!school) {
    res.status(404).json({ ok: false, error: 'Study Centre not found.' })
    return
  }

  const normalizedSubjectId = d.subjectId && d.subjectId !== 'ALL' ? d.subjectId : null
  const attendanceDate = parseDateOnly(d.attendanceDate)
  const studentIds = Array.from(new Set(d.items.map((i) => i.studentId)))

  const [students, existingRecords] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { id: { in: studentIds }, status: 'ACTIVE' },
      select: { id: true, usid: true, studentCode: true },
    }),
    prisma.manualAttendance.findMany({
      where: {
        studentId: { in: studentIds },
        schoolId: d.schoolId,
        subjectId: (normalizedSubjectId ?? null) as never,
        attendanceDate,
      },
    }),
  ])

  const studentMap = new Map(students.map((s) => [s.id, s]))
  const existingMap = new Map(existingRecords.map((r) => [r.studentId, r]))

  if (d.mode === 'CREATE' && existingRecords.length > 0) {
    res.status(409).json({
      ok: false,
      error: `Duplicate attendance detected: attendance is already marked for ${d.attendanceDate} at this centre.`,
    })
    return
  }

  const hasNew = d.items.some((i) => !existingMap.has(i.studentId))
  const hasExisting = d.items.some((i) => existingMap.has(i.studentId))

  if (hasNew && !hasPerm(auth, 'attendance:create')) {
    res.status(403).json({ ok: false, error: 'Missing required permission: attendance:create' })
    return
  }
  if (hasExisting && !hasPerm(auth, 'attendance:edit')) {
    res.status(403).json({ ok: false, error: 'Missing required permission: attendance:edit' })
    return
  }

  const actorName = await resolveActorName(auth.userId, auth.email)

  let createdCount = 0
  let updatedCount = 0

  await prisma.$transaction(async (tx) => {
    for (const item of d.items) {
      const student = studentMap.get(item.studentId)
      if (!student) continue
      const usid = student.usid ?? student.studentCode
      const existing = existingMap.get(item.studentId)

      if (existing) {
        if (existing.status === item.status) continue
        const updated = await tx.manualAttendance.update({
          where: { id: existing.id },
          data: {
            status: item.status,
            updatedById: auth.userId,
            updatedByName: actorName,
          },
        })
        await tx.manualAttendanceHistory.create({
          data: {
            attendanceId: updated.id,
            studentId: student.id,
            usid,
            attendanceDate,
            previousStatus: existing.status,
            newStatus: item.status,
            action: 'UPDATE',
            changedById: auth.userId,
            changedByName: actorName,
            changedByRole: auth.activeRoleCode,
          },
        })
        updatedCount++
      } else {
        const created = await tx.manualAttendance.create({
          data: {
            academicSessionId: d.academicSessionId,
            schoolId: d.schoolId,
            districtId: school.districtId,
            blockId: school.blockId,
            gradeId: d.gradeId,
            subjectId: (normalizedSubjectId ?? null) as never,
            studentId: student.id,
            usid,
            attendanceDate,
            status: item.status,
            markedById: auth.userId,
            markedByName: actorName,
            updatedById: auth.userId,
            updatedByName: actorName,
          },
        })
        await tx.manualAttendanceHistory.create({
          data: {
            attendanceId: created.id,
            studentId: student.id,
            usid,
            attendanceDate,
            previousStatus: null,
            newStatus: item.status,
            action: 'CREATE',
            changedById: auth.userId,
            changedByName: actorName,
            changedByRole: auth.activeRoleCode,
          },
        })
        createdCount++
      }
    }
  })

  await recordAuditEvent({
    req,
    module: 'manual-attendance',
    action: updatedCount > 0 && createdCount === 0 ? 'UPDATE_MANUAL_ATTENDANCE' : 'CREATE_MANUAL_ATTENDANCE',
    updatedValue: {
      attendanceDate: d.attendanceDate,
      schoolId: d.schoolId,
      gradeId: d.gradeId,
      subjectId: normalizedSubjectId,
      createdCount,
      updatedCount,
    },
  })

  res.json({ ok: true, createdCount, updatedCount })
})

/**
 * GET /api/manual-attendance/daily-summary - Daily attendance register summary list
 */
manualAttendanceRouter.get('/daily-summary', requireAuth, requirePermission('attendance:view'), async (req, res) => {
  const auth = req.auth!
  const scope = buildScopeFilter(auth)

  const academicSessionId = String(req.query.academicSessionId ?? '').trim()
  const stateId = scope.stateId ?? String(req.query.stateId ?? '').trim()
  const districtId = scope.districtId ?? String(req.query.districtId ?? '').trim()
  const blockId = scope.blockId ?? String(req.query.blockId ?? '').trim()
  const schoolId = scope.schoolId ?? String(req.query.schoolId ?? '').trim()
  const gradeId = String(req.query.gradeId ?? '').trim()
  const subjectId = String(req.query.subjectId ?? '').trim()
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '15'), 10) || 15))

  const where: Prisma.ManualAttendanceWhereInput = {}
  if (academicSessionId) where.academicSessionId = academicSessionId
  if (stateId) where.school = { stateId }
  if (districtId) where.districtId = districtId
  if (blockId) where.blockId = blockId
  if (schoolId) where.schoolId = schoolId
  if (gradeId) where.gradeId = gradeId
  if (subjectId && subjectId !== 'ALL') where.subjectId = subjectId

  const rows = await prisma.manualAttendance.findMany({
    where,
    orderBy: [{ attendanceDate: 'desc' }, { updatedAt: 'desc' }],
    include: {
      academicSession: { select: { id: true, name: true } },
      school: { select: { id: true, name: true } },
      grade: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true } },
    },
    take: 2000,
  })

  const grouped = new Map<
    string,
    {
      key: string
      attendanceDate: string
      academicSessionId: string
      academicSessionName: string
      schoolId: string
      centreName: string
      gradeId: string
      gradeName: string
      subjectId: string
      subjectName: string
      total: number
      present: number
      absent: number
      leave: number
      markedByName: string
      updatedAt: string
    }
  >()

  for (const r of rows) {
    const dateStr = r.attendanceDate.toISOString().slice(0, 10)
    const key = `${dateStr}|${r.schoolId}|${r.gradeId}|${r.subjectId ?? 'ALL'}`
    let entry = grouped.get(key)
    if (!entry) {
      entry = {
        key,
        attendanceDate: dateStr,
        academicSessionId: r.academicSessionId,
        academicSessionName: r.academicSession.name,
        schoolId: r.schoolId,
        centreName: r.school.name,
        gradeId: r.gradeId,
        gradeName: r.grade.name,
        subjectId: r.subjectId ?? '',
        subjectName: r.subject?.name ?? 'All Subjects',
        total: 0,
        present: 0,
        absent: 0,
        leave: 0,
        markedByName: r.updatedByName ?? r.markedByName ?? 'Admin',
        updatedAt: r.updatedAt.toISOString(),
      }
      grouped.set(key, entry)
    }
    entry.total++
    if (r.status === 'PRESENT') entry.present++
    else if (r.status === 'ABSENT') entry.absent++
    else if (r.status === 'LEAVE') entry.leave++
  }

  const all = Array.from(grouped.values())
  const paged = all.slice((page - 1) * limit, page * limit)

  res.json({ ok: true, total: all.length, page, limit, items: paged })
})

/**
 * GET /api/manual-attendance/student-history/:studentId - Student-wise attendance & modification history
 */
manualAttendanceRouter.get(
  '/student-history/:studentId',
  requireAuth,
  requirePermission('attendance:view'),
  async (req, res) => {
    const studentId = String(req.params.studentId).trim()
    const [records, history] = await Promise.all([
      prisma.manualAttendance.findMany({
        where: { studentId },
        orderBy: [{ attendanceDate: 'desc' }, { updatedAt: 'desc' }],
        take: 100,
        include: {
          school: { select: { name: true } },
          subject: { select: { name: true } },
          grade: { select: { name: true } },
        },
      }),
      prisma.manualAttendanceHistory.findMany({
        where: { studentId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ])

    res.json({
      ok: true,
      records: records.map((r) => ({
        id: r.id,
        attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
        status: r.status,
        centreName: r.school.name,
        gradeName: r.grade.name,
        subjectName: r.subject?.name ?? 'All Subjects',
        markedByName: r.updatedByName ?? r.markedByName ?? 'Admin',
        updatedAt: r.updatedAt.toISOString(),
      })),
      history: history.map((h) => ({
        id: h.id,
        attendanceDate: h.attendanceDate.toISOString().slice(0, 10),
        previousStatus: h.previousStatus,
        newStatus: h.newStatus,
        action: h.action,
        changedByName: h.changedByName ?? 'Admin',
        changedByRole: h.changedByRole ?? 'ADMIN',
        createdAt: h.createdAt.toISOString(),
      })),
    })
  },
)
