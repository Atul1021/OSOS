import { useState } from 'react'
import { Globe, Moon, Settings2, Sun, UserCheck } from 'lucide-react'
import { UiCard } from '../../components/ui/primitives'
import { LANGUAGES, LANGUAGE_LABELS, t } from '../../i18n/translations'
import { useAppStore } from '../../store/useAppStore'
import { LandingConfigMasterPanel } from '../gov/LandingConfigMasterPanel'
import { ProfileSessionsPage } from './ProfileSessionsPage'

type SettingsTab = 'general' | 'profile' | 'landing'

export function SettingsPage() {
  const roleId = useAppStore((s) => s.roleId)
  const dark = useAppStore((s) => s.dark)
  const toggleDark = useAppStore((s) => s.toggleDark)
  const language = useAppStore((s) => s.language)
  const setLanguage = useAppStore((s) => s.setLanguage)
  const session = useAppStore((s) => s.session)
  const setSession = useAppStore((s) => s.setSession)
  const workspaceName = useAppStore((s) => s.workspaceName)
  const setWorkspaceName = useAppStore((s) => s.setWorkspaceName)
  const notify = useAppStore((s) => s.notify)

  const canManagePortal = [
    'school',
    'department',
    'state-nodal',
    'state-admin',
    'district-nodal',
    'block-nodal',
    'mis-officer',
    'academic-expert',
    'organization',
    'super-admin',
    'academic-reviewer',
    'content-creator',
  ].includes(roleId)

  const [tab, setTab] = useState<SettingsTab>('general')
  const [wsInput, setWsInput] = useState(workspaceName)

  const tabs: { key: SettingsTab; label: string; icon: typeof Settings2; adminOnly?: boolean }[] = [
    { key: 'general', label: 'General & Workspace', icon: Settings2 },
    { key: 'profile', label: t(language, 'sios004.profileTab'), icon: UserCheck },
    { key: 'landing', label: 'Landing Page', icon: Globe, adminOnly: true },
  ]

  const visibleTabs = tabs.filter((item) => !item.adminOnly || canManagePortal)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#f1f5f4] p-1.5">
        {visibleTabs.map((item) => {
          const active = tab === item.key
          const Icon = item.icon
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition ${
                active
                  ? 'bg-white font-semibold text-[#173f4a] shadow-sm'
                  : 'font-medium text-[#5c7376] hover:text-[#173f4a]'
              }`}
            >
              <Icon size={14} />
              {item.label}
            </button>
          )
        })}
      </div>

      {tab === 'profile' && <ProfileSessionsPage />}

      {tab === 'general' && (
        <div className="grid gap-4 md:grid-cols-2">
          <UiCard>
            <h2 className="text-sm font-bold text-[#173f4a]">Appearance &amp; Language</h2>
            <div className="mt-4 space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-[#e7eeec] p-3">
                <div>
                  <div className="font-semibold text-[#173f4a]">Interface Theme</div>
                  <div className="text-[#647d80]">Switch between light and dark workspace theme</div>
                </div>
                <button type="button" className="button-outline" onClick={toggleDark}>
                  {dark ? <Sun size={14} /> : <Moon size={14} />}
                  {dark ? 'Light Mode' : 'Dark Mode'}
                </button>
              </div>
              <label className="block">
                <span className="font-semibold text-[#3f5f63]">Interface Language</span>
                <select
                  value={language}
                  onChange={(e) => {
                    const next = e.target.value as (typeof LANGUAGES)[number]
                    setLanguage(next)
                    notify(`Interface language switched to ${LANGUAGE_LABELS[next]}`)
                  }}
                  className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] bg-white px-3"
                >
                  {LANGUAGES.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </UiCard>

          <UiCard>
            <h2 className="text-sm font-bold text-[#173f4a]">Workspace &amp; Academic Session</h2>
            <div className="mt-4 space-y-4 text-xs">
              <label className="block">
                <span className="font-semibold text-[#3f5f63]">Academic Session</span>
                <select
                  value={session}
                  onChange={(e) => {
                    setSession(e.target.value)
                    notify(`Academic session set to ${e.target.value}`)
                  }}
                  className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] bg-white px-3"
                >
                  <option value="2026–27">2026–27</option>
                  <option value="2025–26">2025–26</option>
                  <option value="2024–25">2024–25</option>
                </select>
              </label>
              <label className="block">
                <span className="font-semibold text-[#3f5f63]">Workspace Display Label</span>
                <div className="mt-1 flex gap-2">
                  <input
                    value={wsInput}
                    onChange={(e) => setWsInput(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-[#dce8e4] px-3"
                  />
                  <button
                    type="button"
                    className="button-primary h-9"
                    onClick={() => {
                      if (!wsInput.trim()) return
                      setWorkspaceName(wsInput.trim())
                      notify('Workspace label updated')
                    }}
                  >
                    Save
                  </button>
                </div>
              </label>
            </div>
          </UiCard>
        </div>
      )}

      {tab === 'landing' && canManagePortal && <LandingConfigMasterPanel />}
    </div>
  )
}
