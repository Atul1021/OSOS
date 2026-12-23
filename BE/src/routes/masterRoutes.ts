import type { Prisma, RecordStatus } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { mergeRegistrationFields, type RegistrationFieldConfig } from '../config/registrationDefaults.js'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'
import {
  getSmsConfig,
  sendTransactionalSms,
  type SmsGatewayConfig,
  type SmsTemplateId,
} from '../services/smsService.js'

export const masterRouter = Router()

const DEFAULT_ORG_ID = 'sios-odisha-default-org'

interface MasterRowDto {
  id: string
  category: 'GEOGRAPHIC' | 'INSTITUTIONAL' | 'ACADEMIC' | 'ENROLMENT'
  subType: string
  code: string
  name: string
  nameOdia?: string | null
  lgdCode?: string | null
  parentId?: string | null
  parentStateId?: string | null
  parentName?: string | null
  extraLabel?: string | null
  stage?: string | null
  displayOrder?: number | null
  gradeIds?: string[]
  categoryId?: string | null
  subjectTypeId?: string | null
  status: string
}

function parseListParams(query: Record<string, unknown>) {
  const subType = String(query.subType ?? '').toUpperCase()
  const search = String(query.search ?? '').trim()
  const status = String(query.status ?? 'ALL').toUpperCase()
  const parentId = String(query.parentId ?? '').trim()
  const page = Math.max(1, Number.parseInt(String(query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(query.limit ?? '10'), 10) || 10))
  const statusWhere =
    status === 'ACTIVE' || status === 'INACTIVE' || status === 'ARCHIVED'
      ? { status: status as RecordStatus }
      : { status: { in: ['ACTIVE', 'INACTIVE'] as RecordStatus[] } }
  return { subType, search, status, parentId, page, limit, statusWhere }
}

const baseSaveSchema = z.object({
  id: z.string().trim().optional(),
  subType: z.string().trim().min(1),
  code: z.string().trim().max(30).optional().default(''),
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  nameOdia: z.string().trim().max(120).optional().default(''),
  lgdCode: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((v) => !v || /^\d{1,12}$/.test(v), 'LGD Code must contain digits only.'),
  parentId: z.string().trim().optional().default(''),
  requiresCertificate: z.boolean().optional(),
  stage: z.string().trim().optional(),
  displayOrder: z.coerce.number().int().min(1).max(999).optional(),
  gradeIds: z.array(z.string().min(1)).optional(),
  categoryId: z.string().trim().optional().nullable(),
  subjectTypeId: z.string().trim().optional().nullable(),
})

function handleSaveError(res: Parameters<Parameters<typeof masterRouter.post>[1]>[1], err: unknown, code: string) {
  const msg = err instanceof Error ? err.message : 'Unable to save master record.'
  if (msg.toLowerCase().includes('unique')) {
    res.status(409).json({ ok: false, error: `Code "${code}" already exists.`, fieldErrors: { code: `Code "${code}" already exists.` } })
    return
  }
  res.status(400).json({ ok: false, error: msg })
}

/* ============================================================================
 * 1. GEOGRAPHIC MASTERS (State / District / Block)
 * ========================================================================== */

masterRouter.get('/geographic', requireAuth, async (req, res) => {
  const { subType, search, parentId, page, limit, statusWhere } = parseListParams(req.query as Record<string, unknown>)
  const target = subType === 'STATE' || subType === 'BLOCK' ? subType : 'DISTRICT'

  if (target === 'STATE') {
    const where: Prisma.StateWhereInput = {
      ...statusWhere,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
              { lgdCode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    }
    const [total, rows] = await Promise.all([
      prisma.state.count({ where }),
      prisma.state.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { _count: { select: { districts: true } } },
      }),
    ])
    const items: MasterRowDto[] = rows.map((r) => ({
      id: r.id,
      category: 'GEOGRAPHIC',
      subType: 'STATE',
      code: r.code,
      name: r.name,
      nameOdia: r.nameOdia,
      lgdCode: r.lgdCode,
      parentId: r.countryId,
      parentName: 'India',
      extraLabel: `${r._count.districts} district(s)`,
      status: r.status,
    }))
    res.json({ ok: true, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) })
    return
  }

  if (target === 'BLOCK') {
    const where: Prisma.BlockWhereInput = {
      ...statusWhere,
      ...(parentId ? { districtId: parentId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
              { lgdCode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    }
    const [total, rows] = await Promise.all([
      prisma.block.count({ where }),
      prisma.block.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          district: { select: { id: true, name: true, stateId: true, state: { select: { name: true } } } },
          _count: { select: { schools: true } },
        },
      }),
    ])
    const items: MasterRowDto[] = rows.map((r) => ({
      id: r.id,
      category: 'GEOGRAPHIC',
      subType: 'BLOCK',
      code: r.code,
      name: r.name,
      nameOdia: r.nameOdia,
      lgdCode: r.lgdCode,
      parentId: r.districtId,
      parentStateId: r.district?.stateId ?? null,
      parentName: r.district ? `${r.district.name} (${r.district.state.name})` : null,
      extraLabel: `${r._count.schools} centre(s)`,
      status: r.status,
    }))
    res.json({ ok: true, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) })
    return
  }

  const where: Prisma.DistrictWhereInput = {
    ...statusWhere,
    ...(parentId ? { stateId: parentId } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { lgdCode: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  }
  const [total, rows] = await Promise.all([
    prisma.district.count({ where }),
    prisma.district.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        state: { select: { id: true, name: true } },
        _count: { select: { blocks: true, schools: true } },
      },
    }),
  ])
  const items: MasterRowDto[] = rows.map((r) => ({
    id: r.id,
    category: 'GEOGRAPHIC',
    subType: 'DISTRICT',
    code: r.code,
    name: r.name,
    nameOdia: r.nameOdia,
    lgdCode: r.lgdCode,
    parentId: r.stateId,
    parentName: r.state?.name ?? null,
    extraLabel: `${r._count.blocks} block(s) · ${r._count.schools} centre(s)`,
    status: r.status,
  }))
  res.json({ ok: true, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) })
})

masterRouter.post('/geographic/save', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const parsed = baseSaveSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid geographic data.' })
    return
  }
  const { id, subType, name, nameOdia, lgdCode, parentId } = parsed.data
  const code = parsed.data.code.toUpperCase()
  try {
    if (subType === 'STATE') {
      const saved = id
        ? await prisma.state.update({ where: { id }, data: { code, name, nameOdia: nameOdia || null, lgdCode: lgdCode || null } })
        : await prisma.state.create({ data: { countryId: 'country-in', code, name, nameOdia: nameOdia || null, lgdCode: lgdCode || null, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_STATE' : 'CREATE_STATE', recordId: saved.id })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'DISTRICT') {
      if (!parentId) {
        res.status(400).json({ ok: false, error: 'Parent State is required.', fieldErrors: { parentId: 'Parent State is required.' } })
        return
      }
      const saved = id
        ? await prisma.district.update({ where: { id }, data: { stateId: parentId, code, name, nameOdia: nameOdia || null, lgdCode: lgdCode || null } })
        : await prisma.district.create({ data: { stateId: parentId, code, name, nameOdia: nameOdia || null, lgdCode: lgdCode || null, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_DISTRICT' : 'CREATE_DISTRICT', recordId: saved.id })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'BLOCK') {
      if (!parentId) {
        res.status(400).json({ ok: false, error: 'Parent District is required.', fieldErrors: { parentId: 'Parent District is required.' } })
        return
      }
      const saved = id
        ? await prisma.block.update({ where: { id }, data: { districtId: parentId, code, name, nameOdia: nameOdia || null, lgdCode: lgdCode || null } })
        : await prisma.block.create({ data: { districtId: parentId, code, name, nameOdia: nameOdia || null, lgdCode: lgdCode || null, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_BLOCK' : 'CREATE_BLOCK', recordId: saved.id })
      res.json({ ok: true, id: saved.id })
      return
    }
    res.status(400).json({ ok: false, error: 'Unsupported geographic sub-type.' })
  } catch (err) {
    handleSaveError(res, err, code)
  }
})

masterRouter.post('/geographic/toggle-status', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const schema = z.object({ id: z.string().min(1), subType: z.enum(['STATE', 'DISTRICT', 'BLOCK']), nextStatus: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid status toggle payload.' })
    return
  }
  const { id, subType, nextStatus } = parsed.data
  if (subType === 'STATE') await prisma.state.update({ where: { id }, data: { status: nextStatus } })
  else if (subType === 'DISTRICT') await prisma.district.update({ where: { id }, data: { status: nextStatus } })
  else await prisma.block.update({ where: { id }, data: { status: nextStatus } })
  await recordAuditEvent({ req, module: 'masters', action: `TOGGLE_${subType}_STATUS`, recordId: id, updatedValue: { status: nextStatus } })
  res.json({ ok: true, id, status: nextStatus })
})

/* ============================================================================
 * 2. INSTITUTIONAL & CENTRE MASTERS
 * ========================================================================== */

masterRouter.get('/institutional', requireAuth, async (req, res) => {
  const { subType, search, page, limit, statusWhere } = parseListParams(req.query as Record<string, unknown>)
  const target = subType || 'ALL'
  const [cats, types, mediums, langs] = await Promise.all([
    target === 'ALL' || target === 'SCHOOL_CATEGORY'
      ? prisma.schoolCategory.findMany({ where: statusWhere, orderBy: { name: 'asc' }, include: { _count: { select: { schools: true } } } })
      : [],
    target === 'ALL' || target === 'SCHOOL_TYPE'
      ? prisma.schoolType.findMany({ where: statusWhere, orderBy: { name: 'asc' }, include: { _count: { select: { schools: true } } } })
      : [],
    target === 'ALL' || target === 'MEDIUM' ? prisma.medium.findMany({ where: statusWhere, orderBy: { name: 'asc' } }) : [],
    target === 'ALL' || target === 'LANGUAGE' ? prisma.language.findMany({ where: statusWhere, orderBy: { name: 'asc' } }) : [],
  ])

  const allRows: MasterRowDto[] = [
    ...cats.map((r) => ({ id: r.id, category: 'INSTITUTIONAL' as const, subType: 'SCHOOL_CATEGORY', code: r.code, name: r.name, extraLabel: `${r._count.schools} centre(s)`, status: r.status })),
    ...types.map((r) => ({ id: r.id, category: 'INSTITUTIONAL' as const, subType: 'SCHOOL_TYPE', code: r.code, name: r.name, extraLabel: `${r._count.schools} centre(s)`, status: r.status })),
    ...mediums.map((r) => ({ id: r.id, category: 'INSTITUTIONAL' as const, subType: 'MEDIUM', code: r.code, name: r.name, status: r.status })),
    ...langs.map((r) => ({ id: r.id, category: 'INSTITUTIONAL' as const, subType: 'LANGUAGE', code: r.code, name: r.name, status: r.status })),
  ].filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()) || r.code.toLowerCase().includes(search.toLowerCase()))

  res.json({ ok: true, items: allRows.slice((page - 1) * limit, page * limit), total: allRows.length, page, limit, totalPages: Math.max(1, Math.ceil(allRows.length / limit)) })
})

masterRouter.post('/institutional/save', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const parsed = baseSaveSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid institutional data.' })
    return
  }
  const { id, subType, name } = parsed.data
  const code = parsed.data.code.toUpperCase()
  try {
    if (subType === 'SCHOOL_CATEGORY') {
      const saved = id ? await prisma.schoolCategory.update({ where: { id }, data: { code, name } }) : await prisma.schoolCategory.create({ data: { code, name, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_SCHOOL_CATEGORY' : 'CREATE_SCHOOL_CATEGORY', recordId: saved.id, updatedValue: { code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'SCHOOL_TYPE') {
      const saved = id ? await prisma.schoolType.update({ where: { id }, data: { code, name } }) : await prisma.schoolType.create({ data: { code, name, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_SCHOOL_TYPE' : 'CREATE_SCHOOL_TYPE', recordId: saved.id, updatedValue: { code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'MEDIUM') {
      const saved = id ? await prisma.medium.update({ where: { id }, data: { code, name } }) : await prisma.medium.create({ data: { code, name, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_MEDIUM' : 'CREATE_MEDIUM', recordId: saved.id, updatedValue: { code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'LANGUAGE') {
      const saved = id ? await prisma.language.update({ where: { id }, data: { code: code.toLowerCase(), name } }) : await prisma.language.create({ data: { code: code.toLowerCase(), name, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_LANGUAGE' : 'CREATE_LANGUAGE', recordId: saved.id, updatedValue: { code: code.toLowerCase(), name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    res.status(400).json({ ok: false, error: 'Unsupported institutional sub-type.' })
  } catch (err) {
    handleSaveError(res, err, code)
  }
})

masterRouter.post('/institutional/toggle-status', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const schema = z.object({ id: z.string().min(1), subType: z.enum(['SCHOOL_CATEGORY', 'SCHOOL_TYPE', 'MEDIUM', 'LANGUAGE']), nextStatus: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid status toggle payload.' })
    return
  }
  const { id, subType, nextStatus } = parsed.data
  if (subType === 'SCHOOL_CATEGORY') await prisma.schoolCategory.update({ where: { id }, data: { status: nextStatus } })
  else if (subType === 'SCHOOL_TYPE') await prisma.schoolType.update({ where: { id }, data: { status: nextStatus } })
  else if (subType === 'MEDIUM') await prisma.medium.update({ where: { id }, data: { status: nextStatus } })
  else await prisma.language.update({ where: { id }, data: { status: nextStatus } })
  await recordAuditEvent({ req, module: 'masters', action: `TOGGLE_${subType}_STATUS`, recordId: id, updatedValue: { status: nextStatus } })
  res.json({ ok: true, id, status: nextStatus })
})

/* ============================================================================
 * 3. ACADEMIC & EXAM MASTERS
 * ========================================================================== */

masterRouter.get('/academic', requireAuth, async (req, res) => {
  const { subType, search, page, limit, statusWhere } = parseListParams(req.query as Record<string, unknown>)
  const target = subType || 'ALL'
  const [sessions, grades, subjectCategories, subjectTypes, subjects, boards, contentCategories, contentTypes] = await Promise.all([
    target === 'ALL' || target === 'ACADEMIC_SESSION' ? prisma.academicSession.findMany({ where: statusWhere, orderBy: { startDate: 'desc' } }) : [],
    target === 'ALL' || target === 'GRADE' ? prisma.grade.findMany({ where: statusWhere, orderBy: { displayOrder: 'asc' } }) : [],
    target === 'ALL' || target === 'SUBJECT_CATEGORY'
      ? prisma.subjectCategory.findMany({
          where: statusWhere,
          orderBy: { name: 'asc' },
          include: { _count: { select: { subjects: true } } },
        })
      : [],
    target === 'ALL' || target === 'SUBJECT_TYPE'
      ? prisma.subjectType.findMany({
          where: statusWhere,
          orderBy: { name: 'asc' },
          include: { _count: { select: { subjects: true } } },
        })
      : [],
    target === 'ALL' || target === 'SUBJECT'
      ? prisma.subject.findMany({
          where: statusWhere,
          orderBy: { name: 'asc' },
          include: {
            category: { select: { id: true, code: true, name: true } },
            subjectType: { select: { id: true, code: true, name: true } },
            classMappings: {
              where: { status: 'ACTIVE' },
              include: { grade: { select: { id: true, code: true, name: true } } },
            },
          },
        })
      : [],
    target === 'ALL' || target === 'EDUCATION_BOARD' ? prisma.educationBoard.findMany({ where: statusWhere, orderBy: { name: 'asc' } }) : [],
    target === 'ALL' || target === 'CONTENT_CATEGORY'
      ? prisma.contentCategory.findMany({
          where: statusWhere,
          orderBy: { name: 'asc' },
          include: { _count: { select: { contentItems: true } } },
        })
      : [],
    target === 'ALL' || target === 'CONTENT_TYPE'
      ? prisma.contentType.findMany({
          where: statusWhere,
          orderBy: { name: 'asc' },
          include: { _count: { select: { contentItems: true } } },
        })
      : [],
  ])

  const allRows: MasterRowDto[] = [
    ...sessions.map((r) => ({ id: r.id, category: 'ACADEMIC' as const, subType: 'ACADEMIC_SESSION', code: r.code, name: r.name, extraLabel: r.isCurrent ? 'Current Session' : 'Session', status: r.status })),
    ...grades.map((r) => {
      const stageLabel =
        r.stage === 'FOUNDATIONAL'
          ? 'Foundational'
          : r.stage === 'PREPARATORY'
            ? 'Preparatory'
            : r.stage === 'MIDDLE'
              ? 'Middle'
              : r.stage === 'SENIOR_SECONDARY'
                ? 'Senior Secondary'
                : 'Secondary'
      return {
        id: r.id,
        category: 'ACADEMIC' as const,
        subType: 'GRADE',
        code: r.code,
        name: r.name,
        stage: r.stage,
        displayOrder: r.displayOrder,
        extraLabel: `${stageLabel} · Order ${r.displayOrder}`,
        status: r.status,
      }
    }),
    ...subjectCategories.map((r) => ({
      id: r.id,
      category: 'ACADEMIC' as const,
      subType: 'SUBJECT_CATEGORY',
      code: r.code,
      name: r.name,
      extraLabel: `${r._count.subjects} Subject(s)`,
      status: r.status,
    })),
    ...subjectTypes.map((r) => ({
      id: r.id,
      category: 'ACADEMIC' as const,
      subType: 'SUBJECT_TYPE',
      code: r.code,
      name: r.name,
      extraLabel: `${r._count.subjects} Subject(s)`,
      status: r.status,
    })),
    ...subjects.map((r) => {
      const uniqueGrades = Array.from(
        new Map(r.classMappings.map((m) => [m.grade.id, m.grade])).values(),
      )
      const gradeText = uniqueGrades.map((g) => g.name).join(', ')
      return {
        id: r.id,
        category: 'ACADEMIC' as const,
        subType: 'SUBJECT',
        code: r.code,
        name: r.name,
        categoryId: r.categoryId,
        subjectTypeId: r.subjectTypeId,
        gradeIds: uniqueGrades.map((g) => g.id),
        parentName: [gradeText, r.category?.name].filter(Boolean).join(' · ') || null,
        extraLabel: [r.subjectType?.name, r.category?.name].filter(Boolean).join(' · ') || 'No type/category assigned',
        status: r.status,
      }
    }),
    ...boards.map((r) => ({ id: r.id, category: 'ACADEMIC' as const, subType: 'EDUCATION_BOARD', code: r.code, name: r.name, status: r.status })),
    ...contentCategories.map((r) => ({
      id: r.id,
      category: 'ACADEMIC' as const,
      subType: 'CONTENT_CATEGORY',
      code: r.code,
      name: r.name,
      extraLabel: `${r._count.contentItems} Content Item(s)`,
      status: r.status,
    })),
    ...contentTypes.map((r) => ({
      id: r.id,
      category: 'ACADEMIC' as const,
      subType: 'CONTENT_TYPE',
      code: r.code,
      name: r.name,
      extraLabel: r.allowedExtensions.length > 0 ? r.allowedExtensions.join(', ') : `${r._count.contentItems} Content Item(s)`,
      status: r.status,
    })),
  ].filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()) || r.code.toLowerCase().includes(search.toLowerCase()))

  res.json({ ok: true, items: allRows.slice((page - 1) * limit, page * limit), total: allRows.length, page, limit, totalPages: Math.max(1, Math.ceil(allRows.length / limit)) })
})

masterRouter.post('/academic/save', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const parsed = baseSaveSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid academic data.' })
    return
  }
  const { id, subType, name } = parsed.data
  let code = parsed.data.code.toUpperCase()
  if (!code && subType !== 'GRADE' && subType !== 'SUBJECT' && subType !== 'SUBJECT_CATEGORY' && subType !== 'SUBJECT_TYPE' && subType !== 'CONTENT_CATEGORY' && subType !== 'CONTENT_TYPE') {
    res.status(400).json({ ok: false, error: 'Code must be at least 2 characters.' })
    return
  }
  try {
    if (subType === 'CONTENT_CATEGORY') {
      if (!code) {
        const words = name.trim().split(/[^a-zA-Z0-9]+/).filter(Boolean)
        code = (words.length === 1 ? words[0].slice(0, 12) : words.slice(0, 3).map((w) => w.slice(0, 4)).join('-')).toUpperCase().slice(0, 30) || 'CONTCAT'
      }
      const saved = id
        ? await prisma.contentCategory.update({ where: { id }, data: { ...(code ? { code } : {}), name } })
        : await prisma.contentCategory.create({ data: { code, name, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_CONTENT_CATEGORY' : 'CREATE_CONTENT_CATEGORY', recordId: saved.id, updatedValue: { code: saved.code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'CONTENT_TYPE') {
      if (!code) {
        const words = name.trim().split(/[^a-zA-Z0-9]+/).filter(Boolean)
        code = (words.length === 1 ? words[0].slice(0, 12) : words.slice(0, 3).map((w) => w.slice(0, 4)).join('-')).toUpperCase().slice(0, 30) || 'CONTTYPE'
      }
      const saved = id
        ? await prisma.contentType.update({ where: { id }, data: { ...(code ? { code } : {}), name } })
        : await prisma.contentType.create({ data: { code, name, allowedExtensions: [], status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_CONTENT_TYPE' : 'CREATE_CONTENT_TYPE', recordId: saved.id, updatedValue: { code: saved.code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'SUBJECT_TYPE') {
      if (!code) {
        const words = name.trim().split(/[^a-zA-Z0-9]+/).filter(Boolean)
        code =
          words.length === 1
            ? words[0].slice(0, 12).toUpperCase()
            : words.slice(0, 3).map((w) => w.slice(0, 4)).join('-').toUpperCase()
        code = code.slice(0, 30) || 'SUBTYPE'
      }
      const saved = id
        ? await prisma.subjectType.update({ where: { id }, data: { ...(code ? { code } : {}), name } })
        : await prisma.subjectType.create({ data: { code, name, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_SUBJECT_TYPE' : 'CREATE_SUBJECT_TYPE', recordId: saved.id, updatedValue: { code: saved.code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'SUBJECT_CATEGORY') {
      if (!code) {
        const words = name.trim().split(/[^a-zA-Z0-9]+/).filter(Boolean)
        code =
          words.length === 1
            ? words[0].slice(0, 8).toUpperCase()
            : words.slice(0, 3).map((w) => w.slice(0, 4)).join('-').toUpperCase()
        code = code.slice(0, 30) || 'SUBCAT'
      }
      const saved = id
        ? await prisma.subjectCategory.update({ where: { id }, data: { ...(code ? { code } : {}), name } })
        : await prisma.subjectCategory.create({ data: { code, name, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_SUBJECT_CATEGORY' : 'CREATE_SUBJECT_CATEGORY', recordId: saved.id, updatedValue: { code: saved.code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'SUBJECT') {
      const gradeIds = parsed.data.gradeIds ?? []
      const categoryId = parsed.data.categoryId || null
      const subjectTypeId = parsed.data.subjectTypeId || null
      if (!code) {
        const OFFICIAL_SUBJECT_CODES: Record<string, string> = {
          english: 'EN',
          odia: 'OD',
          hindi: 'HN',
          sanskrit: 'SN',
          urdu: 'UD',
          telugu: 'TL',
          mathematics: 'MT',
          maths: 'MT',
          science: 'SC',
          'general science': 'SC',
          'social science': 'DD',
          'home science': 'HS',
          painting: 'PT',
          'indian culture & heritage': 'CH',
          'indian culture and heritage': 'CH',
        }
        const gradesForCode = gradeIds.length > 0
          ? await prisma.grade.findMany({ where: { id: { in: gradeIds } }, select: { code: true }, orderBy: { displayOrder: 'asc' } })
          : []
        const gradePrefix = gradesForCode.length > 0 ? gradesForCode.map((g) => g.code).join('-') : 'SUB'
        const normalizedName = name.trim().toLowerCase()
        const officialShort = OFFICIAL_SUBJECT_CODES[normalizedName]
        const words = name.trim().split(/[^a-zA-Z0-9]+/).filter(Boolean)
        const subjSlug =
          officialShort ??
          (words.length === 1
            ? words[0].slice(0, 6).toUpperCase()
            : words.slice(0, 3).map((w) => w.slice(0, 3)).join('-').toUpperCase())
        code = `${gradePrefix}-${subjSlug || 'ITEM'}`.slice(0, 30)
      }
      const saved = id
        ? await prisma.subject.update({ where: { id }, data: { ...(code ? { code } : {}), name, categoryId, subjectTypeId } })
        : await prisma.subject.create({ data: { code, name, categoryId, subjectTypeId, status: 'ACTIVE' } })

      if (parsed.data.gradeIds !== undefined) {
        let session =
          (await prisma.academicSession.findFirst({ where: { isCurrent: true }, orderBy: { startDate: 'desc' } })) ??
          (await prisma.academicSession.findFirst({ orderBy: { startDate: 'desc' } }))
        if (!session) {
          const year = new Date().getFullYear()
          session = await prisma.academicSession.create({
            data: {
              organizationId: DEFAULT_ORG_ID,
              code: `${year}-${String(year + 1).slice(-2)}`,
              name: `Academic Session ${year}-${String(year + 1).slice(-2)}`,
              startDate: new Date(`${year}-04-01`),
              endDate: new Date(`${year + 1}-03-31`),
              isCurrent: true,
              status: 'ACTIVE',
            },
          })
        }
        await prisma.classSubjectMapping.deleteMany({
            where: {
              academicSessionId: session.id,
              subjectId: saved.id,
              ...(gradeIds.length > 0 ? { gradeId: { notIn: gradeIds } } : {}),
            },
          })
          for (const gId of gradeIds) {
            await prisma.classSubjectMapping.upsert({
              where: {
                academicSessionId_gradeId_subjectId: {
                  academicSessionId: session.id,
                  gradeId: gId,
                  subjectId: saved.id,
                },
              },
              update: { status: 'ACTIVE' },
              create: {
                academicSessionId: session.id,
                gradeId: gId,
                subjectId: saved.id,
                status: 'ACTIVE',
              },
            })
          }
      }

      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_SUBJECT' : 'CREATE_SUBJECT', recordId: saved.id, updatedValue: { code, name, gradeIds } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'EDUCATION_BOARD') {
      const saved = id ? await prisma.educationBoard.update({ where: { id }, data: { code, name } }) : await prisma.educationBoard.create({ data: { code, name, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_EDUCATION_BOARD' : 'CREATE_EDUCATION_BOARD', recordId: saved.id, updatedValue: { code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'GRADE') {
      const romanMap: Record<string, string> = {
        I: '1', II: '2', III: '3', IV: '4', V: '5',
        VI: '6', VII: '7', VIII: '8', IX: '9', X: '10', XI: '11', XII: '12',
      }
      const trimmed = name.trim()
      const numMatch = trimmed.match(/\b(\d{1,2})\b/)
      const romanMatch = trimmed.toUpperCase().match(/\b(XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\b/)
      const derivedNum = numMatch
        ? Number.parseInt(numMatch[1], 10)
        : romanMatch
          ? Number.parseInt(romanMap[romanMatch[1]], 10)
          : null

      if (!code) {
        code = derivedNum
          ? `G${derivedNum}`
          : trimmed.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toUpperCase().slice(0, 16) || 'G-ITEM'
      }

      const stageVal = (parsed.data.stage || 'SECONDARY').toUpperCase()
      let orderVal = parsed.data.displayOrder ?? derivedNum
      if (!orderVal) {
        const last = await prisma.grade.findFirst({ orderBy: { displayOrder: 'desc' }, select: { displayOrder: true } })
        orderVal = (last?.displayOrder ?? 0) + 1
      }

      const saved = id
        ? await prisma.grade.update({ where: { id }, data: { ...(code ? { code } : {}), name } })
        : await prisma.grade.create({ data: { code, name, displayOrder: orderVal, stage: stageVal, status: 'ACTIVE' } })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_GRADE' : 'CREATE_GRADE', recordId: saved.id, updatedValue: { code: saved.code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    if (subType === 'ACADEMIC_SESSION') {
      const year = new Date().getFullYear()
      const saved = id
        ? await prisma.academicSession.update({ where: { id }, data: { code, name } })
        : await prisma.academicSession.create({
            data: { organizationId: DEFAULT_ORG_ID, code, name, startDate: new Date(`${year}-04-01`), endDate: new Date(`${year + 1}-03-31`), isCurrent: true, status: 'ACTIVE' },
          })
      await recordAuditEvent({ req, module: 'masters', action: id ? 'UPDATE_ACADEMIC_SESSION' : 'CREATE_ACADEMIC_SESSION', recordId: saved.id, updatedValue: { code, name } })
      res.json({ ok: true, id: saved.id })
      return
    }
    res.status(400).json({ ok: false, error: 'Unsupported academic sub-type.' })
  } catch (err) {
    handleSaveError(res, err, code)
  }
})

masterRouter.post('/academic/toggle-status', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const schema = z.object({ id: z.string().min(1), subType: z.enum(['SUBJECT', 'SUBJECT_CATEGORY', 'SUBJECT_TYPE', 'CONTENT_CATEGORY', 'CONTENT_TYPE', 'EDUCATION_BOARD', 'GRADE', 'ACADEMIC_SESSION']), nextStatus: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid status toggle payload.' })
    return
  }
  const { id, subType, nextStatus } = parsed.data
  if (subType === 'SUBJECT') await prisma.subject.update({ where: { id }, data: { status: nextStatus } })
  else if (subType === 'SUBJECT_CATEGORY') await prisma.subjectCategory.update({ where: { id }, data: { status: nextStatus } })
  else if (subType === 'SUBJECT_TYPE') await prisma.subjectType.update({ where: { id }, data: { status: nextStatus } })
  else if (subType === 'CONTENT_CATEGORY') await prisma.contentCategory.update({ where: { id }, data: { status: nextStatus, deletedAt: nextStatus === 'ARCHIVED' ? new Date() : null } })
  else if (subType === 'CONTENT_TYPE') await prisma.contentType.update({ where: { id }, data: { status: nextStatus, deletedAt: nextStatus === 'ARCHIVED' ? new Date() : null } })
  else if (subType === 'EDUCATION_BOARD') await prisma.educationBoard.update({ where: { id }, data: { status: nextStatus } })
  else if (subType === 'GRADE') await prisma.grade.update({ where: { id }, data: { status: nextStatus } })
  else await prisma.academicSession.update({ where: { id }, data: { status: nextStatus } })
  await recordAuditEvent({ req, module: 'masters', action: `TOGGLE_${subType}_STATUS`, recordId: id, updatedValue: { status: nextStatus } })
  res.json({ ok: true, id, status: nextStatus })
})

/* ============================================================================
 * 4. ENROLMENT & ELIGIBILITY MASTERS
 * ========================================================================== */

masterRouter.get('/enrolment', requireAuth, async (req, res) => {
  const { subType, search, status, page, limit } = parseListParams(req.query as Record<string, unknown>)
  const record = await prisma.registrationFormConfig.findUnique({ where: { formType: 'STUDENT' } })
  const regFields = mergeRegistrationFields(record?.fields)
  const fieldKeyMap: Record<string, { fieldKey: string; subType: string }> = {
    SOCIAL_CATEGORY: { fieldKey: 'socialCategory', subType: 'SOCIAL_CATEGORY' },
    GENDER: { fieldKey: 'gender', subType: 'GENDER' },
    COURSE_LEVEL: { fieldKey: 'courseLevel', subType: 'COURSE_LEVEL' },
    ELIGIBILITY_PROOF: { fieldKey: 'eligibilityProofType', subType: 'ELIGIBILITY_PROOF' },
  }

  const allEnrolRows: MasterRowDto[] = []
  for (const cfg of Object.values(fieldKeyMap)) {
    if (subType && subType !== 'ALL' && subType !== cfg.subType) continue
    const f = regFields.find((x) => x.key === cfg.fieldKey)
    for (const opt of f?.options ?? []) {
      allEnrolRows.push({
        id: `${cfg.fieldKey}:${opt.value}`,
        category: 'ENROLMENT',
        subType: cfg.subType,
        code: opt.value,
        name: opt.label,
        extraLabel: opt.requiresCertificate ? 'Requires Certificate' : 'Standard Option',
        status: 'ACTIVE',
      })
    }
  }

  if (!subType || subType === 'ALL' || subType === 'ID_DOCUMENT') {
    const idField = regFields.find((x) => x.key === 'govtIds')
    for (const sf of idField?.subFields ?? []) {
      allEnrolRows.push({
        id: `govtIds:${sf.key}`,
        category: 'ENROLMENT',
        subType: 'ID_DOCUMENT',
        code: sf.key,
        name: sf.label,
        extraLabel: `${sf.minLength}–${sf.maxLength} chars${sf.uniqueCheck ? ' · Unique' : ''}`,
        status: sf.visible ? 'ACTIVE' : 'INACTIVE',
      })
    }
  }

  const filtered = allEnrolRows.filter(
    (r) =>
      (status === 'ALL' || r.status === status) &&
      (!search || r.name.toLowerCase().includes(search.toLowerCase()) || r.code.toLowerCase().includes(search.toLowerCase())),
  )
  res.json({ ok: true, items: filtered.slice((page - 1) * limit, page * limit), total: filtered.length, page, limit, totalPages: Math.max(1, Math.ceil(filtered.length / limit)) })
})

masterRouter.post('/enrolment/save', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const parsed = baseSaveSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid enrolment master data.' })
    return
  }
  const { id, subType, name, requiresCertificate } = parsed.data
  const code = parsed.data.code.toUpperCase()
  const fieldKeyBySubType: Record<string, string> = {
    SOCIAL_CATEGORY: 'socialCategory',
    GENDER: 'gender',
    COURSE_LEVEL: 'courseLevel',
    ELIGIBILITY_PROOF: 'eligibilityProofType',
  }
  const fieldKey = fieldKeyBySubType[subType]
  if (!fieldKey) {
    res.status(400).json({ ok: false, error: 'Use Registration Management to add custom ID document types.' })
    return
  }
  const existing = await prisma.registrationFormConfig.findUnique({ where: { formType: 'STUDENT' } })
  const merged = mergeRegistrationFields(existing?.fields)
  const nextFields: RegistrationFieldConfig[] = merged.map((f) => {
    if (f.key !== fieldKey) return f
    const opts = [...(f.options ?? [])]
    const targetCode = id ? id.split(':').slice(1).join(':') : code
    const idx = opts.findIndex((o) => o.value === targetCode)
    const nextOpt = { value: code, label: name, ...(requiresCertificate !== undefined ? { requiresCertificate } : {}) }
    if (idx >= 0) opts[idx] = { ...opts[idx], ...nextOpt }
    else opts.push(nextOpt)
    return { ...f, options: opts }
  })
  await prisma.registrationFormConfig.upsert({
    where: { formType: 'STUDENT' },
    update: { fields: nextFields as unknown as Prisma.InputJsonValue, updatedBy: req.auth!.userId },
    create: { formType: 'STUDENT', fields: nextFields as unknown as Prisma.InputJsonValue, updatedBy: req.auth!.userId },
  })
  await recordAuditEvent({
    req,
    module: 'masters',
    action: id ? `UPDATE_${subType}` : `CREATE_${subType}`,
    recordId: `${fieldKey}:${code}`,
    updatedValue: { subType, code, name },
  })
  res.json({ ok: true, id: `${fieldKey}:${code}` })
})

/* ============================================================================
 * 5. LANDING PAGE & PORTAL CONFIGURATION (Public GET, Admin POST)
 * ========================================================================== */

masterRouter.get('/portal-config', async (_req, res) => {
  const record = await prisma.registrationFormConfig.findUnique({ where: { formType: 'PORTAL' } })
  res.json({
    ok: true,
    config: record?.fields ?? null,
    updatedAt: record?.updatedAt ?? null,
  })
})

masterRouter.post('/portal-config', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const config = req.body
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    res.status(400).json({ ok: false, error: 'Invalid portal configuration payload.' })
    return
  }

  const saved = await prisma.registrationFormConfig.upsert({
    where: { formType: 'PORTAL' },
    update: {
      fields: config as Prisma.InputJsonValue,
      updatedBy: req.auth!.userId,
    },
    create: {
      formType: 'PORTAL',
      fields: config as Prisma.InputJsonValue,
      updatedBy: req.auth!.userId,
    },
  })

  await recordAuditEvent({
    req,
    module: 'masters',
    action: 'UPDATE_PORTAL_CONFIG',
    recordId: saved.id,
  })

  res.json({ ok: true, config: saved.fields, updatedAt: saved.updatedAt })
})

/* ============================================================================
 * 6. SMS GATEWAY & DLT TEMPLATE MANAGEMENT
 * ========================================================================== */

masterRouter.get('/sms-config', requireAuth, requirePermission('roles:manage'), async (_req, res) => {
  const cfg = await getSmsConfig()
  res.json({
    ok: true,
    config: {
      ...cfg,
      apiKey: cfg.apiKey ? '••••••••' : '',
      hasApiKey: Boolean(cfg.apiKey),
    },
  })
})

masterRouter.post('/sms-config', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const existing = await getSmsConfig()
  const body = (req.body ?? {}) as Partial<SmsGatewayConfig>
  const incomingKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
  const resolvedApiKey =
    incomingKey && !incomingKey.startsWith('••••') ? incomingKey : incomingKey === '' ? '' : existing.apiKey

  const nextConfig: SmsGatewayConfig = {
    ...existing,
    ...body,
    apiKey: resolvedApiKey,
    templates: Array.isArray(body.templates) ? body.templates : existing.templates,
  }

  const saved = await prisma.registrationFormConfig.upsert({
    where: { formType: 'SMS' },
    update: {
      fields: nextConfig as unknown as Prisma.InputJsonValue,
      updatedBy: req.auth!.userId,
    },
    create: {
      formType: 'SMS',
      fields: nextConfig as unknown as Prisma.InputJsonValue,
      updatedBy: req.auth!.userId,
    },
  })

  await recordAuditEvent({
    req,
    module: 'sms-management',
    action: 'UPDATE_SMS_CONFIG',
    recordId: saved.id,
  })

  res.json({
    ok: true,
    config: {
      ...nextConfig,
      apiKey: nextConfig.apiKey ? '••••••••' : '',
      hasApiKey: Boolean(nextConfig.apiKey),
    },
  })
})

masterRouter.post('/sms-test', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const schema = z.object({
    mobile: z.string().trim().regex(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
    templateId: z.string().trim().min(1),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid test SMS payload.' })
    return
  }

  const sampleVars: Record<string, string> = {
    OTP: '482910',
    var1: 'SIOS-TEST-01',
    var2: 'Sios@123456',
    var3: '10',
  }
  const result = await sendTransactionalSms(
    parsed.data.mobile,
    parsed.data.templateId as SmsTemplateId,
    sampleVars,
  )
  res.json({ ok: true, result })
})

masterRouter.get('/sms-logs', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? '10'), 10) || 10))

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where: { module: 'sms' } }),
    prisma.auditLog.findMany({
      where: { module: 'sms' },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])

  const items = rows.map((r) => {
    const val = (r.updatedValue && typeof r.updatedValue === 'object' ? r.updatedValue : {}) as Record<string, unknown>
    return {
      id: r.id,
      messageId: r.recordId || r.id,
      template: String(val.template || r.action.replace('SMS_', '')),
      mobileMasked: String(val.mobileMasked || '******'),
      provider: String(val.provider || 'sandbox-log'),
      senderId: String(val.senderId || 'SIOSOD'),
      messagePreview: String(val.messagePreview || ''),
      dispatchedAt: String(val.dispatchedAt || r.createdAt.toISOString()),
    }
  })

  res.json({ ok: true, items, total, page, limit })
})

/* ============================================================================
 * 6. COMMUNICATION MASTERS (Communication Type)
 * ========================================================================== */

const DEFAULT_COMM_TYPES = [
  { code: 'VC_MEETING', name: 'Announcement of VC Meeting', description: 'Video conference meeting announcement' },
  { code: 'ANNOUNCEMENT', name: 'Announcement', description: 'General announcement' },
  { code: 'APPROVAL_UPDATE', name: 'Approval Update', description: 'Approval status notification' },
  { code: 'ACTIVITY_UPDATE', name: 'Activity Update', description: 'Academic or centre activity update' },
  { code: 'GENERAL', name: 'General', description: 'General communication' },
]

export async function ensureDefaultCommunicationTypes() {
  const count = await prisma.masterRecord.count({
    where: { organizationId: DEFAULT_ORG_ID, category: 'COMMUNICATION', subType: 'COMMUNICATION_TYPE' },
  })
  if (count > 0) return
  await prisma.masterRecord.createMany({
    data: DEFAULT_COMM_TYPES.map((item) => ({
      organizationId: DEFAULT_ORG_ID,
      category: 'COMMUNICATION',
      subType: 'COMMUNICATION_TYPE',
      code: item.code,
      name: item.name,
      description: item.description,
      status: 'ACTIVE',
    })),
    skipDuplicates: true,
  })
}

masterRouter.get('/communication', requireAuth, async (req, res) => {
  await ensureDefaultCommunicationTypes()
  const { search, page, limit, statusWhere } = parseListParams(req.query as Record<string, unknown>)

  const where: Prisma.MasterRecordWhereInput = {
    organizationId: DEFAULT_ORG_ID,
    category: 'COMMUNICATION',
    subType: 'COMMUNICATION_TYPE',
    ...statusWhere,
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const [total, rows] = await Promise.all([
    prisma.masterRecord.count({ where }),
    prisma.masterRecord.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])

  const items = rows.map((r) => ({
    id: r.id,
    category: 'COMMUNICATION',
    subType: r.subType,
    code: r.code,
    name: r.name,
    status: r.status,
  }))

  res.json({ ok: true, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) })
})

masterRouter.post('/communication/save', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const parsed = baseSaveSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid communication type data.' })
    return
  }

  const { id, name } = parsed.data
  const code = (parsed.data.code || name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toUpperCase().slice(0, 30)) || `COMM_${Date.now()}`

  try {
    const saved = id
      ? await prisma.masterRecord.update({
          where: { id },
          data: { code, name },
        })
      : await prisma.masterRecord.create({
          data: {
            organizationId: DEFAULT_ORG_ID,
            category: 'COMMUNICATION',
            subType: 'COMMUNICATION_TYPE',
            code,
            name,
            description: name,
            status: 'ACTIVE',
          },
        })

    await recordAuditEvent({
      req,
      module: 'masters',
      action: id ? 'UPDATE_COMMUNICATION_TYPE' : 'CREATE_COMMUNICATION_TYPE',
      recordId: saved.id,
      updatedValue: { code, name },
    })

    res.json({ ok: true, id: saved.id })
  } catch (err) {
    handleSaveError(res, err, code)
  }
})

masterRouter.post('/communication/toggle-status', requireAuth, requirePermission('roles:manage'), async (req, res) => {
  const schema = z.object({
    id: z.string().min(1),
    nextStatus: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid status toggle payload.' })
    return
  }

  await prisma.masterRecord.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.nextStatus },
  })

  await recordAuditEvent({
    req,
    module: 'masters',
    action: 'TOGGLE_COMMUNICATION_TYPE_STATUS',
    recordId: parsed.data.id,
    updatedValue: { status: parsed.data.nextStatus },
  })

  res.json({ ok: true, id: parsed.data.id, status: parsed.data.nextStatus })
})
