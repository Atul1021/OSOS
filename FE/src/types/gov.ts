import type { LucideIcon } from 'lucide-react'

export type LanguageCode = 'en' | 'hi' | 'or'
export type ActiveStatus = 'Active' | 'Inactive'

export type HierarchyLevelId =
  | 'state'
  | 'district'
  | 'block'
  | 'cluster'
  | 'school'
  | 'grade'
  | 'section'

export interface HierarchyLevelConfig {
  id: HierarchyLevelId
  label: string
  localAlias: string
  order: number
  required: boolean
  enabled: boolean
  codePrefix: string
}

export interface HierarchyNode {
  id: string
  code: string
  name: string
  level: HierarchyLevelId
  parentId: string | null
  status: ActiveStatus
  nodalOfficer: string
  schoolsCount: number
  studentsCount: number
  teachersCount: number
  readinessPct: number
  updatedAt: string
  notes?: string
}

export type MasterCategoryKey =
  | 'geographic'
  | 'institutional'
  | 'academic'
  | 'competency'
  | 'assessment'
  | 'programme'
  | 'designation'
  | 'permission'
  | 'notification'

export interface MasterActivityLog {
  id: string
  timestamp: string
  actor: string
  action: 'Created' | 'Updated' | 'Status Changed' | 'Imported'
  summary: string
}

export interface MasterItem {
  id: string
  category: MasterCategoryKey
  subType: string
  code: string
  name: string
  description: string
  status: ActiveStatus
  parentId?: string | null
  parentLabel?: string
  metadata?: Record<string, string | number | boolean>
  history: MasterActivityLog[]
}

export type ModulePermissionKey =
  | 'dashboard'
  | 'hierarchy'
  | 'masters'
  | 'roles'
  | 'schools'
  | 'programmes'
  | 'operations'
  | 'reports'
  | 'audit'

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'export'

export interface RoleScopeConfig {
  geographicLevel: HierarchyLevelId
  assignedUnitIds: string[]
  institutionalScope: string[]
  academicGrades: string[]
  academicSubjects: string[]
  modulePermissions: Record<ModulePermissionKey, Record<PermissionAction, boolean>>
}

export interface RoleDefinition {
  id: string
  label: string
  category: 'core' | 'government' | 'specialized'
  base: string
  icon: LucideIcon
  description: string
  groups: { label: string; links: string[] }[]
  defaultScope: RoleScopeConfig
}

export type SchoolReadinessStatus = 'Ready' | 'Partially Ready' | 'Needs Attention'

export interface SchoolRecord {
  id: string
  udiseCode: string
  name: string
  category: string // from Master: institutional
  schoolType: string // from Master: institutional
  stateId: string
  districtId: string
  blockId: string
  clusterId: string
  mediums: string[] // from Master: institutional
  supportedGrades: string[] // from Master: academic
  principalName: string
  principalPhone: string
  principalEmail: string
  studentStrength: number
  teacherStrength: number
  classrooms: number
  hasLibrary: boolean
  hasDrinkingWater: boolean
  hasSeparateToilets: boolean
  electricityAvailable: 'Reliable Grid' | 'Intermittent' | 'Solar Backup' | 'None'
  internetAvailable: 'Broadband Fiber' | '4G Dongle' | 'Intermittent' | 'None'
  devicesTotal: number
  devicesWorking: number
  programmeIds: string[]
  readinessStatus: SchoolReadinessStatus
  readinessScore: number
  baselineCoveragePct: number
  foundationalMasteryPct: number
  gradeMasteryPct: number
  studentParticipationPct: number
  teacherEngagementPct: number
  retentionVerificationPct: number
  lastVerifiedAt: string
}

export interface ProgrammeMilestone {
  id: string
  title: string
  targetDate: string
  completionPct: number
  status: 'Completed' | 'In Progress' | 'Pending'
}

export interface ProgrammeIssue {
  id: string
  title: string
  severity: 'High' | 'Medium' | 'Low'
  locationLabel: string
  status: 'Open' | 'Mitigating' | 'Resolved'
  owner: string
  reportedAt: string
}

export interface ProgrammeIntervention {
  id: string
  title: string
  targetCompetency: string
  schoolsCount: number
  learnersTargeted: number
  effectivenessPct: number
  status: 'Active' | 'Completed' | 'Planned'
}

export interface ProgrammeRecord {
  id: string
  code: string
  name: string
  category: string
  academicSession: string
  status: 'Active' | 'Planned' | 'Under Review' | 'Paused'
  ownerRole: string
  districtIds: string[]
  blockIds: string[]
  schoolIds: string[]
  targetGroups: string[]
  academicObjectives: string[]
  implementationPct: number
  readinessPct: number
  milestones: ProgrammeMilestone[]
  issues: ProgrammeIssue[]
  interventions: ProgrammeIntervention[]
}

export interface TeacherTrainingBatch {
  id: string
  code: string
  title: string
  competencyFocus: string
  districtName: string
  trainerName: string
  mode: 'In-Person DIET' | 'Blended' | 'Online Live'
  startDate: string
  enrolledCount: number
  completedCount: number
  status: 'Scheduled' | 'In Progress' | 'Completed'
}

export interface DeviceRecord {
  id: string
  assetTag: string
  deviceType: 'Student Tablet' | 'Smart Classroom Kit' | 'Desktop Lab PC' | 'Teacher Laptop'
  schoolId: string
  schoolName: string
  status: 'Functional' | 'Needs Repair' | 'Offline' | 'In Transit'
  lastSync: string
  assignedCohort: string
}

export interface ReadinessAssessmentRecord {
  id: string
  schoolId: string
  schoolName: string
  assessorName: string
  assessedDate: string
  pillars: {
    power: number
    connectivity: number
    devices: number
    teacherOrientation: number
    classroomSpace: number
    baselinePrep: number
  }
  totalScore: number
  resultStatus: SchoolReadinessStatus
  approvalStatus: 'Approved' | 'Pending Review' | 'Revision Requested'
  remarks: string
}

export interface FieldVisitRecord {
  id: string
  visitCode: string
  officerName: string
  roleLabel: string
  schoolId: string
  schoolName: string
  clusterName: string
  visitDate: string
  purpose: string
  observationSummary: string
  actionRequired: string
  status: 'Completed' | 'Follow-up Open' | 'Scheduled'
}

export interface GrievanceRecord {
  id: string
  ticketNo: string
  category: string
  subject: string
  schoolName: string
  districtName: string
  priority: 'High' | 'Medium' | 'Low'
  assignedOfficer: string
  status: 'Open' | 'Investigating' | 'Resolved'
  submittedAt: string
  slaDue: string
  resolutionNote?: string
}

export interface HelpdeskTicketRecord {
  id: string
  ticketNo: string
  module: string
  issueTitle: string
  requesterRole: string
  schoolOrUnit: string
  priority: 'Urgent' | 'Normal' | 'Low'
  status: 'Open' | 'In Progress' | 'Resolved'
  createdAt: string
  lastReply: string
}

export interface CircularRecord {
  id: string
  circularNo: string
  title: string
  category: string
  issuedBy: string
  targetScope: string
  publishedDate: string
  acknowledgmentPct: number
  status: 'Published' | 'Draft' | 'Archived'
  summary: string
}

export interface ApprovalWorkflowRecord {
  id: string
  requestCode: string
  entityType: 'School Readiness' | 'Programme Enrollment' | 'Master Change' | 'Bulk Import' | 'Device Allocation'
  title: string
  submittedBy: string
  submittedRole: string
  scopeLabel: string
  submittedAt: string
  status: 'Pending' | 'Approved' | 'Revision Requested' | 'Rejected'
  reviewerNote?: string
}

export interface DataQualityIssueRecord {
  id: string
  ruleCode: string
  severity: 'Critical' | 'Warning'
  entityType: 'School Registry' | 'Hierarchy' | 'Device Inventory' | 'Baseline Coverage'
  entityId: string
  entityName: string
  description: string
  status: 'Open' | 'Resolved'
  detectedAt: string
}

export interface BulkImportJobRecord {
  id: string
  jobCode: string
  entity: 'Hierarchy Units' | 'Schools' | 'Master Items' | 'Devices'
  fileName: string
  totalRows: number
  validRows: number
  errorRows: number
  status: 'Committed' | 'Validated' | 'Partial'
  uploadedBy: string
  timestamp: string
}

export interface AuditEntry {
  id: string
  timestamp: string
  actor: string
  roleLabel: string
  module: string
  action: string
  targetEntity: string
  summary: string
  scopeLabel: string
}

/* Future Node.js / Express.js / Prisma ORM / PostgreSQL Service Contracts */
export interface ApiResponse<T> {
  success: boolean
  data: T
  meta: {
    source: 'mock-adapter' | 'prisma-postgres'
    timestamp: string
    simulated: boolean
  }
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface PrismaReadyGovService {
  getHierarchyNodes(level?: HierarchyLevelId): Promise<ApiResponse<HierarchyNode[]>>
  getSchools(filters?: { districtId?: string; blockId?: string; readiness?: string }): Promise<ApiResponse<PaginatedResult<SchoolRecord>>>
  getMasters(category?: MasterCategoryKey): Promise<ApiResponse<MasterItem[]>>
  getProgrammes(): Promise<ApiResponse<ProgrammeRecord[]>>
  getAuditTrail(module?: string): Promise<ApiResponse<AuditEntry[]>>
}
