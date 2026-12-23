import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  UserCheck,
  XCircle,
} from 'lucide-react'
import {
  ApprovalCredentialsModal,
  type ApprovalCredentialsData,
} from '../../components/approvals/ApprovalCredentialsModal'
import { StudentDossierModal } from '../../components/approvals/StudentDossierModal'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { TableFilterBar } from '../../components/ui/TableFilterBar'
import { t } from '../../i18n/translations'
import { apiGet } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'
import { formatCourseLevel, formatMedium, formatSocialCategory } from '../../utils/formatters'

type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
type SortField = 'createdAt' | 'firstName' | 'usid' | 'district' | 'status'
type SortOrder = 'asc' | 'desc'

interface GeoItem {
  id: string
  name: string
}

interface StudentApprovalRow {
  id: string
  userId: string | null
  usid: string
  studentCode: string
  fullName: string
  email: string
  phone: string
  avatarUrl: string | null
  gender: string | null
  dateOfBirth: string | null
  socialCategory: string | null
  isPwd: boolean
  pwdCategory: string | null
  fatherName: string | null
  motherName: string | null
  state: GeoItem | null
  district: GeoItem | null
  block: GeoItem | null
  pinCode: string | null
  courseLevel: string | null
  lastQualification: string | null
  preferredMedium: string | null
  approvalStatus: ApprovalStatus
  assignedSchool: { id: string; name: string; udiseCode: string } | null
  documentsCount: number
  documentTypes: string[]
  createdAt: string
}

interface ListResponse {
  ok: boolean
  items: StudentApprovalRow[]
  total: number
  page: number
  limit: number
  totalPages: number
  counts: {
    pending: number
    approved: number
    rejected: number
    total: number
  }
}

function StatusBadge({ status, language }: { status: ApprovalStatus; language: 'en' | 'hi' | 'or' }) {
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

export function StudentApprovalsPage() {
  const navigate = useNavigate()
  const language = useAppStore((s) => s.language)
  const [items, setItems] = useState<StudentApprovalRow[]>([])
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, total: 0 })
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [authRequired, setAuthRequired] = useState(false)

  // Pagination, sorting & filters (default pageSize = 10)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [sortBy, setSortBy] = useState<SortField>('createdAt')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('PENDING')
  const [stateId, setStateId] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [blockId, setBlockId] = useState('')
  const [socialCategory, setSocialCategory] = useState('')

  // Geo dropdown options
  const [states, setStates] = useState<GeoItem[]>([])
  const [districts, setDistricts] = useState<GeoItem[]>([])
  const [blocks, setBlocks] = useState<GeoItem[]>([])

  // Review modal state
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [approvedCreds, setApprovedCreds] = useState<ApprovalCredentialsData | null>(null)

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

  const loadList = useCallback(async () => {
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
      })
      if (debouncedSearch) params.set('search', debouncedSearch)
      if (stateId) params.set('stateId', stateId)
      if (districtId) params.set('districtId', districtId)
      if (blockId) params.set('blockId', blockId)
      if (socialCategory) params.set('socialCategory', socialCategory)

      const res = await apiGet<ListResponse>(`/api/approvals/students?${params.toString()}`)
      setItems(res.items ?? [])
      setTotal(res.total ?? 0)
      if (res.counts) setCounts(res.counts)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load student applications.'
      if (msg.toLowerCase().includes('authentication required') || msg.includes('401')) {
        setAuthRequired(true)
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, sortBy, sortOrder, statusFilter, debouncedSearch, stateId, districtId, blockId, socialCategory])

  useEffect(() => {
    void loadList()
  }, [loadList])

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
    setStatusFilter('PENDING')
    setStateId('')
    setDistrictId('')
    setBlockId('')
    setSocialCategory('')
    setPage(1)
  }

  const openReview = (id: string) => {
    setSelectedId(id)
  }

  return (
    <div className="space-y-3.5">
      {/* Compact KPI Summary Cards (single crisp border on active) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            key: 'PENDING',
            label: t(language, 'approvals.kpiPending'),
            value: counts.pending,
            icon: Clock,
            iconBg: 'bg-amber-50 text-amber-600',
            activeBorder: 'border-[#0B7A75] bg-teal-50/20',
          },
          {
            key: 'APPROVED',
            label: t(language, 'approvals.kpiApproved'),
            value: counts.approved,
            icon: UserCheck,
            iconBg: 'bg-emerald-50 text-emerald-600',
            activeBorder: 'border-[#0B7A75] bg-teal-50/20',
          },
          {
            key: 'REJECTED',
            label: t(language, 'approvals.kpiRejected'),
            value: counts.rejected,
            icon: XCircle,
            iconBg: 'bg-rose-50 text-rose-600',
            activeBorder: 'border-[#0B7A75] bg-teal-50/20',
          },
          {
            key: 'ALL',
            label: t(language, 'approvals.kpiTotal'),
            value: counts.total,
            icon: FileCheck2,
            iconBg: 'bg-teal-50 text-[#0B7A75]',
            activeBorder: 'border-[#0B7A75] bg-teal-50/20',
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
                active
                  ? card.activeBorder
                  : 'border-slate-200 bg-white hover:border-slate-300'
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

      {/* Unified Filter Toolbar + Table Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <TableFilterBar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder={t(language, 'approvals.searchPlaceholder')}
          hasActiveFilters={Boolean(
            stateId || districtId || blockId || socialCategory || debouncedSearch || statusFilter !== 'PENDING',
          )}
          onReset={clearFilters}
          onRefresh={() => void loadList()}
          loading={loading}
          filters={[
            {
              key: 'status',
              value: statusFilter,
              onChange: (val) => {
                setStatusFilter(val)
                setPage(1)
              },
              options: [
                { value: 'PENDING', label: t(language, 'approvals.statusPending') },
                { value: 'APPROVED', label: t(language, 'approvals.statusApproved') },
                { value: 'REJECTED', label: t(language, 'approvals.statusRejected') },
                { value: 'ALL', label: t(language, 'approvals.statusAll') },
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
              key: 'category',
              value: socialCategory,
              onChange: (val) => {
                setSocialCategory(val)
                setPage(1)
              },
              options: [
                { value: '', label: t(language, 'approvals.allCategories') },
                { value: 'GENERAL', label: 'General' },
                { value: 'SC', label: 'SC' },
                { value: 'ST', label: 'ST' },
                { value: 'OBC_SEBC', label: 'OBC / SEBC' },
              ],
              placeholder: t(language, 'approvals.allCategories'),
              widthClass: 'w-32',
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
                  <button type="button" onClick={() => handleSort('firstName')} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">
                    {t(language, 'approvals.colApplicant')}
                    <SortIcon active={sortBy === 'firstName' || sortBy === 'usid'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-3 py-2.5">{t(language, 'approvals.colParents')}</th>
                <th className="px-3 py-2.5">
                  <button type="button" onClick={() => handleSort('district')} className="inline-flex items-center gap-1 uppercase hover:text-slate-800">
                    {t(language, 'approvals.colLocation')}
                    <SortIcon active={sortBy === 'district'} order={sortOrder} />
                  </button>
                </th>
                <th className="px-3 py-2.5">{t(language, 'approvals.colAcademic')}</th>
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
                    {t(language, 'approvals.loading')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <div className="mx-auto flex max-w-md flex-col items-center">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <FileCheck2 className="h-5 w-5" />
                      </span>
                      <div className="mt-3 text-sm font-semibold text-slate-800">
                        {authRequired ? t(language, 'approvals.authRequiredTitle') : t(language, 'approvals.emptyTitle')}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {authRequired ? t(language, 'approvals.authRequiredDesc') : t(language, 'approvals.emptyDesc')}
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
                      <div className="font-semibold text-slate-900">{row.fullName}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono font-semibold text-[#0B7A75]">
                          {row.usid}
                        </span>
                        <span>{row.phone || row.email}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600">
                      <div className="truncate max-w-[160px]">F: {row.fatherName || '—'}</div>
                      <div className="mt-0.5 truncate max-w-[160px] text-slate-500">M: {row.motherName || '—'}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600">
                      <div className="font-medium text-slate-800">
                        {[row.block?.name, row.district?.name].filter(Boolean).join(', ') || '—'}
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {[row.state?.name, row.pinCode].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px]">
                      <div className="font-medium text-slate-800">
                        {formatCourseLevel(row.courseLevel)}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {row.socialCategory && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            {formatSocialCategory(row.socialCategory)}
                          </span>
                        )}
                        {row.isPwd && (
                          <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                            PwD
                          </span>
                        )}
                        {row.preferredMedium && (
                          <span className="text-[10px] font-medium text-slate-500">
                            {formatMedium(row.preferredMedium)}
                          </span>
                        )}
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
                      <button
                        type="button"
                        onClick={() => void openReview(row.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          row.approvalStatus === 'PENDING'
                            ? 'bg-[#0B7A75] text-white hover:bg-[#09635f]'
                            : 'border border-slate-200 bg-white text-[#0B7A75] hover:bg-slate-50'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {row.approvalStatus === 'PENDING' ? t(language, 'approvals.review') : 'View'}
                      </button>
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
          itemLabel="applications"
        />
      </div>

      {/* Shared Student Dossier & Approval Modal */}
      <StudentDossierModal
        studentId={selectedId}
        mode="approval"
        onClose={() => setSelectedId(null)}
        onDecisionSuccess={() => void loadList()}
        onApproved={setApprovedCreds}
      />

      {/* Credentials Pop-up after Approval */}
      <ApprovalCredentialsModal data={approvedCreds} onClose={() => setApprovedCreds(null)} />
    </div>
  )
}
