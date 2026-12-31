import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import { AppShell } from './components/layout/AppShell'
import { AccessibilityWidget } from './components/ui/AccessibilityWidget'
import { getRoleById } from './config/roles'
import { fetchCurrentUser } from './services/authClient'
import { hydrateGovStoreFromApi } from './services/govService'
import { titleCase } from './lib/utils'
import { ChecklistPage } from './pages/gov/ChecklistPage'
import {
  AccessManagementHub,
  AcademicsProgrammesHub,
  AdministrationHub,
  OperationsSupportHub,
  ReportsAuditHub,
} from './pages/gov/ConsolidatedHubs'
import { ContentRepositoryPage } from './pages/gov/ContentRepositoryPage'
import { ContentLibraryPage } from './pages/gov/ContentLibraryPage'
import { SyllabusHierarchyPage } from './pages/gov/SyllabusHierarchyPage'
import {
  AdministrationConsolidatedView,
  FlnMonitoringPage,
  SchoolsConsolidatedView,
} from './pages/gov/ConsolidatedPortalViews'
import { AiManagementPage } from './pages/gov/AiManagementPage'
import { GovDashboardPage } from './pages/gov/GovDashboardPage'
import { MasterManagementPage } from './pages/gov/MasterManagementPage'
import { OperationsPage } from './pages/gov/OperationsPage'
import { OrgHierarchyPage } from './pages/gov/OrgHierarchyPage'
import { ProgrammesPage } from './pages/gov/ProgrammesPage'
import { QuizzesAssignmentsPage } from './pages/gov/QuizzesAssignmentsPage'
import { ROUTE_PERMISSION_MAP, usePermissionCheck } from './components/auth/PermissionGate'
import { ReportsPage } from './pages/gov/ReportsPage'
import { RoleManagementPage } from './pages/gov/RoleManagementPage'
import { CentreApprovalsPage } from './pages/gov/CentreApprovalsPage'
import { SchoolRegistryPage } from './pages/gov/SchoolRegistryPage'
import { StudentApprovalsPage } from './pages/gov/StudentApprovalsPage'
import { CommunicationAccessConfigPage } from './pages/gov/CommunicationAccessConfigPage'
import { CommunicationManagementPage } from './pages/gov/CommunicationManagementPage'
import { SmsManagementPage } from './pages/gov/SmsManagementPage'
import { StudentEnrolmentPage } from './pages/gov/StudentEnrolmentPage'
import { BseMappingPage } from './pages/gov/BseMappingPage'
import { VirtualClassroomPage } from './pages/gov/VirtualClassroomPage'
import { ManualAttendancePage } from './pages/gov/ManualAttendancePage'
import { UserManagementPage } from './pages/gov/UserManagementPage'
import { AuthPage } from './pages/public/AuthPage'
import { PublicSite } from './pages/public/PublicSite'
import { HomepageSettingsPage } from './pages/settings/HomepageSettingsPage'
import { RegistrationSettingsPanel } from './pages/settings/RegistrationSettingsPanel'
import { SettingsPage } from './pages/settings/SettingsPage'
import { ModulePage } from './pages/shared/ModulePage'
import { LearningBoardPage } from './pages/student/LearningBoardPage'
import { OrfPracticePage } from './pages/student/OrfPracticePage'
import { StudentDashboard } from './pages/student/StudentDashboard'
import { ParentDashboardPage } from './pages/parent/ParentDashboardPage'
import { useAppStore } from './store/useAppStore'
import {
  StudentAssessmentsPage,
  StudentCommunicationPage,
  StudentHomeworkPage,
  StudentMyLearningPage,
  StudentMyProgressPage,
} from './pages/student/StudentPortalPages'
import {
  TeacherAiAssistantView,
  TeacherAssessmentsView,
  TeacherDashboardView,
  TeacherHomeworkView,
  TeacherStudentsView,
} from './pages/teacher/TeacherWorkspacePage'

const GOV_DASHBOARD_BASES = new Set([
  'department',
  'state-nodal',
  'district-nodal',
  'block-nodal',
  'cluster-coordinator',
  'mis-officer',
  'academic-expert',
  'field-monitor',
  'teacher-trainer',
  'auditor',
  'helpdesk',
  'content-creator',
  'academic-reviewer',
  'assessment-admin',
  'tech-support',
  'super-admin',
  'school',
  'school-admin',
])

function WorkspaceRouter() {
  const { roleBase = 'student', pageSlug = 'dashboard' } = useParams<{
    roleBase: string
    pageSlug?: string
  }>()

  const role = getRoleById(roleBase)
  const { hasPermission } = usePermissionCheck()
  const requiredPerm = ROUTE_PERMISSION_MAP[pageSlug]

  if (requiredPerm && !hasPermission(requiredPerm)) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <div className="text-xs font-bold tracking-wider text-rose-600 uppercase">403 · Access Restricted</div>
        <h2 className="mt-2 text-xl font-bold text-slate-900">Unauthorised Screen Access</h2>
        <p className="mt-2 text-sm text-slate-600">
          Your active role assignments do not include the required permission (<code>{requiredPerm}</code>) to view this screen.
        </p>
      </div>
    )
  }

  if (pageSlug === 'dashboard' || pageSlug === '') {
    if (roleBase === 'student') return <StudentDashboard />
    if (roleBase === 'teacher') return <TeacherDashboardView />
    if (roleBase === 'parent') return <ParentDashboardPage section="dashboard" />
    if (GOV_DASHBOARD_BASES.has(roleBase) || role.category === 'government') {
      return <GovDashboardPage />
    }
    if (import.meta.env.PROD) {
      return <Navigate to="/app/student/dashboard" replace />
    }
    return <ModulePage page="Overview" />
  }

  switch (pageSlug) {
    case 'ai-tutor':
    case 'learning-board':
      return <LearningBoardPage initialTab="tutor" />
    case 'playground':
      return <LearningBoardPage initialTab="playground" />
    case 'flashcards':
      return <LearningBoardPage initialTab="flashcards" />
    case 'mindmap':
      return <LearningBoardPage initialTab="mindmap" />
    case 'comic':
      return <LearningBoardPage initialTab="comic" />
    case 'my-learning':
      return <StudentMyLearningPage initialSection="all" />
    case 'syllabus':
    case 'subjects-chapters':
      return <StudentMyLearningPage initialSection="subjects" />
    case 'study-materials':
      return <StudentMyLearningPage initialSection="materials" />
    case 'quizzes':
    case 'assessments':
      return roleBase === 'teacher' ? <TeacherAssessmentsView /> : <StudentAssessmentsPage />
    case 'homework':
      return roleBase === 'teacher' ? <TeacherHomeworkView /> : <StudentHomeworkPage />
    case 'my-progress':
      return <StudentMyProgressPage />
    case 'child-progress':
      return <ParentDashboardPage section="progress" />
    case 'communication':
      return roleBase === 'parent' ? <ParentDashboardPage section="communication" /> : <StudentCommunicationPage />
    case 'oral-reading-orf':
      return <OrfPracticePage mode="student" />
    case 'reading-assessment':
    case 'orf-evaluation':
      return <OrfPracticePage mode="teacher" />
    case 'my-students':
      return <TeacherStudentsView />
    case 'ai-assistant':
      return <TeacherAiAssistantView />
    case 'manage-assessments':
      return <TeacherAssessmentsView />
    case 'reports':
      return <ReportsPage />
    case 'schools':
    case 'organizations':
      return <SchoolsConsolidatedView />
    case 'fln-monitoring':
      return <FlnMonitoringPage />
    case 'access-management':
      return <AccessManagementHub />
    case 'administration':
    case 'district-network':
    case 'block-centres':
    case 'enrolment-approvals':
      return <AdministrationHub />
    case 'academics-programmes':
      return <AcademicsProgrammesHub />
    case 'operations':
    case 'ticket-desk':
    case 'system-health':
      return <OperationsSupportHub />
    case 'system-settings':
      return <AdministrationConsolidatedView />
    case 'user-management':
      return <UserManagementPage />
    case 'syllabus-hierarchy':
      return <SyllabusHierarchyPage />
    case 'content-library':
      return <ContentLibraryPage />
    case 'curriculum-content':
    case 'curriculum-management':
    case 'academic-quality':
      return <ContentRepositoryPage />
    case 'ai-management':
      return <AiManagementPage />
    case 'reports-audit':
    case 'audit-compliance':
      return <ReportsAuditHub />
    case 'organisation-hierarchy':
    case 'centre-profile':
    case 'centre-details':
      return <OrgHierarchyPage />
    case 'master-management':
      return <MasterManagementPage />
    case 'registration-management':
      return <RegistrationSettingsPanel />
    case 'sms-management':
      return <SmsManagementPage />
    case 'role-hierarchy':
    case 'communication-config':
      return <CommunicationAccessConfigPage />
    case 'notifications-broadcasts':
    case 'communication-management':
    case 'communications':
      return <CommunicationManagementPage />
    case 'role-management':
      return <RoleManagementPage />
    case 'school-registry':
      return <SchoolRegistryPage />
    case 'student-enrolment':
    case 'enrolment-usid':
      return <StudentEnrolmentPage />
    case 'bse-mapping':
    case 'bse-roll-number-mapping':
      return <BseMappingPage />
    case 'virtual-classroom':
      return <VirtualClassroomPage />
    case 'attendance':
    case 'manual-attendance':
      return <ManualAttendancePage />
    case 'approvals':
    case 'student-approvals':
      return <StudentApprovalsPage />
    case 'centre-approvals':
      return <CentreApprovalsPage />
    case 'programmes':
      return <ProgrammesPage />
    case 'quizzes-assignments':
      return <QuizzesAssignmentsPage />
    case 'manage-quizzes':
      return <QuizzesAssignmentsPage initialTab="quizzes" />
    case 'manage-assignments':
      return <QuizzesAssignmentsPage initialTab="assignments" />
    case 'school-readiness':
      return <OperationsPage initialSection="readiness" />
    case 'teacher-training':
      return <OperationsPage initialSection="training" />
    case 'device-management':
      return <OperationsPage initialSection="devices" />
    case 'field-monitoring':
      return <OperationsPage initialSection="monitoring" />
    case 'grievance-management':
      return <OperationsPage initialSection="grievances" />
    case 'helpdesk':
      return <OperationsPage initialSection="helpdesk" />
    case 'circular-management':
      return <OperationsPage initialSection="circulars" />
    case 'approval-workflows':
      return <OperationsPage initialSection="approvals" />
    case 'data-quality':
      return <OperationsPage initialSection="quality" />
    case 'bulk-data-import':
      return <OperationsPage initialSection="import" />
    case 'audit-trails':
      return <OperationsPage initialSection="audit" />
    case 'mis-reports':
      return <ReportsPage />
    case 'implementation-checklist':
      return <ChecklistPage />
    default:
      return import.meta.env.PROD ? (
        <Navigate to={`${role.base}/dashboard`} replace />
      ) : (
        <ModulePage page={titleCase(pageSlug)} />
      )
  }
}

function ProtectedWorkspace({ children }: { children: ReactNode }) {
  const authUser = useAppStore((s) => s.authUser)
  const demoMode = useAppStore((s) => s.demoMode)
  const setAuthUser = useAppStore((s) => s.setAuthUser)
  const [checking, setChecking] = useState(() => !authUser && !demoMode)
  const location = useLocation()
  const { roleBase } = useParams<{ roleBase?: string }>()

  useEffect(() => {
    let cancelled = false
    if (authUser) {
      setChecking(false)
      void hydrateGovStoreFromApi()
      return
    }
    if (demoMode) {
      setChecking(false)
      return
    }
    fetchCurrentUser().then((user) => {
      if (cancelled) return
      if (user) {
        setAuthUser(user)
        void hydrateGovStoreFromApi()
      }
      setChecking(false)
    })
    return () => {
      cancelled = true
    }
  }, [authUser, demoMode, setAuthUser])

  if (checking) return null

  if (import.meta.env.PROD) {
    if (!authUser && !demoMode) {
      return <Navigate to="/auth/login" state={{ from: location.pathname }} replace />
    }
    if (authUser) {
      const assignedRole = getRoleById(authUser.roleId)
      const assignedBase = assignedRole.base.replace('/app/', '')
      if (roleBase && roleBase !== assignedBase) {
        return <Navigate to={`${assignedRole.base}/dashboard`} replace />
      }
    }
  }

  return <AppShell>{children}</AppShell>
}

export default function App() {
  const language = useAppStore((state) => state.language)
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  return (
    <>
      <AccessibilityWidget />
      <Routes>
        {/* Public Marketing & Legal Routes */}
        <Route path="/" element={<PublicSite />} />
        <Route path="/product" element={<PublicSite />} />
        <Route path="/features" element={<PublicSite />} />
        <Route path="/solutions" element={<PublicSite />} />
        <Route path="/how-it-works" element={<PublicSite />} />
        <Route path="/pricing" element={<Navigate to="/solutions" replace />} />
        <Route path="/resources" element={<PublicSite />} />
        <Route path="/about" element={<PublicSite />} />
        <Route path="/contact" element={<PublicSite />} />
        <Route path="/demo" element={<PublicSite />} />
        <Route path="/privacy" element={<PublicSite />} />
        <Route path="/terms" element={<PublicSite />} />

        {/* Auth & Onboarding Routes */}
        <Route path="/auth/*" element={<AuthPage />} />
        <Route path="/onboarding/*" element={<AuthPage />} />
        <Route path="/sios" element={<Navigate to="/app/department/dashboard" replace />} />
        <Route path="/app/:roleBase/settings" element={<ProtectedWorkspace><SettingsPage /></ProtectedWorkspace>} />
        <Route path="/app/:roleBase/settings/master-management" element={<ProtectedWorkspace><MasterManagementPage /></ProtectedWorkspace>} />
        <Route path="/app/:roleBase/settings/homepage" element={<ProtectedWorkspace><HomepageSettingsPage /></ProtectedWorkspace>} />

        {/* Authenticated / Workspace App Routes */}
        <Route
          path="/app/:roleBase"
          element={
            <ProtectedWorkspace>
              <WorkspaceRouter />
            </ProtectedWorkspace>
          }
        />
        <Route
          path="/app/:roleBase/:pageSlug"
          element={
            <ProtectedWorkspace>
              <WorkspaceRouter />
            </ProtectedWorkspace>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
