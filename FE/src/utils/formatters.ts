const SOCIAL_CATEGORY_LABELS: Record<string, string> = {
  GENERAL: 'General',
  OBC_SEBC: 'OBC / SEBC',
  SC: 'SC',
  ST: 'ST',
}

const MEDIUM_LABELS: Record<string, string> = {
  or: 'Odia',
  en: 'English',
  hi: 'Hindi',
  odia: 'Odia',
  english: 'English',
  hindi: 'Hindi',
}

const COURSE_LABELS: Record<string, string> = {
  SECONDARY_X: 'Secondary (Class X)',
  PREPARATORY: 'Preparatory',
}

const MANAGEMENT_LABELS: Record<string, string> = {
  STATE_GOVT: 'State Government',
  SSD_TRIBAL: 'Tribal Welfare (SSD)',
  GOVT_AIDED: 'Government Aided',
  PRIVATE_UNAIDED: 'Private Recognised',
}

const INFRA_LABELS: Record<string, string> = {
  BROADBAND_FIBER: 'Broadband / Fiber',
  MOBILE_4G_5G: '4G / 5G Mobile',
  INTERMITTENT: 'Intermittent',
  NONE: 'No Internet',
  SOLAR_INVERTER: 'Solar + Inverter',
  GENERATOR_INVERTER: 'Generator / Inverter',
  GRID_ONLY: 'Grid Supply Only',
}

const DOC_TYPE_LABELS: Record<string, string> = {
  AADHAAR: 'Aadhaar',
  PAN: 'PAN Card',
  VOTER_ID: 'Voter ID',
  DRIVING_LICENSE: 'Driving License',
  APAAR: 'APAAR ID',
  UDISE_PEN: 'UDISE PEN',
  STATE_REGISTRY: 'State Registry ID',
  LAST_SCHOOL_TC: 'Last School TC',
  MLC_UNDERTAKING: 'MLC Undertaking',
  PARENT_REQUEST: 'Parent Request',
  CASTE_CERTIFICATE: 'Caste Certificate',
  STUDENT_SIGNATURE: 'Student Signature',
}

function titleFallback(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function formatSocialCategory(val?: string | null): string {
  if (!val) return '—'
  return SOCIAL_CATEGORY_LABELS[val.toUpperCase()] ?? titleFallback(val)
}

export function formatMedium(val?: string | null): string {
  if (!val) return '—'
  return MEDIUM_LABELS[val.toLowerCase()] ?? titleFallback(val)
}

export function formatCourseLevel(val?: string | null): string {
  if (!val) return 'Secondary (Class X)'
  return COURSE_LABELS[val.toUpperCase()] ?? titleFallback(val)
}

export function formatManagementType(val?: string | null): string {
  if (!val) return '—'
  return MANAGEMENT_LABELS[val.toUpperCase()] ?? titleFallback(val)
}

export function formatInfraValue(val?: string | null): string {
  if (!val) return '—'
  return INFRA_LABELS[val.toUpperCase()] ?? titleFallback(val)
}

export function formatDocType(val?: string | null): string {
  if (!val) return 'Document'
  return DOC_TYPE_LABELS[val.toUpperCase()] ?? titleFallback(val)
}

const ROLE_CODE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Administrator',
  SIOS_STATE: 'State Department Officer',
  DISTRICT_ADMIN: 'District Administrator',
  BLOCK_ADMIN: 'Block Administrator',
  SIOS_CENTRE: 'SIOS Centre Administrator',
  SIOS_TEACHER: 'Teacher',
  SIOS_LEARNER: 'Student',
  CONTENT_CREATOR: 'Content Administrator',
  ACADEMIC_REVIEWER: 'Content Reviewer',
  ASSESSMENT_ADMIN: 'Assessment Administrator',
  HELPDESK_ASSOC: 'Helpdesk Executive',
  TECH_SUPPORT_ADMIN: 'Technical Support Admin',
  SYSTEM_AUDITOR: 'System Auditor',
  SYSTEM: 'System',
}

const FIELD_NAME_LABELS: Record<string, string> = {
  centreCode: 'Centre Code',
  udiseCode: 'UDISE+ Code',
  bseCode: 'BSE Code',
  usid: 'USID',
  studentCode: 'Student Code',
  schoolId: 'Study Centre ID',
  remark: 'Remark',
  status: 'Status',
  name: 'Name',
  code: 'Code',
  subType: 'Sub-Type',
  isDraft: 'Saved as Draft',
  email: 'Email',
  roleId: 'Role',
  roles: 'Roles',
}

export function formatRoleCode(val?: string | null): string {
  if (!val) return 'User'
  return ROLE_CODE_LABELS[val.toUpperCase()] ?? titleFallback(val)
}

export function formatFieldName(key: string): string {
  if (FIELD_NAME_LABELS[key]) return FIELD_NAME_LABELS[key]
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}
