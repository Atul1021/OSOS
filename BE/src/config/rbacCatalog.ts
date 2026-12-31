import { PermissionAction } from '@prisma/client'

export interface RfPRoleDefinition {
  id: string
  code: string
  name: string
  category: 'CORE' | 'CENTRE' | 'GOVERNMENT' | 'ACADEMIC' | 'SUPPORT' | 'AUDIT' | 'PLATFORM'
  description: string
  permissions: string[]
}

export interface PermissionDefinition {
  module: string
  screen: string
  action: PermissionAction
  code: string
  description: string
}

/**
 * Canonical module + screen + action permissions aligned to SIOS-002 & SIOS Odisha RfP.
 */
export const RFP_PERMISSIONS: PermissionDefinition[] = [
  // User Management
  { module: 'users', screen: 'user-management', action: 'VIEW', code: 'users:view', description: 'View user directory and multi-role assignments' },
  { module: 'users', screen: 'user-management', action: 'CREATE', code: 'users:create', description: 'Create new user accounts' },
  { module: 'users', screen: 'user-management', action: 'EDIT', code: 'users:edit', description: 'Edit user profiles, lock/unlock accounts, force password reset' },
  { module: 'users', screen: 'user-management', action: 'DELETE', code: 'users:delete', description: 'Suspend or deactivate user accounts' },
  { module: 'users', screen: 'user-management', action: 'EXPORT', code: 'users:export', description: 'Export user directory' },

  // Role & Permission Management
  { module: 'roles', screen: 'role-management', action: 'VIEW', code: 'roles:view', description: 'View roles, permissions, access scopes & audit history' },
  { module: 'roles', screen: 'role-management', action: 'CREATE', code: 'roles:create', description: 'Create custom roles and permissions' },
  { module: 'roles', screen: 'role-management', action: 'EDIT', code: 'roles:edit', description: 'Update role metadata & permission matrix' },
  { module: 'roles', screen: 'role-management', action: 'DELETE', code: 'roles:delete', description: 'Archive custom roles or revoke user role assignments' },
  { module: 'roles', screen: 'role-management', action: 'EXPORT', code: 'roles:export', description: 'Export RBAC matrix & permission audit history' },
  { module: 'roles', screen: 'role-management', action: 'MANAGE', code: 'roles:manage', description: 'Full management of roles, permissions & user role assignments' },

  // Enrolment, USID & BSE Mapping
  { module: 'enrolment', screen: 'enrolment-usid', action: 'VIEW', code: 'enrolment:view', description: 'View student enrolment & USID records' },
  { module: 'enrolment', screen: 'enrolment-usid', action: 'CREATE', code: 'enrolment:create', description: 'Submit student enrolment & documents' },
  { module: 'enrolment', screen: 'enrolment-usid', action: 'APPROVE', code: 'enrolment:approve', description: 'Verify documents & issue USID' },
  { module: 'enrolment', screen: 'enrolment-usid', action: 'REJECT', code: 'enrolment:reject', description: 'Reject or request revision on enrolment documents' },
  { module: 'enrolment', screen: 'bse-mapping', action: 'MANAGE', code: 'enrolment:manage', description: 'Bulk onboarding & legacy BSE roll mapping' },

  // BSE Roll Number Mapping (Administration)
  { module: 'bse_mapping', screen: 'bse-mapping', action: 'VIEW', code: 'bse_mapping:view', description: 'View BSE Roll Number Mapping screen & mapping history' },
  { module: 'bse_mapping', screen: 'bse-mapping', action: 'CREATE', code: 'bse_mapping:create', description: 'Enter and save new BSE Roll Numbers against USIDs' },
  { module: 'bse_mapping', screen: 'bse-mapping', action: 'EDIT', code: 'bse_mapping:edit', description: 'Update existing BSE Roll Numbers against USIDs' },
  { module: 'bse_mapping', screen: 'bse-mapping', action: 'EXPORT', code: 'bse_mapping:export', description: 'Export BSE Roll Number mappings and activity logs' },

  // Centres & Schools
  { module: 'schools', screen: 'school-registry', action: 'VIEW', code: 'schools:view', description: 'View SIOS centres & school registry' },
  { module: 'schools', screen: 'school-registry', action: 'CREATE', code: 'schools:create', description: 'Register or bulk import SIOS centres' },
  { module: 'schools', screen: 'school-registry', action: 'EDIT', code: 'schools:edit', description: 'Update SIOS centre details & readiness' },
  { module: 'schools', screen: 'school-registry', action: 'MANAGE', code: 'schools:manage', description: 'Full management of SIOS centres' },

  // E-Content & 4-Stage Approval
  { module: 'content', screen: 'content-library', action: 'VIEW', code: 'content:view', description: 'View Grade 10 e-content & offline packs' },
  { module: 'content', screen: 'content-library', action: 'CREATE', code: 'content:create', description: 'Author & upload e-content drafts' },
  { module: 'content', screen: 'content-library', action: 'EDIT', code: 'content:edit', description: 'Edit e-content metadata & assets' },
  { module: 'content', screen: 'content-approvals', action: 'APPROVE', code: 'content:approve', description: 'Review & approve storyboards/scripts/content' },
  { module: 'content', screen: 'content-approvals', action: 'REJECT', code: 'content:reject', description: 'Reject or request changes on content drafts' },
  { module: 'content', screen: 'content-approvals', action: 'PUBLISH', code: 'content:publish', description: 'Publish approved e-content to repository' },

  // Assessments & LMS
  { module: 'assessments', screen: 'assessments', action: 'VIEW', code: 'assessments:view', description: 'View assignments & assessments' },
  { module: 'assessments', screen: 'assessments', action: 'CREATE', code: 'assessments:create', description: 'Create assignments & quizzes' },
  { module: 'assessments', screen: 'assessments', action: 'EDIT', code: 'assessments:edit', description: 'Grade & update learner assessments' },
  { module: 'assessments', screen: 'assessments', action: 'MANAGE', code: 'assessments:manage', description: 'Full assessment, attendance & mastery management' },

  // Virtual Classroom (VC)
  { module: 'vc', screen: 'virtual-classroom', action: 'VIEW', code: 'vc:view', description: 'View and join Virtual Classroom sessions' },
  { module: 'vc', screen: 'virtual-classroom', action: 'CREATE', code: 'vc:create', description: 'Create and schedule Virtual Classroom events' },
  { module: 'vc', screen: 'virtual-classroom', action: 'EDIT', code: 'vc:edit', description: 'Update, cancel, or sync attendance for Virtual Classroom events' },
  { module: 'vc', screen: 'virtual-classroom', action: 'DELETE', code: 'vc:delete', description: 'Delete Virtual Classroom events' },

  // Manual Attendance
  { module: 'attendance', screen: 'manual-attendance', action: 'VIEW', code: 'attendance:view', description: 'View daily attendance & student attendance history' },
  { module: 'attendance', screen: 'manual-attendance', action: 'CREATE', code: 'attendance:create', description: 'Mark manual student attendance date-wise' },
  { module: 'attendance', screen: 'manual-attendance', action: 'EDIT', code: 'attendance:edit', description: 'Edit and update marked student attendance' },
  { module: 'attendance', screen: 'manual-attendance', action: 'EXPORT', code: 'attendance:export', description: 'Export attendance registers and reports' },

  // Helpdesk & Grievances
  { module: 'helpdesk', screen: 'helpdesk', action: 'VIEW', code: 'helpdesk:view', description: 'View helpdesk tickets & FAQs' },
  { module: 'helpdesk', screen: 'helpdesk', action: 'CREATE', code: 'helpdesk:create', description: 'Raise support tickets & grievances' },
  { module: 'helpdesk', screen: 'helpdesk', action: 'ASSIGN', code: 'helpdesk:assign', description: 'Assign & escalate L1/L2/L3 tickets' },
  { module: 'helpdesk', screen: 'helpdesk', action: 'MANAGE', code: 'helpdesk:manage', description: 'Resolve tickets & manage SLA compliance' },
  { module: 'helpdesk', screen: 'helpdesk', action: 'EXPORT', code: 'helpdesk:export', description: 'Export grievance & SLA reports' },

  // Reports, VSK & Audit
  { module: 'reports', screen: 'mis-reports', action: 'VIEW', code: 'reports:view', description: 'View centre/block/district/state dashboards' },
  { module: 'reports', screen: 'mis-reports', action: 'EXPORT', code: 'reports:export', description: 'Export MIS & SLA reports' },
  { module: 'vsk', screen: 'vsk-sync', action: 'MANAGE', code: 'vsk:manage', description: 'Trigger & monitor Vidya Samiksha Kendra sync' },
  { module: 'audit', screen: 'audit-trails', action: 'VIEW', code: 'audit:view', description: 'View immutable system activity & audit logs' },
  { module: 'audit', screen: 'audit-trails', action: 'EXPORT', code: 'audit:export', description: 'Export audit trail logs' },

  // Notifications & Broadcasts
  { module: 'communications', screen: 'notifications-broadcasts', action: 'VIEW', code: 'communications:view', description: 'View notifications & broadcasts' },
  { module: 'communications', screen: 'notifications-broadcasts', action: 'CREATE', code: 'communications:create', description: 'Create & send role-based broadcasts' },
  { module: 'communications', screen: 'notifications-broadcasts', action: 'EDIT', code: 'communications:edit', description: 'Edit notification & broadcast settings' },
  { module: 'communications', screen: 'notifications-broadcasts', action: 'DELETE', code: 'communications:delete', description: 'Delete or archive broadcasts' },
]

/**
 * 13 Proposed SIOS-002 Role Groups for Directorate of SIOS, Odisha.
 */
export const RFP_ROLES: RfPRoleDefinition[] = [
  {
    id: 'super-admin',
    code: 'SUPER_ADMIN',
    name: 'Super Administrator',
    category: 'PLATFORM',
    description: 'Platform administrator managing RBAC, users, OCAC deployment, audit logs & L3 escalations.',
    permissions: RFP_PERMISSIONS.map((p) => p.code),
  },
  {
    id: 'department',
    code: 'SIOS_STATE',
    name: 'State Department Officer',
    category: 'GOVERNMENT',
    description: 'State-level Directorate of SIOS authority for VSK sync, BSE mapping, RBAC & state oversight.',
    permissions: [
      'users:view', 'users:create', 'users:edit',
      'roles:view', 'roles:edit', 'roles:manage',
      'enrolment:view', 'enrolment:approve', 'enrolment:reject', 'enrolment:manage',
      'bse_mapping:view', 'bse_mapping:create', 'bse_mapping:edit', 'bse_mapping:export',
      'schools:view', 'schools:create', 'schools:edit', 'schools:manage',
      'content:view', 'content:approve', 'content:reject', 'content:publish',
      'assessments:view',
      'vc:view', 'vc:create', 'vc:edit', 'vc:delete',
      'attendance:view', 'attendance:create', 'attendance:edit', 'attendance:export',
      'reports:view', 'reports:export',
      'vsk:manage',
      'helpdesk:view', 'helpdesk:manage', 'helpdesk:export',
      'audit:view', 'audit:export',
    ],
  },
  {
    id: 'district-nodal',
    code: 'DISTRICT_ADMIN',
    name: 'District Administrator',
    category: 'GOVERNMENT',
    description: 'District-level officer overseeing all SIOS centres across the district.',
    permissions: [
      'users:view',
      'enrolment:view', 'enrolment:manage',
      'schools:view', 'schools:edit', 'schools:manage',
      'content:view',
      'vc:view', 'vc:create', 'vc:edit', 'vc:delete',
      'attendance:view', 'attendance:create', 'attendance:edit', 'attendance:export',
      'reports:view', 'reports:export',
      'helpdesk:view', 'helpdesk:assign', 'helpdesk:manage',
    ],
  },
  {
    id: 'block-nodal',
    code: 'BLOCK_ADMIN',
    name: 'Block Administrator',
    category: 'GOVERNMENT',
    description: 'Block-level officer monitoring centres, readiness, attendance & grievances.',
    permissions: [
      'enrolment:view',
      'schools:view',
      'content:view',
      'vc:view', 'vc:create', 'vc:edit', 'vc:delete',
      'attendance:view', 'attendance:create', 'attendance:edit', 'attendance:export',
      'reports:view', 'reports:export',
      'helpdesk:view', 'helpdesk:assign',
    ],
  },
  {
    id: 'school',
    code: 'SIOS_CENTRE',
    name: 'SIOS Centre Administrator',
    category: 'CENTRE',
    description: 'Administrator at one of the 344 SIOS Study Centres verifying documents & issuing USID.',
    permissions: [
      'enrolment:view', 'enrolment:create', 'enrolment:approve', 'enrolment:reject',
      'schools:view',
      'content:view',
      'assessments:view',
      'vc:view', 'vc:create', 'vc:edit', 'vc:delete',
      'attendance:view', 'attendance:create', 'attendance:edit', 'attendance:export',
      'reports:view',
      'helpdesk:view', 'helpdesk:create',
    ],
  },
  {
    id: 'teacher',
    code: 'SIOS_TEACHER',
    name: 'Teacher',
    category: 'CORE',
    description: 'Classroom teacher managing blended lessons, attendance, assignments & grading.',
    permissions: [
      'enrolment:view',
      'content:view',
      'assessments:view', 'assessments:create', 'assessments:edit', 'assessments:manage',
      'vc:view',
      'attendance:view', 'attendance:create', 'attendance:edit',
      'reports:view',
      'helpdesk:view', 'helpdesk:create',
    ],
  },
  {
    id: 'student',
    code: 'SIOS_LEARNER',
    name: 'Student',
    category: 'CORE',
    description: 'Enrolled Grade 10 learner accessing LMS, assessments, AI chatbot & helpdesk.',
    permissions: [
      'enrolment:view', 'enrolment:create',
      'content:view',
      'assessments:view',
      'vc:view',
      'helpdesk:view', 'helpdesk:create',
    ],
  },
  {
    id: 'content-creator',
    code: 'CONTENT_CREATOR',
    name: 'Content Administrator',
    category: 'ACADEMIC',
    description: 'Subject/production administrator creating Grade 10 storyboards, scripts & Odia/ISL lessons.',
    permissions: ['content:view', 'content:create', 'content:edit', 'assessments:view', 'assessments:create', 'helpdesk:create'],
  },
  {
    id: 'academic-reviewer',
    code: 'ACADEMIC_REVIEWER',
    name: 'Content Reviewer/Approver',
    category: 'ACADEMIC',
    description: 'SIOS/BSE Special Committee reviewer approving storyboards, scripts & final lessons.',
    permissions: ['content:view', 'content:approve', 'content:reject', 'content:publish', 'assessments:view', 'reports:view'],
  },
  {
    id: 'assessment-admin',
    code: 'ASSESSMENT_ADMIN',
    name: 'Assessment Administrator',
    category: 'ACADEMIC',
    description: 'Manages question banks, Bloom taxonomy assessments, scaffolding hints & auto-grading rules.',
    permissions: ['content:view', 'assessments:view', 'assessments:create', 'assessments:edit', 'assessments:manage', 'reports:view', 'reports:export'],
  },
  {
    id: 'helpdesk',
    code: 'HELPDESK_ASSOC',
    name: 'Helpdesk Executive',
    category: 'SUPPORT',
    description: 'Centralised multi-channel helpdesk executive managing L1/L2 tickets & SLAs.',
    permissions: [
      'helpdesk:view', 'helpdesk:create', 'helpdesk:assign', 'helpdesk:manage', 'helpdesk:export',
      'reports:view', 'reports:export',
      'schools:view',
    ],
  },
  {
    id: 'tech-support',
    code: 'TECH_SUPPORT_ADMIN',
    name: 'Technical Support Administrator',
    category: 'SUPPORT',
    description: 'Central & field technical support team handling L2 functional & L3 API/server escalations.',
    permissions: [
      'audit:view', 'schools:view', 'enrolment:view', 'content:view',
      'helpdesk:view', 'helpdesk:assign', 'helpdesk:manage',
      'reports:view', 'vsk:manage',
    ],
  },
  {
    id: 'auditor',
    code: 'SYSTEM_AUDITOR',
    name: 'System Auditor',
    category: 'AUDIT',
    description: 'Independent auditor reviewing immutable activity logs, permission changes & compliance.',
    permissions: [
      'users:view', 'roles:view', 'audit:view', 'audit:export',
      'schools:view', 'enrolment:view', 'content:view', 'helpdesk:view',
      'reports:view', 'reports:export',
    ],
  },
]

export const ROLE_TO_CODE: Record<string, { code: string; name: string; category: string }> = {
  ...Object.fromEntries(RFP_ROLES.map((r) => [r.id, { code: r.code, name: r.name, category: r.category }])),
  'state-nodal': { code: 'SIOS_STATE', name: 'State Department Officer', category: 'GOVERNMENT' },
}

export const CODE_TO_ROLE: Record<string, string> =
  Object.fromEntries(RFP_ROLES.map((r) => [r.code, r.id]))
