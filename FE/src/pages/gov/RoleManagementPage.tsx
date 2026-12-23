import { useUiCopy } from '../../i18n/useUiCopy'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Save, ShieldCheck } from 'lucide-react'
import { LiveRbacPanel } from '../../components/auth/LiveRbacPanel'
import { SimulatedBanner, UiCard } from '../../components/ui/primitives'
import { ROLES } from '../../config/roles'
import { useAppStore } from '../../store/useAppStore'
import { useGovStore } from '../../store/useGovStore'
import type { HierarchyLevelId, ModulePermissionKey, PermissionAction, RoleScopeConfig } from '../../types/gov'

const MODULES: { key: ModulePermissionKey; label: string }[] = [
  { key: 'dashboard', label: 'Executive Dashboards' },
  { key: 'hierarchy', label: 'Admin Hierarchy' },
  { key: 'masters', label: 'Master Management' },
  { key: 'roles', label: 'Role Management' },
  { key: 'schools', label: 'School Registry' },
  { key: 'programmes', label: 'Programmes' },
  { key: 'operations', label: 'Operational Workflows' },
  { key: 'reports', label: 'MIS Report Center' },
  { key: 'audit', label: 'Audit Trails' },
]

const ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'export']

export function RoleManagementPage() {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const roleScopes = useGovStore((s) => s.roleScopes)
  const updateRoleScope = useGovStore((s) => s.updateRoleScope)
  const hierarchyNodes = useGovStore((s) => s.hierarchyNodes)
  const masters = useGovStore((s) => s.masters)
  const setRoleId = useAppStore((s) => s.setRoleId)
  const notify = useAppStore((s) => s.notify)
  const authUser = useAppStore((s) => s.authUser)

  const [selectedRoleId, setSelectedRoleId] = useState('state-nodal')
  const [draftScope, setDraftScope] = useState<RoleScopeConfig>(() => roleScopes['state-nodal'])
  const [viewMode, setViewMode] = useState<'live' | 'scope'>(() => (authUser ? 'live' : 'scope'))

  const institutionalTypes = useMemo(
    () =>
      masters
        .filter((m) => m.category === 'institutional' && m.subType === 'School Type' && m.status === 'Active')
        .map((m) => m.name),
    [masters],
  )

  const selectRole = (id: string) => {
    setSelectedRoleId(id)
    setDraftScope(structuredClone(roleScopes[id]))
  }

  const selectedRole = ROLES.find((r) => r.id === selectedRoleId) ?? ROLES[0]

  const toggleInstitutional = (label: string) => {
    setDraftScope((prev) => ({
      ...prev,
      institutionalScope: prev.institutionalScope.includes(label)
        ? prev.institutionalScope.filter((x) => x !== label)
        : [...prev.institutionalScope, label],
    }))
  }

  const toggleGrade = (label: string) => {
    setDraftScope((prev) => ({
      ...prev,
      academicGrades: prev.academicGrades.includes(label)
        ? prev.academicGrades.filter((x) => x !== label)
        : [...prev.academicGrades, label],
    }))
  }

  const togglePerm = (mod: ModulePermissionKey, act: PermissionAction) => {
    setDraftScope((prev) => ({
      ...prev,
      modulePermissions: {
        ...prev.modulePermissions,
        [mod]: {
          ...prev.modulePermissions[mod],
          [act]: !prev.modulePermissions[mod][act],
        },
      },
    }))
  }

  const unitOptions = hierarchyNodes.filter((n) => n.level === draftScope.geographicLevel)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setViewMode('live')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
            viewMode === 'live' ? 'bg-[#006d71] text-white' : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          Live RBAC &amp; Permissions
        </button>
        <button
          type="button"
          onClick={() => setViewMode('scope')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
            viewMode === 'scope' ? 'bg-[#006d71] text-white' : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          Geo &amp; Academic Scope Matrix
        </button>
      </div>

      {viewMode === 'live' ? (
        <LiveRbacPanel />
      ) : (
        <>
      <SimulatedBanner label={ui('ui.government-role-access-scope-governance-geographic-institutional-academic-module')} />

      <div className="grid gap-4 lg:grid-cols-[290px_1fr]">
        {/* Role Directory (13 Configured SIOS Roles) */}
        <UiCard className="p-3">
          <div className="mb-2 text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            SIOS ODISHA ROLES ({ROLES.length})
          </div>
          <div className="space-y-1">
            {ROLES.map((r) => {
              const active = r.id === selectedRoleId
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => selectRole(r.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    active ? 'bg-[#eaf7f2] font-bold text-[#067e84]' : 'text-[#4e6b6e] hover:bg-[#f4f9f7]'
                  }`}
                >
                  <r.icon size={15} />
                  <span className="truncate">{displayCopy(r.label)}</span>
                </button>
              )
            })}
          </div>
        </UiCard>

        {/* Scope Configuration Editor */}
        <div className="space-y-4">
          <UiCard>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
                  <ShieldCheck size={13} /> {selectedRole.category.toUpperCase()} {' '}{ui('ui.role-2')}
                </div>
                <h2 className="mt-1 font-[Manrope] text-lg font-bold text-[#173f4a]">{displayCopy(selectedRole.label)}</h2>
                <p className="mt-0.5 text-xs text-[#698487]">{displayCopy(selectedRole.description)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="button-outline"
                  onClick={() => {
                    setRoleId(selectedRole.id)
                    navigate(`${selectedRole.base}/dashboard`)
                  }}
                >
                  {ui('ui.preview-as-role')}{' '} <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => {
                    updateRoleScope(selectedRole.id, draftScope)
                    notify(ui('ui.saved-access-scope-for-value1', { value1: selectedRole.label }))
                  }}
                >
                  <Save size={14} /> {' '}{ui('ui.save-scope')}
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {/* Geographic Scope */}
              <div className="rounded-xl border border-[#e6efec] bg-[#f9fcfb] p-3 text-xs">
                <div className="text-[10px] font-bold tracking-wider text-[#6e8a8d] uppercase">
                  {ui('ui.1-geographic-scope')}
                </div>
                <label className="mt-2 grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.jurisdiction-level')}
                  <select
                    value={draftScope.geographicLevel}
                    onChange={(e) =>
                      setDraftScope((p) => ({
                        ...p,
                        geographicLevel: e.target.value as HierarchyLevelId,
                        assignedUnitIds: [],
                      }))
                    }
                    className="h-8 rounded-lg border border-[#dce8e4] bg-white px-2"
                  >
                    {['state', 'district', 'block', 'cluster', 'school'].map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mt-2 grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.assigned-unit')}
                  <select
                    value={draftScope.assignedUnitIds[0] ?? ''}
                    onChange={(e) =>
                      setDraftScope((p) => ({
                        ...p,
                        assignedUnitIds: e.target.value ? [e.target.value] : [],
                      }))
                    }
                    className="h-8 rounded-lg border border-[#dce8e4] bg-white px-2"
                  >
                    <option value="">{ui('ui.all-units-at-level')}</option>
                    {unitOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {displayCopy(u.name)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Institutional Scope */}
              <div className="rounded-xl border border-[#e6efec] bg-[#f9fcfb] p-3 text-xs">
                <div className="text-[10px] font-bold tracking-wider text-[#6e8a8d] uppercase">
                  {ui('ui.2-institutional-scope')}
                </div>
                <div className="mt-2 space-y-1.5">
                  {['All Government Schools', ...institutionalTypes].map((label) => {
                    const checked = draftScope.institutionalScope.includes(label)
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleInstitutional(label)}
                        className="flex w-full items-center gap-2 rounded-lg border border-[#e5eeeb] bg-white px-2.5 py-1.5 text-left text-[11px]"
                      >
                        <span
                          className={`grid h-4 w-4 place-items-center rounded border ${
                            checked ? 'border-[#087ea4] bg-[#087ea4] text-white' : 'border-[#c6d6d2]'
                          }`}
                        >
                          {checked && <Check size={11} />}
                        </span>
                        <span className="truncate text-[#2d5156]">{displayCopy(label)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Academic Scope */}
              <div className="rounded-xl border border-[#e6efec] bg-[#f9fcfb] p-3 text-xs">
                <div className="text-[10px] font-bold tracking-wider text-[#6e8a8d] uppercase">
                  {ui('ui.3-academic-scope')}
                </div>
                <div className="mt-2 space-y-1.5">
                  {[
                    'Grades 1–3 (FLN)',
                    'Grades 4–5 (Preparatory)',
                    'Grades 6–8 (Middle)',
                    'Grades 9–12 (Secondary)',
                  ].map((band) => {
                    const checked = draftScope.academicGrades.includes(band)
                    return (
                      <button
                        key={band}
                        type="button"
                        onClick={() => toggleGrade(band)}
                        className="flex w-full items-center gap-2 rounded-lg border border-[#e5eeeb] bg-white px-2.5 py-1.5 text-left text-[11px]"
                      >
                        <span
                          className={`grid h-4 w-4 place-items-center rounded border ${
                            checked ? 'border-[#087ea4] bg-[#087ea4] text-white' : 'border-[#c6d6d2]'
                          }`}
                        >
                          {checked && <Check size={11} />}
                        </span>
                        <span className="truncate text-[#2d5156]">{displayCopy(band)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </UiCard>

          {/* Module Access Matrix */}
          <UiCard className="overflow-x-auto p-0">
            <div className="border-b border-[#edf2ef] px-4 py-3">
              <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
                {ui('ui.4-module-level-access-matrix')}
              </div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                {ui('ui.granular-capabilities-for')}{' '} {displayCopy(selectedRole.label)}
              </h3>
            </div>
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#edf2ef] bg-[#f8fbfa] text-[10px] font-bold tracking-wider text-[#7e9698] uppercase">
                  <th className="px-4 py-2.5">{ui('ui.module')}</th>
                  {ACTIONS.map((a) => (
                    <th key={a} className="px-3 py-2.5 text-center capitalize">
                      {displayCopy(a)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MODULES.map((m) => (
                  <tr key={m.key} className="border-b border-[#f1f5f3]">
                    <td className="px-4 py-2.5 font-semibold text-[#173f4a]">{displayCopy(m.label)}</td>
                    {ACTIONS.map((act) => {
                      const allowed = draftScope.modulePermissions[m.key]?.[act] ?? false
                      return (
                        <td key={act} className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => togglePerm(m.key, act)}
                            aria-label={`${m.label} ${act}`}
                            className={`inline-grid h-6 w-6 place-items-center rounded-md border transition ${
                              allowed
                                ? 'border-[#8ad2be] bg-[#eaf7f2] text-[#087e85]'
                                : 'border-[#e4ece9] bg-white text-[#b7c7c6]'
                            }`}
                          >
                            {allowed ? <Check size={13} /> : '–'}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </UiCard>
        </div>
      </div>
        </>
      )}
    </div>
  )
}
