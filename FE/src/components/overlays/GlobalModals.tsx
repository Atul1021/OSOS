import { useUiCopy } from '../../i18n/useUiCopy'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Check, Plus, Sparkles, X } from 'lucide-react'
import { ROLES } from '../../config/roles'
import { demoProfile, LANGUAGES, LANGUAGE_LABELS, navText, t } from '../../i18n/translations'
import { useAppStore } from '../../store/useAppStore'

export function GlobalModal({
  title,
  close,
}: {
  title: string
  close: () => void
}) {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const roleId = useAppStore((s) => s.roleId)
  const setRoleId = useAppStore((s) => s.setRoleId)
  const workspaceName = useAppStore((s) => s.workspaceName)
  const setWorkspaceName = useAppStore((s) => s.setWorkspaceName)
  const session = useAppStore((s) => s.session)
  const setSession = useAppStore((s) => s.setSession)
  const dark = useAppStore((s) => s.dark)
  const toggleDark = useAppStore((s) => s.toggleDark)
  const language = useAppStore((s) => s.language)
  const authUser = useAppStore((s) => s.authUser)
  const fallbackProfile = demoProfile(language, roleId)
  const profile = authUser?.displayName
    ? {
        ...fallbackProfile,
        name: authUser.displayName,
      }
    : fallbackProfile
  const setLanguage = useAppStore((s) => s.setLanguage)
  const notify = useAppStore((s) => s.notify)

  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [selectedSession, setSelectedSession] = useState(session)

  const isRole = false
  const isWorkspace = title === 'Switch workspace'
  const isSettings = title === 'Settings'
  const isSession = title === 'Academic session'
  const isCreate = title.startsWith('Create ')

  const govRoles = ROLES.filter((r) => r.category === 'government')
  const coreRoles = ROLES.filter((r) => r.category !== 'government')
  const currentRole = ROLES.find((role) => role.id === roleId)
  const canOpenMasters = ['academic', 'organization', 'department', 'mis-officer', 'academic-expert', 'super-admin'].includes(roleId)

  const pickRole = (id: string, base: string) => {
    if (import.meta.env.PROD) {
      close()
      return
    }
    setRoleId(id)
    close()
    navigate(`${base}/dashboard`)
  }

  if (title === 'Switch role') {
    return null
  }

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={close}
    >
      <motion.div
        className="modal-card"
        style={isRole ? { width: 'min(640px, 100%)' } : undefined}
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <span className="section-kicker">
              {isRole ? ui('ui.role-scope-preview') : isWorkspace ? ui('ui.workspaces') : t(language, 'settings.workspace')}
            </span>
            <h3>{navText(language, title)}</h3>
          </div>
          <button className="icon-button" onClick={close} aria-label={t(language, 'settings.close')}>
            <X size={18} />
          </button>
        </div>

        {isRole ? (
          <>
            <p className="modal-desc">
              {ui('ui.switch-between-government-department-roles-and-core-school-pal')}
            </p>
            <div className="mb-2 text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
              {ui('ui.government-education-roles-phase-2')}
            </div>
            <div className="role-picker mb-4">
              {govRoles.map((r) => (
                <button
                  key={r.id}
                  className={roleId === r.id ? 'selected' : ''}
                  onClick={() => pickRole(r.id, r.base)}
                >
                  <span className="picker-role-icon">
                    <r.icon size={15} />
                  </span>
                  <span>{navText(language, r.label)}</span>
                  {roleId === r.id && <Check size={15} />}
                </button>
              ))}
            </div>
            <div className="mb-2 text-[10px] font-bold tracking-wider text-[#6e8a8d] uppercase">
              {ui('ui.school-core-roles')}
            </div>
            <div className="role-picker">
              {coreRoles.map((r) => (
                <button
                  key={r.id}
                  className={roleId === r.id ? 'selected' : ''}
                  onClick={() => pickRole(r.id, r.base)}
                >
                  <span className="picker-role-icon">
                    <r.icon size={15} />
                  </span>
                  <span>{navText(language, r.label)}</span>
                  {roleId === r.id && <Check size={15} />}
                </button>
              ))}
            </div>
          </>
        ) : isWorkspace ? (
          <>
            <p className="modal-desc">{ui('ui.choose-an-institutional-or-department-tenant-workspace-to-explore')}</p>
            {[
              ['Coastal Pradesh Education Dept.', 'State Government MIS & PAL Tenant', 'CP'],
              ['Northstar Academy', 'School Demo Workspace', 'NA'],
              ['Kaveri Delta District Office', 'District Nodal Tenant', 'KD'],
            ].map(([name, sub, code], i) => (
              <button
                key={name}
                className={`workspace-option ${workspaceName === name ? 'selected' : ''}`}
                onClick={() => {
                  setWorkspaceName(name)
                  notify(ui('ui.switched-workspace-to-value1', { value1: name }))
                }}
              >
                <span className={`org-avatar ${i ? 'org-alt' : ''}`}>{displayCopy(code)}</span>
                <span>
                  <b>{displayCopy(name)}</b>
                  <small>{displayCopy(sub)}</small>
                </span>
                {workspaceName === name && <Check size={16} />}
              </button>
            ))}
          </>
        ) : isSettings ? (
          <div className="mt-3 space-y-3 text-xs">
            {currentRole && (
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-lg border border-[#e8efec] p-3 text-left font-bold text-[#173f4a]"
                onClick={() => {
                  close()
                  navigate(`${currentRole.base}/settings/homepage`)
                }}
              >
                {ui('settings.homepage.title')} <ArrowRight size={14} />
              </button>
            )}
            {canOpenMasters && currentRole && (
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-lg border border-[#e8efec] p-3 text-left font-bold text-[#173f4a]"
                onClick={() => {
                  close()
                  navigate(`${currentRole.base}/settings/master-management`)
                }}
              >
                {t(language, 'masterManagement')} <ArrowRight size={14} />
              </button>
            )}
            <div className="flex items-center justify-between rounded-lg border border-[#e8efec] p-3">
              <div>
                <div className="font-bold text-[#173f4a]">{t(language, 'settings.theme')}</div>
                <div className="text-[11px] text-[#7c9496]">{t(language, 'settings.themeDescription')}</div>
              </div>
              <button className="button-quiet" onClick={toggleDark}>
                {t(language, dark ? 'settings.light' : 'settings.dark')}
              </button>
            </div>
            <div className="rounded-lg border border-[#e8efec] p-3">
              <div className="font-bold text-[#173f4a]">{t(language, 'language')}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {LANGUAGES.map((code) => (
                  <button
                    key={code}
                    onClick={() => {
                      setLanguage(code)
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      language === code
                        ? 'border-[#087ea4] bg-[#eaf7f2] text-[#087ea4]'
                        : 'border-[#e3ece8] text-[#5c787b]'
                    }`}
                  >
                    {displayCopy(LANGUAGE_LABELS[code])}
                  </button>
                ))}
              </div>
            </div>
            <div className="modal-actions">
              <button
                className="button-quiet"
                onClick={() => {
                  close()
                  navigate('/app/department/implementation-checklist')
                }}
              >
                {t(language, 'settings.routes')}
              </button>
              <button className="button-primary" onClick={close}>
                {t(language, 'settings.done')} <Check size={14} />
              </button>
            </div>
          </div>
        ) : isCreate ? (
          <>
            <p className="modal-desc">{ui('ui.create-a-new-item-in-your-simulated-demo-workspace')}</p>
            <label className="modal-field">
              {ui('ui.name')}
              <input
                value={value}
                onChange={(e) => {
                  setValue(e.target.value)
                  setError('')
                }}
                placeholder={ui('ui.enter-value1-name', { value1: title.replace('Create ', '').toLowerCase() })}
              />
            </label>
            <label className="modal-field">
              {ui('masters.description')}
              <textarea placeholder={ui('ui.add-a-little-more-detail')} />
            </label>
            {error && <p className="validation-text">{displayCopy(error)}</p>}
            <div className="modal-actions">
              <button className="button-quiet" onClick={close}>
                {ui('masters.cancel')}
              </button>
              <button
                className="button-primary"
                onClick={() =>
                  value.trim()
                    ? notify(ui('ui.value1-created-in-demo-workspace', { value1: value }))
                    : setError('Please enter a name to continue')
                }
              >
                <Plus size={15} /> {' '}{ui('ui.create')}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="modal-desc">
              {isSession ? ui('ui.choose-the-academic-session-used-across-dashboards-and-reports') : title === 'Help & support' ? ui('ui.explore-phase-2-guides-helpdesk-ticketing-or-open-the') : ui('ui.review-and-update-your-workspace-settings')}
            </p>
            {isSession && (
              <div className="session-options">
                {['2024–25', '2023–24', '2025–26 (Planned)'].map((s, i) => (
                  <button
                    key={s}
                    className={selectedSession === s ? 'selected' : ''}
                    onClick={() => setSelectedSession(s)}
                  >
                    {displayCopy(s)}
                    {i === 0 && <small>{ui('ui.current-session-active')}</small>}
                    {selectedSession === s && <Check size={15} />}
                  </button>
                ))}
              </div>
            )}
            {title === 'Quick actions' && (
              <div className="quick-modal-grid">
                {[
                  { label: 'School Registry', path: '/app/department/school-registry' },
                  { label: 'Master Management', path: '/app/department/settings/master-management' },
                  { label: 'MIS Reports', path: '/app/department/mis-reports' },
                  { label: 'Bulk Data Import', path: '/app/department/bulk-data-import' },
                ].map((item) => (
                  <button
                    key={item.label}
                    onClick={() => {
                      close()
                      navigate(item.path)
                    }}
                  >
                    <Sparkles size={15} />
                    {displayCopy(item.label)}
                    <ArrowRight size={13} />
                  </button>
                ))}
              </div>
            )}
            {title === 'My profile' && (
              <div className="profile-summary">
                <span className="user-avatar large">{displayCopy(profile.initials)}</span>
                <span>
                  <b>{displayCopy(profile.name)}</b>
                  <small>
                    {ui('ui.role')}{' '} {ROLES.find((r) => r.id === roleId)?.label ?? roleId} · {displayCopy(workspaceName)}
                  </small>
                </span>
              </div>
            )}
            {!isSession && title !== 'Quick actions' && title !== 'My profile' && (
              <div className="modal-preview">
                <span className="preview-icon">
                  <Sparkles size={18} />
                </span>
                <div>
                  <b>{displayCopy(title)}</b>
                  <small>{ui('ui.simulated-phase-2-preview-zero-live-pii')}</small>
                </div>
              </div>
            )}
            <div className="modal-actions">
              <button className="button-quiet" onClick={close}>
                {ui('settings.close')}
              </button>
              <button
                className="button-primary"
                onClick={() => {
                  if (isSession) setSession(selectedSession)
                  notify(isSession ? ui('ui.academic-session-switched-to-value1', { value1: selectedSession }) : ui('ui.value1-updated', { value1: title }))
                }}
              >
                {isSession ? ui('ui.apply-session') : ui('ui.got-it')} <Check size={15} />
              </button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}
