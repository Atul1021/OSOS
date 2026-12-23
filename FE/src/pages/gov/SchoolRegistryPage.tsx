import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Pencil,
  Plus,
  X,
  XCircle,
} from 'lucide-react'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { TableFilterBar } from '../../components/ui/TableFilterBar'
import { t } from '../../i18n/translations'
import { apiGet } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'
import { formatManagementType } from '../../utils/formatters'
import { CentreDossierModal } from '../../components/approvals/CentreDossierModal'
import { CentreSignupWizard } from '../public/CentreSignupWizard'

type SortField = 'createdAt' | 'name' | 'udiseCode' | 'district' | 'status'
type SortOrder = 'asc' | 'desc'

interface GeoItem {
  id: string
  name: string
}

interface CentreRow {
  id: string
  centreCode: string
  udiseCode: string
  bseCode: string | null
  name: string
  category: { id: string; name: string } | null
  managementType: string | null
  mediums: string[]
  principalName: string
  principalPhone: string | null
  principalEmail: string | null
  state: GeoItem | null
  district: GeoItem | null
  block: GeoItem | null
  pinCode: string | null
  classroomsCount: number
  seatingCapacity: number
  approvalStatus: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt: string
}

interface ListResponse {
  ok: boolean
  items: CentreRow[]
  total: number
  counts: {
    draft?: number
    pending: number
    approved: number
    rejected: number
    total: number
  }
}

function StatusBadge({ status, language }: { status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED'; language: 'en' | 'hi' | 'or' }) {
  if (status === 'DRAFT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-300">
        <FileText className="h-3 w-3" />
        Draft
      </span>
    )
  }
  if (status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3 w-3" />
        {t(language, 'approvals.statusApproved')}
      </span>
    )
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
        <XCircle className="h-3 w-3" />
        {t(language, 'approvals.statusRejected')}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
      <Clock className="h-3 w-3" />
      {t(language, 'approvals.statusPending')}
    </span>
  )
}

function SortIcon({ active, order }: { active: boolean; order: SortOrder }) {
  if (!active) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
  return order === 'asc' ? (
    <ArrowUp className="h-3.5 w-3.5 text-[#0B7A75]" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 text-[#0B7A75]" />
  )
}

export function SchoolRegistryPage() {
  const navigate = useNavigate()
  const language = useAppStore((s) => s.language)

  const [showRegisterModal, setShowRegisterModal] = useState(false)
  const [editingCentre, setEditingCentre] = useState<CentreRow | null>(null)
  const [viewingCentre, setViewingCentre] = useState<CentreRow | null>(null)
  const [items, setItems] = useState<CentreRow[]>([])
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, total: 0 })
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [authRequired, setAuthRequired] = useState(false)

  // Pagination (10), sorting & filters
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [sortBy, setSortBy] = useState<SortField>('createdAt')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [stateId, setStateId] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [blockId, setBlockId] = useState('')
  const [managementType, setManagementType] = useState('')

  const [states, setStates] = useState<GeoItem[]>([])
  const [districts, setDistricts] = useState<GeoItem[]>([])
  const [blocks, setBlocks] = useState<GeoItem[]>([])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    apiGet<{ ok: boolean; items: GeoItem[] }>('/api/org/geo/states')
      .then((res) => setStates(res.items ?? []))
      .catch(() => setStates([]))
  }, [])

  useEffect(() => {
    if (!stateId) {
      setDistricts([])
      setDistrictId('')
      setBlocks([])
      setBlockId('')
      return
    }
    apiGet<{ ok: boolean; items: GeoItem[] }>(`/api/org/geo/districts?stateId=${encodeURIComponent(stateId)}`)
      .then((res) => setDistricts(res.items ?? []))
      .catch(() => setDistricts([]))
  }, [stateId])

  useEffect(() => {
    if (!districtId) {
      setBlocks([])
      setBlockId('')
      return
    }
    apiGet<{ ok: boolean; items: GeoItem[] }>(`/api/org/geo/blocks?districtId=${encodeURIComponent(districtId)}`)
      .then((res) => setBlocks(res.items ?? []))
      .catch(() => setBlocks([]))
  }, [districtId])

  const loadCentres = useCallback(async () => {
    setLoading(true)
    setError('')
    setAuthRequired(false)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        sortBy,
        sortOrder,
        status: statusFilter,
        includeDrafts: 'true',
      })
      if (debouncedSearch) params.set('search', debouncedSearch)
      if (stateId) params.set('stateId', stateId)
      if (districtId) params.set('districtId', districtId)
      if (blockId) params.set('blockId', blockId)
      if (managementType) params.set('managementType', managementType)

      const res = await apiGet<ListResponse>(`/api/approvals/centres?${params.toString()}`)
      setItems(res.items ?? [])
      setTotal(res.total ?? 0)
      if (res.counts) setCounts(res.counts)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load Study Centres.'
      if (msg.toLowerCase().includes('authentication required') || msg.includes('401')) {
        setAuthRequired(true)
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, sortBy, sortOrder, statusFilter, debouncedSearch, stateId, districtId, blockId, managementType])

  useEffect(() => {
    void loadCentres()
  }, [loadCentres])

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(field)
      setSortOrder(field === 'createdAt' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  const clearFilters = () => {
    setSearchInput('')
    setDebouncedSearch('')
    setStatusFilter('ALL')
    setStateId('')
    setDistrictId('')
    setBlockId('')
    setManagementType('')
    setPage(1)
  }

  return (
    <div className="space-y-3.5">
      {/* Compact KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            key: 'ALL',
            label: t(language, 'approvals.kpiTotal'),
            value: counts.total,
            icon: Building2,
            iconBg: 'bg-teal-50 text-[#0B7A75]',
          },
          {
            key: 'APPROVED',
            label: t(language, 'approvals.kpiApproved'),
            value: counts.approved,
            icon: CheckCircle2,
            iconBg: 'bg-emerald-50 text-emerald-600',
          },
          {
            key: 'PENDING',
            label: t(language, 'approvals.kpiPending'),
            value: counts.pending,
            icon: Clock,
            iconBg: 'bg-amber-50 text-amber-600',
          },
          {
            key: 'REJECTED',
            label: t(language, 'approvals.kpiRejected'),
            value: counts.rejected,
            icon: XCircle,
            iconBg: 'bg-rose-50 text-rose-600',
          },
        ].map((card) => {
          const Icon = card.icon
          const active = statusFilter === card.key
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setStatusFilter(card.key)
                setPage(1)
              }}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                active ? 'border-[#0B7A75] bg-teal-50/20' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div>
                <div className="text-[11px] font-medium text-slate-500">{card.label}</div>
                <div className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">{card.value}</div>
              </div>
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${card.iconBg}`}>
                <Icon className="h-4 w-4" />
              </span>
            </button>
          )
        })}
      </div>

      {/* Unified Filter Toolbar + Form-Aligned Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <TableFilterBar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t(language, 'centreApprovals.searchPlaceholder')}
          hasActiveFilters={Boolean(
            stateId || districtId || blockId || managementType || debouncedSearch || statusFilter !== 'ALL',
          )}
          onReset={clearFilters}
          onRefresh={() => void loadCentres()}
          loading={loading}
          rightActions={
            <button
              type="button"
              onClick={() => {
                setEditingCentre(null)
                setShowRegisterModal(true)
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#09635f]"
            >
              <Plus className="h-3.5 w-3.5" />
              Register Study Centre
            </button>
          }
          filters={[
            {
              key: 'status',
              value: statusFilter,
              onChange: (val) => {
                setStatusFilter(val)
                setPage(1)
              },
              options: [
                { value: 'ALL', label: t(language, 'approvals.statusAll') },
                { value: 'DRAFT', label: 'Draft' },
                { value: 'APPROVED', label: t(language, 'approvals.statusApproved') },
                { value: 'PENDING', label: t(language, 'approvals.statusPending') },
                { value: 'REJECTED', label: t(language, 'approvals.statusRejected') },
              ],
              placeholder: t(language, 'approvals.colStatus'),
              widthClass: 'w-32',
            },
            {
              key: 'state',
              value: stateId,
              onChange: (val) => {
                setStateId(val)
                setDistrictId('')
                setBlockId('')
                setPage(1)
              },
              options: [{ value: '', label: t(language, 'approvals.allStates') }, ...states.map((s) => ({ value: s.id, label: s.name }))],
              placeholder: t(language, 'approvals.allStates'),
              widthClass: 'w-32',
            },
            {
              key: 'district',
              value: districtId,
              onChange: (val) => {
                setDistrictId(val)
                setBlockId('')
                setPage(1)
              },
              disabled: !stateId,
              options: [
                { value: '', label: t(language, 'approvals.allDistricts') },
                ...districts.map((d) => ({ value: d.id, label: d.name })),
              ],
              placeholder: t(language, 'approvals.allDistricts'),
              widthClass: 'w-32',
            },
            {
              key: 'managementType',
              value: managementType,
              onChange: (val) => {
                setManagementType(val)
                setPage(1)
              },
              options: [
                { value: '', label: t(language, 'centreApprovals.allManagements') },
                { value: 'STATE_GOVT', label: 'State Govt' },
                { value: 'SSD_TRIBAL', label: 'Tribal (SSD)' },
                { value: 'GOVT_AIDED', label: 'Govt Aided' },
                { value: 'PRIVATE_UNAIDED', label: 'Private' },
              ],
              placeholder: t(language, 'centreApprovals.allManagements'),
              widthClass: 'w-36',
            },
          ]}
          secondaryRow={
            districtId ? (
              <div className="w-48">
                <SelectDropdown
                  size="sm"
                  value={blockId}
                  onChange={(val) => {
                    setBlockId(val)
                    setPage(1)
                  }}
                  options={[{ value: '', label: t(language, 'approvals.allBlocks') }, ...blocks.map((b) => ({ value: b.id, label: b.name }))]}
                  placeholder={t(language, 'approvals.allBlocks')}
                />
              </div>
            ) : undefined
          }
        />

        {error && (
          <div className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">{error}</div>
        )}

        <div>
          <table className="w-full table-auto text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2.5">
                  <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">
                    {t(language, 'centreApprovals.colCentre')}
                    <SortIcon active={sortBy === 'name' || sortBy === 'udiseCode'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-3 py-2.5">{t(language, 'centreApprovals.colPrincipal')}</th>
                <th className="px-3 py-2.5">
                  <button type="button" onClick={() => handleSort('district')} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">
                    {t(language, 'approvals.colLocation')}
                    <SortIcon active={sortBy === 'district'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-3 py-2.5">Capacity &amp; Category</th>
                <th className="px-3 py-2.5">
                  <button type="button" onClick={() => handleSort('createdAt')} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">
                    {t(language, 'approvals.colSubmitted')}
                    <SortIcon active={sortBy === 'createdAt'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-3 py-2.5">
                  <button type="button" onClick={() => handleSort('status')} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">
                    {t(language, 'approvals.colStatus')}
                    <SortIcon active={sortBy === 'status'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">{t(language, 'approvals.colAction')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-xs text-slate-500">
                    {t(language, 'centreApprovals.loading')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <div className="mx-auto flex max-w-md flex-col items-center">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div className="mt-3 text-sm font-semibold text-slate-800">
                        {authRequired ? t(language, 'approvals.authRequiredTitle') : t(language, 'centreApprovals.emptyTitle')}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {authRequired ? t(language, 'approvals.authRequiredDesc') : t(language, 'centreApprovals.emptyDesc')}
                      </p>
                      {authRequired && (
                        <button
                          type="button"
                          onClick={() => navigate('/auth/login')}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#09635f]"
                        >
                          {t(language, 'approvals.signInBtn')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="transition hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{row.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono font-semibold text-[#0B7A75]">
                          {row.centreCode}
                        </span>
                        <span className="font-mono">UDISE: {row.udiseCode}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600">
                      <div className="font-medium text-slate-800">{row.principalName}</div>
                      <div className="mt-0.5 truncate max-w-[165px] text-slate-500">
                        {row.principalPhone || row.principalEmail || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600">
                      <div className="font-medium text-slate-800">
                        {[row.block?.name, row.district?.name].filter(Boolean).join(', ') || '—'}
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {[row.state?.name, row.pinCode].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600">
                      <div className="font-medium text-slate-800">
                        {row.classroomsCount} rooms · {row.seatingCapacity} seats
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {[formatManagementType(row.managementType), row.mediums.join(', ')].filter((v) => v && v !== '—').join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600 whitespace-nowrap">
                      {new Date(row.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={row.approvalStatus} language={language} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {(row.approvalStatus === 'DRAFT' || row.approvalStatus === 'PENDING') && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCentre(row)
                              setShowRegisterModal(true)
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-1 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewingCentre(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0B7A75] transition hover:bg-slate-50"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </button>
                      </div>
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
          onPageSizeChange={(next) => {
            setPageSize(next)
            setPage(1)
          }}
        />
      </div>

      {/* 78% x 90% Modal for Register Study Centre with Left Steps & Blurred Backdrop */}
      {showRegisterModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/45 p-6 backdrop-blur-md"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowRegisterModal(false)
            }}
          >
            <div
              style={{ width: '78%', height: '90%' }}
              className="flex min-w-[320px] flex-col overflow-hidden rounded-2xl border border-[#cfe3de] bg-white shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#dce8e4] bg-white px-6 py-3.5">
                <div>
                  <h2 className="text-base font-medium text-[#173f4a]">Register New Study Centre · SIOS Odisha</h2>
                  <p className="text-xs text-[#5c7376]">
                    Complete all 5 steps to submit a Study Centre registration application.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  aria-label="Close centre registration modal"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden text-sm font-medium">
                <CentreSignupWizard
                  key={editingCentre?.id ?? 'new-centre'}
                  embedded
                  initialData={editingCentre}
                  onBackToDirectory={() => {
                    setShowRegisterModal(false)
                    setEditingCentre(null)
                    void loadCentres()
                  }}
                />
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Full Study Centre Dossier & Document Preview Modal */}
      <CentreDossierModal
        centreId={viewingCentre?.id ?? null}
        mode="view"
        onClose={() => setViewingCentre(null)}
      />
    </div>
  )
}
