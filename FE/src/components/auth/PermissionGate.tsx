import type { ReactNode } from 'react'
import { useAppStore } from '../../store/useAppStore'

export const SIDEBAR_PERMISSION_MAP: Record<string, string> = {
  'User Management': 'users:view',
  'Role Management': 'roles:view',
  'Role Hierarchy': 'roles:view',
  'Master Management': 'masters:view',
  'Registration Management': 'registration:view',
  'SMS Management': 'sms:view',
  'Audit Trails': 'audit:view',
  'Reports & Audit': 'reports:view',
  'MIS Reports': 'reports:view',
  'Data Quality': 'dataquality:view',
  'School Registry': 'schools:view',
  'Student Enrolment': 'enrolment:view',
  'BSE Roll Number Mapping': 'bse_mapping:view',
  Approvals: 'enrolment:view',
  'Student Approvals': 'enrolment:view',
  'Centre Approvals': 'schools:view',
  Schools: 'schools:view',
  Organizations: 'schools:view',
  Helpdesk: 'helpdesk:view',
  'Grievance Management': 'grievances:view',
  'Field Monitoring': 'monitoring:view',
  'Circular Management': 'circulars:view',
  'Notifications & Broadcasts': 'communications:view',
  'Device Management': 'devices:view',
  'Bulk Import': 'import:view',
  'Bulk Data Import': 'import:view',
  'Syllabus & Hierarchy': 'syllabus:view',
  'Curriculum & Content': 'content:view',
  'Content Library': 'content:view',
  'Quizzes & Assignments': 'enrolment:view',
  'Manage Quizzes': 'enrolment:view',
  'Manage Assignments': 'enrolment:view',
  'Virtual Classroom': 'vc:view',
  Programmes: 'programmes:view',
  'Teacher Training': 'training:view',
  Assessments: 'assessments:view',
  'Manage Assessments': 'assessments:manage',
  'AI Study Studio': 'tutor:view',
  'AI Tutor': 'tutor:view',
  Playground: 'student:playground',
  Flashcards: 'student:flashcards',
  Mindmap: 'student:mindmap',
  Comic: 'student:comic',
  'My Learning': 'learning:view',
  Syllabus: 'student:subjects',
  'Study Materials': 'student:materials',
  'Quizzes & Homework': 'assessments:view',
  Quizzes: 'assessments:view',
  Homework: 'assessments:view',
  'Assignment / Homework': 'assessments:view',
  Attendance: 'attendance:view',
}

/**
 * Canonical permission-driven menu items that can be dynamically granted
 * to ANY role via Role Management. Only includes labels that map to real
 * working routes in App.tsx.
 */
export const DYNAMIC_PERMISSION_MENUS: Array<{
  label: string
  permission: string
  aliases?: string[]
}> = [
  { label: 'User Management', permission: 'users:view' },
  { label: 'Role Management', permission: 'roles:view' },
  { label: 'Master Management', permission: 'masters:view' },
  { label: 'Registration Management', permission: 'registration:view' },
  { label: 'SMS Management', permission: 'sms:view' },
  { label: 'School Registry', permission: 'schools:view', aliases: ['Schools', 'Organizations', 'Administration', 'District Network', 'Block Centres'] },
  { label: 'Student Enrolment', permission: 'enrolment:view', aliases: ['Approvals', 'Student Approvals', 'Administration', 'District Network', 'Block Centres'] },
  { label: 'Manage Quizzes', permission: 'enrolment:view', aliases: ['Quizzes & Assignments', 'Academics & Programmes'] },
  { label: 'Manage Assignments', permission: 'enrolment:view', aliases: ['Quizzes & Assignments', 'Academics & Programmes'] },
  { label: 'Syllabus & Hierarchy', permission: 'syllabus:view', aliases: ['Academics & Programmes'] },
  { label: 'Content Library', permission: 'content:view', aliases: ['Curriculum & Content', 'Academics & Programmes'] },
  { label: 'Programmes', permission: 'programmes:view', aliases: ['Academics & Programmes'] },
  { label: 'Teacher Training', permission: 'training:view', aliases: ['Academics & Programmes'] },
  { label: 'Notifications & Broadcasts', permission: 'communications:view', aliases: ['Operations'] },
  { label: 'Helpdesk', permission: 'helpdesk:view', aliases: ['Operations', 'Ticket Desk', 'System Health'] },
  { label: 'Grievance Management', permission: 'grievances:view', aliases: ['Operations', 'Ticket Desk'] },
  { label: 'Field Monitoring', permission: 'monitoring:view', aliases: ['Operations'] },
  { label: 'Circular Management', permission: 'circulars:view', aliases: ['Operations'] },
  { label: 'Device Management', permission: 'devices:view', aliases: ['Operations', 'System Health'] },
  { label: 'Bulk Import', permission: 'import:view', aliases: ['Bulk Data Import', 'System Health'] },
  { label: 'MIS Reports', permission: 'reports:view', aliases: ['Reports', 'Reports & Audit', 'Audit & Compliance'] },
  { label: 'Audit Trails', permission: 'audit:view', aliases: ['Reports & Audit', 'Audit & Compliance'] },
  { label: 'Data Quality', permission: 'dataquality:view', aliases: ['Reports & Audit', 'Audit & Compliance'] },
  { label: 'Manage Assessments', permission: 'assessments:manage', aliases: ['Assessments'] },
  { label: 'My Learning', permission: 'learning:view', aliases: ['Syllabus', 'Study Materials'] },
  { label: 'AI Study Studio', permission: 'tutor:view', aliases: ['AI Tutor', 'AI Assistant'] },
  { label: 'Quizzes & Homework', permission: 'assessments:view', aliases: ['Assessments', 'Quizzes', 'Homework'] },
]

export const ROUTE_PERMISSION_MAP: Record<string, string> = {
  'user-management': 'users:view',
  'role-management': 'roles:view',
  'role-hierarchy': 'roles:view',
  'notifications-broadcasts': 'communications:view',
  'communication-management': 'communications:view',
  'audit-trails': 'audit:view',
  'mis-reports': 'reports:view',
  'school-registry': 'schools:view',
  'student-enrolment': 'enrolment:view',
  'enrolment-usid': 'enrolment:view',
  'bse-mapping': 'bse_mapping:view',
  'bse-roll-number-mapping': 'bse_mapping:view',
  approvals: 'enrolment:view',
  'student-approvals': 'enrolment:view',
  'syllabus-hierarchy': 'syllabus:view',
  'content-library': 'content:view',
  'quizzes-assignments': 'enrolment:view',
  'manage-quizzes': 'enrolment:view',
  'manage-assignments': 'enrolment:view',
  'virtual-classroom': 'vc:view',
  attendance: 'attendance:view',
  'manual-attendance': 'attendance:view',
  'centre-approvals': 'schools:view',
}

export function usePermissionCheck() {
  const authUser = useAppStore((s) => s.authUser)

  const hasPermission = (permissionCode?: string): boolean => {
    if (!permissionCode) return true
    if (!authUser) return true // Demo/preview mode without live session
    const roleCodes = authUser.roleCodes ?? []
    if (roleCodes.includes('SUPER_ADMIN')) return true
    const perms = authUser.permissions ?? []
    return perms.includes(permissionCode)
  }

  return {
    hasPermission,
    isAuthenticated: Boolean(authUser),
    roleCodes: authUser?.roleCodes ?? [],
    permissions: authUser?.permissions ?? [],
  }
}

export function PermissionGate({
  permission,
  fallback = null,
  children,
}: {
  permission: string
  fallback?: ReactNode
  children: ReactNode
}) {
  const { hasPermission } = usePermissionCheck()
  return hasPermission(permission) ? <>{children}</> : <>{fallback}</>
}
