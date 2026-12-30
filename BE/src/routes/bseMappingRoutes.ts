import type { Prisma } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { buildScopeFilter, recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'

export const bseMappingRouter = Router()

const rollNumberSchema = z
  .string()
  .trim()
  .min(1, 'BSE Roll Number is required.')
  .length(10, 'BSE Roll Number must be exactly 10 characters.')
  .transform((v) => v.toUpperCase())
  .refine((v) => /^[A-Z0-9/-]+$/.test(v), 'BSE Roll Number may only contain letters, numbers, hyphens, and slashes.')

const singleSaveSchema = z.object({
  bseRollNo: rollNumberSchema,
  academicSessionId: z.string().trim().optional().nullable(),
})

const bulkSaveSchema = z.object({
  items: z
    .array(
      z.object({
        studentId: z.string().trim().min(1, 'Student ID is required.'),
        bseRollNo: rollNumberSchema,
        academicSessionId: z.string().trim().optional().nullable(),
      }),
    )
    .min(1, 'Provide at least one mapping to save.')
    .max(200, 'Cannot save more than 200 mappings in one request.'),
})

function hasPerm(auth: NonNullable<Express.Request['auth']>, code: string): boolean {
  return auth.roleCodes.includes('SUPER_ADMIN') || auth.permissions.has(code)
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
 * GET /api/bse-mappings/filters - Dropdown options for Academic Session, District, Block, and Centre
 */
bseMappingRouter.get('/filters', requireAuth, requirePermission('bse_mapping:view'), async (req, res) => {
  const auth = req.auth!
  const scope = buildScopeFilter(auth)
  const stateId = typeof req.query.stateId === 'string' ? req.query.stateId.trim() : ''
  const districtId = typeof req.query.districtId === 'string' ? req.query.districtId.trim() : ''
  const blockId = typeof req.query.blockId === 'string' ? req.query.blockId.trim() : ''

  const effectiveStateId = scope.stateId ?? (stateId || undefined)
  const effectiveDistrictId = scope.districtId ?? (districtId || undefined)
  const effectiveBlockId = scope.blockId ?? (blockId || undefined)
  const effectiveSchoolId = scope.schoolId ?? undefined

  const [academicSessions, states, districts, blocks, centres] = await Promise.all([
    prisma.academicSession.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
      select: { id: true, code: true, name: true, isCurrent: true },
    }),
    prisma.state.findMany({
      where: {
        status: 'ACTIVE',
        ...(scope.stateId ? { id: scope.stateId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
    }),
    prisma.district.findMany({
      where: {
        status: 'ACTIVE',
        ...(scope.districtId ? { id: scope.districtId } : {}),
        ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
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
  ])

  res.json({
    ok: true,
    academicSessions,
    states,
    districts,
    blocks,
    centres,
  })
})

/**
 * GET /api/bse-mappings - List eligible USID students with their BSE Roll Number mapping
 */
bseMappingRouter.get('/', requireAuth, requirePermission('bse_mapping:view'), async (req, res) => {
  const auth = req.auth!
  const scope = buildScopeFilter(auth)

  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20))
  const sortBy = String(req.query.sortBy ?? 'usid').trim()
  const sortOrder: 'asc' | 'desc' = String(req.query.sortOrder ?? 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc'
  const search = String(req.query.search ?? '').trim()
  const mappingStatus = String(req.query.mappingStatus ?? 'ALL').toUpperCase()
  const academicSessionId = String(req.query.academicSessionId ?? '').trim()
  const stateId = scope.stateId ?? String(req.query.stateId ?? '').trim()
  const districtId = scope.districtId ?? String(req.query.districtId ?? '').trim()
  const blockId = scope.blockId ?? String(req.query.blockId ?? '').trim()
  const schoolId = scope.schoolId ?? String(req.query.schoolId ?? '').trim()

  const baseWhere: Prisma.StudentProfileWhereInput = {
    status: 'ACTIVE',
    usid: { not: null },
  }

  if (stateId) baseWhere.stateId = stateId
  if (districtId) baseWhere.districtId = districtId
  if (blockId) baseWhere.blockId = blockId

  if (schoolId) {
    baseWhere.OR = [
      { enrollments: { some: { schoolId } } },
      { siosApplication: { is: { schoolId } } },
      { bseMapping: { is: { schoolId } } },
    ]
  }

  if (academicSessionId) {
    baseWhere.AND = [
      ...(Array.isArray(baseWhere.AND) ? baseWhere.AND : []),
      {
        OR: [
          { enrollments: { some: { academicSessionId } } },
          { bseMapping: { is: { academicSessionId } } },
        ],
      },
    ]
  }

  if (search) {
    const matchingUsers = await prisma.user.findMany({
      where: {
        profile: {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { displayName: { contains: search, mode: 'insensitive' } },
          ],
        },
      },
      select: { id: true },
      take: 200,
    })
    const matchedUserIds = matchingUsers.map((u) => u.id)

    baseWhere.AND = [
      ...(Array.isArray(baseWhere.AND) ? baseWhere.AND : []),
      {
        OR: [
          { usid: { contains: search, mode: 'insensitive' } },
          { bseRollNo: { contains: search, mode: 'insensitive' } },
          { fatherName: { contains: search, mode: 'insensitive' } },
          { cohortLabel: { contains: search, mode: 'insensitive' } },
          { bseMapping: { is: { bseRollNo: { contains: search, mode: 'insensitive' } } } },
          ...(matchedUserIds.length > 0 ? [{ userId: { in: matchedUserIds } }] : []),
        ],
      },
    ]
  }

  const where: Prisma.StudentProfileWhereInput = { ...baseWhere }
  if (mappingStatus === 'MAPPED') {
    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : []),
      { OR: [{ bseMapping: { isNot: null } }, { bseRollNo: { not: null } }] },
    ]
  } else if (mappingStatus === 'UNMAPPED') {
    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : []),
      { bseMapping: { is: null }, bseRollNo: null },
    ]
  }

  let orderBy: Prisma.StudentProfileOrderByWithRelationInput[] = [{ usid: 'asc' }, { createdAt: 'desc' }]
  switch (sortBy) {
    case 'usid':
      orderBy = [{ usid: sortOrder }, { createdAt: 'desc' }]
      break
    case 'studentName':
      orderBy = [{ user: { profile: { displayName: sortOrder } } }, { cohortLabel: sortOrder }]
      break
    case 'fatherName':
      orderBy = [{ fatherName: sortOrder }, { usid: 'asc' }]
      break
    case 'centre':
      orderBy = [{ district: { name: sortOrder } }, { usid: 'asc' }]
      break
    case 'session':
      orderBy = [{ bseMapping: { academicSession: { name: sortOrder } } }, { usid: 'asc' }]
      break
    case 'bseRollNo':
    case 'status':
      orderBy = [{ bseRollNo: sortOrder }, { usid: 'asc' }]
      break
  }

  const [total, mappedCount, totalEligibleCount, students] = await Promise.all([
    prisma.studentProfile.count({ where }),
    prisma.studentProfile.count({
      where: {
        ...baseWhere,
        OR: [{ bseMapping: { isNot: null } }, { bseRollNo: { not: null } }],
      },
    }),
    prisma.studentProfile.count({ where: baseWhere }),
    prisma.studentProfile.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        district: { select: { id: true, name: true } },
        block: { select: { id: true, name: true } },
        bseMapping: {
          include: {
            academicSession: { select: { id: true, name: true, code: true } },
            school: { select: { id: true, name: true, udiseCode: true } },
          },
        },
        enrollments: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: {
            school: { select: { id: true, name: true, udiseCode: true } },
            academicSession: { select: { id: true, name: true, code: true } },
          },
        },
        siosApplication: {
          include: {
            school: { select: { id: true, name: true, udiseCode: true } },
          },
        },
      },
    }),
  ])

  const userIds = students.map((s) => s.userId).filter((id): id is string => Boolean(id))
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: {
          id: true,
          profile: {
            select: { firstName: true, middleName: true, lastName: true, displayName: true },
          },
        },
      })
    : []
  const userMap = new Map(users.map((u) => [u.id, u]))

  const items = students.map((s) => {
    const profile = s.userId ? userMap.get(s.userId)?.profile : undefined
    const studentName =
      profile?.displayName ||
      [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(' ') ||
      s.cohortLabel
    const latestEnrollment = s.enrollments[0]
    const centre =
      s.bseMapping?.school ?? latestEnrollment?.school ?? s.siosApplication?.school ?? null
    const session = s.bseMapping?.academicSession ?? latestEnrollment?.academicSession ?? null

    return {
      studentId: s.id,
      usid: s.usid ?? s.studentCode,
      studentName,
      fatherName: s.fatherName ?? '—',
      districtId: s.district?.id ?? null,
      districtName: s.district?.name ?? '—',
      blockId: s.block?.id ?? null,
      blockName: s.block?.name ?? '—',
      schoolId: centre?.id ?? null,
      centreName: centre?.name ?? '—',
      academicSessionId: session?.id ?? null,
      academicSessionName: session?.name ?? '—',
      bseMappingId: s.bseMapping?.id ?? null,
      bseRollNo: s.bseMapping?.bseRollNo ?? s.bseRollNo ?? '',
      mappedByName: s.bseMapping?.mappedByName ?? null,
      mappedAt: s.bseMapping?.mappedAt?.toISOString() ?? null,
      updatedAt: s.bseMapping?.updatedAt?.toISOString() ?? null,
    }
  })

  res.json({
    ok: true,
    total,
    page,
    limit,
    counts: {
      total: totalEligibleCount,
      mapped: mappedCount,
      unmapped: Math.max(0, totalEligibleCount - mappedCount),
    },
    items,
  })
})

/**
 * GET /api/bse-mappings/history - Mapping history & user activity logs
 */
bseMappingRouter.get('/history', requireAuth, requirePermission('bse_mapping:view'), async (req, res) => {
  const studentId = String(req.query.studentId ?? '').trim()
  const search = String(req.query.search ?? '').trim()
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20))

  const where: Prisma.BseMappingHistoryWhereInput = {}
  if (studentId) where.studentId = studentId
  if (search) {
    where.OR = [
      { usid: { contains: search, mode: 'insensitive' } },
      { newRollNo: { contains: search, mode: 'insensitive' } },
      { previousRollNo: { contains: search, mode: 'insensitive' } },
      { changedByName: { contains: search, mode: 'insensitive' } },
    ]
  }

  const [total, logs] = await Promise.all([
    prisma.bseMappingHistory.count({ where }),
    prisma.bseMappingHistory.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        student: {
          select: {
            id: true,
            cohortLabel: true,
            user: { select: { profile: { select: { displayName: true, firstName: true, lastName: true } } } },
          },
        },
      },
    }),
  ])

  const items = logs.map((l) => {
    const p = l.student?.user?.profile
    const studentName =
      p?.displayName ||
      [p?.firstName, p?.lastName].filter(Boolean).join(' ') ||
      l.student?.cohortLabel ||
      l.usid
    return {
      id: l.id,
      bseMappingId: l.bseMappingId,
      studentId: l.studentId,
      usid: l.usid,
      studentName,
      previousRollNo: l.previousRollNo,
      newRollNo: l.newRollNo,
      action: l.action,
      changedByName: l.changedByName ?? 'System',
      changedByRole: l.changedByRole ?? 'ADMIN',
      createdAt: l.createdAt.toISOString(),
    }
  })

  res.json({ ok: true, total, page, limit, items })
})

/**
 * PUT/PATCH /api/bse-mappings/:studentId - Create or update a student's BSE Roll Number mapping
 */
bseMappingRouter.patch('/:studentId', requireAuth, async (req, res) => {
  const auth = req.auth!
  const studentId = String(req.params.studentId).trim()
  const parsed = singleSaveSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid BSE Roll Number payload.' })
    return
  }

  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    include: {
      bseMapping: true,
      enrollments: { take: 1, orderBy: { createdAt: 'desc' } },
      siosApplication: true,
    },
  })

  if (!student || student.status !== 'ACTIVE' || !student.usid) {
    res.status(404).json({ ok: false, error: 'Eligible verified student with USID not found.' })
    return
  }

  const existingMapping = student.bseMapping
  const isUpdate = Boolean(existingMapping || student.bseRollNo)

  if (isUpdate && !hasPerm(auth, 'bse_mapping:edit')) {
    res.status(403).json({ ok: false, error: 'Missing required permission: bse_mapping:edit' })
    return
  }
  if (!isUpdate && !hasPerm(auth, 'bse_mapping:create')) {
    res.status(403).json({ ok: false, error: 'Missing required permission: bse_mapping:create' })
    return
  }

  const { bseRollNo, academicSessionId } = parsed.data

  const [dupMapping, dupProfile] = await Promise.all([
    prisma.bseMapping.findFirst({
      where: { bseRollNo, studentId: { not: studentId } },
      select: { usid: true },
    }),
    prisma.studentProfile.findFirst({
      where: { bseRollNo, id: { not: studentId } },
      select: { usid: true },
    }),
  ])

  if (dupMapping || dupProfile) {
    const conflictUsid = dupMapping?.usid ?? dupProfile?.usid ?? 'another student'
    res.status(409).json({
      ok: false,
      error: `Duplicate BSE Roll Number '${bseRollNo}' is already mapped to USID ${conflictUsid}.`,
    })
    return
  }

  const previousRollNo = existingMapping?.bseRollNo ?? student.bseRollNo ?? null
  const actorName = await resolveActorName(auth.userId, auth.email)
  const resolvedSessionId =
    academicSessionId || existingMapping?.academicSessionId || student.enrollments[0]?.academicSessionId || null
  const resolvedSchoolId =
    existingMapping?.schoolId ?? student.enrollments[0]?.schoolId ?? student.siosApplication?.schoolId ?? null

  const saved = await prisma.$transaction(async (tx) => {
    const mapping = await tx.bseMapping.upsert({
      where: { studentId },
      create: {
        studentId,
        usid: student.usid!,
        bseRollNo,
        academicSessionId: resolvedSessionId,
        schoolId: resolvedSchoolId,
        districtId: student.districtId,
        blockId: student.blockId,
        mappedById: auth.userId,
        mappedByName: actorName,
        createdBy: auth.userId,
        updatedBy: auth.userId,
      },
      update: {
        bseRollNo,
        ...(resolvedSessionId ? { academicSessionId: resolvedSessionId } : {}),
        mappedById: auth.userId,
        mappedByName: actorName,
        updatedBy: auth.userId,
      },
    })

    await tx.studentProfile.update({
      where: { id: studentId },
      data: { bseRollNo, updatedBy: auth.userId },
    })

    await tx.bseMappingHistory.create({
      data: {
        bseMappingId: mapping.id,
        studentId,
        usid: student.usid!,
        previousRollNo,
        newRollNo: bseRollNo,
        action: isUpdate ? 'UPDATE' : 'CREATE',
        changedById: auth.userId,
        changedByName: actorName,
        changedByRole: auth.activeRoleCode,
      },
    })

    return mapping
  })

  await recordAuditEvent({
    req,
    module: 'bse-mapping',
    action: isUpdate ? 'UPDATE_BSE_MAPPING' : 'CREATE_BSE_MAPPING',
    recordId: saved.id,
    previousValue: { usid: student.usid, bseRollNo: previousRollNo },
    updatedValue: { usid: student.usid, bseRollNo: saved.bseRollNo },
  })

  res.json({
    ok: true,
    item: {
      id: saved.id,
      studentId: saved.studentId,
      usid: saved.usid,
      bseRollNo: saved.bseRollNo,
      mappedByName: saved.mappedByName,
      mappedAt: saved.mappedAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    },
  })
})

/**
 * POST /api/bse-mappings/bulk-save - Batch save/update edited rows from the BSE Mapping grid
 */
bseMappingRouter.post('/bulk-save', requireAuth, async (req, res) => {
  const auth = req.auth!
  const parsed = bulkSaveSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid bulk BSE mapping payload.' })
    return
  }

  const rows = parsed.data.items
  const seenRolls = new Map<string, string>()
  for (const row of rows) {
    const existingStudent = seenRolls.get(row.bseRollNo)
    if (existingStudent && existingStudent !== row.studentId) {
      res.status(400).json({
        ok: false,
        error: `Duplicate BSE Roll Number '${row.bseRollNo}' entered multiple times in the grid.`,
      })
      return
    }
    seenRolls.set(row.bseRollNo, row.studentId)
  }

  const studentIds = rows.map((r) => r.studentId)
  const students = await prisma.studentProfile.findMany({
    where: { id: { in: studentIds }, status: 'ACTIVE', usid: { not: null } },
    include: {
      bseMapping: true,
      enrollments: { take: 1, orderBy: { createdAt: 'desc' } },
      siosApplication: true,
    },
  })
  const studentMap = new Map(students.map((s) => [s.id, s]))

  for (const row of rows) {
    const st = studentMap.get(row.studentId)
    if (!st || !st.usid) {
      res.status(404).json({ ok: false, error: `Eligible student with USID not found for ID ${row.studentId}.` })
      return
    }
    const isUpdate = Boolean(st.bseMapping || st.bseRollNo)
    if (isUpdate && !hasPerm(auth, 'bse_mapping:edit')) {
      res.status(403).json({ ok: false, error: 'Missing required permission: bse_mapping:edit' })
      return
    }
    if (!isUpdate && !hasPerm(auth, 'bse_mapping:create')) {
      res.status(403).json({ ok: false, error: 'Missing required permission: bse_mapping:create' })
      return
    }
  }

  // Check database-wide duplicate BSE Roll Numbers excluding the batch's own studentIds when reassigned
  const allRolls = rows.map((r) => r.bseRollNo)
  const [dbDupMappings, dbDupProfiles] = await Promise.all([
    prisma.bseMapping.findMany({
      where: { bseRollNo: { in: allRolls } },
      select: { studentId: true, usid: true, bseRollNo: true },
    }),
    prisma.studentProfile.findMany({
      where: { bseRollNo: { in: allRolls } },
      select: { id: true, usid: true, bseRollNo: true },
    }),
  ])

  for (const row of rows) {
    const conflictMap = dbDupMappings.find(
      (m) => m.bseRollNo === row.bseRollNo && m.studentId !== row.studentId,
    )
    const conflictProf = dbDupProfiles.find(
      (p) => p.bseRollNo === row.bseRollNo && p.id !== row.studentId,
    )
    if (conflictMap || conflictProf) {
      const conflictUsid = conflictMap?.usid ?? conflictProf?.usid ?? 'another student'
      res.status(409).json({
        ok: false,
        error: `Duplicate BSE Roll Number '${row.bseRollNo}' is already mapped to USID ${conflictUsid}.`,
      })
      return
    }
  }

  const actorName = await resolveActorName(auth.userId, auth.email)

  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const student = studentMap.get(row.studentId)!
      const previousRollNo = student.bseMapping?.bseRollNo ?? student.bseRollNo ?? null
      const isUpdate = Boolean(previousRollNo)
      const resolvedSessionId =
        row.academicSessionId ||
        student.bseMapping?.academicSessionId ||
        student.enrollments[0]?.academicSessionId ||
        null
      const resolvedSchoolId =
        student.bseMapping?.schoolId ??
        student.enrollments[0]?.schoolId ??
        student.siosApplication?.schoolId ??
        null

      const mapping = await tx.bseMapping.upsert({
        where: { studentId: student.id },
        create: {
          studentId: student.id,
          usid: student.usid!,
          bseRollNo: row.bseRollNo,
          academicSessionId: resolvedSessionId,
          schoolId: resolvedSchoolId,
          districtId: student.districtId,
          blockId: student.blockId,
          mappedById: auth.userId,
          mappedByName: actorName,
          createdBy: auth.userId,
          updatedBy: auth.userId,
        },
        update: {
          bseRollNo: row.bseRollNo,
          ...(resolvedSessionId ? { academicSessionId: resolvedSessionId } : {}),
          mappedById: auth.userId,
          mappedByName: actorName,
          updatedBy: auth.userId,
        },
      })

      await tx.studentProfile.update({
        where: { id: student.id },
        data: { bseRollNo: row.bseRollNo, updatedBy: auth.userId },
      })

      await tx.bseMappingHistory.create({
        data: {
          bseMappingId: mapping.id,
          studentId: student.id,
          usid: student.usid!,
          previousRollNo,
          newRollNo: row.bseRollNo,
          action: isUpdate ? 'UPDATE' : 'CREATE',
          changedById: auth.userId,
          changedByName: actorName,
          changedByRole: auth.activeRoleCode,
        },
      })
    }
  })

  await recordAuditEvent({
    req,
    module: 'bse-mapping',
    action: 'BULK_SAVE_BSE_MAPPING',
    updatedValue: {
      count: rows.length,
      usids: rows.map((r) => studentMap.get(r.studentId)?.usid ?? '').filter(Boolean),
    },
  })

  res.json({ ok: true, savedCount: rows.length })
})
