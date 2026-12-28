import { useCallback, useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Save } from 'lucide-react'
import { apiGet, apiPatch } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'

interface RoleHierarchyItem {
  id: string
  code: string
  name: string
  category: string
  hierarchyOrder: number
}

export function CommunicationAccessConfigPage() {
  const notify = useAppStore((s) => s.notify)

  const [roles, setRoles] = useState<RoleHierarchyItem[]>([])
  const [rolesLoading, setRolesLoading] = useState(true)
  const [savingRoles, setSavingRoles] = useState(false)

  const loadHierarchy = useCallback(async () => {
    setRolesLoading(true)
    try {
      const res = await apiGet<{ ok: boolean; items: RoleHierarchyItem[] }>('/api/communications/hierarchy')
      if (res.ok) setRoles(res.items)
    } catch {
      notify('Unable to load role hierarchy')
    } finally {
      setRolesLoading(false)
    }
  }, [notify])

  useEffect(() => {
    void loadHierarchy()
  }, [loadHierarchy])

  const moveRole = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= roles.length) return
    const next = [...roles]
    const currentOrder = next[index].hierarchyOrder
    next[index] = { ...next[index], hierarchyOrder: next[targetIndex].hierarchyOrder }
    next[targetIndex] = { ...next[targetIndex], hierarchyOrder: currentOrder }
    next.sort((a, b) => a.hierarchyOrder - b.hierarchyOrder)
    setRoles(next)
  }

  const updateRoleOrder = (id: string, order: number) => {
    const safeOrder = Math.min(99, Math.max(0, Number.isFinite(order) ? order : 99))
    setRoles((prev) => prev.map((r) => (r.id === id ? { ...r, hierarchyOrder: safeOrder } : r)))
  }

  const handleSaveHierarchy = async () => {
    setSavingRoles(true)
    try {
      await apiPatch('/api/communications/hierarchy', {
        roles: roles.map((r) => ({
          id: r.id,
          hierarchyOrder: r.hierarchyOrder,
        })),
      })
      notify('Role hierarchy saved')
      await loadHierarchy()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save hierarchy')
    } finally {
      setSavingRoles(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <h3 className="text-sm font-bold text-slate-900">Role Hierarchy</h3>
        <button
          type="button"
          disabled={savingRoles || rolesLoading}
          onClick={handleSaveHierarchy}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 text-xs font-semibold text-white transition hover:bg-[#096561] disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {savingRoles ? 'Saving...' : 'Save Hierarchy'}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Priority</th>
              <th className="px-4 py-2.5 font-semibold">Role</th>
              <th className="px-4 py-2.5 font-semibold">Code</th>
              <th className="px-4 py-2.5 text-right font-semibold">Order</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rolesLoading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  Loading roles...
                </td>
              </tr>
            ) : (
              roles.map((r, idx) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={r.hierarchyOrder}
                      onChange={(e) => updateRoleOrder(r.id, Number(e.target.value))}
                      className="h-7 w-16 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0B7A75]"
                    />
                  </td>
                  <td className="px-4 py-2 font-semibold text-slate-900">{r.name}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-slate-500">{r.code}</td>
                  <td className="px-4 py-2 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveRole(idx, -1)}
                        className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === roles.length - 1}
                        onClick={() => moveRole(idx, 1)}
                        className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
