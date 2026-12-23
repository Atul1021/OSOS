import type { ReactNode } from 'react'
import { useAppStore } from '../../store/useAppStore'

export const SIDEBAR_PERMISSION_MAP: Record<string, string> = {
  'User Management': 'users:view',
  'Role Management': 'roles:view',
  'Audit Trails': 'audit:view',
  'Reports & Audit': 'reports:view',
  'MIS Reports': 'reports:view',
  'School Registry': 'schools:view',
  'Student Enrolment': 'enrolment:view',
  Approvals: 'enrolment:view',
  'Student Approvals': 'enrolment:view',
  'Centre Approvals': 'schools:view',
  Schools: 'schools:view',
  Organizations: 'schools:view',
  Helpdesk: 'helpdesk:view',
  'Grievance Management': 'helpdesk:view',
  'Curriculum & Content': 'content:view',
  'Content Library': 'content:view',
  Assessments: 'assessments:view',
  'Manage Assessments': 'assessments:manage',
}

export const ROUTE_PERMISSION_MAP: Record<string, string> = {
  'user-management': 'users:view',
  'role-management': 'roles:view',
  'audit-trails': 'audit:view',
  'mis-reports': 'reports:view',
  'school-registry': 'schools:view',
  'student-enrolment': 'enrolment:view',
  'enrolment-usid': 'enrolment:view',
  'bse-mapping': 'enrolment:view',
  approvals: 'enrolment:view',
  'student-approvals': 'enrolment:view',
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
