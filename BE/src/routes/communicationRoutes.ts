import { Prisma } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { ensureDefaultCommunicationTypes } from './masterRoutes.js'
import { recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'

export const communicationRouter = Router()

const DEFAULT_ORG_ID = 'sios-odisha-default-org'
const UNSAFE_CHARS_RE = /[<>{};`\\]/
const ALLOWED_TEXT_RE = /^[A-Za-z0-9\s\-_,.]+$/

const DEFAULT_ROLE_HIERARCHY: Array<{
  code: string
  name: string
  category: string
  order: number
  canSend: boolean
  receiveInApp: boolean
  receiveApprovals: boolean
}> = [
  { code: 'SUPER_ADMIN', name: 'Super Administrator', category: 'PLATFORM', order: 0, canSend: true, receiveInApp: true, receiveApprovals: true },
  { code: 'SIOS_STATE', name: 'State level', category: 'GOVERNMENT', order: 1, canSend: true, receiveInApp: true, receiveApprovals: true },
  { code: 'DISTRICT_ADMIN', name: 'District/office', category: 'GOVERNMENT', order: 2, canSend: true, receiveInApp: true, receiveApprovals: true },
  { code: 'BLOCK_ADMIN', name: 'Block-office', category: 'GOVERNMENT', order: 3, canSend: true, receiveInApp: true, receiveApprovals: true },
  { code: 'SIOS_CENTRE', name: 'Center-Admin', category: 'CENTRE', order: 4, canSend: true, receiveInApp: true, receiveApprovals: true },
  { code: 'SIOS_TEACHER', name: 'Teacher', category: 'CORE', order: 4, canSend: true, receiveInApp: true, receiveApprovals: true },
  { code: 'SIOS_LEARNER', name: 'Student', category: 'CORE', order: 5, canSend: false, receiveInApp: true, receiveApprovals: true },
  { code: 'SIOS_PARENT', name: 'Parent', category: 'CORE', order: 6, canSend: false, receiveInApp: true, receiveApprovals: false },
]

let hierarchyBootstrapped = false

async function ensureRoleHierarchyDefaults() {
  if (hierarchyBootstrapped) return
  try {
    // Ensure SIOS_PARENT exists so 1..6 hierarchy is complete
    await prisma.role.upsert({
      where: { code: 'SIOS_PARENT' },
      update: {},
      create: {
        code: 'SIOS_PARENT',
        name: 'Parent',
        category: 'CORE',
        hierarchyOrder: 6,
        commConfig: { canSend: false, receiveInApp: true, receiveApprovals: false },
        isSystem: true,
        organizationId: DEFAULT_ORG_ID,
      },
    })

    for (const def of DEFAULT_ROLE_HIERARCHY) {
      const existing = await prisma.role.findUnique({
        where: { code: def.code },
        select: { id: true, hierarchyOrder: true, commConfig: true },
      })
      if (!existing) continue
      const updates: Prisma.RoleUpdateInput = {}
      if (existing.hierarchyOrder === 99) {
        updates.hierarchyOrder = def.order
      }
      if (!existing.commConfig) {
        updates.commConfig = {
          canSend: def.canSend,
          receiveInApp: def.receiveInApp,
          receiveApprovals: def.receiveApprovals,
        }
      }
      if (Object.keys(updates).length > 0) {
        await prisma.role.update({ where: { id: existing.id }, data: updates })
      }
    }
    hierarchyBootstrapped = true
  } catch {
    // Non-fatal: allow subsequent calls to retry
  }
}

const safeText = (minLen: number, maxLen: number, label: string) =>
  z
    .string()
    .trim()
    .min(minLen, `${label} is required`)
    .max(maxLen, `${label} must be at most ${maxLen} characters`)
    .refine((val) => !UNSAFE_CHARS_RE.test(val), `${label} contains disallowed special characters (< > { } ; \` \\)`)

const customFieldSchema = z.object({
  key: safeText(1, 50, 'Field name'),
  value: safeText(1, 300, 'Field value'),
})

const restrictedText = (minLen: number, maxLen: number, label: string) =>
  z
    .string()
    .trim()
    .min(minLen, `${label} is required`)
    .max(maxLen, `${label} must be at most ${maxLen} characters`)
    .refine(
      (val) => ALLOWED_TEXT_RE.test(val),
      `${label} allows only letters, numbers, spaces, and - _ , .`,
    )

const createCommunicationSchema = z.object({
  broadcastType: safeText(1, 50, 'Type'),
  title: restrictedText(3, 100, 'Title'),
  description: restrictedText(1, 500, 'Description'),
  categoryRoleCode: z.string().trim().min(1, 'Category is required'),
  targetRoleCodes: z.array(z.string().trim().min(1)).min(1, 'Select at least one target role'),
  customFields: z.array(customFieldSchema).max(12).default([]),
})

const updateHierarchySchema = z.object({
  roles: z
    .array(
      z.object({
        id: z.string().min(1),
        hierarchyOrder: z.number().int().min(0).max(99),
        commConfig: z
          .object({
            canSend: z.boolean(),
            receiveInApp: z.boolean(),
            receiveApprovals: z.boolean(),
          })
          .optional(),
      }),
    )
    .min(1),
})

const updateUserCommConfigSchema = z.object({
  notificationsEnabled: z.boolean(),
  canSend: z.boolean(),
})

function parseRoleCommConfig(raw: Prisma.JsonValue | null | undefined) {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  return {
    canSend: typeof obj.canSend === 'boolean' ? obj.canSend : true,
    receiveInApp: typeof obj.receiveInApp === 'boolean' ? obj.receiveInApp : true,
    receiveApprovals: typeof obj.receiveApprovals === 'boolean' ? obj.receiveApprovals : true,
  }
}

function parseUserCommConfig(raw: Prisma.JsonValue | null | undefined) {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  return {
    notificationsEnabled: typeof obj.notificationsEnabled === 'boolean' ? obj.notificationsEnabled : true,
    canSend: typeof obj.canSend === 'boolean' ? obj.canSend : true,
  }
}

communicationRouter.get('/hierarchy', requireAuth, async (_req, res) => {
  await ensureRoleHierarchyDefaults()
  const roles = await prisma.role.findMany({
    where: { status: 'ACTIVE' },
    orderBy: [{ hierarchyOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      code: true,
      name: true,
      category: true,
      hierarchyOrder: true,
      commConfig: true,
    },
  })

  res.json({
    ok: true,
    items: roles.map((r) => ({
      ...r,
      commConfig: parseRoleCommConfig(r.commConfig),
    })),
  })
})

communicationRouter.patch('/hierarchy', requirePermission('roles:edit'), async (req, res) => {
  const parsed = updateHierarchySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid hierarchy payload' })
    return
  }

  await prisma.$transaction(
    parsed.data.roles.map((r) =>
      prisma.role.update({
        where: { id: r.id },
        data: {
          hierarchyOrder: r.hierarchyOrder,
          ...(r.commConfig ? { commConfig: r.commConfig } : {}),
        },
      }),
    ),
  )

  await recordAuditEvent({
    req,
    module: 'communications',
    action: 'UPDATE_ROLE_HIERARCHY',
    recordId: 'hierarchy',
    updatedValue: { count: parsed.data.roles.length },
  })

  res.json({ ok: true })
})

communicationRouter.get('/user-configs', requirePermission('users:view'), async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 10) || 10))
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const roleCode = typeof req.query.roleCode === 'string' ? req.query.roleCode.trim() : ''

  const where: Prisma.UserWhereInput = {
    ...(search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { profile: { is: { displayName: { contains: search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
    ...(roleCode
      ? {
          roleAssignments: {
            some: { status: 'ACTIVE', role: { code: roleCode } },
          },
        }
      : {}),
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: [{ createdAt: 'desc' }],
      select: {
        id: true,
        email: true,
        status: true,
        commConfig: true,
        profile: { select: { displayName: true } },
        roleAssignments: {
          where: { status: 'ACTIVE' },
          select: { role: { select: { code: true, name: true } } },
        },
      },
    }),
  ])

  res.json({
    ok: true,
    total,
    page,
    pageSize,
    items: users.map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.profile?.displayName ?? u.email,
      status: u.status,
      roles: u.roleAssignments.map((ra) => ra.role),
      commConfig: parseUserCommConfig(u.commConfig),
    })),
  })
})

communicationRouter.patch('/user-configs/:userId', requirePermission('users:edit'), async (req, res) => {
  const parsed = updateUserCommConfigSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid user config' })
    return
  }

  const userId = String(req.params.userId)
  const user = await prisma.user.update({
    where: { id: userId },
    data: { commConfig: parsed.data },
    select: { id: true, commConfig: true },
  })

  await recordAuditEvent({
    req,
    module: 'communications',
    action: 'UPDATE_USER_COMM_CONFIG',
    recordId: user.id,
    updatedValue: parsed.data,
  })

  res.json({ ok: true, item: { id: user.id, commConfig: parseUserCommConfig(user.commConfig) } })
})

communicationRouter.get('/types', requireAuth, async (_req, res) => {
  await ensureDefaultCommunicationTypes()
  const types = await prisma.masterRecord.findMany({
    where: {
      organizationId: DEFAULT_ORG_ID,
      category: 'COMMUNICATION',
      subType: 'COMMUNICATION_TYPE',
      status: 'ACTIVE',
    },
    orderBy: { name: 'asc' },
    select: { id: true, code: true, name: true },
  })
  res.json({ ok: true, items: types })
})

communicationRouter.get('/target-roles', requireAuth, async (req, res) => {
  await ensureRoleHierarchyDefaults()
  const categoryRoleCode = typeof req.query.categoryRoleCode === 'string' ? req.query.categoryRoleCode.trim() : ''
  if (!categoryRoleCode) {
    res.status(400).json({ ok: false, error: 'categoryRoleCode is required' })
    return
  }

  const categoryRole = await prisma.role.findUnique({
    where: { code: categoryRoleCode },
    select: { code: true, name: true, hierarchyOrder: true },
  })
  if (!categoryRole) {
    res.status(404).json({ ok: false, error: 'Category role not found' })
    return
  }

  const lowerRoles = await prisma.role.findMany({
    where: {
      status: 'ACTIVE',
      hierarchyOrder: { gt: categoryRole.hierarchyOrder },
    },
    orderBy: [{ hierarchyOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      code: true,
      name: true,
      hierarchyOrder: true,
      commConfig: true,
    },
  })

  res.json({
    ok: true,
    categoryRole,
    items: lowerRoles
      .map((r) => ({ ...r, commConfig: parseRoleCommConfig(r.commConfig) }))
      .filter((r) => r.commConfig.receiveInApp),
  })
})

communicationRouter.get('/', requirePermission('communications:view'), async (req, res) => {
  await ensureRoleHierarchyDefaults()
  const page = Math.max(1, Number(req.query.page ?? 1) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 10) || 10))
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const broadcastType = typeof req.query.broadcastType === 'string' ? req.query.broadcastType.trim() : ''
  const categoryRoleCode = typeof req.query.categoryRoleCode === 'string' ? req.query.categoryRoleCode.trim() : ''
  const sortByRaw = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'createdAt'
  const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc'

  const where: Prisma.NotificationBroadcastWhereInput = {
    ...(broadcastType ? { broadcastType } : {}),
    ...(categoryRoleCode ? { categoryRoleCode } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const orderBy: Prisma.NotificationBroadcastOrderByWithRelationInput =
    sortByRaw === 'title'
      ? { title: sortOrder }
      : sortByRaw === 'broadcastType'
        ? { broadcastType: sortOrder }
        : { createdAt: sortOrder }

  const [total, items] = await Promise.all([
    prisma.notificationBroadcast.count({ where }),
    prisma.notificationBroadcast.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy,
    }),
  ])

  res.json({ ok: true, total, page, pageSize, items })
})

communicationRouter.post('/', requirePermission('communications:create'), async (req, res) => {
  await ensureRoleHierarchyDefaults()
  const parsed = createCommunicationSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid communication payload' })
    return
  }

  const { broadcastType, title, description, categoryRoleCode, targetRoleCodes, customFields } = parsed.data

  await ensureDefaultCommunicationTypes()
  const activeType = await prisma.masterRecord.findFirst({
    where: {
      organizationId: DEFAULT_ORG_ID,
      category: 'COMMUNICATION',
      subType: 'COMMUNICATION_TYPE',
      code: broadcastType,
      status: 'ACTIVE',
    },
    select: { code: true },
  })
  if (!activeType) {
    res.status(400).json({ ok: false, error: 'Selected Type is not active in Master Management' })
    return
  }

  const categoryRole = await prisma.role.findUnique({
    where: { code: categoryRoleCode },
    select: { code: true, name: true, hierarchyOrder: true },
  })
  if (!categoryRole) {
    res.status(400).json({ ok: false, error: 'Selected Category role does not exist' })
    return
  }

  const validLowerRoles = await prisma.role.findMany({
    where: {
      code: { in: targetRoleCodes },
      status: 'ACTIVE',
      hierarchyOrder: { gt: categoryRole.hierarchyOrder },
    },
    select: { id: true, code: true, commConfig: true },
  })

  if (validLowerRoles.length === 0) {
    res.status(400).json({ ok: false, error: 'Select at least one valid lower-hierarchy role' })
    return
  }

  const allowedRoleCodes = validLowerRoles
    .filter((r) => parseRoleCommConfig(r.commConfig).receiveInApp)
    .map((r) => r.code)

  if (allowedRoleCodes.length === 0) {
    res.status(400).json({ ok: false, error: 'Selected roles have in-app notifications disabled in Access Management' })
    return
  }

  const orgId = req.auth?.organizationId ?? DEFAULT_ORG_ID

  const communication = await prisma.notificationBroadcast.create({
    data: {
      organizationId: orgId,
      createdById: req.auth?.userId ?? null,
      updatedById: req.auth?.userId ?? null,
      broadcastType,
      title,
      description,
      categoryRoleCode,
      targetRoleCodes: allowedRoleCodes,
      customFields,
    },
  })

  // Resolve active users in target roles
  const assignments = await prisma.userRoleAssignment.findMany({
    where: {
      status: 'ACTIVE',
      role: { code: { in: allowedRoleCodes } },
    },
    select: {
      userId: true,
      role: { select: { code: true } },
      user: { select: { commConfig: true, status: true } },
    },
  })

  const notifRows: Prisma.NotificationRecordCreateManyInput[] = []
  const seenUserRole = new Set<string>()
  const rolesWithUsers = new Set<string>()

  for (const a of assignments) {
    if (a.user.status !== 'ACTIVE') continue
    if (!parseUserCommConfig(a.user.commConfig).notificationsEnabled) continue
    const key = `${a.userId}:${a.role.code}`
    if (seenUserRole.has(key)) continue
    seenUserRole.add(key)
    rolesWithUsers.add(a.role.code)
    notifRows.push({
      organizationId: orgId,
      userId: a.userId,
      broadcastId: communication.id,
      roleCode: a.role.code,
      title,
      body: description,
      category: broadcastType,
      customFields,
      createdById: req.auth?.userId ?? null,
      updatedById: req.auth?.userId ?? null,
    })
  }

  // Fallback role-level record for checked roles that have no active user assigned yet
  for (const code of allowedRoleCodes) {
    if (!rolesWithUsers.has(code)) {
      notifRows.push({
        organizationId: orgId,
        userId: null,
        broadcastId: communication.id,
        roleCode: code,
        title,
        body: description,
        category: broadcastType,
        customFields,
        createdById: req.auth?.userId ?? null,
        updatedById: req.auth?.userId ?? null,
      })
    }
  }

  if (notifRows.length > 0) {
    await prisma.notificationRecord.createMany({ data: notifRows })
  }

  await recordAuditEvent({
    req,
    module: 'notifications-broadcasts',
    action: 'CREATE_BROADCAST',
    recordId: communication.id,
    updatedValue: { broadcastType, categoryRoleCode, targetRoleCodes: allowedRoleCodes },
  })

  res.status(201).json({
    ok: true,
    item: communication,
    dispatchedCount: notifRows.length,
  })
})

communicationRouter.get('/notifications', requireAuth, async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 15) || 15))
  const userId = req.auth!.userId
  const roleCodes = req.auth!.roleCodes ?? []

  const where: Prisma.NotificationRecordWhereInput = {
    OR: [
      { userId },
      ...(roleCodes.length > 0 ? [{ userId: null, roleCode: { in: roleCodes } }] : []),
    ],
  }

  const [total, unreadCount, items] = await Promise.all([
    prisma.notificationRecord.count({ where }),
    prisma.notificationRecord.count({ where: { ...where, readAt: null } }),
    prisma.notificationRecord.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: [{ createdAt: 'desc' }],
    }),
  ])

  res.json({ ok: true, total, unreadCount, page, pageSize, items })
})

communicationRouter.patch('/notifications/:id/read', requireAuth, async (req, res) => {
  const id = String(req.params.id)
  await prisma.notificationRecord.updateMany({
    where: {
      id,
      OR: [{ userId: req.auth!.userId }, { userId: null }],
    },
    data: { readAt: new Date(), updatedById: req.auth!.userId },
  })
  res.json({ ok: true })
})

communicationRouter.post('/notifications/read-all', requireAuth, async (req, res) => {
  const roleCodes = req.auth!.roleCodes ?? []
  await prisma.notificationRecord.updateMany({
    where: {
      readAt: null,
      OR: [
        { userId: req.auth!.userId },
        ...(roleCodes.length > 0 ? [{ userId: null, roleCode: { in: roleCodes } }] : []),
      ],
    },
    data: { readAt: new Date(), updatedById: req.auth!.userId },
  })
  res.json({ ok: true })
})
