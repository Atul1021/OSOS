import { useQuery } from '@tanstack/react-query'
import { useGovStore } from '../store/useGovStore'
import type {
  ApiResponse,
  AuditEntry,
  HierarchyLevelId,
  HierarchyNode,
  MasterCategoryKey,
  MasterItem,
  PaginatedResult,
  PrismaReadyGovService,
  ProgrammeRecord,
  SchoolRecord,
} from '../types/gov'

function wrapResponse<T>(data: T, source: 'mock-adapter' | 'prisma-postgres' = 'prisma-postgres'): ApiResponse<T> {
  return {
    success: true,
    data,
    meta: {
      source,
      timestamp: new Date().toISOString(),
      simulated: source === 'mock-adapter',
    },
  }
}

async function fetchGovJson<T>(path: string): Promise<T> {
  const res = await fetch(`/api/gov${path}`, { credentials: 'include' })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? `Gov API failed (${res.status})`)
  }
  return data as T
}

export const govService: PrismaReadyGovService = {
  async getHierarchyNodes(level?: HierarchyLevelId) {
    try {
      const qs = level ? `?level=${encodeURIComponent(level)}` : ''
      const res = await fetchGovJson<{ items: HierarchyNode[] }>(`/hierarchy${qs}`)
      if (res.items.length > 0) return wrapResponse(res.items)
    } catch {
      // Fallback to local store when backend is unreachable
    }
    const nodes = useGovStore.getState().hierarchyNodes
    return wrapResponse(level ? nodes.filter((n) => n.level === level) : nodes, 'mock-adapter')
  },

  async getSchools(filters) {
    try {
      const params = new URLSearchParams()
      if (filters?.districtId) params.set('districtId', filters.districtId)
      if (filters?.blockId) params.set('blockId', filters.blockId)
      if (filters?.readiness) params.set('readiness', filters.readiness)
      const qs = params.toString() ? `?${params.toString()}` : ''
      const res = await fetchGovJson<{ items: SchoolRecord[]; total: number; page: number; pageSize: number }>(`/schools${qs}`)
      if (res.items.length > 0) {
        return wrapResponse({ items: res.items, total: res.total, page: res.page, pageSize: res.pageSize })
      }
    } catch {
      // Fallback to local store when backend is unreachable
    }
    let items = useGovStore.getState().schools
    if (filters?.districtId) items = items.filter((s) => s.districtId === filters.districtId)
    if (filters?.blockId) items = items.filter((s) => s.blockId === filters.blockId)
    if (filters?.readiness) items = items.filter((s) => s.readinessStatus === filters.readiness)
    const result: PaginatedResult<SchoolRecord> = {
      items,
      total: items.length,
      page: 1,
      pageSize: 50,
    }
    return wrapResponse(result, 'mock-adapter')
  },

  async getMasters(category?: MasterCategoryKey) {
    try {
      const qs = category ? `?category=${encodeURIComponent(category)}` : ''
      const res = await fetchGovJson<{ items: MasterItem[] }>(`/masters${qs}`)
      if (res.items.length > 0) return wrapResponse(res.items)
    } catch {
      // Fallback to local store
    }
    const items = useGovStore.getState().masters
    return wrapResponse(category ? items.filter((m) => m.category === category) : items, 'mock-adapter')
  },

  async getProgrammes() {
    try {
      const res = await fetchGovJson<{ items: ProgrammeRecord[] }>('/programmes')
      if (res.items.length > 0) return wrapResponse(res.items)
    } catch {
      // Fallback to local store
    }
    return wrapResponse(useGovStore.getState().programmes, 'mock-adapter')
  },

  async getAuditTrail(module?: string) {
    try {
      const qs = module ? `?module=${encodeURIComponent(module)}` : ''
      const res = await fetchGovJson<{ items: AuditEntry[] }>(`/audit-trail${qs}`)
      if (res.items.length > 0) return wrapResponse(res.items)
    } catch {
      // Fallback to local store
    }
    const items = useGovStore.getState().auditTrail
    return wrapResponse(module ? items.filter((a) => a.module === module) : items, 'mock-adapter')
  },
}

export function useScopedMetricsQuery(scope: {
  districtId: string
  blockId: string
  clusterId: string
  schoolId: string
}) {
  const schools = useGovStore((s) => s.schools)
  const programmes = useGovStore((s) => s.programmes)

  return useQuery({
    queryKey: ['gov-dashboard-metrics', scope, schools.length, programmes.length],
    queryFn: async () => {
      let filtered = schools
      if (scope.schoolId) filtered = filtered.filter((s) => s.id === scope.schoolId)
      else if (scope.clusterId) filtered = filtered.filter((s) => s.clusterId === scope.clusterId)
      else if (scope.blockId) filtered = filtered.filter((s) => s.blockId === scope.blockId)
      else if (scope.districtId) filtered = filtered.filter((s) => s.districtId === scope.districtId)

      const count = Math.max(filtered.length, 1)
      const avg = (fn: (s: SchoolRecord) => number) =>
        Math.round(filtered.reduce((acc, s) => acc + fn(s), 0) / count)

      const totalStudents = filtered.reduce((acc, s) => acc + s.studentStrength, 0)
      const totalTeachers = filtered.reduce((acc, s) => acc + s.teacherStrength, 0)
      const totalDevices = filtered.reduce((acc, s) => acc + s.devicesTotal, 0)
      const workingDevices = filtered.reduce((acc, s) => acc + s.devicesWorking, 0)

      const activeProgrammes = programmes.filter((p) =>
        p.schoolIds.some((id) => filtered.some((f) => f.id === id)),
      )
      const avgProgImpl = activeProgrammes.length
        ? Math.round(activeProgrammes.reduce((a, p) => a + p.implementationPct, 0) / activeProgrammes.length)
        : 0
      const avgInterventionEff = activeProgrammes.length
        ? Math.round(
            activeProgrammes
              .flatMap((p) => p.interventions)
              .reduce((a, i, _, arr) => a + i.effectivenessPct / Math.max(arr.length, 1), 0),
          )
        : 76

      return {
        schools: filtered,
        totalSchools: filtered.length,
        totalStudents,
        totalTeachers,
        totalDevices,
        workingDevices,
        baselineCoveragePct: avg((s) => s.baselineCoveragePct),
        foundationalMasteryPct: avg((s) => s.foundationalMasteryPct),
        gradeMasteryPct: avg((s) => s.gradeMasteryPct),
        studentParticipationPct: avg((s) => s.studentParticipationPct),
        teacherEngagementPct: avg((s) => s.teacherEngagementPct),
        schoolReadinessPct: avg((s) => s.readinessScore),
        interventionEffectivenessPct: avgInterventionEff || 76,
        retentionVerificationPct: avg((s) => s.retentionVerificationPct),
        programmeImplementationPct: avgProgImpl,
      }
    },
  })
}

export async function hydrateGovStoreFromApi(): Promise<void> {
  const [hierarchy, masters, schools, programmes, audit] = await Promise.allSettled([
    fetchGovJson<{ nodes: HierarchyNode[] }>('/hierarchy'),
    fetchGovJson<{ items: MasterItem[] }>('/masters'),
    fetchGovJson<{ items: SchoolRecord[] }>('/schools?page=1&pageSize=200'),
    fetchGovJson<{ items: ProgrammeRecord[] }>('/programmes'),
    fetchGovJson<{ items: AuditEntry[] }>('/audit-trail'),
  ])

  useGovStore.setState((prev) => ({
    hierarchyNodes:
      hierarchy.status === 'fulfilled' && (hierarchy.value?.nodes?.length ?? 0) > 0
        ? hierarchy.value.nodes
        : prev.hierarchyNodes,
    masters:
      masters.status === 'fulfilled' && (masters.value?.items?.length ?? 0) > 0
        ? masters.value.items
        : prev.masters,
    schools:
      schools.status === 'fulfilled' && (schools.value?.items?.length ?? 0) > 0
        ? schools.value.items
        : prev.schools,
    programmes:
      programmes.status === 'fulfilled' && (programmes.value?.items?.length ?? 0) > 0
        ? programmes.value.items
        : prev.programmes,
    auditTrail:
      audit.status === 'fulfilled' && (audit.value?.items?.length ?? 0) > 0
        ? audit.value.items
        : prev.auditTrail,
  }))
}

export type { HierarchyNode, MasterItem, ProgrammeRecord, AuditEntry }
