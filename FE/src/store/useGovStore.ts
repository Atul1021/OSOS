import { create } from 'zustand'
import { ROLES } from '../config/roles'
import {
  INITIAL_APPROVALS,
  INITIAL_AUDIT_TRAIL,
  INITIAL_CIRCULARS,
  INITIAL_DEVICES,
  INITIAL_DQ_ISSUES,
  INITIAL_GRIEVANCES,
  INITIAL_HIERARCHY_LEVELS,
  INITIAL_HIERARCHY_NODES,
  INITIAL_IMPORT_JOBS,
  INITIAL_MASTERS,
  INITIAL_PROGRAMMES,
  INITIAL_READINESS,
  INITIAL_SCHOOLS,
  INITIAL_TICKETS,
  INITIAL_TRAININGS,
  INITIAL_VISITS,
} from '../data/mockGovData'
import type {
  ActiveStatus,
  ApprovalWorkflowRecord,
  AuditEntry,
  BulkImportJobRecord,
  CircularRecord,
  DataQualityIssueRecord,
  DeviceRecord,
  FieldVisitRecord,
  GrievanceRecord,
  HelpdeskTicketRecord,
  HierarchyLevelConfig,
  HierarchyLevelId,
  HierarchyNode,
  MasterItem,
  ProgrammeRecord,
  ReadinessAssessmentRecord,
  RoleScopeConfig,
  SchoolRecord,
  TeacherTrainingBatch,
} from '../types/gov'

interface GovState {
  hierarchyLevels: HierarchyLevelConfig[]
  hierarchyNodes: HierarchyNode[]
  masters: MasterItem[]
  roleScopes: Record<string, RoleScopeConfig>
  schools: SchoolRecord[]
  programmes: ProgrammeRecord[]
  trainings: TeacherTrainingBatch[]
  devices: DeviceRecord[]
  readinessAssessments: ReadinessAssessmentRecord[]
  fieldVisits: FieldVisitRecord[]
  grievances: GrievanceRecord[]
  tickets: HelpdeskTicketRecord[]
  circulars: CircularRecord[]
  approvals: ApprovalWorkflowRecord[]
  dqIssues: DataQualityIssueRecord[]
  importJobs: BulkImportJobRecord[]
  auditTrail: AuditEntry[]

  // Audit helper
  logAudit: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void

  // Step 2: Hierarchy
  toggleHierarchyLevelEnabled: (id: HierarchyLevelId) => void
  updateHierarchyLevelAlias: (id: HierarchyLevelId, localAlias: string) => void
  upsertHierarchyNode: (node: Omit<HierarchyNode, 'id' | 'updatedAt'> & { id?: string }) => void
  toggleHierarchyNodeStatus: (id: string) => { ok: boolean; message: string }
  bulkAddHierarchyNodes: (nodes: Omit<HierarchyNode, 'id' | 'updatedAt'>[]) => void

  // Step 3: Masters
  upsertMaster: (item: Omit<MasterItem, 'id' | 'history'> & { id?: string }, actor: string) => void
  toggleMasterStatus: (id: string, actor: string) => { ok: boolean; dependencies: string[] }
  getMasterDependencies: (item: MasterItem) => string[]

  // Step 4: Role scopes
  updateRoleScope: (roleId: string, scope: RoleScopeConfig) => void

  // Step 5: Schools
  upsertSchool: (school: Omit<SchoolRecord, 'id' | 'lastVerifiedAt'> & { id?: string }) => void

  // Step 6: Programmes
  addProgramme: (prog: Omit<ProgrammeRecord, 'id'>) => void
  updateProgrammeMilestone: (programmeId: string, milestoneId: string, completionPct: number) => void
  addProgrammeIssue: (programmeId: string, issue: Omit<ProgrammeRecord['issues'][number], 'id' | 'reportedAt'>) => void
  resolveProgrammeIssue: (programmeId: string, issueId: string) => void

  // Step 7: Operations
  addTrainingBatch: (batch: Omit<TeacherTrainingBatch, 'id'>) => void
  incrementTrainingCompletion: (id: string) => void
  addDevice: (device: Omit<DeviceRecord, 'id'>) => void
  updateDeviceStatus: (id: string, status: DeviceRecord['status']) => void
  submitReadinessAssessment: (rec: Omit<ReadinessAssessmentRecord, 'id' | 'assessedDate' | 'totalScore' | 'resultStatus'>) => void
  addFieldVisit: (visit: Omit<FieldVisitRecord, 'id'>) => void
  addGrievance: (g: Omit<GrievanceRecord, 'id' | 'ticketNo' | 'submittedAt'>) => void
  advanceGrievanceStatus: (id: string, status: GrievanceRecord['status'], resolutionNote?: string) => void
  addHelpdeskTicket: (t: Omit<HelpdeskTicketRecord, 'id' | 'ticketNo' | 'createdAt'>) => void
  resolveHelpdeskTicket: (id: string, reply: string) => void
  publishCircular: (c: Omit<CircularRecord, 'id' | 'publishedDate' | 'acknowledgmentPct'>) => void
  actOnApproval: (id: string, decision: 'Approved' | 'Revision Requested' | 'Rejected', note: string) => void
  resolveDqIssue: (id: string) => void
  commitBulkImport: (job: Omit<BulkImportJobRecord, 'id' | 'jobCode' | 'timestamp'>, importedSchools?: Omit<SchoolRecord, 'id' | 'lastVerifiedAt'>[]) => void
}

const nowStamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')
const todayDate = () => new Date().toISOString().slice(0, 10)

const initialRoleScopes: Record<string, RoleScopeConfig> = Object.fromEntries(
  ROLES.map((r) => [r.id, r.defaultScope]),
)

export const useGovStore = create<GovState>((set, get) => ({
  hierarchyLevels: INITIAL_HIERARCHY_LEVELS,
  hierarchyNodes: INITIAL_HIERARCHY_NODES,
  masters: INITIAL_MASTERS,
  roleScopes: initialRoleScopes,
  schools: INITIAL_SCHOOLS,
  programmes: INITIAL_PROGRAMMES,
  trainings: INITIAL_TRAININGS,
  devices: INITIAL_DEVICES,
  readinessAssessments: INITIAL_READINESS,
  fieldVisits: INITIAL_VISITS,
  grievances: INITIAL_GRIEVANCES,
  tickets: INITIAL_TICKETS,
  circulars: INITIAL_CIRCULARS,
  approvals: INITIAL_APPROVALS,
  dqIssues: INITIAL_DQ_ISSUES,
  importJobs: INITIAL_IMPORT_JOBS,
  auditTrail: INITIAL_AUDIT_TRAIL,

  logAudit: (entry) =>
    set((s) => ({
      auditTrail: [
        {
          id: `at-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowStamp(),
          ...entry,
        },
        ...s.auditTrail,
      ],
    })),

  toggleHierarchyLevelEnabled: (id) =>
    set((s) => {
      const target = s.hierarchyLevels.find((l) => l.id === id)
      if (!target || target.required) return s
      const updated = s.hierarchyLevels.map((l) => (l.id === id ? { ...l, enabled: !l.enabled } : l))
      return {
        hierarchyLevels: updated,
        auditTrail: [
          {
            id: `at-${Date.now()}`,
            timestamp: nowStamp(),
            actor: 'State Admin',
            roleLabel: 'Role Configuration',
            module: 'Admin Hierarchy',
            action: target.enabled ? 'Disabled Optional Level' : 'Enabled Optional Level',
            targetEntity: target.label,
            summary: `${target.label} level toggled ${target.enabled ? 'off' : 'on'} in hierarchy config.`,
            scopeLabel: 'Statewide',
          },
          ...s.auditTrail,
        ],
      }
    }),

  updateHierarchyLevelAlias: (id, localAlias) =>
    set((s) => ({
      hierarchyLevels: s.hierarchyLevels.map((l) => (l.id === id ? { ...l, localAlias } : l)),
    })),

  upsertHierarchyNode: (node) =>
    set((s) => {
      const existing = node.id ? s.hierarchyNodes.find((n) => n.id === node.id) : undefined
      const saved: HierarchyNode = existing
        ? { ...existing, ...node, updatedAt: todayDate() }
        : {
            ...node,
            id: `${node.level}-${Date.now()}`,
            updatedAt: todayDate(),
          }
      const hierarchyNodes = existing
        ? s.hierarchyNodes.map((n) => (n.id === saved.id ? saved : n))
        : [...s.hierarchyNodes, saved]
      return {
        hierarchyNodes,
        auditTrail: [
          {
            id: `at-${Date.now()}`,
            timestamp: nowStamp(),
            actor: 'Workspace Admin',
            roleLabel: 'Hierarchy Admin',
            module: 'Admin Hierarchy',
            action: existing ? 'Updated Unit' : 'Created Unit',
            targetEntity: `${saved.name} (${saved.code})`,
            summary: `${existing ? 'Updated' : 'Added'} ${saved.level} unit under hierarchy.`,
            scopeLabel: saved.name,
          },
          ...s.auditTrail,
        ],
      }
    }),

  toggleHierarchyNodeStatus: (id) => {
    const state = get()
    const node = state.hierarchyNodes.find((n) => n.id === id)
    if (!node) return { ok: false, message: 'Hierarchy node not found.' }
    if (node.status === 'Active') {
      const activeChildren = state.hierarchyNodes.filter((n) => n.parentId === id && n.status === 'Active')
      if (activeChildren.length > 0) {
        return {
          ok: false,
          message: `Cannot deactivate "${node.name}" while ${activeChildren.length} active child unit(s) depend on it.`,
        }
      }
    }
    const nextStatus: ActiveStatus = node.status === 'Active' ? 'Inactive' : 'Active'
    set((s) => ({
      hierarchyNodes: s.hierarchyNodes.map((n) =>
        n.id === id ? { ...n, status: nextStatus, updatedAt: todayDate() } : n,
      ),
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor: 'Workspace Admin',
          roleLabel: 'Hierarchy Admin',
          module: 'Admin Hierarchy',
          action: `Marked ${nextStatus}`,
          targetEntity: node.name,
          summary: `Changed hierarchy unit status to ${nextStatus}.`,
          scopeLabel: node.name,
        },
        ...s.auditTrail,
      ],
    }))
    return { ok: true, message: `${node.name} marked ${nextStatus}.` }
  },

  bulkAddHierarchyNodes: (nodes) =>
    set((s) => ({
      hierarchyNodes: [
        ...s.hierarchyNodes,
        ...nodes.map((n, idx) => ({
          ...n,
          id: `${n.level}-imp-${Date.now()}-${idx}`,
          updatedAt: todayDate(),
        })),
      ],
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor: 'MIS Officer',
          roleLabel: 'MIS Officer',
          module: 'Admin Hierarchy',
          action: 'Bulk Imported Units',
          targetEntity: `${nodes.length} hierarchy records`,
          summary: `Committed ${nodes.length} hierarchy units via bulk import preview.`,
          scopeLabel: 'Statewide',
        },
        ...s.auditTrail,
      ],
    })),

  getMasterDependencies: (item) => {
    const s = get()
    const deps: string[] = []
    if (item.category === 'institutional') {
      s.schools.forEach((sch) => {
        if (sch.category === item.name || sch.schoolType === item.name || sch.mediums.includes(item.name)) {
          deps.push(`School: ${sch.name} (${sch.udiseCode})`)
        }
      })
    }
    if (item.category === 'programme') {
      s.programmes.forEach((prg) => {
        if (prg.category === item.name) {
          deps.push(`Programme: ${prg.name}`)
        }
      })
    }
    s.masters.forEach((m) => {
      if (m.parentId === item.id && m.status === 'Active') {
        deps.push(`Child Master: ${m.name} (${m.code})`)
      }
    })
    return deps
  },

  upsertMaster: (item, actor) =>
    set((s) => {
      const existing = item.id ? s.masters.find((m) => m.id === item.id) : undefined
      const saved: MasterItem = existing
        ? {
            ...existing,
            ...item,
            history: [
              {
                id: `mh-${Date.now()}`,
                timestamp: todayDate(),
                actor,
                action: 'Updated',
                summary: `Updated master fields for ${item.name}.`,
              },
              ...existing.history,
            ],
          }
        : {
            ...item,
            id: `m-${item.category}-${Date.now()}`,
            history: [
              {
                id: `mh-${Date.now()}`,
                timestamp: todayDate(),
                actor,
                action: 'Created',
                summary: `Created ${item.subType} master (${item.code}).`,
              },
            ],
          }
      return {
        masters: existing ? s.masters.map((m) => (m.id === saved.id ? saved : m)) : [saved, ...s.masters],
        auditTrail: [
          {
            id: `at-${Date.now()}`,
            timestamp: nowStamp(),
            actor,
            roleLabel: 'Master Admin',
            module: 'Master Management',
            action: existing ? 'Updated Master' : 'Created Master',
            targetEntity: `${saved.code} · ${saved.name}`,
            summary: `${existing ? 'Edited' : 'Created'} ${saved.category} master record.`,
            scopeLabel: 'Statewide Masters',
          },
          ...s.auditTrail,
        ],
      }
    }),

  toggleMasterStatus: (id, actor) => {
    const s = get()
    const item = s.masters.find((m) => m.id === id)
    if (!item) return { ok: false, dependencies: [] }
    if (item.status === 'Active') {
      const deps = s.getMasterDependencies(item)
      if (deps.length > 0) {
        return { ok: false, dependencies: deps }
      }
    }
    const nextStatus: ActiveStatus = item.status === 'Active' ? 'Inactive' : 'Active'
    set((curr) => ({
      masters: curr.masters.map((m) =>
        m.id === id
          ? {
              ...m,
              status: nextStatus,
              history: [
                {
                  id: `mh-${Date.now()}`,
                  timestamp: todayDate(),
                  actor,
                  action: 'Status Changed',
                  summary: `Status changed to ${nextStatus}.`,
                },
                ...m.history,
              ],
            }
          : m,
      ),
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor,
          roleLabel: 'Master Admin',
          module: 'Master Management',
          action: `Master ${nextStatus}`,
          targetEntity: `${item.code} · ${item.name}`,
          summary: `Toggled master status to ${nextStatus}.`,
          scopeLabel: 'Statewide Masters',
        },
        ...curr.auditTrail,
      ],
    }))
    return { ok: true, dependencies: [] }
  },

  updateRoleScope: (roleId, scope) =>
    set((s) => ({
      roleScopes: { ...s.roleScopes, [roleId]: scope },
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor: 'State Nodal Officer',
          roleLabel: 'Role Governance',
          module: 'Role Management',
          action: 'Updated Access Scope',
          targetEntity: roleId,
          summary: `Updated geographic (${scope.geographicLevel}), institutional & module permission matrix.`,
          scopeLabel: 'Role Configuration',
        },
        ...s.auditTrail,
      ],
    })),

  upsertSchool: (school) =>
    set((s) => {
      const existing = school.id ? s.schools.find((sc) => sc.id === school.id) : undefined
      const saved: SchoolRecord = existing
        ? { ...existing, ...school, lastVerifiedAt: todayDate() }
        : {
            ...school,
            id: `sch-${Date.now()}`,
            lastVerifiedAt: todayDate(),
          }
      return {
        schools: existing ? s.schools.map((sc) => (sc.id === saved.id ? saved : sc)) : [saved, ...s.schools],
        auditTrail: [
          {
            id: `at-${Date.now()}`,
            timestamp: nowStamp(),
            actor: 'MIS Officer',
            roleLabel: 'School Registry',
            module: 'School Registry',
            action: existing ? 'Updated School' : 'Registered School',
            targetEntity: `${saved.name} (${saved.udiseCode})`,
            summary: `${existing ? 'Updated' : 'Added'} school record in registry.`,
            scopeLabel: saved.udiseCode,
          },
          ...s.auditTrail,
        ],
      }
    }),

  addProgramme: (prog) =>
    set((s) => {
      const created: ProgrammeRecord = { ...prog, id: `prg-${Date.now()}` }
      return {
        programmes: [created, ...s.programmes],
        auditTrail: [
          {
            id: `at-${Date.now()}`,
            timestamp: nowStamp(),
            actor: prog.ownerRole,
            roleLabel: prog.ownerRole,
            module: 'Programmes',
            action: 'Created Programme',
            targetEntity: `${created.code} · ${created.name}`,
            summary: `Configured programme across ${created.schoolIds.length} schools.`,
            scopeLabel: `${created.districtIds.length} Districts`,
          },
          ...s.auditTrail,
        ],
      }
    }),

  updateProgrammeMilestone: (programmeId, milestoneId, completionPct) =>
    set((s) => ({
      programmes: s.programmes.map((p) => {
        if (p.id !== programmeId) return p
        const milestones = p.milestones.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                completionPct,
                status: (completionPct >= 100 ? 'Completed' : completionPct > 0 ? 'In Progress' : 'Pending') as
                  | 'Completed'
                  | 'In Progress'
                  | 'Pending',
              }
            : m,
        )
        const implementationPct = Math.round(
          milestones.reduce((acc, m) => acc + m.completionPct, 0) / Math.max(milestones.length, 1),
        )
        return { ...p, milestones, implementationPct }
      }),
    })),

  addProgrammeIssue: (programmeId, issue) =>
    set((s) => ({
      programmes: s.programmes.map((p) =>
        p.id === programmeId
          ? {
              ...p,
              issues: [
                { ...issue, id: `iss-${Date.now()}`, reportedAt: todayDate() },
                ...p.issues,
              ],
            }
          : p,
      ),
    })),

  resolveProgrammeIssue: (programmeId, issueId) =>
    set((s) => ({
      programmes: s.programmes.map((p) =>
        p.id === programmeId
          ? {
              ...p,
              issues: p.issues.map((iss) => (iss.id === issueId ? { ...iss, status: 'Resolved' } : iss)),
            }
          : p,
      ),
    })),

  addTrainingBatch: (batch) =>
    set((s) => ({
      trainings: [{ ...batch, id: `trn-${Date.now()}` }, ...s.trainings],
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor: batch.trainerName,
          roleLabel: 'Teacher Trainer',
          module: 'Teacher Training',
          action: 'Scheduled Batch',
          targetEntity: `${batch.code} · ${batch.title}`,
          summary: `Created training batch for ${batch.enrolledCount} teachers.`,
          scopeLabel: batch.districtName,
        },
        ...s.auditTrail,
      ],
    })),

  incrementTrainingCompletion: (id) =>
    set((s) => ({
      trainings: s.trainings.map((t) => {
        if (t.id !== id) return t
        const completedCount = Math.min(t.enrolledCount, t.completedCount + 3)
        return {
          ...t,
          completedCount,
          status: completedCount >= t.enrolledCount ? 'Completed' : 'In Progress',
        }
      }),
    })),

  addDevice: (device) =>
    set((s) => ({
      devices: [{ ...device, id: `dev-${Date.now()}` }, ...s.devices],
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor: 'MIS / Block Officer',
          roleLabel: 'Device Ops',
          module: 'Device Management',
          action: 'Registered Device',
          targetEntity: `${device.assetTag} (${device.deviceType})`,
          summary: `Allocated device to ${device.schoolName}.`,
          scopeLabel: device.schoolName,
        },
        ...s.auditTrail,
      ],
    })),

  updateDeviceStatus: (id, status) =>
    set((s) => ({
      devices: s.devices.map((d) => (d.id === id ? { ...d, status, lastSync: nowStamp() } : d)),
    })),

  submitReadinessAssessment: (rec) =>
    set((s) => {
      const vals = Object.values(rec.pillars)
      const totalScore = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
      const resultStatus =
        totalScore >= 80 ? 'Ready' : totalScore >= 65 ? 'Partially Ready' : 'Needs Attention'
      const created: ReadinessAssessmentRecord = {
        ...rec,
        id: `rd-${Date.now()}`,
        assessedDate: todayDate(),
        totalScore,
        resultStatus,
      }
      return {
        readinessAssessments: [created, ...s.readinessAssessments],
        schools: s.schools.map((sch) =>
          sch.id === rec.schoolId
            ? { ...sch, readinessScore: totalScore, readinessStatus: resultStatus, lastVerifiedAt: todayDate() }
            : sch,
        ),
        auditTrail: [
          {
            id: `at-${Date.now()}`,
            timestamp: nowStamp(),
            actor: rec.assessorName,
            roleLabel: 'Readiness Assessor',
            module: 'School Readiness',
            action: 'Submitted Readiness Check',
            targetEntity: rec.schoolName,
            summary: `Calculated score ${totalScore}% (${resultStatus}).`,
            scopeLabel: rec.schoolName,
          },
          ...s.auditTrail,
        ],
      }
    }),

  addFieldVisit: (visit) =>
    set((s) => ({
      fieldVisits: [{ ...visit, id: `vis-${Date.now()}` }, ...s.fieldVisits],
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor: visit.officerName,
          roleLabel: visit.roleLabel,
          module: 'Field Monitoring',
          action: 'Logged Field Visit',
          targetEntity: `${visit.visitCode} · ${visit.schoolName}`,
          summary: visit.purpose,
          scopeLabel: visit.clusterName,
        },
        ...s.auditTrail,
      ],
    })),

  addGrievance: (g) =>
    set((s) => ({
      grievances: [
        {
          ...g,
          id: `grv-${Date.now()}`,
          ticketNo: `GRV-2026-${Math.floor(420 + Math.random() * 500)}`,
          submittedAt: todayDate(),
        },
        ...s.grievances,
      ],
    })),

  advanceGrievanceStatus: (id, status, resolutionNote) =>
    set((s) => ({
      grievances: s.grievances.map((g) =>
        g.id === id ? { ...g, status, resolutionNote: resolutionNote ?? g.resolutionNote } : g,
      ),
    })),

  addHelpdeskTicket: (t) =>
    set((s) => ({
      tickets: [
        {
          ...t,
          id: `tkt-${Date.now()}`,
          ticketNo: `HD-${Math.floor(9050 + Math.random() * 900)}`,
          createdAt: todayDate(),
        },
        ...s.tickets,
      ],
    })),

  resolveHelpdeskTicket: (id, reply) =>
    set((s) => ({
      tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: 'Resolved', lastReply: reply } : t)),
    })),

  publishCircular: (c) =>
    set((s) => ({
      circulars: [
        {
          ...c,
          id: `cir-${Date.now()}`,
          publishedDate: todayDate(),
          acknowledgmentPct: c.status === 'Published' ? 12 : 0,
        },
        ...s.circulars,
      ],
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor: c.issuedBy,
          roleLabel: c.issuedBy,
          module: 'Circular Management',
          action: 'Published Circular',
          targetEntity: `${c.circularNo} · ${c.title}`,
          summary: `Issued circular to ${c.targetScope}.`,
          scopeLabel: c.targetScope,
        },
        ...s.auditTrail,
      ],
    })),

  actOnApproval: (id, decision, note) =>
    set((s) => {
      const target = s.approvals.find((a) => a.id === id)
      return {
        approvals: s.approvals.map((a) => (a.id === id ? { ...a, status: decision, reviewerNote: note } : a)),
        auditTrail: target
          ? [
              {
                id: `at-${Date.now()}`,
                timestamp: nowStamp(),
                actor: 'Approving Authority',
                roleLabel: 'Nodal / Auditor',
                module: 'Approval Workflows',
                action: decision,
                targetEntity: `${target.requestCode} · ${target.title}`,
                summary: note || `Marked ${decision}.`,
                scopeLabel: target.scopeLabel,
              },
              ...s.auditTrail,
            ]
          : s.auditTrail,
      }
    }),

  resolveDqIssue: (id) =>
    set((s) => ({
      dqIssues: s.dqIssues.map((d) => (d.id === id ? { ...d, status: 'Resolved' } : d)),
    })),

  commitBulkImport: (job, importedSchools) =>
    set((s) => ({
      importJobs: [
        {
          ...job,
          id: `imp-${Date.now()}`,
          jobCode: `IMP-2026-${Math.floor(100 + Math.random() * 800)}`,
          timestamp: nowStamp(),
        },
        ...s.importJobs,
      ],
      schools: importedSchools
        ? [
            ...importedSchools.map((sc, idx) => ({
              ...sc,
              id: `sch-imp-${Date.now()}-${idx}`,
              lastVerifiedAt: todayDate(),
            })),
            ...s.schools,
          ]
        : s.schools,
      auditTrail: [
        {
          id: `at-${Date.now()}`,
          timestamp: nowStamp(),
          actor: job.uploadedBy,
          roleLabel: job.uploadedBy,
          module: 'Bulk Data Import',
          action: `Committed ${job.entity}`,
          targetEntity: job.fileName,
          summary: `Imported ${job.validRows}/${job.totalRows} validated rows.`,
          scopeLabel: 'Statewide MIS',
        },
        ...s.auditTrail,
      ],
    })),
}))
