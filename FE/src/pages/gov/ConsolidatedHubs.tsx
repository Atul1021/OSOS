import {
  Bell,
  BookOpen,
  Building2,
  ClipboardCheck,
  Compass,
  FileBarChart2,
  GraduationCap,
  Headphones,
  Radio,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react'
import { TabbedWorkspace } from '../../components/ui/TabbedWorkspace'
import { ContentRepositoryPage } from './ContentRepositoryPage'
import { OperationsPage } from './OperationsPage'
import { ProgrammesPage } from './ProgrammesPage'
import { ReportsPage } from './ReportsPage'
import { RoleManagementPage } from './RoleManagementPage'
import { SchoolRegistryPage } from './SchoolRegistryPage'
import { StudentEnrolmentPage } from './StudentEnrolmentPage'
import { UserManagementPage } from './UserManagementPage'
import { CommunicationAccessConfigPage } from './CommunicationAccessConfigPage'
import { CommunicationManagementPage } from './CommunicationManagementPage'

export function AccessManagementHub() {
  return (
    <TabbedWorkspace
      title="Access Management"
      subtitle="Manage SIOS users, 13-role RBAC matrix, and DPDP Act 2023 security controls."
      tabs={[
        { key: 'users', label: 'User Management', icon: Users, content: <UserManagementPage /> },
        { key: 'roles', label: 'Role Management', icon: ShieldCheck, content: <RoleManagementPage /> },
        { key: 'role-hierarchy', label: 'Role Hierarchy', icon: ShieldCheck, content: <CommunicationAccessConfigPage /> },
        { key: 'security', label: 'Security & DPDP', icon: ClipboardCheck, content: <OperationsPage initialSection="audit" /> },
      ]}
    />
  )
}

export function AdministrationHub() {
  return (
    <TabbedWorkspace
      title="Administration & Enrolment"
      subtitle="Odisha 30 districts, 314 blocks, 344 SIOS centres, and student enrolment / USID approvals."
      tabs={[
        { key: 'enrolment', label: 'Student Enrolment & USID', icon: GraduationCap, content: <StudentEnrolmentPage /> },
        { key: 'centres', label: 'SIOS Centres (344)', icon: Building2, content: <SchoolRegistryPage /> },
      ]}
    />
  )
}

export function AcademicsProgrammesHub() {
  return (
    <TabbedWorkspace
      title="Academics & Programmes"
      subtitle="Grade 10 e-content catalog, 4-stage reviews, state programmes, and teacher training."
      tabs={[
        { key: 'content', label: 'Curriculum & Content', icon: BookOpen, content: <ContentRepositoryPage /> },
        { key: 'programmes', label: 'Programmes', icon: Compass, content: <ProgrammesPage /> },
        { key: 'training', label: 'Teacher Training', icon: GraduationCap, content: <OperationsPage initialSection="training" /> },
      ]}
    />
  )
}

export function OperationsSupportHub() {
  return (
    <TabbedWorkspace
      title="Operations & Support"
      subtitle="Centralised helpdesk, grievances, field monitoring, circulars, and centre readiness."
      tabs={[
        { key: 'helpdesk', label: 'Helpdesk & Tickets', icon: Headphones, content: <OperationsPage initialSection="helpdesk" /> },
        { key: 'grievances', label: 'Grievances', icon: ShieldCheck, content: <OperationsPage initialSection="grievances" /> },
        { key: 'monitoring', label: 'Field Monitoring', icon: Radio, content: <OperationsPage initialSection="monitoring" /> },
        { key: 'circulars', label: 'Circulars', icon: BookOpen, content: <OperationsPage initialSection="circulars" /> },
        { key: 'notifications-broadcasts', label: 'Notifications & Broadcasts', icon: Bell, content: <CommunicationManagementPage /> },
        { key: 'devices', label: 'Devices & Readiness', icon: Wrench, content: <OperationsPage initialSection="devices" /> },
      ]}
    />
  )
}

export function ReportsAuditHub() {
  return (
    <TabbedWorkspace
      title="Reports & Audit"
      subtitle="Statewide MIS analytics, immutable audit trails, data quality, and bulk imports."
      tabs={[
        { key: 'reports', label: 'MIS Reports', icon: FileBarChart2, content: <ReportsPage /> },
        { key: 'audit', label: 'Audit Trails', icon: ShieldCheck, content: <OperationsPage initialSection="audit" /> },
        { key: 'quality', label: 'Data Quality & Imports', icon: ClipboardCheck, content: <OperationsPage initialSection="quality" /> },
      ]}
    />
  )
}
