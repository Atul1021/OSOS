import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import {
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  RefreshCw,
  Search,
  User,
  X,
} from 'lucide-react'
import { apiGet } from '../../services/apiClient'
import { formatFieldName, formatRoleCode } from '../../utils/formatters'
import { Pagination } from '../ui/Pagination'
import { SelectDropdown } from '../ui/SelectDropdown'

interface AuditLogEntry {
  id: string
  module: string
  action: string
  actor: string
  actorEmail: string | null
  actorRole: string
  target: string
  targetName?: string | null
  targetCode?: string | null
  timestamp: string
  detail: string
  previousValue: Record<string, unknown> | null
  updatedValue: Record<string, unknown> | null
}

function resolveRouteModules(pathname: string): { label: string; modules: string } {
  if (pathname.includes('user-management')) return { label: 'User Management', modules: 'users' }
  if (pathname.includes('role-management')) return { label: 'Role Management', modules: 'roles' }
  if (pathname.includes('master-management')) return { label: 'Master Management', modules: 'masters' }
  if (pathname.includes('registration-management')) return { label: 'Registration Management', modules: 'org' }
  if (pathname.includes('sms-management')) return { label: 'SMS Management', modules: 'sms,sms-management' }
  if (pathname.includes('student-approvals')) return { label: 'Student Approvals', modules: 'student-approvals' }
  if (pathname.includes('centre-approvals')) return { label: 'Centre Approvals', modules: 'centre-approvals' }
  if (pathname.includes('student-enrolment')) return { label: 'Student Enrolment', modules: 'student-enrolment,enrolment' }
  if (pathname.includes('bse-mapping')) return { label: 'BSE Roll Number Mapping', modules: 'bse-mapping' }
  if (pathname.includes('virtual-classroom')) return { label: 'Virtual Classroom', modules: 'virtual-classroom' }
  if (pathname.includes('manual-attendance') || pathname.endsWith('/attendance')) return { label: 'Attendance', modules: 'manual-attendance' }
  if (pathname.includes('school-registry')) return { label: 'School Registry', modules: 'school-registry' }
  if (pathname.includes('syllabus-hierarchy')) {
    return { label: 'Syllabus & Hierarchy', modules: 'syllabus' }
  }
  if (pathname.includes('content-approvals')) {
    return { label: 'Content Approvals', modules: 'content' }
  }
  if (pathname.includes('curriculum') || pathname.includes('content-library')) {
    return { label: 'Content Library', modules: 'content' }
  }
  return { label: 'All Modules', modules: 'ALL' }
}

function actionBadgeStyle(action: string): { label: string; cls: string } {
  const upper = action.toUpperCase()
  if (upper.includes('CREATE')) {
    return { label: 'Created', cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' }
  }
  if (upper.includes('APPROV')) {
    return { label: 'Approved', cls: 'bg-teal-50 text-[#0B7A75] ring-1 ring-teal-200' }
  }
  if (upper.includes('REJECT') || upper.includes('DELETE') || upper.includes('SUSPEND') || upper.includes('TOGGLE')) {
    return { label: 'Deleted / Status', cls: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' }
  }
  if (upper.includes('UPDATE') || upper.includes('EDIT') || upper.includes('DRAFT')) {
    return { label: 'Edited', cls: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' }
  }
  return { label: 'Activity', cls: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200' }
}

const ACTION_PHRASES: Record<string, string> = {
  CENTRE_APPROVAL_APPROVED: 'Approved Study Centre application',
  CENTRE_APPROVAL_REJECTED: 'Rejected Study Centre application',
  CENTRE_APPROVAL_REVISION: 'Requested revision on Study Centre application',
  STUDENT_APPROVAL_APPROVED: 'Approved student enrolment & issued USID',
  STUDENT_APPROVAL_REJECTED: 'Rejected student enrolment application',
  STUDENT_APPROVAL_REVISION: 'Requested revision on student enrolment',
  STUDENT_ENROLMENT_CREATED: 'Submitted new student registration',
  STUDENT_ENROLMENT_DRAFT_SAVED: 'Saved student registration as draft',
  STUDENT_ENROLMENT_UPDATED: 'Updated student registration details',
  SCHOOL_REGISTRY_CREATED: 'Submitted new Study Centre registration',
  SCHOOL_REGISTRY_DRAFT_SAVED: 'Saved Study Centre registration as draft',
  SCHOOL_REGISTRY_UPDATED: 'Updated Study Centre details',
  SCHOOL_CREATED: 'Registered new Study Centre',
  SCHOOL_UPDATED: 'Updated Study Centre details',
  CREATE_BSE_MAPPING: 'Mapped BSE Roll Number to USID',
  UPDATE_BSE_MAPPING: 'Updated BSE Roll Number mapping',
  BULK_SAVE_BSE_MAPPING: 'Bulk saved BSE Roll Number mappings',
  CREATE_VC_SESSION: 'Scheduled a Virtual Classroom session',
  UPDATE_VC_SESSION: 'Updated Virtual Classroom session',
  CANCEL_VC_SESSION: 'Cancelled Virtual Classroom session',
  DELETE_VC_SESSION: 'Deleted Virtual Classroom session',
  CREATE_MANUAL_ATTENDANCE: 'Marked manual student attendance',
  UPDATE_MANUAL_ATTENDANCE: 'Updated manual student attendance',
  USER_CREATED: 'Created a new user account',
  USER_UPDATED: 'Updated user account details',
  USER_STATUS_TOGGLED: 'Changed user account status',
  USER_DEACTIVATED: 'Deactivated user account',
  USER_PASSWORD_RESET: 'Reset user account password',
  USER_UNLOCKED: 'Unlocked user account',
  ROLE_CREATED: 'Created a new role',
  ROLE_UPDATED: 'Updated role permissions',
  ROLE_DELETED: 'Removed role',
  MASTER_CREATED: 'Added a new master record',
  MASTER_UPDATED: 'Updated master record',
  MASTER_TOGGLED: 'Changed master record status',
  MASTER_DELETED: 'Deleted master record',
  SMS_CONFIG_UPDATED: 'Updated SMS gateway configuration',
  SMS_TEMPLATE_UPDATED: 'Updated SMS notification template',
  HOMEPAGE_CONFIG_UPDATED: 'Updated landing page configuration',
  CONTENT_CREATED: 'Created new learning content',
  CONTENT_UPDATED: 'Updated learning content',
  CONTENT_PUBLISHED: 'Published learning content',
  UPLOAD_CONTENT_ITEM: 'Uploaded new learning material',
  UPDATE_CONTENT_ITEM: 'Updated learning material details',
  TOGGLE_CONTENT_STATUS: 'Changed learning material status',
  UPLOAD_CONTENT_VERSION: 'Uploaded new file version',
  DELETE_CONTENT_ITEM: 'Archived learning material',
  RESTORE_CONTENT_ITEM: 'Restored learning material',
  CREATE_CHAPTER: 'Created syllabus chapter',
  UPDATE_CHAPTER: 'Updated syllabus chapter',
  DELETE_CHAPTER: 'Deleted syllabus chapter',
  CREATE_TOPIC: 'Created syllabus topic',
  UPDATE_TOPIC: 'Updated syllabus topic',
  DELETE_TOPIC: 'Deleted syllabus topic',
  CREATE_SUBTOPIC: 'Created syllabus subtopic',
  UPDATE_SUBTOPIC: 'Updated syllabus subtopic',
  DELETE_SUBTOPIC: 'Deleted syllabus subtopic',
  CREATE_LEARNING_OUTCOME: 'Created learning outcome',
  UPDATE_LEARNING_OUTCOME: 'Updated learning outcome',
  DELETE_LEARNING_OUTCOME: 'Deleted learning outcome',
}

function formatActionPhrase(action: string): string {
  const upper = action.trim().toUpperCase()
  if (ACTION_PHRASES[upper]) return ACTION_PHRASES[upper]

  const parts = upper.split('_').filter(Boolean)
  if (parts.length >= 2) {
    const verbRaw = parts[parts.length - 1]
    const subject = parts
      .slice(0, -1)
      .join(' ')
      .toLowerCase()
    const verbMap: Record<string, string> = {
      CREATED: 'Created',
      UPDATED: 'Updated',
      EDITED: 'Edited',
      DELETED: 'Deleted',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      TOGGLED: 'Changed status of',
      PUBLISHED: 'Published',
      SAVED: 'Saved',
      RESET: 'Reset',
    }
    const verb = verbMap[verbRaw] ?? verbRaw.charAt(0) + verbRaw.slice(1).toLowerCase()
    return `${verb} ${subject}`
  }

  return action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatDiffValue(key: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (typeof v === 'object') return JSON.stringify(v)
  const str = String(v)
  const lowerKey = key.toLowerCase()
  if (lowerKey.includes('role')) return formatRoleCode(str)
  if (/^[A-Z][A-Z0-9_]+$/.test(str)) {
    return str
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
  }
  return str
}

export function ModuleLogDrawer({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { pathname } = useLocation()
  const routeContext = resolveRouteModules(pathname)

  const [actionType, setActionType] = useState('ALL')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [items, setItems] = useState<AuditLogEntry[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => {
    setPage(1)
  }, [pathname])

  const loadLogs = useCallback(async () => {
    if (!open) return
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({
        module: routeContext.modules,
        actionType,
        page: String(page),
        limit: String(pageSize),
      })
      if (debouncedSearch) params.set('search', debouncedSearch)

      const res = await apiGet<{ ok: boolean; items: AuditLogEntry[]; total: number }>(
        `/api/gov/audit-trail?${params.toString()}`,
      )
      setItems(res.items ?? [])
      setTotal(res.total ?? 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load activity logs.')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [open, routeContext.modules, actionType, page, pageSize, debouncedSearch])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[150] flex justify-end bg-slate-900/45 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <aside
        style={{ width: 'min(92vw, 560px)', height: '100%', maxHeight: '100%' }}
        className="flex flex-col border-l border-slate-200 bg-white shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#e7f6f1] text-[#0B7A75]">
              <History className="h-4 w-4" />
            </span>
            <h2 className="truncate text-sm font-bold text-slate-900">{routeContext.label} Logs</h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {total} event(s)
            </span>
            <button
              type="button"
              onClick={() => void loadLogs()}
              aria-label="Refresh logs"
              title="Refresh logs"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close activity log drawer"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Module Filters */}
        <div className="shrink-0 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by user, action, record ID…"
                className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none focus:border-[#0B7A75]"
              />
            </div>
            <SelectDropdown
              size="sm"
              value={actionType}
              onChange={(v) => {
                setActionType(v)
                setPage(1)
              }}
              options={[
                { value: 'ALL', label: 'All Actions' },
                { value: 'CREATE', label: 'Created' },
                { value: 'UPDATE', label: 'Edited' },
                { value: 'DELETE', label: 'Deleted / Status' },
                { value: 'APPROVAL', label: 'Approved / Rejected' },
              ]}
            />
          </div>
        </div>

        {/* Log List */}
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#0B7A75]" />
              Loading activity log…
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center text-xs text-slate-500">
              No log history recorded for {routeContext.label} yet.
            </div>
          ) : (
            items.map((item) => {
              const badge = actionBadgeStyle(item.action)
              const isExpanded = expandedId === item.id
              const prevObj = item.previousValue && typeof item.previousValue === 'object' ? item.previousValue : null
              const updObj = item.updatedValue && typeof item.updatedValue === 'object' ? item.updatedValue : null
              const diffKeys = Array.from(
                new Set([...(prevObj ? Object.keys(prevObj) : []), ...(updObj ? Object.keys(updObj) : [])]),
              ).filter((k) => {
                const v = updObj?.[k] ?? prevObj?.[k]
                return v !== null && v !== undefined && v !== ''
              })
              const hasDiff = diffKeys.length > 0
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-2xs transition hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {item.targetCode && (
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0B7A75]">
                            {item.targetCode}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 font-bold text-slate-900">
                        {item.targetName || formatActionPhrase(item.action)}
                      </div>
                      {item.targetName && (
                        <div className="text-[11px] font-medium text-slate-600">
                          {formatActionPhrase(item.action)}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-500 whitespace-nowrap">
                      {new Date(item.timestamp).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <User className="h-3.5 w-3.5 shrink-0 text-[#0B7A75]" />
                      <span className="truncate font-semibold text-slate-800">{item.actor}</span>
                      {item.actorEmail && (
                        <span className="truncate text-slate-500">({item.actorEmail})</span>
                      )}
                      <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0B7A75]">
                        {formatRoleCode(item.actorRole)}
                      </span>
                    </div>

                    {hasDiff && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B7A75] hover:underline"
                      >
                        {isExpanded ? 'Hide Changes' : 'View Changes'}
                        {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    )}
                  </div>

                  {isExpanded && hasDiff && (
                    <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-[11px]">
                      <table className="w-full table-auto text-left">
                        <thead className="border-b border-slate-200 bg-slate-100/80 text-[10px] font-semibold text-slate-500 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5">Field</th>
                            {prevObj && <th className="px-2.5 py-1.5">Before</th>}
                            <th className="px-2.5 py-1.5">{prevObj ? 'After' : 'Details'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/70">
                          {diffKeys.map((k) => {
                            const prevVal = prevObj?.[k]
                            const nextVal = updObj?.[k]
                            return (
                              <tr key={k}>
                                <td className="px-2.5 py-1.5 font-semibold text-slate-700">
                                  {formatFieldName(k)}
                                </td>
                                {prevObj && (
                                  <td className="px-2.5 py-1.5 text-rose-700">{formatDiffValue(k, prevVal)}</td>
                                )}
                                <td className="px-2.5 py-1.5 text-slate-900">{formatDiffValue(k, nextVal)}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Footer Pagination */}
        <div className="shrink-0 border-t border-slate-200 bg-white">
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={(next) => {
              setPageSize(next)
              setPage(1)
            }}
            itemLabel="logs"
          />
        </div>
      </aside>
    </div>,
    document.body,
  )
}
