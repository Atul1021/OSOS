import { useCallback, useEffect, useState } from 'react'
import { ArrowDownUp, ArrowLeft, Plus, Send, Trash2 } from 'lucide-react'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { TableFilterBar } from '../../components/ui/TableFilterBar'
import { apiGet, apiPost } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'

const UNSAFE_CHARS_RE = /[<>{};`\\]/
const ALLOWED_TEXT_RE = /^[A-Za-z0-9\s\-_,.]+$/
const MAX_TITLE_CHARS = 100
const MAX_DESC_CHARS = 500

interface RoleItem {
  id: string
  code: string
  name: string
  hierarchyOrder: number
}

interface BroadcastTypeItem {
  id: string
  code: string
  name: string
}

interface DynamicField {
  key: string
  value: string
}

interface BroadcastItem {
  id: string
  broadcastType: string
  title: string
  description: string
  categoryRoleCode: string
  targetRoleCodes: string[]
  customFields: DynamicField[] | null
  createdAt: string
}

const inputCls =
  'h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none transition focus:border-[#0B7A75] focus:ring-2 focus:ring-[#0B7A75]/15'

export function CommunicationManagementPage() {
  const notify = useAppStore((s) => s.notify)

  // View mode: list vs create form
  const [viewMode, setViewMode] = useState<'list' | 'create'>('list')

  // Dynamic DB data
  const [roles, setRoles] = useState<RoleItem[]>([])
  const [broadcastTypes, setBroadcastTypes] = useState<BroadcastTypeItem[]>([])
  const [targetRoles, setTargetRoles] = useState<RoleItem[]>([])
  const [checkedRoleCodes, setCheckedRoleCodes] = useState<string[]>([])

  // Form fields
  const [broadcastType, setBroadcastType] = useState('')
  const [categoryRoleCode, setCategoryRoleCode] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [customFields, setCustomFields] = useState<DynamicField[]>([])
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  // Table state (pagination, sorting, filtering)
  const [items, setItems] = useState<BroadcastItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [sortBy, setSortBy] = useState<'createdAt' | 'title' | 'broadcastType'>('createdAt')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [loading, setLoading] = useState(true)
  const [expandedRoleRows, setExpandedRoleRows] = useState<Record<string, boolean>>({})

  const loadMetadata = useCallback(async () => {
    try {
      const [rolesRes, typesRes] = await Promise.all([
        apiGet<{ ok: boolean; items: RoleItem[] }>('/api/communications/hierarchy'),
        apiGet<{ ok: boolean; items: BroadcastTypeItem[] }>('/api/communications/types'),
      ])
      if (rolesRes.ok) {
        setRoles(rolesRes.items)
        if (!categoryRoleCode && rolesRes.items.length > 0) {
          const defaultCat = rolesRes.items.find((r) => r.code === 'SIOS_STATE') ?? rolesRes.items[0]
          setCategoryRoleCode(defaultCat.code)
        }
      }
      if (typesRes.ok) {
        setBroadcastTypes(typesRes.items)
        if (!broadcastType && typesRes.items.length > 0) {
          setBroadcastType(typesRes.items[0].code)
        }
      }
    } catch {
      // Handled gracefully
    }
  }, [categoryRoleCode, broadcastType])

  const loadTargetRoles = useCallback(async (catCode: string) => {
    if (!catCode) {
      setTargetRoles([])
      setCheckedRoleCodes([])
      return
    }
    try {
      const res = await apiGet<{ ok: boolean; items: RoleItem[] }>(
        `/api/communications/target-roles?categoryRoleCode=${encodeURIComponent(catCode)}`,
      )
      if (res.ok) {
        setTargetRoles(res.items)
        setCheckedRoleCodes(res.items.map((r) => r.code))
      }
    } catch {
      setTargetRoles([])
      setCheckedRoleCodes([])
    }
  }, [])

  const loadBroadcasts = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sortBy,
        sortOrder,
      })
      if (search.trim()) params.set('search', search.trim())
      if (typeFilter) params.set('broadcastType', typeFilter)
      if (categoryFilter) params.set('categoryRoleCode', categoryFilter)

      const res = await apiGet<{ ok: boolean; total: number; items: BroadcastItem[] }>(
        `/api/communications?${params.toString()}`,
      )
      if (res.ok) {
        setItems(res.items)
        setTotal(res.total)
      }
    } catch {
      notify('Unable to load notifications & broadcasts')
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, sortBy, sortOrder, search, typeFilter, categoryFilter, notify])

  useEffect(() => {
    void loadMetadata()
  }, [loadMetadata])

  useEffect(() => {
    if (categoryRoleCode) void loadTargetRoles(categoryRoleCode)
  }, [categoryRoleCode, loadTargetRoles])

  useEffect(() => {
    void loadBroadcasts()
  }, [loadBroadcasts])

  const openCreateForm = () => {
    setFieldErrors({})
    setTitle('')
    setDescription('')
    setCustomFields([])
    setViewMode('create')
    void loadMetadata()
  }

  const toggleTargetRole = (code: string) => {
    setCheckedRoleCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    )
  }

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}
    const trimmedTitle = title.trim()
    const trimmedDesc = description.trim()

    if (!broadcastType) {
      errors.broadcastType = 'Type is required'
    }

    if (!trimmedTitle || trimmedTitle.length < 3) {
      errors.title = 'Title must be at least 3 characters'
    } else if (trimmedTitle.length > MAX_TITLE_CHARS) {
      errors.title = `Title must be at most ${MAX_TITLE_CHARS} characters`
    } else if (!ALLOWED_TEXT_RE.test(trimmedTitle)) {
      errors.title = 'Only letters, numbers, spaces, and - _ , . are allowed'
    }

    if (!trimmedDesc) {
      errors.description = 'Description is required'
    } else if (description.length > MAX_DESC_CHARS) {
      errors.description = `Description must be at most ${MAX_DESC_CHARS} characters`
    } else if (!ALLOWED_TEXT_RE.test(trimmedDesc)) {
      errors.description = 'Only letters, numbers, spaces, and - _ , . are allowed'
    }

    if (!categoryRoleCode) {
      errors.categoryRoleCode = 'Category is required'
    }

    if (checkedRoleCodes.length === 0) {
      errors.targetRoleCodes = 'Select at least one target role'
    }

    for (let i = 0; i < customFields.length; i++) {
      const f = customFields[i]
      const k = f.key.trim()
      const v = f.value.trim()
      if (!k && !v) continue
      if (!k || !v) {
        errors[`field_${i}`] = 'Both key and value are required'
      } else if (UNSAFE_CHARS_RE.test(k) || UNSAFE_CHARS_RE.test(v)) {
        errors[`field_${i}`] = 'Special characters < > { } ; ` \\ are not allowed'
      } else if (/link|url/i.test(k) && !/^https?:\/\/\S+$/i.test(v)) {
        errors[`field_${i}`] = 'Enter a valid URL starting with http:// or https://'
      }
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    setSubmitting(true)
    try {
      const validFields = customFields
        .map((f) => ({ key: f.key.trim(), value: f.value.trim() }))
        .filter((f) => f.key && f.value)

      await apiPost('/api/communications', {
        broadcastType,
        title: title.trim(),
        description: description.trim(),
        categoryRoleCode,
        targetRoleCodes: checkedRoleCodes,
        customFields: validFields,
      })

      notify('Broadcast sent')
      setViewMode('list')
      setPage(1)
      await loadBroadcasts()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleSort = (col: 'createdAt' | 'title' | 'broadcastType') => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(col)
      setSortOrder(col === 'createdAt' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  const roleNameMap = new Map(roles.map((r) => [r.code, r.name]))
  const typeNameMap = new Map(broadcastTypes.map((t) => [t.code, t.name]))
  const descLength = description.length
  const descRemaining = Math.max(0, MAX_DESC_CHARS - descLength)

  if (viewMode === 'create') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Create Broadcast</h2>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to List
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Type <span className="text-rose-500">*</span>
              </label>
              <SelectDropdown
                size="sm"
                value={broadcastType}
                onChange={setBroadcastType}
                options={broadcastTypes.map((t) => ({ value: t.code, label: t.name }))}
                placeholder="Select type"
              />
              {fieldErrors.broadcastType && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.broadcastType}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Category <span className="text-rose-500">*</span>
              </label>
              <SelectDropdown
                size="sm"
                value={categoryRoleCode}
                onChange={setCategoryRoleCode}
                options={roles.map((r) => ({
                  value: r.code,
                  label: `${r.name} (${r.hierarchyOrder})`,
                }))}
                placeholder="Select category"
              />
              {fieldErrors.categoryRoleCode && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.categoryRoleCode}</p>
              )}
            </div>
          </div>

          {/* Lower-Hierarchy Checkboxes */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Target Roles <span className="text-rose-500">*</span>
              </label>
              {targetRoles.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setCheckedRoleCodes(
                      checkedRoleCodes.length === targetRoles.length ? [] : targetRoles.map((r) => r.code),
                    )
                  }
                  className="text-[11px] font-semibold text-[#0B7A75] hover:underline"
                >
                  {checkedRoleCodes.length === targetRoles.length ? 'Unselect All' : 'Select All'}
                </button>
              )}
            </div>

            {targetRoles.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                No lower-hierarchy roles available
              </div>
            ) : (
              <div className="flex flex-wrap gap-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                {targetRoles.map((r) => (
                  <label
                    key={r.code}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={checkedRoleCodes.includes(r.code)}
                      onChange={() => toggleTargetRole(r.code)}
                      className="h-3.5 w-3.5 accent-[#0B7A75]"
                    />
                    <span>{r.name}</span>
                  </label>
                ))}
              </div>
            )}
            {fieldErrors.targetRoleCodes && (
              <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.targetRoleCodes}</p>
            )}
          </div>

          {/* Fixed Field: Title */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              maxLength={MAX_TITLE_CHARS}
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE_CHARS))}
              placeholder="Enter title"
              className={`${inputCls} ${fieldErrors.title ? 'border-rose-400' : ''}`}
            />
            {fieldErrors.title && (
              <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.title}</p>
            )}
          </div>

          {/* Fixed Field: Description (500 chars with current / remaining tracker) */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Description <span className="text-rose-500">*</span>
              </label>
              <span
                className={`text-[11px] font-medium ${
                  descRemaining === 0 ? 'text-amber-700' : 'text-slate-500'
                }`}
              >
                {descLength} / {MAX_DESC_CHARS} ({descRemaining} remaining)
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={MAX_DESC_CHARS}
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, MAX_DESC_CHARS))}
              placeholder="Enter description"
              className={`w-full resize-none rounded-lg border bg-white px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-[#0B7A75] focus:ring-2 focus:ring-[#0B7A75]/15 ${
                fieldErrors.description ? 'border-rose-400' : 'border-slate-200'
              }`}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.description}</p>
            )}
          </div>

          {/* Dynamic Key/Value Fields */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Additional Fields</label>
              <button
                type="button"
                onClick={() => setCustomFields((prev) => [...prev, { key: '', value: '' }])}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#0B7A75] hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Field
              </button>
            </div>

            {customFields.map((field, idx) => (
              <div key={idx} className="space-y-1">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    maxLength={50}
                    value={field.key}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item)),
                      )
                    }
                    placeholder="Field name (e.g. Meeting Link)"
                    className={`${inputCls} sm:col-span-4`}
                  />
                  <input
                    type="text"
                    maxLength={300}
                    value={field.value}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item)),
                      )
                    }
                    placeholder="Value"
                    className={`${inputCls} sm:col-span-7`}
                  />
                  <button
                    type="button"
                    onClick={() => setCustomFields((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {fieldErrors[`field_${idx}`] && (
                  <p className="text-[11px] font-medium text-rose-600">{fieldErrors[`field_${idx}`]}</p>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B7A75] px-4 text-xs font-semibold text-white transition hover:bg-[#096561] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Sending...' : 'Send'}
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <TableFilterBar
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          searchPlaceholder="Search title or description..."
          filters={[
            {
              key: 'type',
              value: typeFilter,
              onChange: (val) => {
                setTypeFilter(val)
                setPage(1)
              },
              placeholder: 'All Types',
              widthClass: 'w-44',
              options: [
                { value: '', label: 'All Types' },
                ...broadcastTypes.map((t) => ({ value: t.code, label: t.name })),
              ],
            },
            {
              key: 'category',
              value: categoryFilter,
              onChange: (val) => {
                setCategoryFilter(val)
                setPage(1)
              },
              placeholder: 'All Categories',
              widthClass: 'w-40',
              options: [
                { value: '', label: 'All Categories' },
                ...roles.map((r) => ({ value: r.code, label: r.name })),
              ],
            },
          ]}
          hasActiveFilters={Boolean(search || typeFilter || categoryFilter)}
          onReset={() => {
            setSearch('')
            setTypeFilter('')
            setCategoryFilter('')
            setPage(1)
          }}
          onRefresh={loadBroadcasts}
          loading={loading}
          showLogButton={false}
          rightActions={
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 text-xs font-semibold text-white transition hover:bg-[#096561]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Broadcast
            </button>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('title')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Title <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('broadcastType')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Type <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-2.5 font-semibold">Category</th>
                <th className="px-4 py-2.5 font-semibold">Target Roles</th>
                <th className="px-4 py-2.5 font-semibold">Fields</th>
                <th className="px-4 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('createdAt')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Date <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    Loading...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    No records found.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="max-w-[220px] px-4 py-2.5">
                      <div className="truncate font-semibold text-slate-900" title={item.title}>
                        {item.title}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-700">
                      {typeNameMap.get(item.broadcastType) ?? item.broadcastType}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {roleNameMap.get(item.categoryRoleCode) ?? item.categoryRoleCode}
                    </td>
                    <td className="px-4 py-2.5">
                      {(() => {
                        const expanded = Boolean(expandedRoleRows[item.id])
                        const visibleCodes = expanded ? item.targetRoleCodes : item.targetRoleCodes.slice(0, 2)
                        const extraCount = item.targetRoleCodes.length - 2
                        return (
                          <div className="flex flex-wrap items-center gap-1">
                            {visibleCodes.map((code) => (
                              <span
                                key={code}
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                {roleNameMap.get(code) ?? code}
                              </span>
                            ))}
                            {extraCount > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRoleRows((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                                className="rounded border border-[#0B7A75]/30 bg-[#f4fbf9] px-1.5 py-0.5 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#e6f5f2]"
                              >
                                {expanded ? 'Less' : `+${extraCount}`}
                              </button>
                            )}
                          </div>
                        )
                      })()}
                    </td>
                    <td className="px-4 py-2.5">
                      {Array.isArray(item.customFields) && item.customFields.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {item.customFields.map((f, i) => (
                            <span
                              key={i}
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700"
                            >
                              {f.key}: {f.value}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(1)
          }}
        />
      </div>
    </div>
  )
}
