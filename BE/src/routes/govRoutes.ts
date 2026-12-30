import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { resolveSessionAuth } from '../middleware/rbac.js'

export const govRouter = Router()

const DEFAULT_ORG_CODE = 'SIOS-ODISHA'

async function ensureGovDefaults() {
  const org = await prisma.organization.upsert({
    where: { code: DEFAULT_ORG_CODE },
    update: {},
    create: {
      code: DEFAULT_ORG_CODE,
      name: 'Directorate of SIOS, Odisha',
      orgType: 'STATE_DEPT',
      stateCode: 'OD',
    },
  })
  const country = await prisma.country.upsert({
    where: { code: 'IN' },
    update: {},
    create: { code: 'IN', name: 'India' },
  })
  const state = await prisma.state.upsert({
    where: { code: 'OD' },
    update: {},
    create: { code: 'OD', name: 'Odisha', countryId: country.id },
  })
  const category = await prisma.schoolCategory.upsert({
    where: { code: 'SIOS-HIGH' },
    update: {},
    create: { code: 'SIOS-HIGH', name: 'High / Higher Secondary (Grades 6–12)' },
  })
  const schoolType = await prisma.schoolType.upsert({
    where: { code: 'STATE-GOVT' },
    update: {},
    create: { code: 'STATE-GOVT', name: 'State Government School' },
  })
  return { org, country, state, category, schoolType }
}

function mapReadiness(status: string): 'Ready' | 'Partially Ready' | 'Needs Attention' {
  if (status === 'READY') return 'Ready'
  if (status === 'NEEDS_ATTENTION') return 'Needs Attention'
  return 'Partially Ready'
}

govRouter.get('/hierarchy', async (req, res) => {
  const level = typeof req.query.level === 'string' ? req.query.level : undefined
  const [countries, states, districts, blocks, clusters] = await Promise.all([
    prisma.country.findMany(),
    prisma.state.findMany(),
    prisma.district.findMany(),
    prisma.block.findMany(),
    prisma.cluster.findMany(),
  ])

  const nodes = [
    ...countries.map((c) => ({ id: c.id, code: c.code, name: c.name, level: 'country', parentId: null, status: 'Active' })),
    ...states.map((s) => ({ id: s.id, code: s.code, name: s.name, level: 'state', parentId: s.countryId, status: 'Active' })),
    ...districts.map((d) => ({ id: d.id, code: d.code, name: d.name, level: 'district', parentId: d.stateId, status: 'Active' })),
    ...blocks.map((b) => ({ id: b.id, code: b.code, name: b.name, level: 'block', parentId: b.districtId, status: 'Active' })),
    ...clusters.map((c) => ({ id: c.id, code: c.code, name: c.name, level: 'cluster', parentId: c.blockId, status: 'Active' })),
  ]

  res.json({
    ok: true,
    items: level ? nodes.filter((n) => n.level === level) : nodes,
    nodes: level ? nodes.filter((n) => n.level === level) : nodes,
  })
})

govRouter.get('/schools', async (req, res) => {
  const districtId = typeof req.query.districtId === 'string' ? req.query.districtId : undefined
  const blockId = typeof req.query.blockId === 'string' ? req.query.blockId : undefined
  const readiness = typeof req.query.readiness === 'string' ? req.query.readiness : undefined

  const rows = await prisma.school.findMany({
    where: {
      ...(districtId ? { districtId } : {}),
      ...(blockId ? { blockId } : {}),
    },
    include: { category: true, schoolType: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })

  const items = rows
    .map((s) => ({
      id: s.id,
      udiseCode: s.udiseCode,
      name: s.name,
      category: s.category.name,
      schoolType: s.schoolType.name,
      stateId: s.stateId,
      districtId: s.districtId,
      blockId: s.blockId,
      clusterId: s.clusterId ?? '',
      mediums: s.mediums,
      supportedGrades: s.supportedGrades,
      principalName: s.principalName,
      principalPhone: s.principalPhone ?? '',
      principalEmail: s.principalEmail ?? '',
      studentStrength: 300,
      teacherStrength: 14,
      classrooms: 12,
      hasLibrary: true,
      hasDrinkingWater: true,
      hasSeparateToilets: true,
      electricityAvailable: 'Reliable Grid' as const,
      internetAvailable: '4G Dongle' as const,
      devicesTotal: 20,
      devicesWorking: 18,
      programmeIds: [],
      readinessStatus: mapReadiness(s.readinessStatus),
      readinessScore: s.readinessScore,
      baselineCoveragePct: 84,
      foundationalMasteryPct: 68,
      gradeMasteryPct: 64,
      studentParticipationPct: 82,
      teacherEngagementPct: 80,
      retentionVerificationPct: 72,
    }))
    .filter((s) => (!readiness ? true : s.readinessStatus === readiness))

  res.json({ ok: true, items, total: items.length, page: 1, pageSize: 200 })
})

govRouter.get('/masters', async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined
  const rows = await prisma.masterRecord.findMany({
    where: category ? { category } : undefined,
    orderBy: { code: 'asc' },
  })
  res.json({
    ok: true,
    items: rows.map((m) => ({
      id: m.id,
      category: m.category,
      code: m.code,
      name: m.name,
      description: m.description ?? '',
      status: m.status === 'ACTIVE' ? 'Active' : 'Inactive',
    })),
  })
})

govRouter.get('/programmes', async (_req, res) => {
  const rows = await prisma.programme.findMany({ orderBy: { createdAt: 'desc' } })
  res.json({
    ok: true,
    items: rows.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      category: p.category,
      description: p.ownerRole ?? '',
      status: p.status === 'ACTIVE' ? 'Active' : 'Inactive',
    })),
  })
})

govRouter.get('/audit-trail', async (req, res) => {
  const moduleRaw = typeof req.query.module === 'string' ? req.query.module.trim() : ''
  const actionType = typeof req.query.actionType === 'string' ? req.query.actionType.trim().toUpperCase() : 'ALL'
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? '10'), 10) || 10))

  const modules = moduleRaw && moduleRaw !== 'ALL' ? moduleRaw.split(',').map((m) => m.trim()).filter(Boolean) : []
  const where: Record<string, unknown> = {}
  const andConditions: Record<string, unknown>[] = []

  if (modules.length === 1 && modules[0] === 'student-approvals') {
    andConditions.push({
      OR: [
        { module: 'student-approvals' },
        { module: 'approvals', action: { startsWith: 'STUDENT_' } },
      ],
    })
  } else if (modules.length === 1 && modules[0] === 'centre-approvals') {
    andConditions.push({
      OR: [
        { module: 'centre-approvals' },
        { module: 'approvals', action: { startsWith: 'CENTRE_' } },
      ],
    })
  } else if (modules.length === 1) {
    where.module = modules[0]
  } else if (modules.length > 1) {
    where.module = { in: modules }
  }

  if (actionType === 'CREATE') {
    andConditions.push({ action: { contains: 'CREATE', mode: 'insensitive' } })
  } else if (actionType === 'UPDATE') {
    andConditions.push({
      OR: [
        { action: { contains: 'UPDATE', mode: 'insensitive' } },
        { action: { contains: 'EDIT', mode: 'insensitive' } },
        { action: { contains: 'DRAFT', mode: 'insensitive' } },
      ],
    })
  } else if (actionType === 'DELETE') {
    andConditions.push({
      OR: [
        { action: { contains: 'DELETE', mode: 'insensitive' } },
        { action: { contains: 'TOGGLE', mode: 'insensitive' } },
        { action: { contains: 'SUSPEND', mode: 'insensitive' } },
        { action: { contains: 'DEACTIVATE', mode: 'insensitive' } },
      ],
    })
  } else if (actionType === 'APPROVAL') {
    andConditions.push({
      OR: [
        { action: { contains: 'APPROV', mode: 'insensitive' } },
        { action: { contains: 'REJECT', mode: 'insensitive' } },
      ],
    })
  }

  if (search) {
    andConditions.push({
      OR: [
        { action: { contains: search, mode: 'insensitive' } },
        { module: { contains: search, mode: 'insensitive' } },
        { recordId: { contains: search, mode: 'insensitive' } },
        { activeRole: { contains: search, mode: 'insensitive' } },
        { scopeLabel: { contains: search, mode: 'insensitive' } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
        { user: { profile: { displayName: { contains: search, mode: 'insensitive' } } } },
      ],
    })
  }

  if (andConditions.length > 0) {
    where.AND = andConditions
  }

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where: where as never }),
    prisma.auditLog.findMany({
      where: where as never,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        user: {
          select: {
            email: true,
            profile: { select: { displayName: true, firstName: true, lastName: true } },
          },
        },
      },
    }),
  ])

  const recordIds = Array.from(new Set(rows.map((r) => r.recordId).filter((v): v is string => Boolean(v))))
  const [matchedStudents, matchedSchools] = recordIds.length > 0
    ? await Promise.all([
        prisma.studentProfile.findMany({
          where: { id: { in: recordIds } },
          select: { id: true, usid: true, studentCode: true, cohortLabel: true, userId: true },
        }),
        prisma.school.findMany({
          where: { id: { in: recordIds } },
          select: { id: true, name: true, centreCode: true, udiseCode: true },
        }),
      ])
    : [[], []]

  const stuUserIds = matchedStudents.map((s) => s.userId).filter((v): v is string => Boolean(v))
  const stuUsers = stuUserIds.length > 0
    ? await prisma.user.findMany({
        where: { id: { in: stuUserIds } },
        select: { id: true, profile: { select: { displayName: true, firstName: true, lastName: true } } },
      })
    : []
  const stuUserMap = new Map(stuUsers.map((u) => [u.id, u]))
  const studentMap = new Map(
    matchedStudents.map((s) => {
      const u = s.userId ? stuUserMap.get(s.userId) : undefined
      const name =
        u?.profile?.displayName ||
        [u?.profile?.firstName, u?.profile?.lastName].filter(Boolean).join(' ') ||
        s.cohortLabel
      return [s.id, { name, code: s.usid ? `USID: ${s.usid}` : s.studentCode }]
    }),
  )
  const schoolMap = new Map(
    matchedSchools.map((c) => [c.id, { name: c.name, code: c.centreCode ?? c.udiseCode }]),
  )

  res.json({
    ok: true,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    items: rows.map((a) => {
      const actorName =
        a.user?.profile?.displayName ||
        [a.user?.profile?.firstName, a.user?.profile?.lastName].filter(Boolean).join(' ') ||
        a.activeRole
      const upd = (a.updatedValue && typeof a.updatedValue === 'object' ? a.updatedValue : {}) as Record<string, unknown>
      const prev = (a.previousValue && typeof a.previousValue === 'object' ? a.previousValue : {}) as Record<string, unknown>
      const stuMatch = a.recordId ? studentMap.get(a.recordId) : undefined
      const schMatch = a.recordId ? schoolMap.get(a.recordId) : undefined
      const targetName =
        stuMatch?.name ||
        schMatch?.name ||
        (typeof upd.name === 'string' && upd.name) ||
        (typeof upd.title === 'string' && upd.title) ||
        (typeof prev.title === 'string' && prev.title) ||
        (typeof upd.studentName === 'string' && upd.studentName) ||
        (typeof upd.centreName === 'string' && upd.centreName) ||
        null
      const targetCode =
        stuMatch?.code ||
        schMatch?.code ||
        (typeof upd.centreCode === 'string' && upd.centreCode) ||
        (typeof upd.usid === 'string' && `USID: ${upd.usid}`) ||
        (typeof upd.code === 'string' && upd.code) ||
        (typeof prev.code === 'string' && prev.code) ||
        null

      return {
        id: a.id,
        module: a.module,
        action: a.action,
        actor: actorName,
        actorEmail: a.user?.email ?? null,
        actorRole: a.activeRole,
        target: a.recordId ?? a.module,
        targetName,
        targetCode,
        timestamp: a.createdAt.toISOString(),
        detail: a.scopeLabel ?? a.action,
        previousValue: a.previousValue ?? null,
        updatedValue: a.updatedValue ?? null,
      }
    }),
  })
})

govRouter.get('/import-jobs', async (_req, res) => {
  const jobs = await prisma.bulkImportJob.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  res.json({
    ok: true,
    items: jobs.map((j) => ({
      id: j.id,
      entity: j.entityType,
      fileName: j.fileName,
      totalRows: j.totalRows,
      validRows: j.validRows,
      errorRows: j.errorRows,
      status: j.status,
      uploadedBy: j.uploadedBy,
      timestamp: j.createdAt.toISOString(),
    })),
  })
})

const bulkImportSchema = z.object({
  fileName: z.string().min(1).max(160).default('bulk_upload.csv'),
  uploadedBy: z.string().min(1).max(80).default('MIS Officer'),
  rows: z
    .array(
      z.object({
        udiseCode: z.string().min(3).max(40),
        name: z.string().min(2).max(160),
        districtId: z.string().min(1).max(80).default('dist-01'),
        blockId: z.string().min(1).max(80).default('blk-01'),
        clusterId: z.string().max(80).optional(),
        principalName: z.string().min(2).max(120).default('Head Teacher'),
        principalEmail: z.string().optional(),
        principalPhone: z.string().optional(),
      }),
    )
    .min(1)
    .max(500),
})

govRouter.post('/bulk-import', async (req, res) => {
  const parsed = bulkImportSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid bulk import payload' })
    return
  }

  const { org, state, category, schoolType } = await ensureGovDefaults()
  const { fileName, uploadedBy, rows } = parsed.data

  const result = await prisma.$transaction(async (tx) => {
    const importedSchools = []
    for (const row of rows) {
      const district = await tx.district.upsert({
        where: { code: row.districtId.toUpperCase() },
        update: {},
        create: {
          code: row.districtId.toUpperCase(),
          name: `District ${row.districtId}`,
          stateId: state.id,
        },
      })

      const block = await tx.block.upsert({
        where: { code: row.blockId.toUpperCase() },
        update: {},
        create: {
          code: row.blockId.toUpperCase(),
          name: `Block ${row.blockId}`,
          districtId: district.id,
        },
      })

      const school = await tx.school.upsert({
        where: { udiseCode: row.udiseCode },
        update: {
          name: row.name,
          principalName: row.principalName,
          districtId: district.id,
          blockId: block.id,
        },
        create: {
          udiseCode: row.udiseCode,
          name: row.name,
          organizationId: org.id,
          categoryId: category.id,
          schoolTypeId: schoolType.id,
          stateId: state.id,
          districtId: district.id,
          blockId: block.id,
          principalName: row.principalName,
          principalEmail: row.principalEmail,
          principalPhone: row.principalPhone,
          mediums: ['or', 'en'],
          supportedGrades: ['Grade 10'],
          readinessStatus: 'PARTIALLY_READY',
          readinessScore: 78,
        },
      })
      importedSchools.push(school)
    }

    const job = await tx.bulkImportJob.create({
      data: {
        organizationId: org.id,
        jobCode: `IMP-${Date.now()}`,
        entityType: 'Schools',
        fileName,
        totalRows: rows.length,
        validRows: importedSchools.length,
        errorRows: 0,
        status: 'Committed',
        uploadedBy,
      },
    })

    await tx.auditLog.create({
      data: {
        organizationId: org.id,
        module: 'Operations',
        action: 'BULK_SCHOOL_IMPORT',
        recordId: job.id,
        activeRole: uploadedBy,
        scopeLabel: `Imported ${importedSchools.length} school(s) via ${fileName}`,
      },
    })

    return { job, count: importedSchools.length }
  })

  res.status(201).json({ ok: true, job: result.job, importedCount: result.count })
})

/* ============================================================================
 * DYNAMIC ROLE-BASED DASHBOARD (Session, Geo, Centre, Class, Subject)
 * ========================================================================== */

govRouter.get('/dashboard', async (req, res) => {
  const auth = await resolveSessionAuth(req).catch(() => null)
  const roleCodes = auth?.roleCodes ?? []
  const isUnrestricted =
    !auth ||
    roleCodes.includes('SUPER_ADMIN') ||
    roleCodes.includes('SIOS_STATE') ||
    roleCodes.includes('SYSTEM_AUDITOR')

  // Resolve role-locked geographic / centre scope
  let lockedDistrictId = ''
  let lockedBlockId = ''
  let lockedSchoolId = ''
  let lockedStudentId = ''

  if (!isUnrestricted && auth) {
    const scope = auth.scopes[0]
    if (roleCodes.includes('DISTRICT_ADMIN') && scope?.districtId) {
      lockedDistrictId = scope.districtId
    } else if (roleCodes.includes('BLOCK_ADMIN') && scope?.blockId) {
      lockedDistrictId = scope.districtId ?? ''
      lockedBlockId = scope.blockId
    } else if ((roleCodes.includes('SIOS_CENTRE') || roleCodes.includes('SIOS_TEACHER')) && scope?.schoolId) {
      lockedDistrictId = scope.districtId ?? ''
      lockedBlockId = scope.blockId ?? ''
      lockedSchoolId = scope.schoolId
    } else if (roleCodes.includes('SIOS_LEARNER')) {
      const student = await prisma.studentProfile.findUnique({
        where: { userId: auth.userId },
        select: { id: true, districtId: true, blockId: true },
      })
      if (student) {
        lockedStudentId = student.id
        lockedDistrictId = student.districtId ?? ''
        lockedBlockId = student.blockId ?? ''
      }
    }
  }

  const qSessionId = typeof req.query.academicSessionId === 'string' ? req.query.academicSessionId.trim() : ''
  const qStateId = typeof req.query.stateId === 'string' ? req.query.stateId.trim() : ''
  const qDistrictId = typeof req.query.districtId === 'string' ? req.query.districtId.trim() : ''
  const qBlockId = typeof req.query.blockId === 'string' ? req.query.blockId.trim() : ''
  const qSchoolId = typeof req.query.schoolId === 'string' ? req.query.schoolId.trim() : ''
  const qGradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId.trim() : ''
  const qSubjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : ''

  const allStates = await prisma.state.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, code: true },
  })
  allStates.sort((a, b) => (a.code === 'OD' ? -1 : b.code === 'OD' ? 1 : a.name.localeCompare(b.name)))
  const defaultStateId = allStates.find((s) => s.code === 'OD')?.id ?? allStates[0]?.id ?? ''

  const effectiveStateId = qStateId || defaultStateId
  const effectiveDistrictId = lockedDistrictId || qDistrictId
  const effectiveBlockId = lockedBlockId || qBlockId
  const effectiveSchoolId = lockedSchoolId || qSchoolId

  const [academicSessions, allDistricts, filteredBlocks, filteredCentres, grades, subjects] = await Promise.all([
    prisma.academicSession.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
      select: { id: true, code: true, name: true, isCurrent: true },
    }),
    prisma.district.findMany({
      where: {
        status: 'ACTIVE',
        ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
        ...(lockedDistrictId ? { id: lockedDistrictId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
    }),
    prisma.block.findMany({
      where: {
        status: 'ACTIVE',
        ...(effectiveDistrictId
          ? { districtId: effectiveDistrictId }
          : effectiveStateId
            ? { district: { stateId: effectiveStateId } }
            : {}),
        ...(lockedBlockId ? { id: lockedBlockId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, districtId: true },
    }),
    prisma.school.findMany({
      where: {
        status: 'ACTIVE',
        ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
        ...(effectiveDistrictId ? { districtId: effectiveDistrictId } : {}),
        ...(effectiveBlockId ? { blockId: effectiveBlockId } : {}),
        ...(lockedSchoolId ? { id: lockedSchoolId } : {}),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, districtId: true, blockId: true, udiseCode: true },
    }),
    prisma.grade.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, name: true, code: true },
    }),
    prisma.subject.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
    }),
  ])

  const effectiveSessionId = qSessionId || ''

  // Build dynamic Prisma filters
  const schoolWhere = {
    status: 'ACTIVE' as const,
    ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
    ...(effectiveDistrictId ? { districtId: effectiveDistrictId } : {}),
    ...(effectiveBlockId ? { blockId: effectiveBlockId } : {}),
    ...(effectiveSchoolId ? { id: effectiveSchoolId } : {}),
  }

  const enrollmentFilter = {
    ...(effectiveSessionId ? { academicSessionId: effectiveSessionId } : {}),
    ...(effectiveSchoolId ? { schoolId: effectiveSchoolId } : {}),
    ...(qGradeId ? { gradeId: qGradeId } : {}),
  }

  const studentWhere = {
    status: 'ACTIVE' as const,
    ...(lockedStudentId ? { id: lockedStudentId } : {}),
    ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
    ...(effectiveDistrictId ? { districtId: effectiveDistrictId } : {}),
    ...(effectiveBlockId ? { blockId: effectiveBlockId } : {}),
    ...(effectiveSessionId || effectiveSchoolId || qGradeId
      ? { enrollments: { some: enrollmentFilter } }
      : {}),
    ...(qSubjectId ? { subjectMappings: { some: { subjectId: qSubjectId } } } : {}),
  }

  const contentWhere = {
    deletedAt: null,
    status: 'ACTIVE' as const,
    ...(effectiveSessionId ? { academicSessionId: effectiveSessionId } : {}),
    ...(qGradeId ? { gradeId: qGradeId } : {}),
    ...(qSubjectId ? { subjectId: qSubjectId } : {}),
  }

  const quizWhere = {
    ...(effectiveSchoolId ? { schoolId: effectiveSchoolId } : {}),
    ...(qGradeId ? { gradeId: qGradeId } : {}),
    ...(qSubjectId ? { subjectId: qSubjectId } : {}),
  }

  const [
    totalStudents,
    totalCentres,
    totalTeachers,
    publishedContent,
    totalQuizzes,
    allContentItems,
    allQuizzes,
    enrollByGrade,
    enrollBySubject,
    studentStatusGroups,
    centreStatusGroups,
    allHomeworks,
    genderGroups,
    categoryGroups,
  ] = await Promise.all([
    prisma.studentProfile.count({ where: studentWhere }),
    prisma.school.count({ where: schoolWhere }),
    prisma.teacherDeployment.count({
      where: {
        ...(effectiveSessionId ? { academicSessionId: effectiveSessionId } : {}),
        ...(effectiveDistrictId || effectiveBlockId || effectiveSchoolId
          ? { school: schoolWhere }
          : {}),
      },
    }),
    prisma.contentItem.count({ where: { ...contentWhere, reviewStage: 'APPROVED' } }),
    prisma.studentQuiz.count({ where: quizWhere }),
    prisma.contentItem.findMany({
      where: contentWhere,
      select: {
        id: true,
        reviewStage: true,
        gradeId: true,
        subjectId: true,
        grade: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
      },
    }),
    prisma.studentQuiz.findMany({
      where: quizWhere,
      select: {
        id: true,
        status: true,
        gradeId: true,
        subjectId: true,
        grade: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        attempts: { select: { passed: true } },
      },
    }),
    prisma.studentEnrollment.groupBy({
      by: ['gradeId'],
      where: {
        ...enrollmentFilter,
        student: {
          status: 'ACTIVE',
          ...(lockedStudentId ? { id: lockedStudentId } : {}),
          ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
          ...(effectiveDistrictId ? { districtId: effectiveDistrictId } : {}),
          ...(effectiveBlockId ? { blockId: effectiveBlockId } : {}),
        },
      },
      _count: { studentId: true },
    }),
    prisma.studentSubjectMapping.groupBy({
      by: ['subjectId'],
      where: {
        ...(qGradeId ? { gradeId: qGradeId } : {}),
        ...(qSubjectId ? { subjectId: qSubjectId } : {}),
        student: {
          status: 'ACTIVE',
          ...(lockedStudentId ? { id: lockedStudentId } : {}),
          ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
          ...(effectiveDistrictId ? { districtId: effectiveDistrictId } : {}),
          ...(effectiveBlockId ? { blockId: effectiveBlockId } : {}),
          ...(effectiveSessionId || effectiveSchoolId
            ? {
                enrollments: {
                  some: {
                    ...(effectiveSessionId ? { academicSessionId: effectiveSessionId } : {}),
                    ...(effectiveSchoolId ? { schoolId: effectiveSchoolId } : {}),
                  },
                },
              }
            : {}),
        },
      },
      _count: { studentId: true },
    }),
    prisma.studentProfile.groupBy({
      by: ['status'],
      where: {
        ...(lockedStudentId ? { id: lockedStudentId } : {}),
        ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
        ...(effectiveDistrictId ? { districtId: effectiveDistrictId } : {}),
        ...(effectiveBlockId ? { blockId: effectiveBlockId } : {}),
      },
      _count: { id: true },
    }),
    prisma.school.groupBy({
      by: ['status'],
      where: {
        ...(effectiveStateId ? { stateId: effectiveStateId } : {}),
        ...(effectiveDistrictId ? { districtId: effectiveDistrictId } : {}),
        ...(effectiveBlockId ? { blockId: effectiveBlockId } : {}),
        ...(effectiveSchoolId ? { id: effectiveSchoolId } : {}),
      },
      _count: { id: true },
    }),
    prisma.studentHomework.findMany({
      where: quizWhere,
      select: {
        id: true,
        status: true,
        submissions: { select: { status: true } },
      },
    }),
    prisma.studentProfile.groupBy({
      by: ['gender'],
      where: studentWhere,
      _count: { id: true },
    }),
    prisma.studentProfile.groupBy({
      by: ['socialCategory'],
      where: studentWhere,
      _count: { id: true },
    }),
  ])

  const gradeNameMap = new Map(grades.map((g) => [g.id, g.name]))
  const subjectNameMap = new Map(subjects.map((s) => [s.id, s.name]))

  const enrolmentBreakdown = {
    byClass: enrollByGrade
      .map((r) => ({
        id: r.gradeId,
        name: gradeNameMap.get(r.gradeId) ?? r.gradeId,
        students: r._count.studentId,
      }))
      .sort((a, b) => b.students - a.students),
    bySubject: enrollBySubject
      .map((r) => ({
        id: r.subjectId,
        name: subjectNameMap.get(r.subjectId) ?? r.subjectId,
        students: r._count.studentId,
      }))
      .sort((a, b) => b.students - a.students)
      .slice(0, 10),
  }

  const registrationStatus = {
    students: studentStatusGroups.map((r) => ({ status: r.status, count: r._count.id })),
    centres: centreStatusGroups.map((r) => ({ status: r.status, count: r._count.id })),
  }

  const hwSubmissions = allHomeworks.flatMap((h) => h.submissions)
  const quizAttemptsAll = allQuizzes.flatMap((q) => q.attempts)
  const assessmentCompletion = {
    homework: {
      total: allHomeworks.length,
      published: allHomeworks.filter((h) => h.status === 'PUBLISHED').length,
      submitted: hwSubmissions.length,
      evaluated: hwSubmissions.filter((s) => s.status === 'EVALUATED').length,
    },
    quizzes: {
      total: allQuizzes.length,
      published: allQuizzes.filter((q) => q.status === 'PUBLISHED').length,
      attempts: quizAttemptsAll.length,
      passed: quizAttemptsAll.filter((a) => a.passed).length,
    },
  }

  const demographics = {
    byGender: genderGroups.map((r) => ({
      label: r.gender ?? 'Unspecified',
      students: r._count.id,
    })),
    byCategory: categoryGroups.map((r) => ({
      label: r.socialCategory ?? 'Unspecified',
      students: r._count.id,
    })),
  }

  // Course-wise (Subject & Grade) content availability
  const courseMap = new Map<string, { id: string; name: string; published: number; inReview: number; total: number }>()
  for (const c of allContentItems) {
    const key = qGradeId ? c.subjectId : `${c.gradeId}:${c.subjectId}`
    const label = qGradeId ? c.subject.name : `${c.grade.name} · ${c.subject.name}`
    const prev = courseMap.get(key) ?? { id: key, name: label, published: 0, inReview: 0, total: 0 }
    if (c.reviewStage === 'APPROVED') prev.published += 1
    else prev.inReview += 1
    prev.total += 1
    courseMap.set(key, prev)
  }
  const courseContent = Array.from(courseMap.values()).sort((a, b) => b.total - a.total).slice(0, 12)

  // Course-wise (Subject & Grade) quiz availability & attempts
  const quizCourseMap = new Map<
    string,
    { id: string; name: string; published: number; draft: number; total: number; attempts: number; passed: number; passRate: number }
  >()
  for (const q of allQuizzes) {
    const key = qGradeId ? q.subjectId : `${q.gradeId}:${q.subjectId}`
    const label = qGradeId ? q.subject.name : `${q.grade.name} · ${q.subject.name}`
    const prev = quizCourseMap.get(key) ?? {
      id: key,
      name: label,
      published: 0,
      draft: 0,
      total: 0,
      attempts: 0,
      passed: 0,
      passRate: 0,
    }
    if (q.status === 'PUBLISHED') prev.published += 1
    else prev.draft += 1
    prev.total += 1
    prev.attempts += q.attempts.length
    prev.passed += q.attempts.filter((a) => a.passed).length
    prev.passRate = prev.attempts > 0 ? Math.round((prev.passed / prev.attempts) * 100) : 0
    quizCourseMap.set(key, prev)
  }
  const courseQuizzes = Array.from(quizCourseMap.values()).sort((a, b) => b.total - a.total || b.attempts - a.attempts).slice(0, 12)

  // Drill-down breakdown level
  const drillLevel: 'district' | 'block' | 'centre' | 'subject' = !effectiveDistrictId
    ? 'district'
    : !effectiveBlockId
      ? 'block'
      : !effectiveSchoolId
        ? 'centre'
        : 'subject'

  let drillRows: Array<{
    id: string
    name: string
    sub: string
    students: number
    centres: number
    content: number
  }> = []

  if (drillLevel === 'district') {
    const [schoolsByDist, studentsByDist] = await Promise.all([
      prisma.school.groupBy({
        by: ['districtId'],
        where: { status: 'ACTIVE', ...(effectiveStateId ? { stateId: effectiveStateId } : {}) },
        _count: { id: true },
      }),
      prisma.studentProfile.groupBy({
        by: ['districtId'],
        where: studentWhere,
        _count: { id: true },
      }),
    ])
    const schoolCountMap = new Map(schoolsByDist.map((r) => [r.districtId, r._count.id]))
    const studentCountMap = new Map(studentsByDist.map((r) => [r.districtId, r._count.id]))

    drillRows = allDistricts
      .map((d) => ({
        id: d.id,
        name: d.name,
        sub: d.code,
        centres: schoolCountMap.get(d.id) ?? 0,
        students: studentCountMap.get(d.id) ?? 0,
        content: publishedContent,
      }))
      .sort((a, b) => b.students - a.students || b.centres - a.centres)
  } else if (drillLevel === 'block') {
    const [schoolsByBlk, studentsByBlk] = await Promise.all([
      prisma.school.groupBy({
        by: ['blockId'],
        where: { status: 'ACTIVE', districtId: effectiveDistrictId },
        _count: { id: true },
      }),
      prisma.studentProfile.groupBy({
        by: ['blockId'],
        where: studentWhere,
        _count: { id: true },
      }),
    ])
    const schoolCountMap = new Map(schoolsByBlk.map((r) => [r.blockId, r._count.id]))
    const studentCountMap = new Map(studentsByBlk.map((r) => [r.blockId, r._count.id]))

    drillRows = filteredBlocks
      .map((b) => ({
        id: b.id,
        name: b.name,
        sub: 'Block / ULB',
        centres: schoolCountMap.get(b.id) ?? 0,
        students: studentCountMap.get(b.id) ?? 0,
        content: publishedContent,
      }))
      .sort((a, b) => b.students - a.students || b.centres - a.centres)
  } else if (drillLevel === 'centre') {
    const enrollmentsBySchool = await prisma.studentEnrollment.groupBy({
      by: ['schoolId'],
      where: {
        ...(effectiveSessionId ? { academicSessionId: effectiveSessionId } : {}),
        ...(qGradeId ? { gradeId: qGradeId } : {}),
        schoolId: { in: filteredCentres.map((c) => c.id) },
      },
      _count: { id: true },
    })
    const enrollMap = new Map(enrollmentsBySchool.map((r) => [r.schoolId, r._count.id]))

    drillRows = filteredCentres
      .map((c) => ({
        id: c.id,
        name: c.name,
        sub: c.udiseCode ? `UDISE ${c.udiseCode}` : 'Study Centre',
        centres: 1,
        students: enrollMap.get(c.id) ?? 0,
        content: publishedContent,
      }))
      .sort((a, b) => b.students - a.students)
  } else {
    const quizzesBySub = await prisma.studentQuiz.groupBy({
      by: ['subjectId'],
      where: quizWhere,
      _count: { id: true },
    })
    const quizMap = new Map(quizzesBySub.map((r) => [r.subjectId, r._count.id]))
    const subContentMap = new Map<string, number>()
    for (const c of allContentItems) {
      if (c.reviewStage === 'APPROVED') {
        subContentMap.set(c.subjectId, (subContentMap.get(c.subjectId) ?? 0) + 1)
      }
    }

    drillRows = subjects
      .filter((s) => !qSubjectId || s.id === qSubjectId)
      .map((s) => ({
        id: s.id,
        name: s.name,
        sub: `${quizMap.get(s.id) ?? 0} quiz(zes)`,
        centres: totalCentres,
        students: totalStudents,
        content: subContentMap.get(s.id) ?? 0,
      }))
      .sort((a, b) => b.content - a.content)
  }

  res.json({
    ok: true,
    roleCodes,
    defaultStateId,
    lockedScope: {
      districtId: lockedDistrictId,
      blockId: lockedBlockId,
      schoolId: lockedSchoolId,
    },
    filters: {
      academicSessions,
      states: allStates,
      districts: allDistricts,
      blocks: filteredBlocks,
      centres: filteredCentres,
      grades,
      subjects,
    },
    summary: {
      totalStudents,
      totalCentres,
      totalTeachers,
      publishedContent,
      totalQuizzes,
    },
    drillLevel,
    drillRows,
    courseContent,
    courseQuizzes,
    enrolmentBreakdown,
    registrationStatus,
    assessmentCompletion,
    demographics,
  })
})

/* ==========================================================================
 * DYNAMIC TEACHER DASHBOARD (Teacher vs Centre, Students & Subjects)
 * ========================================================================== */

govRouter.get('/teacher-dashboard', async (req, res) => {
  const auth = await resolveSessionAuth(req).catch(() => null)
  const scope = auth?.scopes[0]
  const lockedSchoolId = scope?.schoolId ?? ''

  const qGradeId = typeof req.query.gradeId === 'string' ? req.query.gradeId.trim() : ''
  const qSubjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : ''

  const [centre, grades, subjects] = await Promise.all([
    lockedSchoolId
      ? prisma.school.findUnique({
          where: { id: lockedSchoolId },
          select: { id: true, name: true, udiseCode: true },
        })
      : prisma.school.findFirst({
          where: { status: 'ACTIVE' },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, udiseCode: true },
        }),
    prisma.grade.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.subject.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ])

  const effectiveSchoolId = lockedSchoolId || centre?.id || ''

  const enrollmentWhere = {
    ...(effectiveSchoolId ? { schoolId: effectiveSchoolId } : {}),
    ...(qGradeId ? { gradeId: qGradeId } : {}),
  }

  const studentProfiles = await prisma.studentProfile.findMany({
    where: {
      status: 'ACTIVE',
      ...(effectiveSchoolId || qGradeId ? { enrollments: { some: enrollmentWhere } } : {}),
      ...(qSubjectId ? { subjectMappings: { some: { subjectId: qSubjectId } } } : {}),
    },
    take: 50,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      studentCode: true,
      cohortLabel: true,
      user: { select: { profile: { select: { displayName: true } } } },
      enrollments: {
        where: enrollmentWhere,
        take: 1,
        select: { grade: { select: { id: true, name: true } } },
      },
      subjectMappings: {
        select: { subjectId: true, subject: { select: { id: true, name: true } } },
      },
      lessonProgress: { select: { progressPct: true } },
    },
  })

  const studentIds = studentProfiles.map((s) => s.id)

  const quizWhere = {
    ...(effectiveSchoolId ? { schoolId: effectiveSchoolId } : {}),
    ...(qGradeId ? { gradeId: qGradeId } : {}),
    ...(qSubjectId ? { subjectId: qSubjectId } : {}),
  }

  const [quizzes, quizAttempts, attCounts] = await Promise.all([
    prisma.studentQuiz.findMany({
      where: quizWhere,
      select: {
        id: true,
        title: true,
        status: true,
        subjectId: true,
        subject: { select: { id: true, name: true } },
        grade: { select: { id: true, name: true } },
        attempts: { select: { studentId: true, percentage: true, passed: true } },
      },
    }),
    studentIds.length > 0
      ? prisma.studentQuizAttempt.findMany({
          where: { studentId: { in: studentIds } },
          select: { studentId: true, percentage: true, passed: true },
        })
      : Promise.resolve([]),
    studentIds.length > 0
      ? prisma.siosAttendance.groupBy({
          by: ['studentId'],
          where: { studentId: { in: studentIds } },
          _count: { id: true },
        })
      : Promise.resolve([]),
  ])

  const attMap = new Map(attCounts.map((r) => [r.studentId, r._count.id]))
  const attemptsByStudent = new Map<string, Array<{ percentage: number; passed: boolean }>>()
  for (const qa of quizAttempts) {
    if (!qa.studentId) continue
    const arr = attemptsByStudent.get(qa.studentId) ?? []
    arr.push({ percentage: qa.percentage, passed: qa.passed })
    attemptsByStudent.set(qa.studentId, arr)
  }

  let excellentCount = 0
  let goodCount = 0
  let supportCount = 0

  const myStudents = studentProfiles.map((st) => {
    const scores = attemptsByStudent.get(st.id) ?? []
    const quizCount = scores.length
    const avgScorePct =
      quizCount > 0 ? Math.round(scores.reduce((sum, a) => sum + a.percentage, 0) / quizCount) : 0
    const progressPct =
      st.lessonProgress.length > 0
        ? Math.round(st.lessonProgress.reduce((sum, lp) => sum + lp.progressPct, 0) / st.lessonProgress.length)
        : 0
    const attendanceCount = attMap.get(st.id) ?? 0

    if (avgScorePct >= 75) excellentCount += 1
    else if (avgScorePct >= 50) goodCount += 1
    else supportCount += 1

    return {
      id: st.id,
      studentCode: st.studentCode,
      name: st.user?.profile?.displayName ?? st.cohortLabel,
      grade: st.enrollments[0]?.grade?.name ?? '—',
      subjectsCount: st.subjectMappings.length,
      attendanceCount,
      quizAttempts: quizCount,
      avgScorePct,
      progressPct,
      needsSupport: avgScorePct < 60,
    }
  })

  // Teacher vs Subjects vs Students breakdown
  const subjectMap = new Map<
    string,
    { id: string; name: string; students: number; quizzes: number; attempts: number; avgScorePct: number; scoreSum: number }
  >()
  for (const st of studentProfiles) {
    const seenSub = new Set<string>()
    for (const sm of st.subjectMappings) {
      if (qSubjectId && sm.subjectId !== qSubjectId) continue
      if (seenSub.has(sm.subjectId)) continue
      seenSub.add(sm.subjectId)
      const prev = subjectMap.get(sm.subjectId) ?? {
        id: sm.subjectId,
        name: sm.subject.name,
        students: 0,
        quizzes: 0,
        attempts: 0,
        avgScorePct: 0,
        scoreSum: 0,
      }
      prev.students += 1
      subjectMap.set(sm.subjectId, prev)
    }
  }
  for (const q of quizzes) {
    const prev = subjectMap.get(q.subjectId) ?? {
      id: q.subjectId,
      name: q.subject.name,
      students: 0,
      quizzes: 0,
      attempts: 0,
      avgScorePct: 0,
      scoreSum: 0,
    }
    prev.quizzes += 1
    prev.attempts += q.attempts.length
    prev.scoreSum += q.attempts.reduce((sum, a) => sum + a.percentage, 0)
    prev.avgScorePct = prev.attempts > 0 ? Math.round(prev.scoreSum / prev.attempts) : 0
    subjectMap.set(q.subjectId, prev)
  }
  const subjectBreakdown = Array.from(subjectMap.values())
    .map(({ scoreSum: _omit, ...rest }) => rest)
    .sort((a, b) => b.students - a.students || b.quizzes - a.quizzes)

  const totalAttempts = quizAttempts.length
  const passedAttempts = quizAttempts.filter((a) => a.passed).length
  const passRate = totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0
  const publishedQuizzes = quizzes.filter((q) => q.status === 'PUBLISHED').length

  res.json({
    ok: true,
    centre: centre ?? { id: '', name: 'SIOS Study Centre', udiseCode: '' },
    filters: { grades, subjects },
    summary: {
      totalStudents: myStudents.length,
      studentsNeedingSupport: myStudents.filter((s) => s.needsSupport).length,
      publishedQuizzes,
      passRate,
      totalAttempts,
    },
    performanceBands: [
      { name: 'Excellent (>=75%)', value: excellentCount, color: '#0B7A75' },
      { name: 'Good (50-74%)', value: goodCount, color: '#2563eb' },
      { name: 'Needs Support (<50%)', value: supportCount, color: '#d99b38' },
    ],
    subjectBreakdown,
    myStudents,
  })
})
