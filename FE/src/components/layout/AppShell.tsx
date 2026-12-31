import { useUiCopy } from '../../i18n/useUiCopy'
import { SelectDropdown } from '../ui/SelectDropdown'
import { SuccessToast } from '../ui/SuccessToast'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { apiGet, apiPatch, apiPost } from '../../services/apiClient'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  BookOpenCheck,
  BrainCircuit,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Compass,
  Database,
  FileBarChart2,
  FileCheck2,
  FileText,
  GraduationCap,
  Headphones,
  Home,
  Laptop,
  Layers3,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareWarning,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  School,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  UploadCloud,
  UserCheck,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { getRoleById, getRoleByPath, routeForLink } from '../../config/roles'
import { demoProfile, navText, t } from '../../i18n/translations'
import { titleCase } from '../../lib/utils'
import { useAppStore } from '../../store/useAppStore'
import { DYNAMIC_PERMISSION_MENUS, SIDEBAR_PERMISSION_MAP, usePermissionCheck } from '../auth/PermissionGate'
import { CommandPalette } from '../overlays/CommandPalette'
import { GlobalModal } from '../overlays/GlobalModals'
import { AssistantDrawer } from '../overlays/AssistantDrawer'

function iconFor(label: string, i: number): LucideIcon {
  const map: Record<string, LucideIcon> = {
    Overview: Home,
    Home: Home,
    Dashboard: Home,
    'Executive Dashboard': Home,
    'Academic Overview': Home,
    'AI Tutor': Sparkles,
    'AI Assistant': Sparkles,
    'Reading Assessment': BookOpenCheck,
    'My Students': Users,
    'My Progress': TrendingUp,
    'Learning & Assessments': BrainCircuit,
    'FLN Monitoring': BookOpenCheck,
    Schools: School,
    'Learning Outcomes': TrendingUp,
    Interventions: Target,
    Administration: ShieldCheck,
    Organizations: Layers3,
    'User Management': Users,
    'Syllabus & Hierarchy': Layers3,
    'Content Library': BookOpen,
    'Curriculum & Content': BookOpen,
    'AI Management': BrainCircuit,
    'Reports & Audit': FileText,
    'SIOS Portal': GraduationCap,
    'System Settings': ShieldCheck,
    'Child Progress': TrendingUp,
    Communication: Megaphone,
    'Learning Board': Sparkles,
    'Oral Reading (ORF)': BookOpenCheck,
    'Manage Assessments': FileText,
    Homework: BookOpenCheck,
    'Assignment / Homework': BookOpenCheck,
    'ORF Evaluation': Activity,
    'My Learning': BookOpen,
    Syllabus: Layers3,
    'Study Materials': FileText,
    'AI Study Studio': Sparkles,
    Playground: Compass,
    Flashcards: Layers3,
    Mindmap: BrainCircuit,
    Comic: BookOpen,
    'Quizzes & Homework': BookOpenCheck,
    Quizzes: FileText,
    'Quizzes & Assignments': BookOpenCheck,
    'Manage Quizzes': ClipboardCheck,
    'Manage Assignments': FileText,
    'Virtual Classroom': Video,
    Attendance: ClipboardCheck,
    Subjects: Layers3,
    'Learning Path': Compass,
    'AI Personal Teacher': Sparkles,
    'Practice Zone': Target,
    Assessments: FileText,
    'Learning Gaps': Activity,
    'Recovery Plans': TrendingUp,
    'Revision Center': BrainCircuit,
    Assignments: BookOpenCheck,
    'Intelligence Profile': Activity,
    Achievements: Award,
    'Learning Passport': ShieldCheck,
    'Progress Reports': TrendingUp,
    'Learning Calendar': CalendarDays,
    Students: Users,
    Teachers: GraduationCap,
    'My Classes': Layers3,
    'AI Teacher Copilot': Sparkles,
    'Classroom Orchestrator': BrainCircuit,
    'Question Bank': FileText,
    'Learning Analytics': Activity,
    'School Registry': School,
    'BSE Roll Number Mapping': ClipboardCheck,
    'Admin Hierarchy': Layers3,
    'Master Management': Database,
    'Role Management': ShieldCheck,
    Programmes: Compass,
    'Teacher Training': UserCheck,
    'Device Management': Laptop,
    'School Readiness': ClipboardCheck,
    'Field Monitoring': Activity,
    'Grievance Management': MessageSquareWarning,
    Helpdesk: Headphones,
    'Circular Management': Megaphone,
    'Approval Workflows': CheckSquare,
    'Data Quality': FileCheck2,
    'Bulk Data Import': UploadCloud,
    'Audit Trails': ShieldCheck,
    'MIS Reports': FileBarChart2,
    'Implementation Checklist': ListChecks,
  }
  return map[label] ?? [Home, Users, BookOpen, Activity, FileText, Settings2][i % 6]
}

const SIDEBAR_SUBMENUS: Record<string, string[]> = {
  'Access Management': ['User Management', 'Role Management', 'Role Hierarchy', 'Master Management', 'Registration Management', 'SMS Management', 'AI Management'],
  Approvals: ['Student Approvals', 'Centre Approvals'],
  Administration: ['Student Enrolment', 'BSE Roll Number Mapping', 'School Registry'],
  'District Network': ['School Registry', 'Student Enrolment'],
  'Block Centres': ['School Registry', 'Student Enrolment'],
  'Academics & Programmes': ['Syllabus & Hierarchy', 'Content Library', 'Manage Quizzes', 'Manage Assignments', 'Virtual Classroom', 'Attendance', 'Programmes', 'Teacher Training'],
  Operations: ['Notifications & Broadcasts', 'Helpdesk', 'Grievance Management', 'Field Monitoring', 'Circular Management', 'Device Management'],
  'Ticket Desk': ['Helpdesk', 'Grievance Management'],
  'System Health': ['Device Management', 'Bulk Import', 'Helpdesk'],
  'Reports & Audit': ['MIS Reports', 'Audit Trails', 'Data Quality'],
  'Audit & Compliance': ['Audit Trails', 'Data Quality', 'MIS Reports'],
  'My Learning': ['Syllabus', 'Study Materials', 'Virtual Classroom'],
  'AI Study Studio': ['AI Tutor', 'Playground', 'Flashcards', 'Mindmap', 'Comic'],
  'Quizzes & Homework': ['Quizzes', 'Assignment / Homework'],
}

export function AppShell({ children }: { children: ReactNode }) {
  const { ui, displayCopy } = useUiCopy()
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({})
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const roleId = useAppStore((s) => s.roleId)
  const setRoleId = useAppStore((s) => s.setRoleId)
  const demoSignedOut = useAppStore((s) => s.demoSignedOut)
  const logoutDemo = useAppStore((s) => s.logoutDemo)
  const dark = useAppStore((s) => s.dark)
  const toggleDark = useAppStore((s) => s.toggleDark)

  useEffect(() => {
    document.body.classList.toggle('dark-mode', dark)
    return () => document.body.classList.remove('dark-mode')
  }, [dark])
  const language = useAppStore((s) => s.language)
  const pageHeaderCount = useAppStore((s) => s.pageHeaderCount)
  const session = useAppStore((s) => s.session)
  const setSession = useAppStore((s) => s.setSession)
  const [sessionOptions, setSessionOptions] = useState<Array<{ value: string; label: string }>>([])
  const collapsed = useAppStore((s) => s.collapsed)
  const toggleCollapsed = useAppStore((s) => s.toggleCollapsed)
  const mobileMenu = useAppStore((s) => s.mobileMenu)
  const setMobileMenu = useAppStore((s) => s.setMobileMenu)
  const assistantOpen = useAppStore((s) => s.assistantOpen)
  const setAssistantOpen = useAppStore((s) => s.setAssistantOpen)
  const notificationsOpen = useAppStore((s) => s.notificationsOpen)
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen)
  const unreadNotifications = useAppStore((s) => s.unreadNotifications)
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead)
  const commandOpen = useAppStore((s) => s.commandOpen)
  const setCommandOpen = useAppStore((s) => s.setCommandOpen)
  const modal = useAppStore((s) => s.modal)
  const setModal = useAppStore((s) => s.setModal)
  const authUser = useAppStore((s) => s.authUser)
  const toast = useAppStore((s) => s.toast)
  const clearToast = useAppStore((s) => s.clearToast)

  const [liveNotifs, setLiveNotifs] = useState<
    Array<{
      id: string
      title: string
      body: string
      category: string
      customFields?: Array<{ key: string; value: string }> | null
      readAt: string | null
      createdAt: string
    }>
  >([])
  const [liveUnreadCount, setLiveUnreadCount] = useState(0)

  const fetchLiveNotifications = useCallback(async () => {
    if (!authUser) return
    try {
      const res = await apiGet<{
        ok: boolean
        unreadCount: number
        items: Array<{
          id: string
          title: string
          body: string
          category: string
          customFields?: Array<{ key: string; value: string }> | null
          readAt: string | null
          createdAt: string
        }>
      }>('/api/communications/notifications?page=1&pageSize=8')
      if (res.ok) {
        setLiveNotifs(res.items)
        setLiveUnreadCount(res.unreadCount)
      }
    } catch {
      // Keep fallback state if unreachable
    }
  }, [authUser])

  useEffect(() => {
    void fetchLiveNotifications()
  }, [fetchLiveNotifications])

  useEffect(() => {
    apiGet<{ ok: boolean; items: Array<{ id: string; code: string; name: string }> }>(
      '/api/masters/academic?subType=ACADEMIC_SESSION&status=ACTIVE&limit=20',
    )
      .then((res) => {
        if (res.ok && res.items?.length) {
          setSessionOptions([
            { value: '', label: 'All Sessions' },
            ...res.items.map((item) => ({ value: item.name, label: item.name })),
          ])
        }
      })
      .catch(() => { })
  }, [])

  // Synchronize URL base -> active roleId cleanly
  useEffect(() => {
    if (demoSignedOut) return
    const matched = getRoleByPath(location.pathname)
    if (matched && matched.id !== roleId) {
      setRoleId(matched.id)
    }
  }, [demoSignedOut, location.pathname, roleId, setRoleId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen(!commandOpen)
      }
      if (e.key === 'Escape') {
        setCommandOpen(false)
        setModal('')
        setNotificationsOpen(false)
        setUserMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [commandOpen, setCommandOpen, setModal, setNotificationsOpen])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => clearToast(), 3000)
    return () => clearTimeout(timer)
  }, [toast, clearToast])

  const role = getRoleById(roleId)
  const { hasPermission, roleCodes, isAuthenticated } = usePermissionCheck()
  const isSuperAdmin = roleCodes.includes('SUPER_ADMIN')
  const segment = location.pathname.split('/').filter(Boolean).at(-1) ?? ''
  const isDashboard = location.pathname.endsWith('/dashboard') || location.pathname === role.base
  const current = isDashboard
    ? role.category === 'government'
      ? 'Executive Dashboard'
      : 'Overview'
    : segment === 'ai-tutor'
      ? 'AI Tutor'
      : segment === 'homework'
        ? 'Assignment / Homework'
        : titleCase(decodeURIComponent(segment))

  const translateCurrentPage = (label: string) => {
    const titleKeys: Record<string, string> = {
      'Ai Assistant': 'page.aiAssistant',
      'Fln Monitoring': 'page.flnMonitoring',
      'Oral Reading Orf': 'page.oralReading',
    }
    return titleKeys[label] ? t(language, titleKeys[label]) : navText(language, label)
  }

  const go = (to: string) => {
    navigate(to)
    setMobileMenu(false)
    setCommandOpen(false)
    window.scrollTo(0, 0)
  }

  const isLearningBoard =
    roleId === 'student' &&
    (location.pathname.includes('ai-tutor') || location.pathname.includes('learning-board'))

  if (demoSignedOut) return <Navigate to="/auth/login" replace />

  const fallbackProfile = demoProfile(language, role.id)
  const liveName = authUser?.displayName?.trim() || ''
  const liveInitials = liveName
    ? liveName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('')
    : ''
  const demoName = liveName || fallbackProfile.name
  const demoInitials = liveInitials || fallbackProfile.initials

  const logout = () => {
    window.speechSynthesis?.cancel()
    logoutDemo()
    navigate('/auth/login', { replace: true })
    window.scrollTo(0, 0)
  }

  return (
    <div
      className={`app-shell ${dark ? 'dark-mode' : ''}`}
      style={
        roleId === 'student' && isLearningBoard
          ? { height: 'calc(100dvh / 1.28)', overflow: 'hidden' }
          : undefined
      }
    >
      <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileMenu ? 'mobile-open' : ''}`}>
        <div className="brand-row">
          <button
            className="sidebar-school-brand"
            onClick={() => go('/')}
            aria-label="Odisha State Open Schooling, Cuttack"
          >
            <img className="sidebar-school-seal" src="/osos-logo.png" alt="" width={527} height={524} />
            {!collapsed && (
              <img className="sidebar-school-wordmark" src="/osos-wordmark.png" alt="" width={1710} height={286} />
            )}
          </button>
          <button
            className="icon-button collapse-btn"
            title={ui('ui.collapse-sidebar')}
            onClick={toggleCollapsed}
          >
            <PanelLeftClose size={17} />
          </button>
        </div>

        <nav className="side-nav mt-2" aria-label={ui('ui.main-navigation')}>
          {(() => {
            const shownLabels = new Set<string>()
            const primaryGroups = role.groups.map((group) => {
              const visibleLinks = group.links.filter((link) => {
                const required = SIDEBAR_PERMISSION_MAP[link]
                return !required || hasPermission(required)
              })
              for (const l of visibleLinks) {
                shownLabels.add(l)
                for (const sub of SIDEBAR_SUBMENUS[l] ?? []) {
                  const req = SIDEBAR_PERMISSION_MAP[sub]
                  if (!req || hasPermission(req)) shownLabels.add(sub)
                }
              }
              return { label: group.label, visibleLinks }
            })

            const dynamicLinks =
              isAuthenticated && !isSuperAdmin
                ? DYNAMIC_PERMISSION_MENUS.filter((entry) => {
                  if (!hasPermission(entry.permission)) return false
                  if (shownLabels.has(entry.label)) return false
                  if (entry.aliases?.some((a) => shownLabels.has(a))) return false
                  return true
                }).map((entry) => entry.label)
                : []

            const renderGroups = [
              ...primaryGroups,
              ...(dynamicLinks.length > 0
                ? [{ label: 'ASSIGNED MODULES', visibleLinks: dynamicLinks }]
                : []),
            ]

            return renderGroups.map((group) => {
              const visibleLinks = group.visibleLinks
              if (visibleLinks.length === 0) return null
              return (
                <div className="nav-group" key={group.label}>
                  {!collapsed && <div className="nav-heading">{navText(language, group.label)}</div>}
                  {visibleLinks.map((link, i) => {
                    const Icon = iconFor(link, i)
                    const targetPath = routeForLink(role, link)
                    const subLinks = SIDEBAR_SUBMENUS[link]?.filter((sub) => {
                      const req = SIDEBAR_PERMISSION_MAP[sub]
                      return !req || hasPermission(req)
                    })
                    const hasChildren = Boolean(subLinks && subLinks.length > 0)
                    const childActive = Boolean(
                      subLinks?.some((sub) => location.pathname === routeForLink(role, sub)),
                    )
                    const isOpen = openMenus[link] ?? childActive
                    const active =
                      location.pathname === targetPath ||
                      childActive ||
                      ((link === 'Overview' || link === 'Executive Dashboard' || link === 'Academic Overview') &&
                        isDashboard)

                    return (
                      <div key={link}>
                        <button
                          className={`nav-link ${active && !hasChildren ? 'active' : active ? 'text-[#0c7a72] font-semibold' : ''}`}
                          onClick={() => {
                            if (hasChildren && !collapsed) {
                              setOpenMenus((prev) => ({ ...prev, [link]: !isOpen }))
                            } else {
                              go(targetPath)
                            }
                          }}
                          title={collapsed ? navText(language, link) : undefined}
                        >
                          <Icon size={16} />
                          {!collapsed && <span className="flex-1 truncate text-left">{navText(language, link)}</span>}
                          {!collapsed && hasChildren && (
                            isOpen ? <ChevronDown size={14} className="shrink-0 opacity-70" /> : <ChevronRight size={14} className="shrink-0 opacity-70" />
                          )}
                          {!collapsed && !hasChildren && link === 'Approval Workflows' && <i className="nav-count">2</i>}
                          {!collapsed && !hasChildren && link === 'Learning Gaps' && <i className="nav-count">3</i>}
                        </button>

                        {!collapsed && hasChildren && isOpen && (
                          <div className="ml-5 mt-0.5 space-y-0.5 border-l border-[#dce8e4] pl-2.5">
                            {subLinks!.map((sub) => {
                              const subPath = routeForLink(role, sub)
                              const subActive = location.pathname === subPath
                              return (
                                <button
                                  key={sub}
                                  type="button"
                                  onClick={() => go(subPath)}
                                  className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-[11px] transition ${subActive
                                    ? 'bg-[#e7f6f1] font-semibold text-[#0c7a72]'
                                    : 'font-medium text-[#5c7376] hover:bg-[#f4f9f7] hover:text-[#173f4a]'
                                    }`}
                                >
                                  <span className="truncate">{navText(language, sub)}</span>
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })
          })()}
        </nav>

        <div className="sidebar-bottom !pt-2">
          <div className="relative">
            {userMenuOpen && !collapsed && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setUserMenuOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 bottom-full left-0 z-40 mb-2 overflow-hidden rounded-xl border border-[#dce8e4] bg-white shadow-lg">
                  <div className="border-b border-[#edf3f0] bg-[#f8fbfa] px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-[#173f4a]">{displayCopy(demoName)}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {t(language, 'userMenu.active')}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] font-medium text-[#4b5563]">
                      {navText(language, role.label)}
                    </div>
                  </div>

                  <div className="p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false)
                        setModal('My profile')
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#334155] transition hover:bg-[#f1f7f5] hover:text-[#0B7A75]"
                    >
                      <Users size={14} />
                      <span>{t(language, 'userMenu.myProfile')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false)
                        setMobileMenu(false)
                        navigate(`${role.base}/settings`)
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#334155] transition hover:bg-[#f1f7f5] hover:text-[#0B7A75]"
                    >
                      <Settings2 size={14} />
                      <span>{t(language, 'settings')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false)
                        setModal('Help & support')
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#334155] transition hover:bg-[#f1f7f5] hover:text-[#0B7A75]"
                    >
                      <CircleHelp size={14} />
                      <span>{t(language, 'helpSupport')}</span>
                    </button>
                  </div>

                  <div className="border-t border-[#edf3f0] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false)
                        logout()
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                    >
                      <LogOut size={14} />
                      <span>{t(language, 'workspace.logout')}</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (collapsed) {
                  setModal('My profile')
                } else {
                  setUserMenuOpen((prev) => !prev)
                }
              }}
              aria-expanded={userMenuOpen}
              className={`user-card w-full !border-t-0 text-left transition hover:bg-[#f1f7f5] ${userMenuOpen ? 'bg-[#f1f7f5] ring-1 ring-[#0B7A75]/30' : ''
                }`}
            >
              <span className="user-avatar relative">
                {displayCopy(demoInitials)}
                <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
              </span>
              {!collapsed && (
                <>
                  <span className="user-meta">
                    <strong>{displayCopy(demoName)}</strong>
                    <small className="font-medium !text-[#4b5563]">{navText(language, role.label)}</small>
                  </span>
                  <MoreHorizontal size={17} className="text-[#64748b]" />
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {mobileMenu && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileMenu(false)}
          aria-label={ui('ui.close-navigation')}
        />
      )}

      <div
        className="main-column"
        style={
          roleId === 'student' && isLearningBoard
            ? { height: '100%', minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }
            : undefined
        }
      >
        <header className="topbar !justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              className="icon-button mobile-menu-btn shrink-0"
              onClick={() => setMobileMenu(true)}
              aria-label={ui('ui.open-menu')}
            >
              <Menu size={20} />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-base font-bold tracking-tight text-[#173f4a] sm:text-lg">
                {isDashboard
                  ? role.category === 'government'
                    ? t(language, 'govDashboardTitle')
                    : ui('ui.value1-overview', { value1: navText(language, role.label) })
                  : translateCurrentPage(current)}
              </h1>
              {pageHeaderCount !== null && !isDashboard && (
                <span className="inline-flex shrink-0 items-center rounded-full bg-[#eef8f6] px-2.5 py-0.5 text-xs font-bold text-[#0B7A75] ring-1 ring-[#b9ddd6]">
                  {pageHeaderCount}
                </span>
              )}
            </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {roleId !== 'student' && (
          <div className="hidden w-48 md:block xl:w-52">
            <SelectDropdown
              size="sm"
              value={session}
              onChange={setSession}
              options={sessionOptions.length > 0 ? sessionOptions : [{ value: session, label: session }]}
              placeholder="Session"
            />
          </div>
        )}

        <button
          className="inline-flex h-8 items-center gap-2 rounded-lg border border-[#dce8e4] bg-[#f8fbfa] px-2.5 text-xs text-[#5c7376] transition hover:border-[#0B7A75]/40 hover:text-[#173f4a]"
          onClick={() => setCommandOpen(true)}
        >
          <Search size={14} />
          <span className="hidden max-w-[95px] truncate xl:inline">{t(language, 'searchPlaceholder')}</span>
          <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#64748b] ring-1 ring-[#dce8e4]">
            {ui('ui.k')}
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setAssistantOpen(!assistantOpen)}
          aria-label={ui('ui.open-ai-assistant')}
          title={ui('ui.open-ai-assistant')}
          className={`no-print inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
            assistantOpen
              ? 'border-[#0B7A75] bg-[#0B7A75] text-white'
              : 'border-[#c8e6de] bg-[#eef8f6] text-[#0B7A75] hover:bg-[#dff2ee]'
          }`}
        >
          <Sparkles size={15} />
        </button>

        <div className="relative">
          <button
            className="icon-button !h-8 !w-8"
            title={ui('ui.notifications')}
            onClick={() => {
              const next = !notificationsOpen
              setNotificationsOpen(next)
              if (next) void fetchLiveNotifications()
            }}
          >
            <Bell size={16} />
            {(authUser ? liveUnreadCount : unreadNotifications) > 0 && <i className="notification-dot" />}
          </button>
          {notificationsOpen && (
            <div className="popover notif-pop">
              <div className="popover-head">
                <strong>{ui('ui.notifications')}</strong>
                <button
                  onClick={() => {
                    markAllNotificationsRead()
                    if (authUser) {
                      setLiveUnreadCount(0)
                      setLiveNotifs((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })))
                      void apiPost('/api/communications/notifications/read-all', {})
                    }
                  }}
                >
                  {ui('ui.mark-all-read')}
                </button>
              </div>
              {authUser && liveNotifs.length > 0 ? (
                liveNotifs.map((n) => (
                  <button
                    key={n.id}
                    className={`notif-item w-full text-left hover:bg-[#f6fbf9] ${!n.readAt ? 'bg-[#f4fbf9]' : ''}`}
                    onClick={() => {
                      if (!n.readAt) {
                        setLiveUnreadCount((c) => Math.max(0, c - 1))
                        setLiveNotifs((prev) =>
                          prev.map((item) => (item.id === n.id ? { ...item, readAt: new Date().toISOString() } : item)),
                        )
                        void apiPatch(`/api/communications/notifications/${n.id}/read`, {})
                      }
                      setNotificationsOpen(false)
                    }}
                  >
                    <span className="notif-icon aqua">
                      <Megaphone size={15} />
                    </span>
                    <span>
                      <b>{n.title}</b>
                      <small>{n.body}</small>
                      {Array.isArray(n.customFields) && n.customFields.length > 0 && (
                        <small className="block text-[#0B7A75]">
                          {n.customFields.map((f) => `${f.key}: ${f.value}`).join(' · ')}
                        </small>
                      )}
                    </span>
                  </button>
                ))
              ) : (
                [
                  {
                    t: '2 Readiness reviews pending approval',
                    s: 'Approval Workflows · 18 min ago',
                    I: ClipboardCheck,
                    c: 'aqua',
                    to: `${role.category === 'government' ? role.base : '/app/department'}/approval-workflows`,
                  },
                  {
                    t: 'Circular DIR-SE/2026/114 published',
                    s: 'Midline Baseline Window · 2 hours ago',
                    I: Megaphone,
                    c: 'peach',
                    to: `${role.category === 'government' ? role.base : '/app/department'}/circular-management`,
                  },
                  {
                    t: 'Data Quality check detected 2 open flags',
                    s: 'School Registry & Devices · Yesterday',
                    I: FileCheck2,
                    c: 'lime',
                    to: `${role.category === 'government' ? role.base : '/app/department'}/data-quality`,
                  },
                ].map(({ t: title, s, I, c, to }) => (
                  <button
                    key={title}
                    className="notif-item w-full text-left hover:bg-[#f6fbf9]"
                    onClick={() => {
                      setNotificationsOpen(false)
                      go(to)
                    }}
                  >
                    <span className={`notif-icon ${c}`}>
                      <I size={15} />
                    </span>
                    <span>
                      <b>{displayCopy(title)}</b>
                      <small>{displayCopy(s)}</small>
                    </span>
                  </button>
                ))
              )}
              <button
                className="notif-footer"
                onClick={() => {
                  setNotificationsOpen(false)
                  go('/app/department/audit-trails')
                }}
              >
                {ui('ui.open-audit-activity-log')}{' '} <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>

        <button className="icon-button !h-8 !w-8" title={ui('ui.toggle-theme')} onClick={toggleDark}>
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dce8e4] bg-white px-2.5 text-xs font-semibold text-[#173f4a] transition hover:bg-[#f4f9f7]"
          type="button"
          aria-label={t(language, 'workspace.logout')}
          title={t(language, 'workspace.logout')}
          onClick={logout}
        >
          <LogOut size={14} aria-hidden="true" />
          <span className="hidden sm:inline">{t(language, 'workspace.logout')}</span>
        </button>
      </div>
        </header>

    <main
      className="page-content"
      style={
        roleId === 'student' && isLearningBoard
          ? { padding: 0, display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden', height: 'calc((100vh / 1.28) - 58px)' }
          : undefined
      }
    >
      {children}
    </main>
      </div>

      <AnimatePresence>
        {assistantOpen && (
          <AssistantDrawer
            close={() => setAssistantOpen(false)}
            contextLabel={`${navText(language, role.label)} · ${current}`}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {commandOpen && (
          <CommandPalette
            close={() => setCommandOpen(false)}
            role={role}
            go={go}
            openAssistant={() => {
              setCommandOpen(false)
              setAssistantOpen(true)
            }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {modal && <GlobalModal title={modal} close={() => setModal('')} />}
      </AnimatePresence>
      <SuccessToast message={toast ? displayCopy(toast) : null} onClose={clearToast} />
    </div>
  )
}
