import { createHash } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import type { Request } from 'express'
import { prisma } from './prisma.js'

export const mobileSessionPrefix = 'sios-mobile:'

export function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function activeSiosRole(code: 'SIOS_LEARNER' | 'SIOS_STATE'): Prisma.UserRoleAssignmentWhereInput {
  const now = new Date()
  return {
    status: 'ACTIVE',
    effectiveFrom: { lte: now },
    OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
    role: { code, status: 'ACTIVE', category: 'SIOS' },
    user: { status: 'ACTIVE' },
  }
}

export async function canReviewMobileEnrollment(req: Request) {
  const cookie: unknown = req.cookies?.sios_session
  const reviewerIds = (process.env.SIOS_MOBILE_REVIEWER_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean)
  if (!reviewerIds.length || typeof cookie !== 'string' || !/^[\w-]{43}$/.test(cookie)) return false
  const session = await prisma.refreshSession.findFirst({
    where: {
      tokenHash: tokenHash(cookie),
      userId: { in: reviewerIds },
      revokedAt: null,
      expiresAt: { gt: new Date() },
      familyId: { not: { startsWith: mobileSessionPrefix } },
      user: { roleAssignments: { some: activeSiosRole('SIOS_STATE') } },
    },
    select: { id: true },
  })
  return Boolean(session)
}
