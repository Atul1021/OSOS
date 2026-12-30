import { createHash } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import type { HierarchyLevelType, Prisma } from '@prisma/client'
import { CODE_TO_ROLE } from '../config/rbacCatalog.js'
import { verifyAccessToken } from '../lib/jwt.js'
import { prisma } from '../lib/prisma.js'

const SESSION_COOKIE = 'sios_session'

export interface ResolvedScope {
  geographicLevel: HierarchyLevelType | null
  stateId: string | null
  districtId: string | null
  blockId: string | null
  clusterId: string | null
  schoolId: string | null
  studentAccessMode: string
  aiToolsAllowed: boolean
}

export interface AuthContext {
  userId: string
  email: string
  organizationId: string
  activeRoleCode: string
  activeRoleId: string
  roleCodes: string[]
  permissions: Set<string>
  scopes: ResolvedScope[]
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext
    }
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim()
    if (bearer) return bearer
  }
  return null
}

function extractCookieToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE]
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim()
  }
  return null
}

/**
 * Resolves the authenticated user, active role assignments, permissions, and geo-scopes
 * from a valid Bearer JWT access token or the active `sios_session` refresh cookie.
 */
export async function resolveSessionAuth(req: Request): Promise<AuthContext | null> {
  if (req.auth) return req.auth

  const bearer = extractBearerToken(req)
  const jwtPayload = bearer ? verifyAccessToken(bearer) : null
  const cookieToken = extractCookieToken(req)

  let userRecord = null

  if (jwtPayload) {
    userRecord = await prisma.user.findUnique({
      where: { id: jwtPayload.sub },
      include: {
        roleAssignments: {
          where: {
            status: 'ACTIVE',
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: new Date() } }],
          },
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
            scopes: true,
          },
        },
      },
    })
  } else {
    const rawToken = cookieToken ?? bearer
    if (!rawToken) return null
    const session = await prisma.refreshSession.findFirst({
      where: {
        tokenHash: hashToken(rawToken),
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: {
          include: {
            roleAssignments: {
              where: {
                status: 'ACTIVE',
                OR: [{ effectiveTo: null }, { effectiveTo: { gt: new Date() } }],
              },
              include: {
                role: {
                  include: {
                    permissions: { include: { permission: true } },
                  },
                },
                scopes: true,
              },
            },
          },
        },
      },
    })
    userRecord = session?.user ?? null
  }

  if (!userRecord || userRecord.status !== 'ACTIVE') return null

  const assignments = userRecord.roleAssignments
  const primary = assignments[0]
  const roleCodes = assignments.map((a) => a.role.code)
  const permissions = new Set<string>()
  const scopes: ResolvedScope[] = []

  for (const assignment of assignments) {
    for (const rp of assignment.role.permissions) {
      permissions.add(rp.permission.code)
    }
    for (const scope of assignment.scopes) {
      scopes.push({
        geographicLevel: scope.geographicLevel,
        stateId: scope.stateId,
        districtId: scope.districtId,
        blockId: scope.blockId,
        clusterId: scope.clusterId,
        schoolId: scope.schoolId,
        studentAccessMode: scope.studentAccessMode,
        aiToolsAllowed: scope.aiToolsAllowed,
      })
    }
  }

  await applyUserPermissionOverrides(userRecord.id, permissions)

  const activeRoleCode = primary?.role.code ?? 'SIOS_LEARNER'
  const context: AuthContext = {
    userId: userRecord.id,
    email: userRecord.email,
    organizationId: primary?.organizationId ?? 'sios-odisha-default-org',
    activeRoleCode,
    activeRoleId: CODE_TO_ROLE[activeRoleCode] ?? 'student',
    roleCodes,
    permissions,
    scopes,
  }
  req.auth = context
  return context
}

/**
 * Applies user-specific web permission overrides stored in PortalSyncState (`user-overrides:<userId>`).
 */
export async function applyUserPermissionOverrides(
  userId: string,
  permissions: Set<string>,
): Promise<void> {
  const overrideState = await prisma.portalSyncState
    .findUnique({ where: { key: `user-overrides:${userId}` } })
    .catch(() => null)
  const webOverrides = (overrideState?.metadata as { web?: Record<string, boolean> } | null)?.web
  if (!webOverrides || typeof webOverrides !== 'object') return

  for (const [code, allowed] of Object.entries(webOverrides)) {
    if (allowed === true) permissions.add(code)
    else if (allowed === false) permissions.delete(code)
  }
}

/**
 * Requires a valid, non-revoked session. Returns 401 otherwise.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const auth = await resolveSessionAuth(req).catch(() => null)
  if (!auth) {
    res.status(401).json({ ok: false, error: 'Authentication required' })
    return
  }
  next()
}

/**
 * Deny-by-default permission guard. Requires at least one matching permission code
 * (or the `SUPER_ADMIN` role).
 */
export function requirePermission(permissionCode: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const auth = await resolveSessionAuth(req).catch(() => null)
    if (!auth) {
      res.status(401).json({ ok: false, error: 'Authentication required' })
      return
    }
    if (auth.roleCodes.includes('SUPER_ADMIN') || auth.permissions.has(permissionCode)) {
      next()
      return
    }
    res.status(403).json({
      ok: false,
      error: `Missing required permission: ${permissionCode}`,
    })
  }
}

/**
 * Builds a Prisma geo-scope filter from the user's AccessScope records.
 * State-level / Super Admin users receive an unrestricted filter.
 */
export function buildScopeFilter(auth: AuthContext): {
  stateId?: string
  districtId?: string
  blockId?: string
  clusterId?: string
  schoolId?: string
} {
  if (
    auth.roleCodes.includes('SUPER_ADMIN') ||
    auth.roleCodes.includes('SIOS_STATE') ||
    auth.scopes.length === 0
  ) {
    return {}
  }

  const primary = auth.scopes[0]
  const filter: {
    stateId?: string
    districtId?: string
    blockId?: string
    clusterId?: string
    schoolId?: string
  } = {}

  if (primary.schoolId) filter.schoolId = primary.schoolId
  else if (primary.clusterId) filter.clusterId = primary.clusterId
  else if (primary.blockId) filter.blockId = primary.blockId
  else if (primary.districtId) filter.districtId = primary.districtId
  else if (primary.stateId) filter.stateId = primary.stateId

  return filter
}

/**
 * Writes an immutable audit log entry for RBAC, scope, and sensitive mutations.
 */
export async function recordAuditEvent(params: {
  req: Request
  module: string
  action: string
  recordId?: string
  previousValue?: Prisma.InputJsonValue
  updatedValue?: Prisma.InputJsonValue
  scopeLabel?: string
}): Promise<void> {
  const auth = params.req.auth
  await prisma.auditLog
    .create({
      data: {
        organizationId: auth?.organizationId ?? null,
        userId: auth?.userId ?? null,
        activeRole: auth?.activeRoleCode ?? 'SYSTEM',
        module: params.module,
        action: params.action,
        recordId: params.recordId ?? null,
        previousValue: params.previousValue,
        updatedValue: params.updatedValue,
        scopeLabel: params.scopeLabel ?? null,
      },
    })
    .catch(() => null)
}
