import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { History, KeyRound, Lock, Plus, RefreshCw, Search, Shield, ShieldCheck } from 'lucide-react'
import { PermissionGate } from './PermissionGate'
import { PermissionsMatrixModal } from './PermissionsMatrixModal'
import { UiCard } from '../ui/primitives'
import { DEMO_RBAC_AUDIT, DEMO_ROLES } from '../../data/siosDemoFallback'
import {
  createRoleApi,
  fetchRbacAuditApi,
  fetchRolesApi,
  updateRolePermissionsApi,
  type RbacAuditItem,
  type RbacRoleItem,
} from '../../services/roleClient'
import { useAppStore } from '../../store/useAppStore'

export function LiveRbacPanel() {
  const notify = useAppStore((s) => s.notify)
  const authUser = useAppStore((s) => s.authUser)

  const [roles, setRoles] = useState<RbacRoleItem[]>([])
  const [auditLogs, setAuditLogs] = useState<RbacAuditItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeSubTab, setActiveSubTab] = useState<'roles' | 'audit'>('roles')

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [editingPermsRole, setEditingPermsRole] = useState<RbacRoleItem | null>(null)
  const [showNewRole, setShowNewRole] = useState(false)
  const [roleCode, setRoleCode] = useState('')
  const [roleName, setRoleName] = useState('')
  const [roleCategory, setRoleCategory] = useState('GOVERNMENT')
  const [roleDesc, setRoleDesc] = useState('')

  const loadRbac = useCallback(async () => {
    if (!authUser) {
      setRoles(DEMO_ROLES)
      setAuditLogs(DEMO_RBAC_AUDIT)
      setLoading(false)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [r, a] = await Promise.all([
        fetchRolesApi(),
        fetchRbacAuditApi().catch(() => [] as RbacAuditItem[]),
      ])
      setRoles(r)
      setAuditLogs(a)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in with roles:view to manage live RBAC.')
    } finally {
      setLoading(false)
    }
  }, [authUser])

  useEffect(() => {
    void loadRbac()
  }, [loadRbac])

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return roles
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q),
    )
  }, [roles, search])

  const totalPages = Math.max(1, Math.ceil(filteredRoles.length / pageSize))
  const pagedRoles = useMemo(
    () => filteredRoles.slice((page - 1) * pageSize, page * pageSize),
    [filteredRoles, page, pageSize],
  )

  const handleSaveRolePermissions = async (roleId: string, nextPerms: string[]) => {
    const saved = await updateRolePermissionsApi(roleId, nextPerms)
    setRoles((prev) => prev.map((r) => (r.id === roleId ? { ...r, permissions: saved } : r)))
    const freshAudit = await fetchRbacAuditApi().catch(() => auditLogs)
    setAuditLogs(freshAudit)
    notify(`Saved ${saved.length} permission(s)`)
  }

  const handleCreateRole = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const created = await createRoleApi({
        code: roleCode.trim().toUpperCase(),
        name: roleName.trim(),
        category: roleCategory,
        description: roleDesc.trim() || undefined,
      })
      setRoles((prev) => [...prev, created])
      setShowNewRole(false)
      setRoleCode('')
      setRoleName('')
      setRoleDesc('')
      notify(`Created role ${created.name} (${created.code})`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create role')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('roles')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              activeSubTab === 'roles' ? 'bg-[#006d71] text-white' : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Role Management ({roles.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('audit')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              activeSubTab === 'audit' ? 'bg-[#006d71] text-white' : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            <History className="h-4 w-4" />
            Permission Audit History ({auditLogs.length})
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadRbac()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <PermissionGate permission="roles:manage">
            <button
              type="button"
              onClick={() => setShowNewRole((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#006d71] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00575a]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Role
            </button>
          </PermissionGate>
        </div>
      </div>

      {showNewRole && (
        <UiCard>
          <h3 className="mb-3 text-sm font-bold text-slate-900">Create Custom Role</h3>
          <form onSubmit={handleCreateRole} className="grid gap-3 md:grid-cols-4">
            <input
              required
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value)}
              placeholder="ROLE_CODE (e.g. STATE_NODAL)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              required
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="Role Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={roleCategory}
              onChange={(e) => setRoleCategory(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="GOVERNMENT">GOVERNMENT</option>
              <option value="CENTRE">CENTRE</option>
              <option value="ACADEMIC">ACADEMIC</option>
              <option value="SUPPORT">SUPPORT</option>
              <option value="AUDIT">AUDIT</option>
              <option value="CORE">CORE</option>
            </select>
            <div className="flex gap-2">
              <input
                value={roleDesc}
                onChange={(e) => setRoleDesc(e.target.value)}
                placeholder="Description"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-lg bg-[#006d71] px-3 py-2 text-xs font-semibold text-white">
                Create
              </button>
            </div>
          </form>
        </UiCard>
      )}

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      {activeSubTab === 'roles' ? (
        <UiCard className="p-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Search Role Management..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
            <div className="text-xs text-slate-500">{filteredRoles.length} role(s)</div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  <th className="py-3 pl-4 pr-3">Role</th>
                  <th className="px-3 py-3">Permissions</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Created</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">Loading roles...</td>
                  </tr>
                ) : pagedRoles.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">No roles found.</td>
                  </tr>
                ) : (
                  pagedRoles.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-4 pr-3">
                        <div className="flex items-start gap-2.5">
                          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#006d71]" />
                          <div>
                            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                              <span>{r.name}</span>
                              {r.isSystem && <Lock className="h-3 w-3 text-slate-400" />}
                            </div>
                            <div className="text-[11px] text-slate-500">{r.description || r.code}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            r.permissions.length > 0
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {r.permissions.length > 0 ? `${r.permissions.length} permissions configured` : 'Not configured'}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            r.isSystem ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {r.isSystem ? 'System' : 'Custom'}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-GB') : '—'}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right">
                        <PermissionGate permission="roles:manage">
                          <button
                            type="button"
                            onClick={() => setEditingPermsRole(r)}
                            title="Configure Role Permissions (Web / Mobile)"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <KeyRound className="h-3.5 w-3.5 text-[#006d71]" />
                            Permissions
                          </button>
                        </PermissionGate>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>
                Showing {filteredRoles.length === 0 ? 0 : (page - 1) * pageSize + 1} to{' '}
                {Math.min(page * pageSize, filteredRoles.length)} of {filteredRoles.length} records
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value))
                  setPage(1)
                }}
                className="rounded border border-slate-300 px-2 py-1 text-xs"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 px-2.5 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="rounded-lg bg-[#006d71] px-2.5 py-1 font-semibold text-white">{page}</span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-300 px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </UiCard>
      ) : (
        <UiCard>
          <div className="mb-3">
            <h3 className="text-base font-bold text-slate-900">Permission &amp; Role Assignment Audit History</h3>
            <p className="text-xs text-slate-500">Immutable trail of RBAC and user role modifications.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Record</th>
                  <th className="py-2">Updated Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 text-slate-600">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{log.actorName}</td>
                    <td className="py-2 pr-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-500">{log.recordId ?? '—'}</td>
                    <td className="py-2 font-mono text-[11px] text-slate-600">
                      {log.updatedValue ? JSON.stringify(log.updatedValue).slice(0, 120) : '—'}
                    </td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">No RBAC audit events recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </UiCard>
      )}

      {editingPermsRole && (
        <PermissionsMatrixModal
          title={`Permissions — ${editingPermsRole.name}`}
          subtitle={`Role Code: ${editingPermsRole.code} · Configure Web & Mobile module/screen access`}
          initialPerms={editingPermsRole.permissions}
          onClose={() => setEditingPermsRole(null)}
          onSave={async (nextPerms) => {
            await handleSaveRolePermissions(editingPermsRole.id, nextPerms)
          }}
        />
      )}
    </div>
  )
}
