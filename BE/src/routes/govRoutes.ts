import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'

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
