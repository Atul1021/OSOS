import { hash } from 'argon2'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, requirePermission } from '../middleware/rbac.js'

export const userRouter = Router()

const DEFAULT_ORG_ID = 'sios-odisha-default-org'

function isStrongPassword(pw: string): boolean {
  return (
    pw.length >= 8 &&
    /[A-Z]/.test(pw) &&
    /[a-z]/.test(pw) &&
    /[0-9]/.test(pw) &&
    /[^A-Za-z0-9]/.test(pw)
  )
}

const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128).refine(isStrongPassword, 'Weak password'),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  designation: z.string().trim().max(120).optional(),
  roleCodes: z.array(z.string().min(1)).min(1),
  organizationId: z.string().min(1).default(DEFAULT_ORG_ID),
})

const updateUserSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  designation: z.string().trim().max(120).nullable().optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'LOCKED', 'PENDING_VERIFICATION']).optional(),
  mustChangePassword: z.boolean().optional(),
  unlockAccount: z.boolean().optional(),
})

const syncUserRolesSchema = z.object({
  roleCodes: z.array(z.string().min(1)).min(1),
  organizationId: z.string().min(1).default(DEFAULT_ORG_ID),
})

/**
 * GET /api/users - List users with active multi-role assignments.
 */
userRouter.get('/', requirePermission('users:view'), async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : ''
  const status = typeof req.query.status === 'string' ? req.query.status : undefined

  const users = await prisma.user.findMany({
    where: {
      ...(status ? { status: status as 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'PENDING_VERIFICATION' } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' } },
              { profile: { displayName: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    include: {
      profile: true,
      roleAssignments: {
        where: { status: 'ACTIVE' },
        include: { role: true, scopes: true },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })

  res.json({
    ok: true,
    items: users.map((u) => ({
      id: u.id,
      email: u.email,
      status: u.status,
      failedLoginAttempts: u.failedLoginAttempts,
      lockedUntil: u.lockedUntil,
      mustChangePassword: u.mustChangePassword,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      displayName: u.profile?.displayName ?? u.email.split('@')[0],
      firstName: u.profile?.firstName ?? '',
      lastName: u.profile?.lastName ?? '',
      designation: u.profile?.designation ?? '',
      roles: u.roleAssignments.map((a) => ({
        assignmentId: a.id,
        roleId: a.role.id,
        code: a.role.code,
        name: a.role.name,
        category: a.role.category,
      })),
    })),
  })
})

/**
 * POST /api/users - Create user with one or more assigned roles.
 */
userRouter.post('/', requirePermission('users:create'), async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid user payload' })
    return
  }

  const { email, password, firstName, lastName, designation, roleCodes, organizationId } = parsed.data
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    res.status(409).json({ ok: false, error: 'A user with this email already exists.' })
    return
  }

  const roles = await prisma.role.findMany({ where: { code: { in: roleCodes }, status: 'ACTIVE' } })
  if (roles.length === 0) {
    res.status(400).json({ ok: false, error: 'At least one valid active role is required.' })
    return
  }

  const org = await prisma.organization.findUnique({ where: { id: organizationId } })
  const orgId = org?.id ?? (await prisma.organization.findFirst())?.id
  if (!orgId) {
    res.status(500).json({ ok: false, error: 'No organization configured.' })
    return
  }

  const passwordHash = await hash(password)
  const created = await prisma.user.create({
    data: {
      email,
      passwordHash,
      passwordHistory: [passwordHash],
      status: 'ACTIVE',
      mustChangePassword: true,
      profile: {
        create: {
          firstName,
          lastName,
          displayName: `${firstName} ${lastName}`.trim(),
          designation: designation ?? null,
        },
      },
      memberships: {
        create: { organizationId: orgId, isPrimary: true },
      },
      roleAssignments: {
        create: roles.map((r) => ({
          organizationId: orgId,
          roleId: r.id,
          assignedBy: req.auth?.userId ?? null,
        })),
      },
    },
    include: {
      profile: true,
      roleAssignments: { include: { role: true } },
    },
  })

  await recordAuditEvent({
    req,
    module: 'users',
    action: 'CREATE_USER',
    recordId: created.id,
    updatedValue: { email, roleCodes: roles.map((r) => r.code) },
  })

  res.status(201).json({
    ok: true,
    user: {
      id: created.id,
      email: created.email,
      status: created.status,
      displayName: created.profile?.displayName ?? email,
      roles: created.roleAssignments.map((a) => ({
        assignmentId: a.id,
        roleId: a.role.id,
        code: a.role.code,
        name: a.role.name,
      })),
    },
  })
})

/**
 * PATCH /api/users/:id - Update user profile, status, lock state, or password reset flag.
 */
userRouter.patch('/:id', requirePermission('users:edit'), async (req, res) => {
  const userId = String(req.params.id)
  const parsed = updateUserSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid user update payload' })
    return
  }

  const existing = await prisma.user.findUnique({ where: { id: userId }, include: { profile: true } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'User not found' })
    return
  }

  const { firstName, lastName, designation, status, mustChangePassword, unlockAccount } = parsed.data
  const nextFirst = firstName ?? existing.profile?.firstName ?? ''
  const nextLast = lastName ?? existing.profile?.lastName ?? ''

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(status ? { status } : {}),
      ...(mustChangePassword !== undefined ? { mustChangePassword } : {}),
      ...(unlockAccount ? { failedLoginAttempts: 0, lockedUntil: null, status: 'ACTIVE' } : {}),
      ...(firstName !== undefined || lastName !== undefined || designation !== undefined
        ? {
            profile: {
              upsert: {
                create: {
                  firstName: nextFirst || 'SIOS',
                  lastName: nextLast || 'User',
                  displayName: `${nextFirst} ${nextLast}`.trim() || existing.email,
                  designation: designation ?? null,
                },
                update: {
                  ...(firstName !== undefined ? { firstName } : {}),
                  ...(lastName !== undefined ? { lastName } : {}),
                  ...(designation !== undefined ? { designation } : {}),
                  displayName: `${nextFirst} ${nextLast}`.trim() || existing.email,
                },
              },
            },
          }
        : {}),
    },
    include: { profile: true },
  })

  await recordAuditEvent({
    req,
    module: 'users',
    action: 'UPDATE_USER',
    recordId: userId,
    previousValue: { status: existing.status, displayName: existing.profile?.displayName ?? null },
    updatedValue: { status: updated.status, displayName: updated.profile?.displayName ?? null },
  })

  res.json({ ok: true, user: { id: updated.id, email: updated.email, status: updated.status, displayName: updated.profile?.displayName } })
})

/**
 * PUT /api/users/:id/roles - Replace active roles for a user (multi-role support).
 */
userRouter.put('/:id/roles', requirePermission('roles:manage'), async (req, res) => {
  const userId = String(req.params.id)
  const parsed = syncUserRolesSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'At least one roleCode is required' })
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { roleAssignments: { where: { status: 'ACTIVE' }, include: { role: true } } },
  })
  if (!user) {
    res.status(404).json({ ok: false, error: 'User not found' })
    return
  }

  const targetRoles = await prisma.role.findMany({
    where: { code: { in: parsed.data.roleCodes }, status: 'ACTIVE' },
  })
  if (targetRoles.length === 0) {
    res.status(400).json({ ok: false, error: 'No valid active roles found' })
    return
  }

  const orgId =
    user.roleAssignments[0]?.organizationId ??
    (await prisma.organization.findFirst())?.id ??
    parsed.data.organizationId

  await prisma.$transaction([
    prisma.userRoleAssignment.updateMany({
      where: { userId, status: 'ACTIVE' },
      data: { status: 'INACTIVE', effectiveTo: new Date() },
    }),
    ...targetRoles.map((r) =>
      prisma.userRoleAssignment.create({
        data: {
          userId,
          organizationId: orgId,
          roleId: r.id,
          assignedBy: req.auth?.userId ?? null,
        },
      }),
    ),
  ])

  await recordAuditEvent({
    req,
    module: 'roles',
    action: 'SYNC_USER_ROLES',
    recordId: userId,
    previousValue: user.roleAssignments.map((a) => a.role.code),
    updatedValue: targetRoles.map((r) => r.code),
  })

  res.json({
    ok: true,
    userId,
    roles: targetRoles.map((r) => ({ roleId: r.id, code: r.code, name: r.name })),
  })
})

/**
 * GET /api/users/:id/overrides - Get user-specific Web/Mobile permission overrides
 */
userRouter.get('/:id/overrides', requirePermission('roles:view'), async (req, res) => {
  const userId = String(req.params.id)
  const state = await prisma.portalSyncState.findUnique({ where: { key: `user-overrides:${userId}` } })
  res.json({
    ok: true,
    userId,
    overrides: (state?.metadata as { web?: Record<string, boolean>; mobile?: Record<string, boolean> } | null) ?? {
      web: {},
      mobile: {},
    },
  })
})

/**
 * PUT /api/users/:id/overrides - Save user-specific Web/Mobile permission overrides
 */
userRouter.put('/:id/overrides', requirePermission('roles:manage'), async (req, res) => {
  const userId = String(req.params.id)
  const parsed = z
    .object({
      web: z.record(z.boolean()).default({}),
      mobile: z.record(z.boolean()).default({}),
    })
    .safeParse(req.body ?? {})
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid overrides payload' })
    return
  }

  await prisma.portalSyncState.upsert({
    where: { key: `user-overrides:${userId}` },
    update: { lastSyncAt: new Date(), metadata: parsed.data },
    create: { key: `user-overrides:${userId}`, lastSyncAt: new Date(), metadata: parsed.data },
  })

  await recordAuditEvent({
    req,
    module: 'users',
    action: 'UPDATE_USER_OVERRIDES',
    recordId: userId,
    updatedValue: parsed.data,
  })

  res.json({ ok: true, userId, overrides: parsed.data })
})
