import {
  Award,
  BookOpenCheck,
  ClipboardCheck,
  Compass,
  FileBarChart2,
  GraduationCap,
  Headphones,
  MapPin,
  School,
  ShieldCheck,
  Users,
} from 'lucide-react'
import type { ModulePermissionKey, PermissionAction, RoleDefinition, RoleScopeConfig } from '../types/gov'
import { slugify } from '../lib/utils'

const fullPerms = (
  overrides?: Partial<Record<ModulePermissionKey, Partial<Record<PermissionAction, boolean>>>>,
): Record<ModulePermissionKey, Record<PermissionAction, boolean>> => {
  const keys: ModulePermissionKey[] = [
    'dashboard',
    'hierarchy',
    'masters',
    'roles',
    'schools',
    'programmes',
    'operations',
    'reports',
    'audit',
  ]
  const base = {} as Record<ModulePermissionKey, Record<PermissionAction, boolean>>
  for (const k of keys) {
    base[k] = {
      view: true,
      create: true,
      edit: true,
      approve: true,
      export: true,
      ...(overrides?.[k] ?? {}),
    }
  }
  return base
}

const readOnlyPerms = (
  editableModules: ModulePermissionKey[] = [],
  approvableModules: ModulePermissionKey[] = [],
): Record<ModulePermissionKey, Record<PermissionAction, boolean>> => {
  const keys: ModulePermissionKey[] = [
    'dashboard',
    'hierarchy',
    'masters',
    'roles',
    'schools',
    'programmes',
    'operations',
    'reports',
    'audit',
  ]
  const base = {} as Record<ModulePermissionKey, Record<PermissionAction, boolean>>
  for (const k of keys) {
    const canEdit = editableModules.includes(k)
    const canApprove = approvableModules.includes(k)
    base[k] = {
      view: true,
      create: canEdit,
      edit: canEdit,
      approve: canApprove,
      export: true,
    }
  }
  return base
}

const makeScope = (partial: Partial<RoleScopeConfig>): RoleScopeConfig => ({
  geographicLevel: 'state',
  assignedUnitIds: ['state-cp'],
  institutionalScope: ['SIOS Study Centres (344)', 'State Government High Schools'],
  academicGrades: ['Grade 10 (SIOS Open Schooling)'],
  academicSubjects: ['Odia', 'English', 'Mathematics', 'Life Science', 'Physical Science'],
  modulePermissions: fullPerms(),
  ...partial,
})

/**
 * Strictly the 13 configured SIOS-002 roles for Directorate of SIOS, Odisha.
 */
export const ROLES: RoleDefinition[] = [
  {
    id: 'super-admin',
    label: 'Super Administrator',
    category: 'specialized',
    base: '/app/super-admin',
    icon: ShieldCheck,
    description: 'Platform administrator managing RBAC, users, OCAC deployment, audit logs & L3 escalations.',
    groups: [
      {
        label: 'PLATFORM ADMIN',
        links: [
          'Dashboard',
          'Access Management',
          'Approvals',
          'Administration',
          'Academics & Programmes',
          'Operations',
          'Reports & Audit',
        ],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'state',
      assignedUnitIds: ['state-cp'],
      modulePermissions: fullPerms(),
    }),
  },
  {
    id: 'state-nodal',
    label: 'State Department Officer',
    category: 'government',
    base: '/app/state-nodal',
    icon: ShieldCheck,
    description: 'Statewide Directorate of SIOS oversight, VSK sync, BSE mapping, approvals & MIS.',
    groups: [
      {
        label: 'GOVERNMENT',
        links: [
          'Dashboard',
          'Approvals',
          'Administration',
          'Academics & Programmes',
          'Operations',
          'Reports & Audit',
        ],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'state',
      assignedUnitIds: ['state-cp'],
      modulePermissions: fullPerms(),
    }),
  },
  {
    id: 'district-nodal',
    label: 'District Administrator',
    category: 'government',
    base: '/app/district-nodal',
    icon: MapPin,
    description: 'District-level oversight across blocks, 344 SIOS centres, BSE mapping & district MIS.',
    groups: [
      {
        label: 'DISTRICT COMMAND',
        links: ['Executive Dashboard', 'Approvals', 'District Network', 'Operations', 'Reports & Audit'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'district',
      assignedUnitIds: ['dist-01'],
      modulePermissions: readOnlyPerms(['schools', 'programmes', 'operations'], ['operations', 'schools']),
    }),
  },
  {
    id: 'block-nodal',
    label: 'Block Administrator',
    category: 'government',
    base: '/app/block-nodal',
    icon: Compass,
    description: 'Block-level coordination of SIOS centres, readiness, attendance & grievances.',
    groups: [
      {
        label: 'BLOCK GOVERNANCE',
        links: ['Executive Dashboard', 'Approvals', 'Block Centres', 'Operations', 'MIS Reports'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'block',
      assignedUnitIds: ['blk-01'],
      modulePermissions: readOnlyPerms(['schools', 'operations']),
    }),
  },
  {
    id: 'school',
    label: 'SIOS Centre Administrator',
    category: 'core',
    base: '/app/school',
    icon: School,
    description: 'Study centre operator verifying student documents, issuing USID & managing centre profile.',
    groups: [
      {
        label: 'SIOS CENTRE',
        links: ['Dashboard', 'Approvals', 'Administration', 'Syllabus & Hierarchy', 'Content Library', 'Manage Assignments', 'Operations', 'Reports'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'school',
      assignedUnitIds: ['sch-01'],
      modulePermissions: readOnlyPerms(['schools', 'operations'], ['operations']),
    }),
  },
  {
    id: 'teacher',
    label: 'Teacher',
    category: 'core',
    base: '/app/teacher',
    icon: Users,
    description: 'Classroom teacher managing blended lessons, attendance, assignments & grading.',
    groups: [
      {
        label: 'TEACHER',
        links: ['Dashboard', 'My Students', 'Assessments', 'Homework', 'AI Assistant', 'Reports'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'school',
      assignedUnitIds: ['sch-01'],
      modulePermissions: readOnlyPerms(['operations']),
    }),
  },
  {
    id: 'student',
    label: 'Student',
    category: 'core',
    base: '/app/student',
    icon: GraduationCap,
    description: 'Enrolled Grade 10 learner accessing LMS, e-content, assessments, AI tutor & helpdesk.',
    groups: [
      {
        label: 'STUDENT',
        links: ['Home', 'My Learning', 'Virtual Classroom', 'AI Study Studio', 'Quizzes & Homework', 'My Progress', 'Communication'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'school',
      assignedUnitIds: ['sch-01'],
      modulePermissions: readOnlyPerms([]),
    }),
  },
  {
    id: 'content-creator',
    label: 'Content Administrator',
    category: 'government',
    base: '/app/content-creator',
    icon: BookOpenCheck,
    description: 'Manages 300 Grade 10 Odia/ISL lessons, storyboards, scripts, drafts & raw assets.',
    groups: [
      {
        label: 'CONTENT STUDIO',
        links: ['Executive Dashboard', 'Syllabus & Hierarchy', 'Content Library', 'Programmes', 'MIS Reports'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'state',
      assignedUnitIds: ['state-cp'],
      modulePermissions: readOnlyPerms(['programmes']),
    }),
  },
  {
    id: 'academic-reviewer',
    label: 'Content Reviewer/Approver',
    category: 'government',
    base: '/app/academic-reviewer',
    icon: ClipboardCheck,
    description: 'SIOS/BSE Special Committee approving storyboards, scripts, drafts & final content.',
    groups: [
      {
        label: 'CONTENT APPROVAL',
        links: ['Executive Dashboard', 'Syllabus & Hierarchy', 'Content Library', 'Approval Workflows', 'MIS Reports'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'state',
      assignedUnitIds: ['state-cp'],
      modulePermissions: readOnlyPerms([], ['operations']),
    }),
  },
  {
    id: 'assessment-admin',
    label: 'Assessment Administrator',
    category: 'government',
    base: '/app/assessment-admin',
    icon: Award,
    description: 'Manages question banks, Bloom taxonomy assessments, scaffolding hints & auto-grading.',
    groups: [
      {
        label: 'ASSESSMENTS',
        links: ['Executive Dashboard', 'Manage Assessments', 'MIS Reports'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'state',
      assignedUnitIds: ['state-cp'],
      modulePermissions: readOnlyPerms(['operations']),
    }),
  },
  {
    id: 'helpdesk',
    label: 'Helpdesk Executive',
    category: 'government',
    base: '/app/helpdesk',
    icon: Headphones,
    description: 'Centralised multi-channel helpdesk executive managing L1/L2 tickets & SLAs.',
    groups: [
      {
        label: 'SUPPORT DESK',
        links: ['Executive Dashboard', 'Ticket Desk', 'MIS Reports'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'state',
      assignedUnitIds: ['state-cp'],
      modulePermissions: readOnlyPerms(['operations']),
    }),
  },
  {
    id: 'tech-support',
    label: 'Technical Support Administrator',
    category: 'government',
    base: '/app/tech-support',
    icon: Headphones,
    description: 'Central & field technical team handling L2 functional & L3 API/server escalations.',
    groups: [
      {
        label: 'TECHNICAL SUPPORT',
        links: ['Executive Dashboard', 'System Health', 'Reports & Audit'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'state',
      assignedUnitIds: ['state-cp'],
      modulePermissions: readOnlyPerms(['operations']),
    }),
  },
  {
    id: 'auditor',
    label: 'System Auditor',
    category: 'government',
    base: '/app/auditor',
    icon: FileBarChart2,
    description: 'Independent verification of immutable audit trails, permission changes & compliance.',
    groups: [
      {
        label: 'AUDIT & COMPLIANCE',
        links: ['Executive Dashboard', 'Audit & Compliance', 'Access Management'],
      },
    ],
    defaultScope: makeScope({
      geographicLevel: 'state',
      assignedUnitIds: ['state-cp'],
      modulePermissions: readOnlyPerms([], ['audit']),
    }),
  },
]

const ROLE_ALIASES: Record<string, string> = {
  department: 'state-nodal',
  'state-admin': 'state-nodal',
}

export function getRoleById(id: string): RoleDefinition {
  const canonical = ROLE_ALIASES[id] ?? id
  return ROLES.find((r) => r.id === canonical) ?? ROLES[0]
}

export function getRoleByPath(pathname: string): RoleDefinition | undefined {
  return ROLES.find((r) => pathname === r.base || pathname.startsWith(`${r.base}/`))
}

export function routeForLink(role: RoleDefinition, label: string): string {
  if (
    label === 'Home' ||
    label === 'Dashboard' ||
    label === 'Overview' ||
    label === 'Executive Dashboard' ||
    label === 'Academic Overview'
  ) {
    return `${role.base}/dashboard`
  }
  if (label === 'BSE Roll Number Mapping') {
    return `${role.base}/bse-mapping`
  }
  if (label === 'Virtual Classroom') {
    return `${role.base}/virtual-classroom`
  }
  if (label === 'Attendance') {
    return `${role.base}/attendance`
  }
  if (label === 'Assignment / Homework') {
    return `${role.base}/homework`
  }
  return `${role.base}/${slugify(label)}`
}
