import { HierarchyLevelType, Prisma } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import {
  getDefaultFieldsForFormType,
  mergeFieldsForFormType,
  type ConfigFormType,
} from '../config/registrationDefaults.js'
import { prisma } from '../lib/prisma.js'
import { buildScopeFilter, recordAuditEvent, requireAuth, requirePermission, type AuthContext } from '../middleware/rbac.js'

export const orgRouter = Router()

orgRouter.get('/geo/states', async (_req, res) => {
  const states = await prisma.state.findMany({
    where: { status: 'ACTIVE' },
    select: { id: true, code: true, lgdCode: true, name: true, nameOdia: true },
    orderBy: [{ name: 'asc' }],
  })
  // Put Odisha first for SIOS Odisha convenience
  states.sort((a, b) => (a.code === 'OD' ? -1 : b.code === 'OD' ? 1 : a.name.localeCompare(b.name)))
  res.json({ ok: true, items: states })
})

orgRouter.get('/geo/districts', async (req, res) => {
  const stateId = typeof req.query.stateId === 'string' ? req.query.stateId.trim() : ''
  if (!stateId) {
    res.status(400).json({ ok: false, error: 'stateId query parameter is required' })
    return
  }
  const districts = await prisma.district.findMany({
    where: { stateId, status: 'ACTIVE' },
    select: { id: true, stateId: true, code: true, lgdCode: true, name: true, nameOdia: true },
    orderBy: [{ name: 'asc' }],
  })
  res.json({ ok: true, items: districts })
})

orgRouter.get('/study-centres', async (req, res) => {
  const stateId = typeof req.query.stateId === 'string' ? req.query.stateId.trim() : ''
  const districtId = typeof req.query.districtId === 'string' ? req.query.districtId.trim() : ''
  const schools = await prisma.school.findMany({
    where: {
      status: 'ACTIVE',
      ...(stateId ? { stateId } : {}),
      ...(districtId ? { districtId } : {}),
    },
    select: {
      id: true,
      name: true,
      centreCode: true,
      udiseCode: true,
      stateId: true,
      districtId: true,
      blockId: true,
      readinessDetails: true,
    },
    orderBy: [{ name: 'asc' }],
    take: 200,
  })
  res.json({
    ok: true,
    items: schools.map(({ readinessDetails, ...s }) => {
      const rd = (readinessDetails && typeof readinessDetails === 'object' ? readinessDetails : {}) as Record<string, unknown>
      return {
        ...s,
        offeredGradeIds: Array.isArray(rd.offeredGradeIds) ? rd.offeredGradeIds.filter((x): x is string => typeof x === 'string') : [],
        offeredSubjectIds: Array.isArray(rd.offeredSubjectIds) ? rd.offeredSubjectIds.filter((x): x is string => typeof x === 'string') : [],
      }
    }),
  })
})

orgRouter.get('/geo/blocks', async (req, res) => {
  const districtId = typeof req.query.districtId === 'string' ? req.query.districtId.trim() : ''
  if (!districtId) {
    res.status(400).json({ ok: false, error: 'districtId query parameter is required' })
    return
  }
  const blocks = await prisma.block.findMany({
    where: { districtId, status: 'ACTIVE' },
    select: { id: true, districtId: true, code: true, lgdCode: true, name: true, nameOdia: true },
    orderBy: [{ name: 'asc' }],
  })
  res.json({ ok: true, items: blocks })
})

const VALID_FORM_TYPES = ['STUDENT', 'CENTRE', 'USER', 'CONTENT', 'SYLLABUS', 'QUIZ', 'QUESTION_BANK', 'ASSIGNMENT'] as const

orgRouter.get('/registration-config', async (req, res) => {
  const rawType = typeof req.query.formType === 'string' ? req.query.formType : 'STUDENT'
  const formType: ConfigFormType = (VALID_FORM_TYPES as readonly string[]).includes(rawType)
    ? (rawType as ConfigFormType)
    : 'STUDENT'
  const record = await prisma.registrationFormConfig.findUnique({ where: { formType } })
  const fields = mergeFieldsForFormType(formType, record?.fields)
  res.json({
    ok: true,
    formType,
    fields,
    updatedAt: record?.updatedAt ?? null,
  })
})

const regOptionSchema = z.object({
  value: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  requiresCertificate: z.boolean().optional(),
})

const regSubFieldSchema = z.object({
  key: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(80),
  visible: z.boolean(),
  required: z.boolean().optional().default(false),
  uniqueCheck: z.boolean(),
  minLength: z.number().int().min(1).max(50),
  maxLength: z.number().int().min(1).max(50),
  digitsOnly: z.boolean(),
  errorMessage: z.string().trim().min(1).max(240),
})

const regFieldSchema = z.object({
  key: z.string().min(1).max(60),
  step: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
  label: z.string().trim().min(1).max(120).optional(),
  kind: z.enum(['text', 'digits', 'date', 'select', 'upload', 'consent']).optional(),
  isCustom: z.boolean().optional(),
  visible: z.boolean(),
  required: z.boolean(),
  minLength: z.number().int().min(0).max(2000).optional(),
  maxLength: z.number().int().min(1).max(5000).optional(),
  digitsOnly: z.boolean().optional(),
  lettersOnly: z.boolean().optional(),
  uniqueCheck: z.boolean().optional(),
  minAge: z.number().int().min(0).max(100).nullable().optional(),
  noFutureDate: z.boolean().optional(),
  uploadMode: z.enum(['image', 'document']).optional(),
  maxSizeMb: z.number().int().min(1).max(200).optional(),
  blockDoubleExt: z.boolean().optional(),
  options: z.array(regOptionSchema).max(30).optional(),
  subFields: z.array(regSubFieldSchema).max(20).optional(),
  errorMessage: z.string().trim().min(1).max(240),
})

orgRouter.post('/registration-config', requireAuth, async (req, res) => {
  const schema = z.object({
    formType: z.enum(VALID_FORM_TYPES).default('STUDENT'),
    reset: z.boolean().optional(),
    fields: z.array(regFieldSchema).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid registration config' })
    return
  }

  const { formType, reset, fields } = parsed.data
  const nextFields = reset
    ? getDefaultFieldsForFormType(formType)
    : mergeFieldsForFormType(formType, fields)

  const saved = await prisma.registrationFormConfig.upsert({
    where: { formType },
    update: {
      fields: nextFields as unknown as Prisma.InputJsonValue,
      updatedBy: req.auth!.userId,
    },
    create: {
      formType,
      fields: nextFields as unknown as Prisma.InputJsonValue,
      updatedBy: req.auth!.userId,
    },
  })

  await recordAuditEvent({
    req,
    action: reset ? 'RESET_REGISTRATION_CONFIG' : 'UPDATE_REGISTRATION_CONFIG',
    module: 'registration-config',
    recordId: saved.id,
    updatedValue: { formType, fieldsCount: nextFields.length },
  })

  res.json({ ok: true, formType, fields: nextFields, updatedAt: saved.updatedAt })
})

const paginationSchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED', 'DRAFT', 'ALL']).default('ALL'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const districtSchema = z.object({
  stateId: z.string().min(1).optional(),
  code: z.string().trim().min(2).max(24).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
})

const updateDistrictSchema = z.object({
  code: z.string().trim().min(2).max(24).toUpperCase().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
})

const blockSchema = z.object({
  districtId: z.string().min(1),
  code: z.string().trim().min(2).max(24).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
})

const updateBlockSchema = z.object({
  districtId: z.string().min(1).optional(),
  code: z.string().trim().min(2).max(24).toUpperCase().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
})

const centreSchema = z.object({
  blockId: z.string().min(1),
  udiseCode: z.string().trim().min(3).max(32),
  name: z.string().trim().min(3).max(200),
  principalName: z.string().trim().min(2).max(150).default('Centre Coordinator'),
  principalPhone: z.string().trim().max(30).optional(),
  principalEmail: z.string().trim().email().max(150).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
})

const updateCentreSchema = z.object({
  blockId: z.string().min(1).optional(),
  udiseCode: z.string().trim().min(3).max(32).optional(),
  name: z.string().trim().min(3).max(200).optional(),
  principalName: z.string().trim().min(2).max(150).optional(),
  principalPhone: z.string().trim().max(30).nullable().optional(),
  principalEmail: z.string().trim().email().max(150).nullable().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
})

const assignOrgSchema = z.object({
  userId: z.string().min(1),
  roleCode: z.string().min(1).optional(),
  geographicLevel: z.nativeEnum(HierarchyLevelType),
  stateId: z.string().optional(),
  districtId: z.string().optional(),
  blockId: z.string().optional(),
  schoolId: z.string().optional(),
})

async function ensureDefaultState() {
  const org = await prisma.organization.upsert({
    where: { code: 'SIOS-ODISHA' },
    update: {},
    create: {
      id: 'sios-odisha-default-org',
      code: 'SIOS-ODISHA',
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
    create: { code: 'SIOS-HIGH', name: 'SIOS Study Centre (Grade 10)' },
  })
  const schoolType = await prisma.schoolType.upsert({
    where: { code: 'STATE-GOVT' },
    update: {},
    create: { code: 'STATE-GOVT', name: 'State Government SIOS Centre' },
  })
  return { org, state, category, schoolType }
}

function isStateLevel(auth: AuthContext): boolean {
  return (
    auth.roleCodes.includes('SUPER_ADMIN') ||
    auth.roleCodes.includes('SIOS_STATE') ||
    auth.roleCodes.includes('SYSTEM_AUDITOR')
  )
}

function canAccessDistrict(auth: AuthContext, districtId: string): boolean {
  if (isStateLevel(auth)) return true
  const filter = buildScopeFilter(auth)
  if (filter.districtId) return filter.districtId === districtId
  return !filter.blockId && !filter.schoolId
}

function canAccessBlock(auth: AuthContext, block: { id: string; districtId: string }): boolean {
  if (isStateLevel(auth)) return true
  const filter = buildScopeFilter(auth)
  if (filter.blockId) return filter.blockId === block.id
  if (filter.districtId) return filter.districtId === block.districtId
  return !filter.schoolId
}

function canAccessCentre(auth: AuthContext, centre: { id: string; blockId: string; districtId: string }): boolean {
  if (isStateLevel(auth)) return true
  const filter = buildScopeFilter(auth)
  if (filter.schoolId) return filter.schoolId === centre.id
  if (filter.blockId) return filter.blockId === centre.blockId
  if (filter.districtId) return filter.districtId === centre.districtId
  return true
}

/**
 * 1. GET /api/org/hierarchy - Full State -> District -> Block -> Centre tree (scope-filtered)
 */
orgRouter.get('/hierarchy', requireAuth, async (req, res) => {
  const auth = req.auth!
  await ensureDefaultState()
  const filter = buildScopeFilter(auth)

  let blockWhere: Record<string, unknown> = {}
  if (filter.schoolId) {
    const centre = await prisma.school.findUnique({ where: { id: filter.schoolId }, select: { blockId: true, districtId: true } })
    blockWhere = centre ? { id: centre.blockId } : { id: '__none__' }
  } else if (filter.blockId) {
    blockWhere = { id: filter.blockId }
  } else if (filter.districtId) {
    blockWhere = { districtId: filter.districtId }
  }

  let districtWhere: Record<string, unknown> = {}
  if (filter.districtId) districtWhere = { id: filter.districtId }
  else if (filter.blockId) {
    const blk = await prisma.block.findUnique({ where: { id: filter.blockId }, select: { districtId: true } })
    districtWhere = blk ? { id: blk.districtId } : { id: '__none__' }
  } else if (filter.schoolId) {
    const centre = await prisma.school.findUnique({ where: { id: filter.schoolId }, select: { districtId: true } })
    districtWhere = centre ? { id: centre.districtId } : { id: '__none__' }
  }

  const centreWhere: Record<string, unknown> = {}
  if (filter.schoolId) centreWhere.id = filter.schoolId
  else if (filter.blockId) centreWhere.blockId = filter.blockId
  else if (filter.districtId) centreWhere.districtId = filter.districtId

  const [states, districts, blocks, centres] = await Promise.all([
    prisma.state.findMany({ orderBy: { name: 'asc' } }),
    prisma.district.findMany({ where: districtWhere, orderBy: { name: 'asc' }, include: { _count: { select: { blocks: true, schools: true } } } }),
    prisma.block.findMany({ where: blockWhere, orderBy: { name: 'asc' }, include: { _count: { select: { schools: true } } } }),
    prisma.school.findMany({
      where: centreWhere,
      orderBy: { name: 'asc' },
      select: {
        id: true,
        udiseCode: true,
        name: true,
        stateId: true,
        districtId: true,
        blockId: true,
        principalName: true,
        principalPhone: true,
        principalEmail: true,
        readinessStatus: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
  ])

  res.json({
    ok: true,
    scope: filter,
    states,
    districts: districts.map((d) => ({ ...d, blocksCount: d._count.blocks, centresCount: d._count.schools })),
    blocks: blocks.map((b) => ({ ...b, centresCount: b._count.schools })),
    centres,
  })
})

/**
 * 2. GET /api/org/districts - Paginated, searchable, scope-filtered district list
 */
orgRouter.get('/districts', requireAuth, async (req, res) => {
  const auth = req.auth!
  await ensureDefaultState()
  const parsed = paginationSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid query parameters' })
    return
  }

  const { q, status, page, pageSize } = parsed.data
  const filter = buildScopeFilter(auth)

  const where: Record<string, unknown> = {
    ...(filter.districtId ? { id: filter.districtId } : {}),
    ...(status !== 'ALL' ? { status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const [total, items] = await Promise.all([
    prisma.district.count({ where }),
    prisma.district.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { state: true, _count: { select: { blocks: true, schools: true } } },
    }),
  ])

  res.json({
    ok: true,
    total,
    page,
    pageSize,
    items: items.map((d) => ({
      id: d.id,
      code: d.code,
      name: d.name,
      stateId: d.stateId,
      stateName: d.state.name,
      status: d.status,
      blocksCount: d._count.blocks,
      centresCount: d._count.schools,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    })),
  })
})

/**
 * 3. POST /api/org/districts - Create District (State/Super Admin only)
 */
orgRouter.post('/districts', requirePermission('schools:manage'), async (req, res) => {
  const auth = req.auth!
  if (!isStateLevel(auth)) {
    res.status(403).json({ ok: false, error: 'Only State / Super Administrators can create districts.' })
    return
  }

  const parsed = districtSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid district payload' })
    return
  }

  const { state } = await ensureDefaultState()
  const targetStateId = parsed.data.stateId ?? state.id

  const parentState = await prisma.state.findUnique({ where: { id: targetStateId } })
  if (!parentState) {
    res.status(400).json({ ok: false, error: 'Invalid parent State ID.' })
    return
  }

  const duplicate = await prisma.district.findUnique({ where: { code: parsed.data.code } })
  if (duplicate) {
    res.status(409).json({ ok: false, error: `District code '${parsed.data.code}' already exists.` })
    return
  }

  const created = await prisma.district.create({
    data: {
      stateId: targetStateId,
      code: parsed.data.code,
      name: parsed.data.name,
      status: parsed.data.status,
    },
  })

  await recordAuditEvent({
    req,
    module: 'organisation',
    action: 'CREATE_DISTRICT',
    recordId: created.id,
    updatedValue: { code: created.code, name: created.name, status: created.status },
  })

  res.status(201).json({ ok: true, district: created })
})

/**
 * 4. PATCH /api/org/districts/:id - Update / Deactivate District (with dependency check)
 */
orgRouter.patch('/districts/:id', requirePermission('schools:manage'), async (req, res) => {
  const auth = req.auth!
  if (!isStateLevel(auth)) {
    res.status(403).json({ ok: false, error: 'Only State / Super Administrators can update districts.' })
    return
  }

  const districtId = String(req.params.id)
  const parsed = updateDistrictSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid district update payload' })
    return
  }

  const existing = await prisma.district.findUnique({ where: { id: districtId } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'District not found' })
    return
  }

  if (parsed.data.code && parsed.data.code !== existing.code) {
    const dup = await prisma.district.findUnique({ where: { code: parsed.data.code } })
    if (dup) {
      res.status(409).json({ ok: false, error: `District code '${parsed.data.code}' already exists.` })
      return
    }
  }

  if (parsed.data.status === 'INACTIVE' && existing.status === 'ACTIVE') {
    const [activeBlocks, activeCentres] = await Promise.all([
      prisma.block.count({ where: { districtId, status: 'ACTIVE' } }),
      prisma.school.count({ where: { districtId, status: 'ACTIVE' } }),
    ])
    if (activeBlocks > 0 || activeCentres > 0) {
      res.status(409).json({
        ok: false,
        error: `Cannot deactivate district with ${activeBlocks} active block(s) and ${activeCentres} active centre(s). Reassign or deactivate children first.`,
      })
      return
    }
  }

  const updated = await prisma.district.update({
    where: { id: districtId },
    data: {
      ...(parsed.data.code !== undefined ? { code: parsed.data.code } : {}),
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
    },
  })

  await recordAuditEvent({
    req,
    module: 'organisation',
    action: parsed.data.status === 'INACTIVE' ? 'DEACTIVATE_DISTRICT' : 'UPDATE_DISTRICT',
    recordId: districtId,
    previousValue: { code: existing.code, name: existing.name, status: existing.status },
    updatedValue: { code: updated.code, name: updated.name, status: updated.status },
  })

  res.json({ ok: true, district: updated })
})

/**
 * 5. GET /api/org/blocks - List blocks (by districtId, search, status, pagination, scope)
 */
orgRouter.get('/blocks', requireAuth, async (req, res) => {
  const auth = req.auth!
  const parsed = paginationSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid query parameters' })
    return
  }

  const { q, status, page, pageSize } = parsed.data
  const districtId = typeof req.query.districtId === 'string' && req.query.districtId ? req.query.districtId : undefined
  const filter = buildScopeFilter(auth)

  if (districtId && !canAccessDistrict(auth, districtId)) {
    res.status(403).json({ ok: false, error: 'Access denied to this district.' })
    return
  }

  const where: Record<string, unknown> = {
    ...(filter.blockId ? { id: filter.blockId } : {}),
    ...(filter.districtId ? { districtId: filter.districtId } : districtId ? { districtId } : {}),
    ...(status !== 'ALL' ? { status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { code: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const [total, items] = await Promise.all([
    prisma.block.count({ where }),
    prisma.block.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { district: true, _count: { select: { schools: true } } },
    }),
  ])

  res.json({
    ok: true,
    total,
    page,
    pageSize,
    items: items.map((b) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      districtId: b.districtId,
      districtName: b.district.name,
      status: b.status,
      centresCount: b._count.schools,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    })),
  })
})

/**
 * 6. POST /api/org/blocks - Create Block under District
 */
orgRouter.post('/blocks', requirePermission('schools:manage'), async (req, res) => {
  const auth = req.auth!
  const parsed = blockSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid block payload' })
    return
  }

  if (!canAccessDistrict(auth, parsed.data.districtId)) {
    res.status(403).json({ ok: false, error: 'You can only create blocks within your assigned district.' })
    return
  }

  const parentDistrict = await prisma.district.findUnique({ where: { id: parsed.data.districtId } })
  if (!parentDistrict || parentDistrict.status !== 'ACTIVE') {
    res.status(400).json({ ok: false, error: 'Parent district not found or is inactive.' })
    return
  }

  const dup = await prisma.block.findUnique({ where: { code: parsed.data.code } })
  if (dup) {
    res.status(409).json({ ok: false, error: `Block code '${parsed.data.code}' already exists.` })
    return
  }

  const created = await prisma.block.create({
    data: {
      districtId: parsed.data.districtId,
      code: parsed.data.code,
      name: parsed.data.name,
      status: parsed.data.status,
    },
  })

  await recordAuditEvent({
    req,
    module: 'organisation',
    action: 'CREATE_BLOCK',
    recordId: created.id,
    updatedValue: { code: created.code, name: created.name, districtId: created.districtId },
  })

  res.status(201).json({ ok: true, block: created })
})

/**
 * 7. PATCH /api/org/blocks/:id - Update / Deactivate Block
 */
orgRouter.patch('/blocks/:id', requirePermission('schools:manage'), async (req, res) => {
  const auth = req.auth!
  const blockId = String(req.params.id)
  const parsed = updateBlockSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid block update payload' })
    return
  }

  const existing = await prisma.block.findUnique({ where: { id: blockId } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Block not found' })
    return
  }

  if (!canAccessBlock(auth, existing)) {
    res.status(403).json({ ok: false, error: 'Access denied to this block.' })
    return
  }

  if (parsed.data.code && parsed.data.code !== existing.code) {
    const dup = await prisma.block.findUnique({ where: { code: parsed.data.code } })
    if (dup) {
      res.status(409).json({ ok: false, error: `Block code '${parsed.data.code}' already exists.` })
      return
    }
  }

  if (parsed.data.status === 'INACTIVE' && existing.status === 'ACTIVE') {
    const activeCentres = await prisma.school.count({ where: { blockId, status: 'ACTIVE' } })
    if (activeCentres > 0) {
      res.status(409).json({
        ok: false,
        error: `Cannot deactivate block with ${activeCentres} active SIOS centre(s). Reassign or deactivate centres first.`,
      })
      return
    }
  }

  const updated = await prisma.block.update({
    where: { id: blockId },
    data: {
      ...(parsed.data.districtId !== undefined ? { districtId: parsed.data.districtId } : {}),
      ...(parsed.data.code !== undefined ? { code: parsed.data.code } : {}),
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
    },
  })

  await recordAuditEvent({
    req,
    module: 'organisation',
    action: parsed.data.status === 'INACTIVE' ? 'DEACTIVATE_BLOCK' : 'UPDATE_BLOCK',
    recordId: blockId,
    previousValue: { code: existing.code, name: existing.name, status: existing.status },
    updatedValue: { code: updated.code, name: updated.name, status: updated.status },
  })

  res.json({ ok: true, block: updated })
})

/**
 * 8. GET /api/org/centres - List SIOS Centres (by blockId, districtId, search, status, pagination, scope)
 */
orgRouter.get('/centres', requireAuth, async (req, res) => {
  const auth = req.auth!
  const parsed = paginationSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid query parameters' })
    return
  }

  const { q, status, page, pageSize } = parsed.data
  const districtId = typeof req.query.districtId === 'string' && req.query.districtId ? req.query.districtId : undefined
  const blockId = typeof req.query.blockId === 'string' && req.query.blockId ? req.query.blockId : undefined
  const filter = buildScopeFilter(auth)

  const where: Record<string, unknown> = {
    ...(filter.schoolId ? { id: filter.schoolId } : {}),
    ...(filter.blockId ? { blockId: filter.blockId } : blockId ? { blockId } : {}),
    ...(filter.districtId ? { districtId: filter.districtId } : districtId ? { districtId } : {}),
    ...(status !== 'ALL' ? { status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { udiseCode: { contains: q, mode: 'insensitive' } },
            { principalName: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const [total, items] = await Promise.all([
    prisma.school.count({ where }),
    prisma.school.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { district: true, block: true, state: true },
    }),
  ])

  res.json({
    ok: true,
    total,
    page,
    pageSize,
    items: items.map((c) => ({
      id: c.id,
      udiseCode: c.udiseCode,
      name: c.name,
      stateId: c.stateId,
      stateName: c.state.name,
      districtId: c.districtId,
      districtName: c.district.name,
      blockId: c.blockId,
      blockName: c.block.name,
      principalName: c.principalName,
      principalPhone: c.principalPhone,
      principalEmail: c.principalEmail,
      readinessStatus: c.readinessStatus,
      status: c.status,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
  })
})

/**
 * 9. POST /api/org/centres - Create SIOS Centre under Block
 */
orgRouter.post('/centres', requirePermission('schools:manage'), async (req, res) => {
  const auth = req.auth!
  const parsed = centreSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid centre payload' })
    return
  }

  const parentBlock = await prisma.block.findUnique({
    where: { id: parsed.data.blockId },
    include: { district: true },
  })
  if (!parentBlock || parentBlock.status !== 'ACTIVE') {
    res.status(400).json({ ok: false, error: 'Parent block not found or is inactive.' })
    return
  }

  if (!canAccessBlock(auth, parentBlock)) {
    res.status(403).json({ ok: false, error: 'You can only create centres within your assigned block/district.' })
    return
  }

  const dup = await prisma.school.findUnique({ where: { udiseCode: parsed.data.udiseCode } })
  if (dup) {
    res.status(409).json({ ok: false, error: `Centre / UDISE code '${parsed.data.udiseCode}' already exists.` })
    return
  }

  const { org, category, schoolType } = await ensureDefaultState()
  const created = await prisma.school.create({
    data: {
      organizationId: org.id,
      udiseCode: parsed.data.udiseCode,
      name: parsed.data.name,
      categoryId: category.id,
      schoolTypeId: schoolType.id,
      stateId: parentBlock.district.stateId,
      districtId: parentBlock.districtId,
      blockId: parentBlock.id,
      principalName: parsed.data.principalName,
      principalPhone: parsed.data.principalPhone ?? null,
      principalEmail: parsed.data.principalEmail ?? null,
      status: parsed.data.status,
    },
  })

  await recordAuditEvent({
    req,
    module: 'organisation',
    action: 'CREATE_CENTRE',
    recordId: created.id,
    updatedValue: { udiseCode: created.udiseCode, name: created.name, blockId: created.blockId },
  })

  res.status(201).json({ ok: true, centre: created })
})

/**
 * 10. PATCH /api/org/centres/:id - Update / Deactivate SIOS Centre
 */
orgRouter.patch('/centres/:id', requireAuth, async (req, res) => {
  const auth = req.auth!
  const centreId = String(req.params.id)
  const parsed = updateCentreSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid centre update payload' })
    return
  }

  const existing = await prisma.school.findUnique({ where: { id: centreId } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'SIOS Centre not found' })
    return
  }

  if (!canAccessCentre(auth, existing)) {
    res.status(403).json({ ok: false, error: 'Access denied to this SIOS centre.' })
    return
  }

  if (
    !auth.roleCodes.includes('SUPER_ADMIN') &&
    !auth.permissions.has('schools:manage') &&
    !auth.permissions.has('schools:edit') &&
    !auth.roleCodes.includes('SIOS_CENTRE')
  ) {
    res.status(403).json({ ok: false, error: 'Missing permission to update centre details.' })
    return
  }

  if (parsed.data.udiseCode && parsed.data.udiseCode !== existing.udiseCode) {
    const dup = await prisma.school.findUnique({ where: { udiseCode: parsed.data.udiseCode } })
    if (dup) {
      res.status(409).json({ ok: false, error: `Centre / UDISE code '${parsed.data.udiseCode}' already exists.` })
      return
    }
  }

  if (parsed.data.status === 'INACTIVE' && existing.status === 'ACTIVE') {
    const [activeStudents, activeApps] = await Promise.all([
      prisma.studentEnrollment.count({ where: { schoolId: centreId, status: 'ACTIVE' } }),
      prisma.siosApplication.count({ where: { schoolId: centreId } }),
    ])
    if (activeStudents > 0 || activeApps > 0) {
      res.status(409).json({
        ok: false,
        error: `Cannot deactivate centre with ${activeStudents} active student(s) / ${activeApps} SIOS application(s). Reassign learners first.`,
      })
      return
    }
  }

  let nextDistrictId = existing.districtId
  let nextStateId = existing.stateId
  if (parsed.data.blockId && parsed.data.blockId !== existing.blockId) {
    const blk = await prisma.block.findUnique({ where: { id: parsed.data.blockId }, include: { district: true } })
    if (!blk || blk.status !== 'ACTIVE') {
      res.status(400).json({ ok: false, error: 'Target parent block not found or inactive.' })
      return
    }
    nextDistrictId = blk.districtId
    nextStateId = blk.district.stateId
  }

  const updated = await prisma.school.update({
    where: { id: centreId },
    data: {
      ...(parsed.data.blockId !== undefined ? { blockId: parsed.data.blockId, districtId: nextDistrictId, stateId: nextStateId } : {}),
      ...(parsed.data.udiseCode !== undefined ? { udiseCode: parsed.data.udiseCode } : {}),
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.principalName !== undefined ? { principalName: parsed.data.principalName } : {}),
      ...(parsed.data.principalPhone !== undefined ? { principalPhone: parsed.data.principalPhone } : {}),
      ...(parsed.data.principalEmail !== undefined ? { principalEmail: parsed.data.principalEmail } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
    },
  })

  await recordAuditEvent({
    req,
    module: 'organisation',
    action: parsed.data.status === 'INACTIVE' ? 'DEACTIVATE_CENTRE' : 'UPDATE_CENTRE',
    recordId: centreId,
    previousValue: { udiseCode: existing.udiseCode, name: existing.name, status: existing.status },
    updatedValue: { udiseCode: updated.udiseCode, name: updated.name, status: updated.status },
  })

  res.json({ ok: true, centre: updated })
})

/**
 * 11. POST /api/org/assign-user - Assign administrator/user to State/District/Block/Centre scope
 */
orgRouter.post('/assign-user', requirePermission('roles:manage'), async (req, res) => {
  const parsed = assignOrgSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid assignment payload' })
    return
  }

  const { userId, roleCode, geographicLevel, stateId, districtId, blockId, schoolId } = parsed.data
  const assignment = await prisma.userRoleAssignment.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
      ...(roleCode ? { role: { code: roleCode } } : {}),
    },
    include: { role: true, scopes: true },
  })

  if (!assignment) {
    res.status(404).json({ ok: false, error: 'Active role assignment not found for user.' })
    return
  }

  await prisma.$transaction([
    prisma.accessScope.deleteMany({ where: { assignmentId: assignment.id } }),
    prisma.accessScope.create({
      data: {
        assignmentId: assignment.id,
        geographicLevel,
        stateId: stateId ?? null,
        districtId: districtId ?? null,
        blockId: blockId ?? null,
        schoolId: schoolId ?? null,
      },
    }),
  ])

  await recordAuditEvent({
    req,
    module: 'organisation',
    action: 'ASSIGN_USER_ORG_SCOPE',
    recordId: assignment.id,
    updatedValue: { userId, roleCode: assignment.role.code, geographicLevel, stateId, districtId, blockId, schoolId },
  })

  res.json({ ok: true, assignmentId: assignment.id, geographicLevel, districtId, blockId, schoolId })
})

/**
 * 12. GET /api/org/details/:level/:id - Get Organisation Details (with parent chain & audit info)
 */
orgRouter.get('/details/:level/:id', requireAuth, async (req, res) => {
  const auth = req.auth!
  const level = String(req.params.level).toUpperCase()
  const id = String(req.params.id)

  if (level === 'DISTRICT') {
    if (!canAccessDistrict(auth, id)) {
      res.status(403).json({ ok: false, error: 'Access denied to this district.' })
      return
    }
    const district = await prisma.district.findUnique({
      where: { id },
      include: { state: true, blocks: { orderBy: { name: 'asc' } }, _count: { select: { blocks: true, schools: true } } },
    })
    if (!district) {
      res.status(404).json({ ok: false, error: 'District not found' })
      return
    }
    res.json({ ok: true, level, details: district })
    return
  }

  if (level === 'BLOCK') {
    const block = await prisma.block.findUnique({
      where: { id },
      include: { district: { include: { state: true } }, schools: { orderBy: { name: 'asc' } } },
    })
    if (!block) {
      res.status(404).json({ ok: false, error: 'Block not found' })
      return
    }
    if (!canAccessBlock(auth, block)) {
      res.status(403).json({ ok: false, error: 'Access denied to this block.' })
      return
    }
    res.json({ ok: true, level, details: block })
    return
  }

  if (level === 'CENTRE' || level === 'SCHOOL') {
    const centre = await prisma.school.findUnique({
      where: { id },
      include: { state: true, district: true, block: true },
    })
    if (!centre) {
      res.status(404).json({ ok: false, error: 'SIOS Centre not found' })
      return
    }
    if (!canAccessCentre(auth, centre)) {
      res.status(403).json({ ok: false, error: 'Access denied to this SIOS centre.' })
      return
    }
    res.json({ ok: true, level: 'CENTRE', details: centre })
    return
  }

  res.status(400).json({ ok: false, error: 'Unsupported organisation level. Use DISTRICT, BLOCK, or CENTRE.' })
})
