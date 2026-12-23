import type { Request } from 'express'
import { prisma } from './prisma.js'

export interface CentreOfferedScope {
  isCentreScoped: boolean
  schoolId: string | null
  offeredGradeIds: string[]
  offeredSubjectIds: string[]
}

/**
 * Dynamically resolves offered Grades & Subjects when the authenticated user is scoped to a Study Centre
 * (linked to an active School and without platform-wide create/manage permissions), without hardcoding role codes.
 */
export async function getCentreOfferedScope(req: Request): Promise<CentreOfferedScope> {
  const email = req.auth?.email?.toLowerCase()
  if (!email) {
    return { isCentreScoped: false, schoolId: null, offeredGradeIds: [], offeredSubjectIds: [] }
  }

  const perms = req.auth?.permissions
  const hasGlobalContentAccess =
    Boolean(perms?.has('roles:manage')) ||
    Boolean(perms?.has('content:create')) ||
    Boolean(perms?.has('syllabus:create'))

  if (hasGlobalContentAccess) {
    return { isCentreScoped: false, schoolId: null, offeredGradeIds: [], offeredSubjectIds: [] }
  }

  const school = await prisma.school.findFirst({
    where: { principalEmail: email, status: 'ACTIVE' },
    select: { id: true, readinessDetails: true },
  })
  if (!school) {
    return { isCentreScoped: false, schoolId: null, offeredGradeIds: [], offeredSubjectIds: [] }
  }

  const rd = (school.readinessDetails && typeof school.readinessDetails === 'object' ? school.readinessDetails : {}) as Record<string, unknown>
  const offeredGradeIds = Array.isArray(rd.offeredGradeIds) ? rd.offeredGradeIds.filter((x): x is string => typeof x === 'string') : []
  const offeredSubjectIds = Array.isArray(rd.offeredSubjectIds) ? rd.offeredSubjectIds.filter((x): x is string => typeof x === 'string') : []

  return { isCentreScoped: true, schoolId: school.id, offeredGradeIds, offeredSubjectIds }
}
