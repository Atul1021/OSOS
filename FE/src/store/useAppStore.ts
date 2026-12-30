import { create } from 'zustand'
import { languageCode } from '../i18n/translations'
import { logoutAuth, type AuthUser } from '../services/authClient'
import type { HierarchyLevelId, LanguageCode } from '../types/gov'

export interface AppScopeFilter {
  level: HierarchyLevelId
  stateId: string
  districtId: string
  blockId: string
  clusterId: string
  schoolId: string
}

interface AppState {
  roleId: string
  authUser: AuthUser | null
  demoMode: boolean
  dark: boolean
  language: LanguageCode
  demoSignedOut: boolean
  session: string
  workspaceName: string
  collapsed: boolean
  mobileMenu: boolean
  assistantOpen: boolean
  notificationsOpen: boolean
  commandOpen: boolean
  modal: string
  toast: string
  unreadNotifications: number
  studentQuests: { id: string; label: string; done: boolean }[]
  scope: AppScopeFilter
  setRoleId: (id: string) => void
  setAuthUser: (user: AuthUser | null) => void
  enterDemo: (roleId: string) => void
  logoutDemo: () => void
  toggleDark: () => void
  setLanguage: (lang: LanguageCode) => void
  setSession: (session: string) => void
  setWorkspaceName: (name: string) => void
  toggleCollapsed: () => void
  setMobileMenu: (v: boolean) => void
  setAssistantOpen: (v: boolean) => void
  setNotificationsOpen: (v: boolean) => void
  setCommandOpen: (v: boolean) => void
  setModal: (m: string) => void
  notify: (msg: string) => void
  pageHeaderCount: number | null
  setPageHeaderCount: (count: number | null) => void
  clearToast: () => void
  markAllNotificationsRead: () => void
  toggleStudentQuest: (id: string) => void
  setScope: (next: Partial<AppScopeFilter>) => void
  resetScope: () => void
}

const DEFAULT_SCOPE: AppScopeFilter = {
  level: 'state',
  stateId: 'state-cp',
  districtId: '',
  blockId: '',
  clusterId: '',
  schoolId: '',
}

const languagePreference = 'learniq.interface-language'
const demoExitKey = 'learniq.demo-signed-out'
const demoSessionKey = 'learniq.demo-active'
const defaultWorkspace = 'Directorate of SIOS, Odisha'
const defaultSession = '2026–27'

function savedLanguage(): LanguageCode {
  try {
    return languageCode(localStorage.getItem(languagePreference))
  } catch {
    return 'en'
  }
}

function signedOutOfDemo(): boolean {
  try {
    return sessionStorage.getItem(demoExitKey) === 'true'
  } catch {
    return false
  }
}

function inDemoSession(): boolean {
  try {
    return sessionStorage.getItem(demoSessionKey) === 'true'
  } catch {
    return false
  }
}

function saveDemoExit(signedOut: boolean) {
  try {
    if (signedOut) sessionStorage.setItem(demoExitKey, 'true')
    else sessionStorage.removeItem(demoExitKey)
  } catch {
    // The in-memory session state still works when storage is restricted.
  }
}

function saveDemoSession(active: boolean) {
  try {
    if (active) sessionStorage.setItem(demoSessionKey, 'true')
    else sessionStorage.removeItem(demoSessionKey)
  } catch {
    // Keep the current session working when browser storage is unavailable.
  }
}

export const useAppStore = create<AppState>((set) => ({
  roleId: 'student',
  authUser: null,
  demoMode: inDemoSession() && !signedOutOfDemo(),
  dark: false,
  language: savedLanguage(),
  demoSignedOut: signedOutOfDemo(),
  session: defaultSession,
  workspaceName: defaultWorkspace,
  collapsed: false,
  mobileMenu: false,
  assistantOpen: false,
  notificationsOpen: false,
  commandOpen: false,
  modal: '',
  toast: '',
  unreadNotifications: 3,
  studentQuests: [
    { id: 'q1', label: 'Warm up', done: true },
    { id: 'q2', label: 'Learn something new', done: false },
    { id: 'q3', label: 'Practice 5 questions', done: false },
  ],
  scope: DEFAULT_SCOPE,
  setRoleId: (roleId) => set({ roleId }),
  setAuthUser: (authUser) => {
    if (authUser) saveDemoSession(false)
    set((state) => ({
      authUser,
      demoMode: authUser ? false : state.demoMode,
      roleId: authUser?.roleId ?? state.roleId,
      demoSignedOut: authUser ? false : state.demoSignedOut,
    }))
  },
  enterDemo: (roleId) => {
    saveDemoExit(false)
    saveDemoSession(true)
    set({ roleId, demoMode: true, demoSignedOut: false })
  },
  logoutDemo: () => {
    saveDemoExit(true)
    saveDemoSession(false)
    void logoutAuth()
    set({
      demoSignedOut: true,
      authUser: null,
      demoMode: false,
      roleId: 'student',
      workspaceName: defaultWorkspace,
      session: defaultSession,
      scope: DEFAULT_SCOPE,
      mobileMenu: false,
      assistantOpen: false,
      notificationsOpen: false,
      commandOpen: false,
      modal: '',
      toast: '',
    })
  },
  toggleDark: () => set((s) => ({ dark: !s.dark })),
  setLanguage: (language) => {
    try {
      localStorage.setItem(languagePreference, language)
    } catch {
      // Keep the current session working when browser storage is restricted.
    }
    set({ language })
  },
  setSession: (session) => set({ session }),
  setWorkspaceName: (workspaceName) => set({ workspaceName }),
  toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
  setMobileMenu: (mobileMenu) => set({ mobileMenu }),
  setAssistantOpen: (assistantOpen) => set({ assistantOpen }),
  setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  setModal: (modal) => set({ modal }),
  notify: (toast) => set({ toast, modal: '' }),
  pageHeaderCount: null,
  setPageHeaderCount: (pageHeaderCount) => set({ pageHeaderCount }),
  clearToast: () => set({ toast: '' }),
  markAllNotificationsRead: () =>
    set({
      unreadNotifications: 0,
      notificationsOpen: false,
      toast: 'All notifications marked as read',
    }),
  toggleStudentQuest: (id) =>
    set((s) => ({
      studentQuests: s.studentQuests.map((q) => (q.id === id ? { ...q, done: !q.done } : q)),
    })),
  setScope: (next) => set((s) => ({ scope: { ...s.scope, ...next } })),
  resetScope: () => set({ scope: DEFAULT_SCOPE }),
}))
