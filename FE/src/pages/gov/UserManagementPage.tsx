import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Ban, Check, Edit3, KeyRound, Plus, RefreshCw, RotateCcw, Search, Shield, Unlock, UserPlus, X } from 'lucide-react'
import { PermissionGate } from '../../components/auth/PermissionGate'
import { PermissionsMatrixModal } from '../../components/auth/PermissionsMatrixModal'
import { UiCard } from '../../components/ui/primitives'
import { DEMO_ROLES, DEMO_USERS } from '../../data/siosDemoFallback'
import { fetchRegistrationConfig, type RegistrationFieldConfig } from '../../services/authClient'
import { fetchRolesApi, type RbacRoleItem } from '../../services/roleClient'
import { toFieldConfigMap, validateConfiguredSelect, validateConfiguredText } from '../../utils/formConfigRules'
import {
  createUserApi,
  fetchUserOverridesApi,
  fetchUsersApi,
  saveUserOverridesApi,
  syncUserRolesApi,
  updateUserApi,
  type ManagedUserItem,
} from '../../services/userClient'
import { useAppStore } from '../../store/useAppStore'

export function UserManagementPage() {
  const notify = useAppStore((s) => s.notify)
  const authUser = useAppStore((s) => s.authUser)

  const [users, setUsers] = useState<ManagedUserItem[]>([])
  const [roles, setRoles] = useState<RbacRoleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Edit Multi-Role modal
  const [editingUser, setEditingUser] = useState<ManagedUserItem | null>(null)
  const [draftRoleCodes, setDraftRoleCodes] = useState<string[]>([])
  const [savingRoles, setSavingRoles] = useState(false)

  // User-specific permission overrides modal
  const [overrideUser, setOverrideUser] = useState<ManagedUserItem | null>(null)
  const [overrideInitialPerms, setOverrideInitialPerms] = useState<string[]>([])

  // Create User modal/form
  const [showCreate, setShowCreate] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [newFirstName, setNewFirstName] = useState('')
  const [newLastName, setNewLastName] = useState('')
  const [newDesignation, setNewDesignation] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRoleCodes, setNewRoleCodes] = useState<string[]>(['SIOS_LEARNER'])
  const [creating, setCreating] = useState(false)
  const [userFieldCfg, setUserFieldCfg] = useState<Record<string, RegistrationFieldConfig>>({})

  const loadData = useCallback(async () => {
    if (!authUser) {
      const q = query.trim().toLowerCase()
      setUsers(
        DEMO_USERS.filter((u) => {
          const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter
          const matchesQuery =
            !q ||
            u.displayName.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.roles.some((r) => r.name.toLowerCase().includes(q))
          return matchesStatus && matchesQuery
        }),
      )
      setRoles(DEMO_ROLES)
      setLoading(false)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [userList, roleList] = await Promise.all([
        fetchUsersApi(query.trim() || undefined, statusFilter),
        fetchRolesApi(),
      ])
      setUsers(userList)
      setRoles(roleList)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users. Ensure you are signed in with users:view.')
    } finally {
      setLoading(false)
    }
  }, [authUser, query, statusFilter])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    fetchRegistrationConfig('USER')
      .then((res) => setUserFieldCfg(toFieldConfigMap(res.fields)))
      .catch(() => {})
  }, [])

  const totalPages = Math.max(1, Math.ceil(users.length / pageSize))
  const pagedUsers = useMemo(
    () => users.slice((page - 1) * pageSize, page * pageSize),
    [users, page, pageSize],
  )

  const openEditRoles = (u: ManagedUserItem) => {
    setEditingUser(u)
    setDraftRoleCodes(u.roles.map((r) => r.code))
  }

  const openUserOverrides = async (u: ManagedUserItem) => {
    const rolePermSet = new Set<string>()
    for (const ur of u.roles) {
      const fullRole = roles.find((r) => r.code === ur.code)
      fullRole?.permissions.forEach((p) => rolePermSet.add(p))
    }
    try {
      const ov = await fetchUserOverridesApi(u.id)
      for (const [k, v] of Object.entries(ov.web ?? {})) {
        if (v) rolePermSet.add(k)
        else rolePermSet.delete(k)
      }
    } catch {
      // fallback to inherited role permissions
    }
    setOverrideInitialPerms(Array.from(rolePermSet))
    setOverrideUser(u)
  }

  const toggleDraftRole = (code: string) => {
    setDraftRoleCodes((prev) =>
      prev.includes(code) ? (prev.length > 1 ? prev.filter((c) => c !== code) : prev) : [...prev, code],
    )
  }

  const toggleNewRole = (code: string) => {
    setNewRoleCodes((prev) =>
      prev.includes(code) ? (prev.length > 1 ? prev.filter((c) => c !== code) : prev) : [...prev, code],
    )
  }

  const handleSaveUserRoles = async () => {
    if (!editingUser || draftRoleCodes.length === 0) return
    setSavingRoles(true)
    try {
      const updatedRoles = await syncUserRolesApi(editingUser.id, draftRoleCodes)
      setUsers((prev) =>
        prev.map((u) => (u.id === editingUser.id ? { ...u, roles: updatedRoles } : u)),
      )
      setEditingUser(null)
      notify(`Updated ${updatedRoles.length} role(s) for ${editingUser.displayName}`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update user roles')
    } finally {
      setSavingRoles(false)
    }
  }

  const handleResetAttempts = async (user: ManagedUserItem) => {
    try {
      await updateUserApi(user.id, { unlockAccount: true })
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, failedLoginAttempts: 0, status: 'ACTIVE' } : u)),
      )
      notify(`Reset login attempts for ${user.displayName}`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to reset login attempts')
    }
  }

  const handleToggleStatus = async (user: ManagedUserItem) => {
    const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    try {
      await updateUserApi(user.id, { status: nextStatus, unlockAccount: nextStatus === 'ACTIVE' })
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u)))
      notify(`${user.displayName} marked ${nextStatus}`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update user status')
    }
  }

  const handleForcePasswordReset = async (user: ManagedUserItem) => {
    try {
      await updateUserApi(user.id, { mustChangePassword: true })
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, mustChangePassword: true } : u)))
      notify(`Forced password change on next login for ${user.displayName}`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to flag password reset')
    }
  }

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault()
    const checks = [
      validateConfiguredText(newFirstName, userFieldCfg.firstName),
      validateConfiguredText(newLastName, userFieldCfg.lastName),
      validateConfiguredText(newEmail, userFieldCfg.email),
      validateConfiguredText(newDesignation, userFieldCfg.designation),
      validateConfiguredText(newPassword, userFieldCfg.password),
      validateConfiguredSelect(newRoleCodes, userFieldCfg.roleCodes),
    ]
    const firstErr = checks.find(Boolean)
    if (firstErr) {
      notify(firstErr)
      return
    }
    setCreating(true)
    try {
      const created = await createUserApi({
        email: newEmail,
        password: newPassword,
        firstName: newFirstName,
        lastName: newLastName,
        designation: userFieldCfg.designation?.visible === false ? undefined : newDesignation || undefined,
        roleCodes: newRoleCodes,
      })
      setUsers((prev) => [created, ...prev])
      setShowCreate(false)
      setNewEmail('')
      setNewFirstName('')
      setNewLastName('')
      setNewDesignation('')
      setNewPassword('')
      notify(`Created user ${created.email} with ${created.roles.length} role(s)`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create user')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-4">

      {showCreate && (
        <UiCard>
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Create New SIOS User Account</h3>
            <p className="text-xs text-slate-500">Assign one or more roles at creation; user will be prompted to change password on first login.</p>
          </div>
          <form noValidate onSubmit={handleCreateUser} className="grid gap-4 md:grid-cols-2">
            {userFieldCfg.firstName?.visible !== false && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {userFieldCfg.firstName?.label ?? 'First Name'}
                  {userFieldCfg.firstName?.required !== false ? ' *' : ''}
                </label>
                <input
                  value={newFirstName}
                  onChange={(e) => setNewFirstName(e.target.value)}
                  placeholder="e.g. Subham"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            {userFieldCfg.lastName?.visible !== false && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {userFieldCfg.lastName?.label ?? 'Last Name'}
                  {userFieldCfg.lastName?.required !== false ? ' *' : ''}
                </label>
                <input
                  value={newLastName}
                  onChange={(e) => setNewLastName(e.target.value)}
                  placeholder="e.g. Behera"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            {userFieldCfg.email?.visible !== false && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {userFieldCfg.email?.label ?? 'Official Email'}
                  {userFieldCfg.email?.required !== false ? ' *' : ''}
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="name@sios.odisha.gov.in"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            {userFieldCfg.designation?.visible !== false && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {userFieldCfg.designation?.label ?? 'Designation'}
                  {userFieldCfg.designation?.required ? ' *' : ''}
                </label>
                <input
                  value={newDesignation}
                  onChange={(e) => setNewDesignation(e.target.value)}
                  placeholder="e.g. District Nodal Officer"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            {userFieldCfg.password?.visible !== false && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {userFieldCfg.password?.label ?? 'Temporary Password'}
                  {userFieldCfg.password?.required !== false ? ' *' : ''} (min {userFieldCfg.password?.minLength ?? 8} chars, uppercase, lowercase, number, special char)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Sios@2026!"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            {userFieldCfg.roleCodes?.visible !== false && (
              <div className="md:col-span-2">
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  {userFieldCfg.roleCodes?.label ?? 'Assign Roles'} (Multi-Role Supported)
                  {userFieldCfg.roleCodes?.required !== false ? ' *' : ''}
                </label>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {roles.map((r) => {
                  const checked = newRoleCodes.includes(r.code)
                  return (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => toggleNewRole(r.code)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${
                        checked
                          ? 'border-[#006d71] bg-[#eef7f6] font-semibold text-[#00575a]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{r.name}</span>
                      {checked && <Check className="h-3.5 w-3.5 text-[#006d71]" />}
                    </button>
                  )
                })}
              </div>
            </div>
            )}
            <div className="md:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#006d71] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {creating ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        </UiCard>
      )}

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <UiCard className="p-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
                placeholder="Search User Management..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="LOCKED">Locked</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">{users.length} user(s)</span>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <PermissionGate permission="users:create">
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#006d71] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#00575a]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add User
              </button>
            </PermissionGate>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pl-4 pr-3">User</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Login Attempts</th>
                <th className="px-3 py-3">Last Login</th>
                <th className="py-3 pl-3 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">Loading users...</td>
                </tr>
              ) : pagedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No users matched your filter.</td>
                </tr>
              ) : (
                pagedUsers.map((u) => {
                  const attempts = u.failedLoginAttempts ?? 0
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-4 pr-3">
                        <div className="font-semibold text-slate-900">{u.displayName}</div>
                        <div className="text-[11px] text-slate-500">
                          {u.designation ? `${u.designation} · ` : ''}{u.email}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <span
                              key={r.code}
                              className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700"
                            >
                              {r.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            u.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? 'Active' : u.status}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              attempts >= 3 ? 'text-amber-600' : 'text-emerald-700'
                            }`}
                          >
                            {attempts}/5
                          </span>
                          <PermissionGate permission="users:edit">
                            <button
                              type="button"
                              onClick={() => void handleResetAttempts(u)}
                              className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              Reset
                            </button>
                          </PermissionGate>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-GB') : '—'}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <PermissionGate permission="roles:manage">
                            <button
                              type="button"
                              onClick={() => openEditRoles(u)}
                              title="Edit Assigned Roles (Multi-Role)"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void openUserOverrides(u)}
                              title="User-Specific Permission Overrides (Web / Mobile)"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#006d71]"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                          </PermissionGate>
                          <PermissionGate permission="users:edit">
                            <button
                              type="button"
                              onClick={() => void handleForcePasswordReset(u)}
                              title="Force Password Reset on Next Login"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleStatus(u)}
                              title={u.status === 'ACTIVE' ? 'Suspend User' : 'Activate / Unlock User'}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
                            >
                              {u.status === 'ACTIVE' ? <Ban className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5 text-emerald-600" />}
                            </button>
                          </PermissionGate>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>
              Showing {users.length === 0 ? 0 : (page - 1) * pageSize + 1} to{' '}
              {Math.min(page * pageSize, users.length)} of {users.length} records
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

      {/* Edit Multi-Role Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit Roles — {editingUser.displayName}</h3>
                <p className="text-xs text-slate-500">{editingUser.email}</p>
              </div>
              <button type="button" onClick={() => setEditingUser(null)} className="rounded-lg p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="my-4 grid max-h-[55vh] gap-2 overflow-y-auto pr-1">
              {roles.map((r) => {
                const active = draftRoleCodes.includes(r.code)
                return (
                  <button
                    key={r.code}
                    type="button"
                    onClick={() => toggleDraftRole(r.code)}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs ${
                      active ? 'border-[#006d71] bg-[#eef7f6] font-semibold text-[#00575a]' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Shield className="h-3.5 w-3.5 text-[#006d71]" />
                      {r.name}
                    </span>
                    {active && <Check className="h-4 w-4 text-[#006d71]" />}
                  </button>
                )
              })}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingRoles}
                onClick={() => void handleSaveUserRoles()}
                className="rounded-lg bg-[#006d71] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {savingRoles ? 'Saving...' : `Save Assigned Roles (${draftRoleCodes.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User-Specific Permission Overrides Modal */}
      {overrideUser && (
        <PermissionsMatrixModal
          title={`Permissions — ${overrideUser.displayName} (${overrideUser.roles.map((r) => r.name).join(', ')})`}
          subtitle={overrideUser.email}
          isUserOverride
          initialPerms={overrideInitialPerms}
          onClose={() => setOverrideUser(null)}
          onSave={async (nextPerms, channel) => {
            const rolePerms = new Set<string>()
            for (const ur of overrideUser.roles) {
              roles.find((r) => r.code === ur.code)?.permissions.forEach((p) => rolePerms.add(p))
            }
            const nextSet = new Set(nextPerms)
            const diff: Record<string, boolean> = {}
            for (const p of nextSet) {
              if (!rolePerms.has(p)) diff[p] = true
            }
            for (const p of rolePerms) {
              if (!nextSet.has(p)) diff[p] = false
            }
            const existing = await fetchUserOverridesApi(overrideUser.id).catch(() => ({ web: {}, mobile: {} }))
            await saveUserOverridesApi(overrideUser.id, {
              ...existing,
              [channel]: diff,
            })
            notify(`Saved ${Object.keys(diff).length} user-specific override(s) for ${overrideUser.displayName}`)
          }}
        />
      )}
    </div>
  )
}
