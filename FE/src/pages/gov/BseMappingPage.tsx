import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react'
import { usePermissionCheck } from '../../components/auth/PermissionGate'
import { ModuleLogDrawer } from '../../components/overlays/ModuleLogDrawer'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { apiGet, apiPatch } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'

interface AcademicSessionOption {
  id: string
  code: string
  name: string
  isCurrent: boolean
}

interface GeoOption {
  id: string
  name: string
}

interface CentreOption {
  id: string
  name: string
  udiseCode: string
  centreCode?: string | null
  districtId: string
  blockId: string
}

interface BseStudentRow {
  studentId: string
  usid: string
  studentName: string
  fatherName: string
  districtId: string | null
  districtName: string
  blockId: string | null
  blockName: string
  schoolId: string | null
  centreName: string
  academicSessionId: string | null
  academicSessionName: string
  bseMappingId: string | null
  bseRollNo: string
  mappedByName: string | null
  mappedAt: string | null
  updatedAt: string | null
}

interface MappingHistoryItem {
  id: string
  bseMappingId: string
  studentId: string
  usid: string
  studentName: string
  previousRollNo: string | null
  newRollNo: string
  action: 'CREATE' | 'UPDATE' | string
  changedByName: string
  changedByRole: string
  createdAt: string
}

interface FiltersResponse {
  ok: boolean
  academicSessions: AcademicSessionOption[]
  states: GeoOption[]
  districts: GeoOption[]
  blocks: GeoOption[]
  centres: CentreOption[]
}

interface ListResponse {
  ok: boolean
  total: number
  page: number
  limit: number
  counts: {
    total: number
    mapped: number
    unmapped: number
  }
  items: BseStudentRow[]
}

interface HistoryResponse {
  ok: boolean
  total: number
  page: number
  limit: number
  items: MappingHistoryItem[]
}

const BSE_ROLL_LENGTH = 10

type SortField = 'usid' | 'studentName' | 'fatherName' | 'centre' | 'session' | 'bseRollNo' | 'status'
type SortOrder = 'asc' | 'desc'

function SortIcon({ active, order }: { active: boolean; order: SortOrder }) {
  if (!active) return <ArrowUpDown className="h-3 w-3 text-slate-400" />
  return order === 'asc' ? (
    <ArrowUp className="h-3 w-3 text-[#0B7A75]" />
  ) : (
    <ArrowDown className="h-3 w-3 text-[#0B7A75]" />
  )
}

function formatSessionLabel(name: string): string {
  return name.replace(/^Academic Session\s*/i, '').trim() || name
}

function validateRollNumber(value: string): string | null {
  const trimmed = value.trim().toUpperCase()
  if (!trimmed) return 'BSE Roll Number is mandatory.'
  if (trimmed.length !== BSE_ROLL_LENGTH) {
    return `BSE Roll Number must be exactly ${BSE_ROLL_LENGTH} characters.`
  }
  if (!/^[A-Z0-9/-]+$/.test(trimmed)) {
    return 'Only letters, numbers, "-" and "/" allowed.'
  }
  return null
}

export function BseMappingPage() {
  const { hasPermission } = usePermissionCheck()
  const notify = useAppStore((s) => s.notify)

  const canCreate = hasPermission('bse_mapping:create')
  const canEdit = hasPermission('bse_mapping:edit')
  const canExport = hasPermission('bse_mapping:export')

  const [activeTab, setActiveTab] = useState<'grid' | 'history'>('grid')

  // Filters
  const [academicSessionId, setAcademicSessionId] = useState('')
  const [stateId, setStateId] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [blockId, setBlockId] = useState('')
  const [schoolId, setSchoolId] = useState('')
  const [mappingStatus, setMappingStatus] = useState<'ALL' | 'MAPPED' | 'UNMAPPED'>('ALL')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  // Filter options
  const [sessions, setSessions] = useState<AcademicSessionOption[]>([])
  const [states, setStates] = useState<GeoOption[]>([])
  const [districts, setDistricts] = useState<GeoOption[]>([])
  const [blocks, setBlocks] = useState<GeoOption[]>([])
  const [centres, setCentres] = useState<CentreOption[]>([])

  // Grid state
  const [items, setItems] = useState<BseStudentRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(15)
  const [sortBy, setSortBy] = useState<SortField>('usid')
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Add/Edit BSE Roll Number Modal state
  const [entryModal, setEntryModal] = useState<{
    student: BseStudentRow
    rollNo: string
    error: string
    saving: boolean
  } | null>(null)

  // Activity logs drawer & per-student history modal
  const [logsDrawerOpen, setLogsDrawerOpen] = useState(false)
  const [historyLogs, setHistoryLogs] = useState<MappingHistoryItem[]>([])
  const [historyTotal, setHistoryTotal] = useState(0)
  const [historyPage, setHistoryPage] = useState(1)
  const [historySearch, setHistorySearch] = useState('')
  const [historyLoading, setHistoryLoading] = useState(false)
  const [studentHistoryModal, setStudentHistoryModal] = useState<{
    student: BseStudentRow
    logs: MappingHistoryItem[]
    loading: boolean
  } | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Load filter dropdowns whenever state, district or block changes
  useEffect(() => {
    const params = new URLSearchParams()
    if (stateId) params.set('stateId', stateId)
    if (districtId) params.set('districtId', districtId)
    if (blockId) params.set('blockId', blockId)

    apiGet<FiltersResponse>(`/api/bse-mappings/filters?${params.toString()}`)
      .then((res) => {
        setSessions(res.academicSessions ?? [])
        setStates(res.states ?? [])
        setDistricts(res.districts ?? [])
        setBlocks(res.blocks ?? [])
        setCentres(res.centres ?? [])
      })
      .catch(() => {})
  }, [stateId, districtId, blockId])

  const loadGrid = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        mappingStatus,
        sortBy,
        sortOrder,
      })
      if (academicSessionId) params.set('academicSessionId', academicSessionId)
      if (stateId) params.set('stateId', stateId)
      if (districtId) params.set('districtId', districtId)
      if (blockId) params.set('blockId', blockId)
      if (schoolId) params.set('schoolId', schoolId)
      if (debouncedSearch) params.set('search', debouncedSearch)

      const res = await apiGet<ListResponse>(`/api/bse-mappings?${params.toString()}`)
      setItems(res.items ?? [])
      setTotal(res.total ?? 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load BSE mapping records.')
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, mappingStatus, sortBy, sortOrder, academicSessionId, stateId, districtId, blockId, schoolId, debouncedSearch])

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
    setPage(1)
  }

  useEffect(() => {
    void loadGrid()
  }, [loadGrid])

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(historyPage),
        limit: '15',
      })
      if (historySearch.trim()) params.set('search', historySearch.trim())
      const res = await apiGet<HistoryResponse>(`/api/bse-mappings/history?${params.toString()}`)
      setHistoryLogs(res.items ?? [])
      setHistoryTotal(res.total ?? 0)
    } catch {
      setHistoryLogs([])
    } finally {
      setHistoryLoading(false)
    }
  }, [historyPage, historySearch])

  useEffect(() => {
    if (activeTab === 'history') {
      void loadHistory()
    }
  }, [activeTab, loadHistory])

  const openEntryModal = (row: BseStudentRow) => {
    setEntryModal({
      student: row,
      rollNo: row.bseRollNo ?? '',
      error: '',
      saving: false,
    })
  }

  const handleModalSave = async () => {
    if (!entryModal) return
    const normalized = entryModal.rollNo.trim().toUpperCase()
    const validationErr = validateRollNumber(normalized)
    if (validationErr) {
      setEntryModal((prev) => (prev ? { ...prev, error: validationErr } : prev))
      return
    }

    setEntryModal((prev) => (prev ? { ...prev, saving: true, error: '' } : prev))
    try {
      await apiPatch(`/api/bse-mappings/${entryModal.student.studentId}`, {
        bseRollNo: normalized,
        academicSessionId: academicSessionId || entryModal.student.academicSessionId || null,
      })
      notify(
        entryModal.student.bseRollNo
          ? `Updated BSE Roll Number for ${entryModal.student.usid} to ${normalized}`
          : `Mapped BSE Roll Number ${normalized} to ${entryModal.student.usid}`,
      )
      setEntryModal(null)
      await loadGrid()
      if (activeTab === 'history') void loadHistory()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save BSE Roll Number.'
      setEntryModal((prev) => (prev ? { ...prev, saving: false, error: msg } : prev))
    }
  }

  const openStudentHistory = async (row: BseStudentRow) => {
    setStudentHistoryModal({ student: row, logs: [], loading: true })
    try {
      const res = await apiGet<HistoryResponse>(
        `/api/bse-mappings/history?studentId=${encodeURIComponent(row.studentId)}&limit=50`,
      )
      setStudentHistoryModal({ student: row, logs: res.items ?? [], loading: false })
    } catch {
      setStudentHistoryModal({ student: row, logs: [], loading: false })
    }
  }

  const exportCsv = () => {
    const headers = ['USID', 'Student Name', "Father's Name", 'District', 'Block', 'Centre', 'Academic Session', 'BSE Roll Number', 'Mapped By', 'Updated At']
    const csvRows = [
      headers.join(','),
      ...items.map((r) =>
        [
          r.usid,
          r.studentName,
          r.fatherName,
          r.districtName,
          r.blockName,
          r.centreName,
          formatSessionLabel(r.academicSessionName),
          r.bseRollNo || 'Nil',
          r.mappedByName ?? '',
          r.updatedAt ? new Date(r.updatedAt).toLocaleString() : '',
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(','),
      ),
    ]
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bse-roll-mapping-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const clearFilters = () => {
    setAcademicSessionId('')
    setStateId('')
    setDistrictId('')
    setBlockId('')
    setSchoolId('')
    setMappingStatus('ALL')
    setSearchInput('')
    setDebouncedSearch('')
    setPage(1)
  }

  return (
    <div className="-mt-2 space-y-2.5">
      {/* Permission Notice if read-only */}
      {!canCreate && !canEdit && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            View-only access. Request <code>bse_mapping:create</code> or <code>bse_mapping:edit</code> permission to update roll numbers.
          </span>
        </div>
      )}

      {/* Tabs & Export */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('grid')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'grid' ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            Mapping Grid
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'history' ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Mapping History
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLogsDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5 text-[#0B7A75]" />
            Logs
          </button>
          {activeTab === 'grid' && canExport && (
            <button
              type="button"
              onClick={exportCsv}
              disabled={items.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {activeTab === 'grid' ? (
        <>
          {/* Compact Aligned Filters */}
          <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
            <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-4 lg:grid-cols-7">
              <div>
                <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Academic Session</label>
                <SelectDropdown
                  size="sm"
                  value={academicSessionId}
                  onChange={(v) => {
                    setAcademicSessionId(v)
                    setPage(1)
                  }}
                  options={[
                    { value: '', label: 'All Sessions' },
                    ...sessions.map((s) => ({
                      value: s.id,
                      label: formatSessionLabel(s.name),
                    })),
                  ]}
                  placeholder="All Sessions"
                />
              </div>

              <div>
                <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">State</label>
                <SelectDropdown
                  size="sm"
                  value={stateId}
                  onChange={(v) => {
                    setStateId(v)
                    setDistrictId('')
                    setBlockId('')
                    setSchoolId('')
                    setPage(1)
                  }}
                  options={[
                    { value: '', label: 'All States' },
                    ...states.map((s) => ({ value: s.id, label: s.name })),
                  ]}
                  placeholder="All States"
                />
              </div>

              <div>
                <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">District</label>
                <SelectDropdown
                  size="sm"
                  value={districtId}
                  onChange={(v) => {
                    setDistrictId(v)
                    setBlockId('')
                    setSchoolId('')
                    setPage(1)
                  }}
                  options={[
                    { value: '', label: 'All Districts' },
                    ...districts.map((d) => ({ value: d.id, label: d.name })),
                  ]}
                  placeholder="All Districts"
                />
              </div>

              <div>
                <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Block</label>
                <SelectDropdown
                  size="sm"
                  value={blockId}
                  onChange={(v) => {
                    setBlockId(v)
                    setSchoolId('')
                    setPage(1)
                  }}
                  options={[
                    { value: '', label: 'All Blocks' },
                    ...blocks.map((b) => ({ value: b.id, label: b.name })),
                  ]}
                  placeholder="All Blocks"
                />
              </div>

              <div>
                <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Centre</label>
                <SelectDropdown
                  size="sm"
                  value={schoolId}
                  onChange={(v) => {
                    setSchoolId(v)
                    setPage(1)
                  }}
                  options={[
                    { value: '', label: 'All Centres' },
                    ...centres.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                  placeholder="All Centres"
                />
              </div>

              <div>
                <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Status</label>
                <SelectDropdown
                  size="sm"
                  value={mappingStatus}
                  onChange={(v) => {
                    setMappingStatus(v as 'ALL' | 'MAPPED' | 'UNMAPPED')
                    setPage(1)
                  }}
                  options={[
                    { value: 'ALL', label: 'All Students' },
                    { value: 'UNMAPPED', label: 'Pending' },
                    { value: 'MAPPED', label: 'Mapped' },
                  ]}
                />
              </div>

              <div>
                <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Search</label>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="USID, Name, Roll No..."
                    className="h-[34px] w-full rounded-xl border border-slate-200 bg-white pr-2.5 pl-8 text-xs text-slate-800 outline-none focus:border-[#0B7A75]"
                  />
                </div>
              </div>
            </div>

            {(academicSessionId || stateId || districtId || blockId || schoolId || mappingStatus !== 'ALL' || searchInput) && (
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filters
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Student Mapping Grid */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    <th className="w-9 px-2.5 py-2.5">#</th>
                    <th className="w-28 px-2.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('usid')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        USID
                        <SortIcon active={sortBy === 'usid'} order={sortOrder} />
                      </button>
                    </th>
                    <th className="px-2.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('studentName')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        Student Name
                        <SortIcon active={sortBy === 'studentName'} order={sortOrder} />
                      </button>
                    </th>
                    <th className="px-2.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('fatherName')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        Father&apos;s Name
                        <SortIcon active={sortBy === 'fatherName'} order={sortOrder} />
                      </button>
                    </th>
                    <th className="w-48 px-2.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('centre')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        Centre / Location
                        <SortIcon active={sortBy === 'centre'} order={sortOrder} />
                      </button>
                    </th>
                    <th className="w-24 px-2.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('session')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        Session
                        <SortIcon active={sortBy === 'session'} order={sortOrder} />
                      </button>
                    </th>
                    <th className="w-32 px-2.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('bseRollNo')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        BSE Roll No.
                        <SortIcon active={sortBy === 'bseRollNo'} order={sortOrder} />
                      </button>
                    </th>
                    <th className="w-24 px-2.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        Status
                        <SortIcon active={sortBy === 'status'} order={sortOrder} />
                      </button>
                    </th>
                    <th className="w-20 px-2.5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                        Loading student records...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                        No records found.
                      </td>
                    </tr>
                  ) : (
                    items.map((row, index) => {
                      const isMapped = Boolean(row.bseRollNo)
                      const canModifyRow = isMapped ? canEdit : canCreate

                      return (
                        <tr key={row.studentId} className="transition-colors hover:bg-slate-50/70">
                          <td className="px-2.5 py-2.5 font-medium text-slate-400">
                            {(page - 1) * pageSize + index + 1}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                              {row.usid}
                            </span>
                          </td>
                          <td className="px-2.5 py-2.5 font-semibold text-slate-900">{row.studentName}</td>
                          <td className="px-2.5 py-2.5 text-slate-700">{row.fatherName}</td>
                          <td className="max-w-[192px] px-2.5 py-2.5">
                            <div className="truncate font-medium text-slate-800" title={row.centreName}>
                              {row.centreName}
                            </div>
                            <div
                              className="truncate text-[10px] text-slate-500"
                              title={`${row.districtName}${row.blockName !== '—' ? ` · ${row.blockName}` : ''}`}
                            >
                              {row.districtName}
                              {row.blockName !== '—' ? ` · ${row.blockName}` : ''}
                            </div>
                          </td>
                          <td className="px-2.5 py-2.5 text-[11px] text-slate-700 whitespace-nowrap">
                            {formatSessionLabel(row.academicSessionName)}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap">
                            {isMapped ? (
                              <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                                {row.bseRollNo}
                              </span>
                            ) : (
                              <span className="text-[11px] italic text-slate-400">Nil</span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 whitespace-nowrap">
                            {isMapped ? (
                              <div>
                                <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Mapped
                                </div>
                                {row.updatedAt && (
                                  <div className="text-[10px] text-slate-400">
                                    {new Date(row.updatedAt).toLocaleDateString()}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                                <Clock className="h-3 w-3" />
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              {canModifyRow && (
                                <button
                                  type="button"
                                  onClick={() => openEntryModal(row)}
                                  title={isMapped ? 'Edit BSE Roll Number' : 'Add BSE Roll Number'}
                                  aria-label={isMapped ? 'Edit BSE Roll Number' : 'Add BSE Roll Number'}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#0B7A75]/30 bg-[#0B7A75]/10 text-[#0B7A75] transition hover:bg-[#0B7A75] hover:text-white"
                                >
                                  {isMapped ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openStudentHistory(row)}
                                title="View Mapping History"
                                aria-label="View Mapping History"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                              >
                                <History className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-100 px-4 py-3">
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
        </>
      ) : (
        /* Mapping History & User Activity Logs Tab */
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => {
                  setHistorySearch(e.target.value)
                  setHistoryPage(1)
                }}
                placeholder="Search USID, Roll No, or User..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-xs outline-none focus:border-[#0B7A75]"
              />
            </div>
            <div className="text-xs font-medium text-slate-500">
              Total Entries: <strong className="text-slate-800">{historyTotal}</strong>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    <th className="px-3 py-2.5">Timestamp</th>
                    <th className="px-3 py-2.5">USID</th>
                    <th className="px-3 py-2.5">Student Name</th>
                    <th className="px-3 py-2.5">Action</th>
                    <th className="px-3 py-2.5">Previous Roll No</th>
                    <th className="px-3 py-2.5">New Roll No</th>
                    <th className="px-3 py-2.5">Performed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historyLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                        Loading activity logs...
                      </td>
                    </tr>
                  ) : historyLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                        No mapping activity recorded yet.
                      </td>
                    </tr>
                  ) : (
                    historyLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">{log.usid}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{log.studentName}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              log.action === 'CREATE'
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-500">
                          {log.previousRollNo || 'Nil'}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                          {log.newRollNo}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-800">{log.changedByName}</div>
                          <div className="text-[10px] text-slate-400">{log.changedByRole}</div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-100 px-4 py-3">
              <Pagination
                page={historyPage}
                pageSize={15}
                total={historyTotal}
                onPageChange={setHistoryPage}
              />
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit BSE Roll Number Modal */}
      {entryModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {entryModal.student.bseRollNo ? 'Edit BSE Roll Number' : 'Add BSE Roll Number'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {entryModal.student.studentName} · <span className="font-mono font-semibold">{entryModal.student.usid}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEntryModal(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3.5 p-5 text-xs">
                <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Father&apos;s Name</div>
                    <div className="font-medium text-slate-800">{entryModal.student.fatherName}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Session</div>
                    <div className="font-medium text-slate-800">
                      {formatSessionLabel(entryModal.student.academicSessionName)}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase">Centre</div>
                    <div className="font-medium text-slate-800">{entryModal.student.centreName}</div>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-700">
                      BSE Roll Number <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] font-medium text-slate-400">
                      {entryModal.rollNo.trim().length} / {BSE_ROLL_LENGTH}
                    </span>
                  </div>
                  <input
                    type="text"
                    autoFocus
                    maxLength={BSE_ROLL_LENGTH}
                    value={entryModal.rollNo}
                    onChange={(e) =>
                      setEntryModal((prev) =>
                        prev ? { ...prev, rollNo: e.target.value.toUpperCase(), error: '' } : prev,
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleModalSave()
                    }}
                    placeholder={`Enter ${BSE_ROLL_LENGTH}-character BSE Roll No.`}
                    className={`h-9 w-full rounded-xl border px-3 font-mono text-xs uppercase outline-none transition ${
                      entryModal.error
                        ? 'border-rose-400 bg-rose-50/40 text-rose-900 focus:border-rose-500'
                        : 'border-slate-200 bg-white text-slate-900 focus:border-[#0B7A75]'
                    }`}
                  />
                  {entryModal.error && (
                    <div className="mt-1 text-[11px] font-medium text-rose-600">{entryModal.error}</div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setEntryModal(null)}
                  disabled={entryModal.saving}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleModalSave}
                  disabled={entryModal.saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B7A75] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#096662] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {entryModal.saving
                    ? 'Saving...'
                    : entryModal.student.bseRollNo
                      ? 'Update Roll No.'
                      : 'Save Roll No.'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Per-student Mapping History Right Drawer */}
      {studentHistoryModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
            <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0B7A75]">
                    <History className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Mapping History — {studentHistoryModal.student.studentName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      USID: <span className="font-mono font-semibold text-slate-700">{studentHistoryModal.student.usid}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStudentHistoryModal(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                {studentHistoryModal.loading ? (
                  <div className="py-12 text-center text-xs text-slate-500">Loading history...</div>
                ) : studentHistoryModal.logs.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    No BSE Roll Number mapping history found for this student.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {studentHistoryModal.logs.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                item.action === 'CREATE'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {item.action}
                            </span>
                            <span className="font-mono font-semibold text-slate-900">
                              {item.previousRollNo ? `${item.previousRollNo} → ${item.newRollNo}` : item.newRollNo}
                            </span>
                          </div>
                          <div className="mt-1.5 text-[11px] text-slate-600">
                            By <span className="font-semibold">{item.changedByName}</span> ({item.changedByRole})
                          </div>
                        </div>
                        <div className="text-right text-[11px] text-slate-400">
                          {new Date(item.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      <ModuleLogDrawer open={logsDrawerOpen} onClose={() => setLogsDrawerOpen(false)} />
    </div>
  )
}
