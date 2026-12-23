import { HierarchyLevelType, PermissionAction } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { RFP_PERMISSIONS } from '../config/rbacCatalog.js'
import { seedRbac } from '../services/rbacSeedService.js'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, requirePermission } from '../middleware/rbac.js'

export const roleRouter = Router()

const VALID_PERMISSION_ACTIONS = new Set([
  'VIEW',
  'CREATE',
  'EDIT',
  'DELETE',
  'APPROVE',
  'REJECT',
  'PUBLISH',
  'ASSIGN',
  'EXPORT',
  'MANAGE',
] as const)

async function ensurePermissionRecords(permissionCodes: string[]) {
  const uniqueCodes = Array.from(new Set(permissionCodes.map((c) => c.trim()).filter(Boolean)))
  if (uniqueCodes.length === 0) return []
  const existing = await prisma.permission.findMany({ where: { code: { in: uniqueCodes } } })
  const existingSet = new Set(existing.map((p) => p.code))
  const missing = uniqueCodes.filter((c) => !existingSet.has(c))
  if (missing.length > 0) {
    await prisma.permission.createMany({
      data: missing.map((code) => {
        const [mod, act] = code.split(':')
        const upperAct = (act || 'VIEW').toUpperCase()
        const action = (VALID_PERMISSION_ACTIONS.has(upperAct as never) ? upperAct : 'VIEW') as
          | 'VIEW'
          | 'CREATE'
          | 'EDIT'
          | 'DELETE'
          | 'APPROVE'
          | 'REJECT'
          | 'PUBLISH'
          | 'ASSIGN'
          | 'EXPORT'
          | 'MANAGE'
        return {
          code,
          module: mod || 'general',
          action,
          description: `${mod || 'general'} ${act || 'view'} access`,
        }
      }),
      skipDuplicates: true,
    })
  }
  return prisma.permission.findMany({ where: { code: { in: uniqueCodes } } })
}

const createRoleSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Z0-9_]+$/),
  name: z.string().trim().min(2).max(120),
  category: z.enum(['CORE', 'CENTRE', 'GOVERNMENT', 'ACADEMIC', 'SUPPORT', 'AUDIT', 'PLATFORM']).default('GOVERNMENT'),
  description: z.string().trim().max(300).optional(),
  permissionCodes: z.array(z.string().min(1)).default([]),
})

const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
})

const createPermissionSchema = z.object({
  module: z.string().trim().min(2).max(48).toLowerCase(),
  action: z.nativeEnum(PermissionAction),
  code: z.string().trim().min(3).max(80).toLowerCase(),
  description: z.string().trim().max(240).optional(),
})

const updatePermissionsSchema = z.object({
  permissionCodes: z.array(z.string().min(1)),
})

const assignRoleSchema = z.object({
  userId: z.string().min(1),
  roleCode: z.string().min(1),
  organizationId: z.string().min(1).default('sios-odisha-default-org'),
  scope: z
    .object({
      geographicLevel: z.nativeEnum(HierarchyLevelType).optional(),
      stateId: z.string().optional(),
      districtId: z.string().optional(),
      blockId: z.string().optional(),
      clusterId: z.string().optional(),
      schoolId: z.string().optional(),
      studentAccessMode: z.enum(['AGGREGATED_ONLY', 'ASSIGNED_COHORT', 'FULL']).default('AGGREGATED_ONLY'),
      aiToolsAllowed: z.boolean().default(false),
    })
    .optional(),
})

roleRouter.get('/', requirePermission('roles:view'), async (_req, res) => {
  const roles = await prisma.role.findMany({
    where: { status: 'ACTIVE' },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
    include: {
      permissions: { include: { permission: true } },
      _count: { select: { assignments: true } },
    },
  })

  res.json({
    ok: true,
    items: roles.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      category: r.category,
      description: r.description,
      isSystem: r.isSystem,
      createdAt: r.createdAt,
      assignedUsers: r._count.assignments,
      permissions: r.permissions.map((rp) => rp.permission.code),
    })),
  })
})

roleRouter.get('/permissions', requirePermission('roles:view'), async (_req, res) => {
  const permissions = await prisma.permission.findMany({
    orderBy: [{ module: 'asc' }, { action: 'asc' }],
  })
  const screenByCode = new Map(RFP_PERMISSIONS.map((p) => [p.code, p.screen]))
  res.json({
    ok: true,
    items: permissions.map((p) => ({
      ...p,
      screen: screenByCode.get(p.code) ?? p.module,
    })),
  })
})

roleRouter.post('/', requirePermission('roles:manage'), async (req, res) => {
  const parsed = createRoleSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid role payload' })
    return
  }

  const { code, name, category, description, permissionCodes } = parsed.data
  const existing = await prisma.role.findUnique({ where: { code } })
  if (existing) {
    res.status(409).json({ ok: false, error: `Role with code ${code} already exists.` })
    return
  }

  const org = await prisma.organization.findFirst()
  const perms = await ensurePermissionRecords(permissionCodes)

  const created = await prisma.role.create({
    data: {
      code,
      name,
      category,
      description: description ?? null,
      isSystem: false,
      organizationId: org?.id ?? null,
      permissions: {
        create: perms.map((p) => ({ permissionId: p.id })),
      },
    },
    include: { permissions: { include: { permission: true } } },
  })

  await recordAuditEvent({
    req,
    module: 'roles',
    action: 'CREATE_ROLE',
    recordId: created.id,
    updatedValue: { code, name, category, permissions: perms.map((p) => p.code) },
  })

  res.status(201).json({
    ok: true,
    role: {
      id: created.id,
      code: created.code,
      name: created.name,
      category: created.category,
      description: created.description,
      isSystem: created.isSystem,
      assignedUsers: 0,
      permissions: created.permissions.map((rp) => rp.permission.code),
    },
  })
})

roleRouter.patch('/:id', requirePermission('roles:manage'), async (req, res) => {
  const roleId = String(req.params.id)
  const parsed = updateRoleSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid role update payload' })
    return
  }

  const existing = await prisma.role.findUnique({ where: { id: roleId } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Role not found' })
    return
  }

  const updated = await prisma.role.update({
    where: { id: roleId },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
    },
  })

  await recordAuditEvent({
    req,
    module: 'roles',
    action: 'UPDATE_ROLE',
    recordId: roleId,
    previousValue: { name: existing.name, status: existing.status },
    updatedValue: { name: updated.name, status: updated.status },
  })

  res.json({ ok: true, role: updated })
})

roleRouter.post('/permissions', requirePermission('roles:manage'), async (req, res) => {
  const parsed = createPermissionSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid permission payload' })
    return
  }

  const { module, action, code, description } = parsed.data
  const existing = await prisma.permission.findFirst({
    where: { OR: [{ code }, { module, action }] },
  })
  if (existing) {
    res.status(409).json({ ok: false, error: 'Permission already exists for this code or module/action.' })
    return
  }

  const created = await prisma.permission.create({
    data: { module, action, code, description: description ?? null },
  })

  await recordAuditEvent({
    req,
    module: 'roles',
    action: 'CREATE_PERMISSION',
    recordId: created.id,
    updatedValue: { module, action, code },
  })

  res.status(201).json({ ok: true, permission: created })
})

roleRouter.get('/audit', requirePermission('roles:view'), async (_req, res) => {
  const logs = await prisma.auditLog.findMany({
    where: { module: { in: ['roles', 'users'] } },
    include: { user: { include: { profile: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  res.json({
    ok: true,
    items: logs.map((l) => ({
      id: l.id,
      module: l.module,
      action: l.action,
      recordId: l.recordId,
      activeRole: l.activeRole,
      actorEmail: l.user?.email ?? 'SYSTEM',
      actorName: l.user?.profile?.displayName ?? l.user?.email ?? 'SYSTEM',
      previousValue: l.previousValue,
      updatedValue: l.updatedValue,
      createdAt: l.createdAt,
    })),
  })
})

roleRouter.put('/:id/permissions', requirePermission('roles:manage'), async (req, res) => {
  const parsed = updatePermissionsSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid permissionCodes payload' })
    return
  }

  const roleId = String(req.params.id)
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: { permissions: { include: { permission: true } } },
  })
  if (!role) {
    res.status(404).json({ ok: false, error: 'Role not found' })
    return
  }

  const matchingPerms = await ensurePermissionRecords(parsed.data.permissionCodes)
  const targetIds = matchingPerms.map((p) => p.id)

  await prisma.$transaction([
    prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
    ...targetIds.map((permissionId) =>
      prisma.rolePermission.create({ data: { roleId: role.id, permissionId } }),
    ),
  ])

  await recordAuditEvent({
    req,
    module: 'roles',
    action: 'UPDATE_ROLE_PERMISSIONS',
    recordId: role.id,
    previousValue: role.permissions.map((p) => p.permission.code),
    updatedValue: matchingPerms.map((p) => p.code),
  })

  res.json({ ok: true, roleId: role.id, permissions: matchingPerms.map((p) => p.code) })
})

roleRouter.post('/assign', requirePermission('roles:manage'), async (req, res) => {
  const parsed = assignRoleSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid role assignment payload' })
    return
  }

  const { userId, roleCode, organizationId, scope } = parsed.data
  const [user, role] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.role.findUnique({ where: { code: roleCode } }),
  ])
  if (!user || !role) {
    res.status(404).json({ ok: false, error: 'User or Role not found' })
    return
  }

  const assignment = await prisma.userRoleAssignment.create({
    data: {
      userId: user.id,
      organizationId,
      roleId: role.id,
      assignedBy: req.auth?.userId ?? null,
      scopes: scope
        ? {
            create: {
              geographicLevel: scope.geographicLevel ?? null,
              stateId: scope.stateId ?? null,
              districtId: scope.districtId ?? null,
              blockId: scope.blockId ?? null,
              clusterId: scope.clusterId ?? null,
              schoolId: scope.schoolId ?? null,
              studentAccessMode: scope.studentAccessMode,
              aiToolsAllowed: scope.aiToolsAllowed,
            },
          }
        : undefined,
    },
    include: { role: true, scopes: true },
  })

  await recordAuditEvent({
    req,
    module: 'roles',
    action: 'ASSIGN_USER_ROLE',
    recordId: assignment.id,
    updatedValue: { userId, roleCode, scope: scope ?? null },
  })

  res.status(201).json({ ok: true, assignment })
})

roleRouter.delete('/assignments/:assignmentId', requirePermission('roles:manage'), async (req, res) => {
  const assignmentId = String(req.params.assignmentId)
  const existing = await prisma.userRoleAssignment.findUnique({ where: { id: assignmentId } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Assignment not found' })
    return
  }

  await prisma.userRoleAssignment.update({
    where: { id: assignmentId },
    data: { status: 'INACTIVE', effectiveTo: new Date() },
  })

  await recordAuditEvent({
    req,
    module: 'roles',
    action: 'REVOKE_USER_ROLE',
    recordId: assignmentId,
    previousValue: { userId: existing.userId, roleId: existing.roleId, status: existing.status },
    updatedValue: { status: 'INACTIVE' },
  })

  res.json({ ok: true, assignmentId })
})

roleRouter.post('/seed', requirePermission('roles:manage'), async (req, res) => {
  const summary = await seedRbac()
  await recordAuditEvent({
    req,
    module: 'roles',
    action: 'SEED_RFP_RBAC',
    updatedValue: summary,
  })
  res.json({ ok: true, ...summary })
})
