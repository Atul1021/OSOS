import { Fragment, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronRight, Eye, X } from 'lucide-react'

interface SubMenuRow {
  key: string
  label: string
  codes: { view?: string; create?: string; edit?: string; delete?: string }
}

interface ModuleGroup {
  section: string
  rows: (SubMenuRow & { children?: SubMenuRow[] })[]
}

const PERMISSION_TREE: ModuleGroup[] = [
  {
    section: 'CORE',
    rows: [
      {
        key: 'dashboard',
        label: 'Dashboard & Reports',
        codes: { view: 'reports:view', create: 'reports:export' },
      },
    ],
  },
  {
    section: 'ADMINISTRATION',
    rows: [
      {
        key: 'access-mgmt',
        label: 'Access Management',
        codes: { view: 'roles:view', create: 'roles:create', edit: 'roles:edit', delete: 'roles:delete' },
        children: [
          { key: 'roles', label: 'Roles & Permissions', codes: { view: 'roles:view', create: 'roles:create', edit: 'roles:manage', delete: 'roles:delete' } },
          { key: 'users', label: 'Users & Multi-Role', codes: { view: 'users:view', create: 'users:create', edit: 'users:edit', delete: 'users:delete' } },
          { key: 'audit', label: 'Activity & Audit Log', codes: { view: 'audit:view', create: 'audit:export' } },
        ],
      },
      {
        key: 'org-hierarchy',
        label: 'Organisation Hierarchy (State / District / Block / Centre)',
        codes: { view: 'schools:view', create: 'schools:create', edit: 'schools:manage' },
      },
    ],
  },
  {
    section: 'STUDENT & ENROLMENT',
    rows: [
      {
        key: 'enrolment',
        label: 'Student Enrolment, USID & BSE Mapping',
        codes: { view: 'enrolment:view', create: 'enrolment:create', edit: 'enrolment:approve', delete: 'enrolment:reject' },
        children: [
          { key: 'bse', label: 'BSE Roll Mapping', codes: { view: 'enrolment:view', edit: 'enrolment:manage' } },
        ],
      },
    ],
  },
  {
    section: 'E-CONTENT & LMS',
    rows: [
      {
        key: 'content',
        label: 'Grade 10 E-Content & 4-Stage Approval',
        codes: { view: 'content:view', create: 'content:create', edit: 'content:approve', delete: 'content:reject' },
      },
      {
        key: 'assessments',
        label: 'Assessments, Attendance & Grading',
        codes: { view: 'assessments:view', create: 'assessments:create', edit: 'assessments:manage' },
      },
    ],
  },
  {
    section: 'SUPPORT & INTEGRATIONS',
    rows: [
      {
        key: 'helpdesk',
        label: 'Centralised Helpdesk & Grievances',
        codes: { view: 'helpdesk:view', create: 'helpdesk:create', edit: 'helpdesk:manage', delete: 'helpdesk:export' },
      },
      {
        key: 'vsk',
        label: 'Vidya Samiksha Kendra (VSK) Sync',
        codes: { view: 'reports:view', edit: 'vsk:manage' },
      },
    ],
  },
]

export function PermissionsMatrixModal({
  title,
  subtitle,
  isUserOverride = false,
  initialPerms,
  onClose,
  onSave,
}: {
  title: string
  subtitle?: string
  isUserOverride?: boolean
  initialPerms: string[]
  onClose: () => void
  onSave: (nextPerms: string[], channel: 'web' | 'mobile') => Promise<void>
}) {
  const [channel] = useState<'web' | 'mobile'>('web')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ 'access-mgmt': true, enrolment: true })
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialPerms))
  const [saving, setSaving] = useState(false)

  const toggleCode = (code?: string) => {
    if (!code) return
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  const rowCodes = (row: SubMenuRow): string[] =>
    [row.codes.view, row.codes.create, row.codes.edit, row.codes.delete].filter((c): c is string => Boolean(c))

  const isRowAllGranted = (row: SubMenuRow) => {
    const codes = rowCodes(row)
    return codes.length > 0 && codes.every((c) => selected.has(c))
  }

  const toggleRowAll = (row: SubMenuRow) => {
    const codes = rowCodes(row)
    const allOn = isRowAllGranted(row)
    setSelected((prev) => {
      const next = new Set(prev)
      for (const c of codes) {
        if (allOn) next.delete(c)
        else next.add(c)
      }
      return next
    })
  }

  const toggleGroupAll = (group: ModuleGroup) => {
    const allCodes = group.rows.flatMap((r) => [
      ...rowCodes(r),
      ...(r.children ? r.children.flatMap(rowCodes) : []),
    ])
    const allOn = allCodes.length > 0 && allCodes.every((c) => selected.has(c))
    setSelected((prev) => {
      const next = new Set(prev)
      for (const c of allCodes) {
        if (allOn) next.delete(c)
        else next.add(c)
      }
      return next
    })
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await onSave(Array.from(selected), channel)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const renderRow = (row: SubMenuRow, isChild = false, hasChildren = false) => {
    const allOn = isRowAllGranted(row)
    const menuOn = Boolean(row.codes.view && selected.has(row.codes.view))
    return (
      <tr key={row.key} className="border-b border-slate-100 hover:bg-slate-50/70">
        <td className={`py-2.5 pr-3 text-xs ${isChild ? 'pl-8 text-slate-600' : 'pl-3 font-semibold text-slate-800'}`}>
          <div className="flex items-center gap-1.5">
            {hasChildren && (
              <button
                type="button"
                onClick={() => setExpanded((p) => ({ ...p, [row.key]: !p[row.key] }))}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-200/60"
              >
                {expanded[row.key] ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            )}
            {isChild && <span className="text-slate-400">↳</span>}
            <span>{row.label}</span>
          </div>
        </td>
        <td className="px-2 py-2.5 text-center">
          <button
            type="button"
            disabled={!row.codes.view}
            onClick={() => toggleCode(row.codes.view)}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md border ${
              menuOn
                ? 'border-violet-300 bg-violet-50 text-violet-600'
                : 'border-slate-200 bg-white text-slate-300'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
        </td>
        {(['view', 'create', 'edit', 'delete'] as const).map((col) => {
          const code = row.codes[col]
          const checked = Boolean(code && selected.has(code))
          const accent =
            col === 'view'
              ? 'accent-blue-600'
              : col === 'create'
                ? 'accent-emerald-600'
                : col === 'edit'
                  ? 'accent-amber-500'
                  : 'accent-rose-600'
          return (
            <td key={col} className="px-2 py-2.5 text-center">
              {code ? (
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCode(code)}
                  title={code}
                  className={`h-4 w-4 cursor-pointer rounded ${accent}`}
                />
              ) : (
                <span className="text-xs text-slate-300">—</span>
              )}
            </td>
          )
        })}
        <td className="px-3 py-2.5 text-right">
          <button
            type="button"
            onClick={() => toggleRowAll(row)}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
              allOn ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {allOn ? 'Revoke' : 'Grant'}
          </button>
        </td>
      </tr>
    )
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div
        className="sios-modal-card flex max-h-[88dvh] w-[min(95vw,1060px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close permissions modal"
            className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {isUserOverride && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-900">
              These are <strong>user-specific overrides</strong>. Only checkboxes that differ from the assigned role(s) are saved as overrides.
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold tracking-wider uppercase">
                  <th className="py-2.5 pl-3 text-slate-500">Module / Sub-Menu</th>
                  <th className="px-2 py-2.5 text-center text-violet-600">Menu</th>
                  <th className="px-2 py-2.5 text-center text-blue-600">View</th>
                  <th className="px-2 py-2.5 text-center text-emerald-600">Create</th>
                  <th className="px-2 py-2.5 text-center text-amber-600">Update</th>
                  <th className="px-2 py-2.5 text-center text-rose-600">Delete</th>
                  <th className="px-3 py-2.5 text-right text-slate-500">All</th>
                </tr>
              </thead>
              <tbody>
                {PERMISSION_TREE.map((group) => (
                  <Fragment key={group.section}>
                    <tr className="border-b border-slate-200 bg-slate-50/70">
                      <td colSpan={6} className="py-2 pl-3 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                        {group.section}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => toggleGroupAll(group)}
                          className="whitespace-nowrap rounded-md bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          Grant / Revoke All
                        </button>
                      </td>
                    </tr>
                    {group.rows.map((r) => (
                      <Fragment key={r.key}>
                        {renderRow(r, false, Boolean(r.children?.length))}
                        {r.children && expanded[r.key] && r.children.map((c) => renderRow(c, true, false))}
                      </Fragment>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-lg bg-[#006d71] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00575a] disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Permissions'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
