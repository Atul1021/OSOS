import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Building2,
  CheckCircle2,
  Edit3,
  Globe2,
  GraduationCap,
  LayoutTemplate,
  Megaphone,
  Plus,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { TableFilterBar } from '../../components/ui/TableFilterBar'
import { apiGet, apiPost, ApiError } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'
import { HomepageSettingsPage } from '../settings/HomepageSettingsPage'

type MasterTab = 'GEOGRAPHIC' | 'INSTITUTIONAL' | 'ACADEMIC' | 'ENROLMENT' | 'COMMUNICATION' | 'PORTAL'

interface MasterRow {
  id: string
  category: 'GEOGRAPHIC' | 'INSTITUTIONAL' | 'ACADEMIC' | 'ENROLMENT' | 'COMMUNICATION'
  subType: string
  code: string
  name: string
  nameOdia?: string | null
  lgdCode?: string | null
  parentId?: string | null
  parentStateId?: string | null
  parentName?: string | null
  extraLabel?: string | null
  stage?: string | null
  displayOrder?: number | null
  gradeIds?: string[]
  categoryId?: string | null
  subjectTypeId?: string | null
  status: string
}

const TAB_API_BASE: Record<Exclude<MasterTab, 'PORTAL'>, string> = {
  GEOGRAPHIC: '/api/masters/geographic',
  INSTITUTIONAL: '/api/masters/institutional',
  ACADEMIC: '/api/masters/academic',
  ENROLMENT: '/api/masters/enrolment',
  COMMUNICATION: '/api/masters/communication',
}

interface GeoItem {
  id: string
  name: string
}

const TABS: Array<{ id: MasterTab; label: string; icon: typeof Globe2 }> = [
  { id: 'GEOGRAPHIC', label: 'Geographic', icon: Globe2 },
  { id: 'INSTITUTIONAL', label: 'Institutional & Centre', icon: Building2 },
  { id: 'ACADEMIC', label: 'Academic & Exam', icon: BookOpen },
  { id: 'ENROLMENT', label: 'Enrolment & Eligibility', icon: GraduationCap },
  { id: 'COMMUNICATION', label: 'Broadcast Types', icon: Megaphone },
  { id: 'PORTAL', label: 'Landing Page & Portal', icon: LayoutTemplate },
]

const SUBTYPE_OPTIONS: Record<Exclude<MasterTab, 'PORTAL'>, Array<{ value: string; label: string }>> = {
  GEOGRAPHIC: [
    { value: 'DISTRICT', label: 'Districts' },
    { value: 'STATE', label: 'States / UTs' },
    { value: 'BLOCK', label: 'Blocks / ULBs' },
  ],
  INSTITUTIONAL: [
    { value: 'SCHOOL_CATEGORY', label: 'School Category' },
    { value: 'SCHOOL_TYPE', label: 'School / Mgmt Type' },
    { value: 'MEDIUM', label: 'Medium of Instruction' },
    { value: 'LANGUAGE', label: 'Language' },
  ],
  ACADEMIC: [
    { value: 'ACADEMIC_SESSION', label: 'Academic Session' },
    { value: 'GRADE', label: 'Course / Grade' },
    { value: 'SUBJECT_CATEGORY', label: 'Subject Category' },
    { value: 'SUBJECT_TYPE', label: 'Subject Type' },
    { value: 'SUBJECT', label: 'Subject' },
    { value: 'CONTENT_CATEGORY', label: 'Content Category' },
    { value: 'CONTENT_TYPE', label: 'Content Type' },
    { value: 'EDUCATION_BOARD', label: 'Education Board' },
  ],
  ENROLMENT: [
    { value: 'SOCIAL_CATEGORY', label: 'Social Category' },
    { value: 'GENDER', label: 'Gender' },
    { value: 'COURSE_LEVEL', label: 'Course Level' },
    { value: 'ELIGIBILITY_PROOF', label: 'Eligibility Proof' },
    { value: 'ID_DOCUMENT', label: 'Govt / Edu ID Type' },
  ],
  COMMUNICATION: [
    { value: 'COMMUNICATION_TYPE', label: 'Broadcast Type' },
  ],
}

const SUBTYPE_LABEL: Record<string, string> = {
  STATE: 'State / UT',
  DISTRICT: 'District',
  BLOCK: 'Block / ULB',
  SCHOOL_CATEGORY: 'School Category',
  SCHOOL_TYPE: 'School / Mgmt Type',
  MEDIUM: 'Medium',
  LANGUAGE: 'Language',
  ACADEMIC_SESSION: 'Academic Session',
  GRADE: 'Course / Grade',
  SUBJECT_CATEGORY: 'Subject Category',
  SUBJECT_TYPE: 'Subject Type',
  SUBJECT: 'Subject',
  CONTENT_CATEGORY: 'Content Category',
  CONTENT_TYPE: 'Content Type',
  EDUCATION_BOARD: 'Education Board',
  SOCIAL_CATEGORY: 'Social Category',
  GENDER: 'Gender',
  COURSE_LEVEL: 'Course Level',
  ELIGIBILITY_PROOF: 'Eligibility Proof',
  ID_DOCUMENT: 'Govt / Edu ID Type',
  COMMUNICATION_TYPE: 'Broadcast Type',
}

export function MasterManagementPage() {
  const navigate = useNavigate()
  const notify = useAppStore((s) => s.notify)
  const [tab, setTab] = useState<MasterTab>('GEOGRAPHIC')
  const [subType, setSubType] = useState('DISTRICT')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [parentStateId, setParentStateId] = useState('state-od')
  const [parentDistrictId, setParentDistrictId] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [items, setItems] = useState<MasterRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [authRequired, setAuthRequired] = useState(false)

  const [states, setStates] = useState<GeoItem[]>([])
  const [districts, setDistricts] = useState<GeoItem[]>([])

  // Add/Edit modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>(undefined)
  const [formSubType, setFormSubType] = useState('DISTRICT')
  const [formCode, setFormCode] = useState('')
  const [formName, setFormName] = useState('')
  const [formNameOdia, setFormNameOdia] = useState('')
  const [formLgdCode, setFormLgdCode] = useState('')
  const [formParentId, setFormParentId] = useState('')
  const [formGradeIds, setFormGradeIds] = useState<string[]>([])
  const [formSubjectCategoryId, setFormSubjectCategoryId] = useState('')
  const [formSubjectTypeId, setFormSubjectTypeId] = useState('')
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false)
  const [availableGrades, setAvailableGrades] = useState<Array<{ id: string; code: string; name: string }>>([])
  const [availableSubjectCategories, setAvailableSubjectCategories] = useState<Array<{ id: string; code: string; name: string }>>([])
  const [availableSubjectTypes, setAvailableSubjectTypes] = useState<Array<{ id: string; code: string; name: string }>>([])
  const [modalStateId, setModalStateId] = useState('state-od')
  const [modalDistricts, setModalDistricts] = useState<GeoItem[]>([])
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  // Recently Deleted right drawer state
  const [deletedDrawerOpen, setDeletedDrawerOpen] = useState(false)
  const [deletedItems, setDeletedItems] = useState<MasterRow[]>([])
  const [deletedLoading, setDeletedLoading] = useState(false)
  const [restoringId, setRestoringId] = useState<string | null>(null)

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
    if (!parentStateId) {
      setDistricts([])
      return
    }
    apiGet<{ ok: boolean; items: GeoItem[] }>(`/api/org/geo/districts?stateId=${encodeURIComponent(parentStateId)}`)
      .then((res) => setDistricts(res.items ?? []))
      .catch(() => setDistricts([]))
  }, [parentStateId])

  useEffect(() => {
    if (!modalStateId) {
      setModalDistricts([])
      return
    }
    apiGet<{ ok: boolean; items: GeoItem[] }>(`/api/org/geo/districts?stateId=${encodeURIComponent(modalStateId)}`)
      .then((res) => setModalDistricts(res.items ?? []))
      .catch(() => setModalDistricts([]))
  }, [modalStateId])

  useEffect(() => {
    if (tab !== 'ACADEMIC') return
    apiGet<{ ok: boolean; items: MasterRow[] }>('/api/masters/academic?subType=GRADE&status=ACTIVE&limit=100')
      .then((res) => setAvailableGrades((res.items ?? []).map((g) => ({ id: g.id, code: g.code, name: g.name }))))
      .catch(() => setAvailableGrades([]))
    apiGet<{ ok: boolean; items: MasterRow[] }>('/api/masters/academic?subType=SUBJECT_CATEGORY&status=ACTIVE&limit=100')
      .then((res) => setAvailableSubjectCategories((res.items ?? []).map((c) => ({ id: c.id, code: c.code, name: c.name }))))
      .catch(() => setAvailableSubjectCategories([]))
    apiGet<{ ok: boolean; items: MasterRow[] }>('/api/masters/academic?subType=SUBJECT_TYPE&status=ACTIVE&limit=100')
      .then((res) => setAvailableSubjectTypes((res.items ?? []).map((t) => ({ id: t.id, code: t.code, name: t.name }))))
      .catch(() => setAvailableSubjectTypes([]))
  }, [tab, items.length])

  const switchTab = (next: MasterTab) => {
    setTab(next)
    setSearchInput('')
    setDebouncedSearch('')
    setStatusFilter('ALL')
    setPage(1)
    if (next !== 'PORTAL') {
      setSubType(SUBTYPE_OPTIONS[next][0].value)
    }
  }

  const loadMasters = useCallback(async () => {
    if (tab === 'PORTAL') return
    setLoading(true)
    setError('')
    setAuthRequired(false)
    try {
      const params = new URLSearchParams({
        subType,
        status: statusFilter,
        page: String(page),
        limit: String(pageSize),
      })
      if (debouncedSearch) params.set('search', debouncedSearch)
      if (tab === 'GEOGRAPHIC') {
        if (subType === 'DISTRICT' && parentStateId) params.set('parentId', parentStateId)
        if (subType === 'BLOCK' && parentDistrictId) params.set('parentId', parentDistrictId)
      }

      const res = await apiGet<{ ok: boolean; items: MasterRow[]; total: number }>(
        `${TAB_API_BASE[tab]}?${params.toString()}`,
      )
      setItems(res.items ?? [])
      setTotal(res.total ?? 0)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load master records.'
      if (msg.toLowerCase().includes('authentication required') || msg.includes('401')) {
        setAuthRequired(true)
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }, [tab, subType, statusFilter, page, pageSize, debouncedSearch, parentStateId, parentDistrictId])

  useEffect(() => {
    void loadMasters()
  }, [loadMasters])

  const openAddModal = () => {
    if (tab === 'PORTAL') return
    const defaultSub =
      subType !== 'ALL' && subType !== 'ID_DOCUMENT'
        ? subType
        : SUBTYPE_OPTIONS[tab].find((o) => o.value !== 'ALL' && o.value !== 'ID_DOCUMENT')?.value ?? ''
    setEditingId(undefined)
    setFormSubType(defaultSub)
    setFormCode('')
    setFormName('')
    setFormNameOdia('')
    setFormLgdCode('')
    setFormGradeIds([])
    setFormSubjectCategoryId('')
    setFormSubjectTypeId('')
    setCodeManuallyEdited(false)
    setModalStateId(parentStateId || 'state-od')
    setFormParentId(defaultSub === 'DISTRICT' ? parentStateId || 'state-od' : defaultSub === 'BLOCK' ? parentDistrictId : '')
    setFormErrors({})
    setModalOpen(true)
  }

  const openEditModal = (row: MasterRow) => {
    setEditingId(row.id)
    setFormSubType(row.subType)
    setFormCode(row.code)
    setFormName(row.name)
    setFormNameOdia(row.nameOdia ?? '')
    setFormLgdCode(row.lgdCode ?? '')
    setFormGradeIds(row.gradeIds ?? [])
    setFormSubjectCategoryId(row.categoryId ?? '')
    setFormSubjectTypeId(row.subjectTypeId ?? '')
    setCodeManuallyEdited(true)
    if (row.subType === 'BLOCK') {
      setModalStateId(row.parentStateId || 'state-od')
    }
    setFormParentId(row.parentId ?? '')
    setFormErrors({})
    setModalOpen(true)
  }

  const validateForm = (): boolean => {
    const next: Record<string, string> = {}
    const hideCodeInput =
      tab === 'ACADEMIC' &&
      (formSubType === 'GRADE' || formSubType === 'SUBJECT' || formSubType === 'SUBJECT_CATEGORY' || formSubType === 'SUBJECT_TYPE' || formSubType === 'CONTENT_CATEGORY' || formSubType === 'CONTENT_TYPE')
    if (!hideCodeInput && (formCode.trim().length < 2 || formCode.trim().length > 30)) {
      next.code = 'Code must be 2–30 characters.'
    }
    if (formName.trim().length < 2 || formName.trim().length > 120) {
      next.name = 'Name must be 2–120 characters.'
    }
    if (formLgdCode.trim() && !/^\d{1,12}$/.test(formLgdCode.trim())) {
      next.lgdCode = 'LGD Code must contain digits only.'
    }
    if (tab === 'GEOGRAPHIC' && (formSubType === 'DISTRICT' || formSubType === 'BLOCK') && !formParentId) {
      next.parentId = formSubType === 'DISTRICT' ? 'Please select a Parent State.' : 'Please select a Parent District.'
    }
    if (tab === 'ACADEMIC' && formSubType === 'SUBJECT' && availableGrades.length > 0 && formGradeIds.length === 0) {
      next.gradeIds = 'Please assign this subject to at least one Grade.'
    }
    if (tab === 'ACADEMIC' && formSubType === 'SUBJECT' && availableSubjectCategories.length > 0 && !formSubjectCategoryId) {
      next.categoryId = 'Please select a Subject Category.'
    }
    if (tab === 'ACADEMIC' && formSubType === 'SUBJECT' && availableSubjectTypes.length > 0 && !formSubjectTypeId) {
      next.subjectTypeId = 'Please select a Subject Type.'
    }
    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (tab === 'PORTAL' || !validateForm()) return
    setSaving(true)
    try {
      const isAutoCode =
        tab === 'ACADEMIC' &&
        (formSubType === 'GRADE' || formSubType === 'SUBJECT' || formSubType === 'SUBJECT_CATEGORY' || formSubType === 'SUBJECT_TYPE' || formSubType === 'CONTENT_CATEGORY' || formSubType === 'CONTENT_TYPE')
      await apiPost(`${TAB_API_BASE[tab]}/save`, {
        id: editingId,
        subType: formSubType,
        code: isAutoCode ? (editingId ? formCode.trim().toUpperCase() : '') : formCode.trim().toUpperCase(),
        name: formName.trim(),
        nameOdia: formNameOdia.trim() || undefined,
        lgdCode: formLgdCode.trim() || undefined,
        parentId: formParentId || undefined,
        ...(tab === 'ACADEMIC' && formSubType === 'SUBJECT'
          ? {
              gradeIds: formGradeIds,
              categoryId: formSubjectCategoryId || null,
              subjectTypeId: formSubjectTypeId || null,
            }
          : {}),
      })
      setModalOpen(false)
      notify(editingId ? 'Master record updated.' : 'Master record created.')
      await loadMasters()
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setFormErrors(err.fieldErrors)
      } else {
        setFormErrors({ form: err instanceof Error ? err.message : 'Failed to save master record.' })
      }
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (row: MasterRow) => {
    if (tab === 'PORTAL' || tab === 'ENROLMENT') return
    const nextStatus = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      await apiPost(`${TAB_API_BASE[tab]}/toggle-status`, { id: row.id, subType: row.subType, nextStatus })
      notify(`${row.name} marked as ${nextStatus === 'ACTIVE' ? 'Active' : 'Inactive'}.`)
      await loadMasters()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.')
    }
  }

  const loadDeletedMasters = useCallback(async () => {
    if (tab === 'PORTAL' || tab === 'ENROLMENT') {
      setDeletedItems([])
      return
    }
    setDeletedLoading(true)
    try {
      const params = new URLSearchParams({ subType, status: 'ARCHIVED', page: '1', limit: '50' })
      if (tab === 'GEOGRAPHIC' && subType === 'BLOCK' && parentDistrictId) params.set('parentId', parentDistrictId)
      if (tab === 'GEOGRAPHIC' && subType === 'DISTRICT' && parentStateId) params.set('parentId', parentStateId)
      const res = await apiGet<{ ok: boolean; items: MasterRow[] }>(`${TAB_API_BASE[tab]}?${params.toString()}`)
      setDeletedItems(res.items ?? [])
    } catch {
      setDeletedItems([])
    } finally {
      setDeletedLoading(false)
    }
  }, [tab, subType, parentStateId, parentDistrictId])

  useEffect(() => {
    if (deletedDrawerOpen) void loadDeletedMasters()
  }, [deletedDrawerOpen, loadDeletedMasters])

  const handleSoftDelete = async (row: MasterRow) => {
    if (tab === 'PORTAL' || tab === 'ENROLMENT') return
    try {
      await apiPost(`${TAB_API_BASE[tab]}/toggle-status`, { id: row.id, subType: row.subType, nextStatus: 'ARCHIVED' })
      notify(`${row.name} moved to Recently Deleted.`)
      await loadMasters()
      if (deletedDrawerOpen) await loadDeletedMasters()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete record.')
    }
  }

  const handleRestore = async (row: MasterRow) => {
    if (tab === 'PORTAL' || tab === 'ENROLMENT') return
    setRestoringId(row.id)
    try {
      await apiPost(`${TAB_API_BASE[tab]}/toggle-status`, { id: row.id, subType: row.subType, nextStatus: 'ACTIVE' })
      notify(`${row.name} restored successfully.`)
      await Promise.all([loadMasters(), loadDeletedMasters()])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to restore record.')
    } finally {
      setRestoringId(null)
    }
  }

  return (
    <div className="space-y-3.5">
      {/* 5 Focused Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#dce8e4] bg-white p-1.5">
        {TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active ? 'bg-[#0B7A75] text-white shadow-2xs' : 'text-[#5c7376] hover:bg-[#f4f9f7] hover:text-[#173f4a]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          )
        })}
      </div>

      {tab === 'PORTAL' ? (
        <HomepageSettingsPage />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {/* Sub-Tabs Strip */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200/80 bg-white px-3.5 py-2.5">
            {SUBTYPE_OPTIONS[tab].map((opt) => {
              const active = subType === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSubType(opt.value)
                    setPage(1)
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#e7f6f1] text-[#0B7A75] ring-1 ring-[#0B7A75]/25'
                      : 'text-[#5c7376] hover:bg-slate-100 hover:text-[#173f4a]'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <TableFilterBar
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder={
              tab === 'GEOGRAPHIC' ? 'Search by code, name, or LGD code...' : 'Search by code or name...'
            }
            hasActiveFilters={Boolean(debouncedSearch || statusFilter !== 'ALL' || (tab === 'GEOGRAPHIC' && parentDistrictId))}
            onReset={() => {
              setSearchInput('')
              setDebouncedSearch('')
              setStatusFilter('ALL')
              setParentDistrictId('')
              setPage(1)
            }}
            onRefresh={() => void loadMasters()}
            loading={loading}
            rightActions={
              <div className="flex flex-wrap items-center gap-2">
                {tab !== 'ENROLMENT' && (
                  <button
                    type="button"
                    onClick={() => setDeletedDrawerOpen(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Recently Deleted
                  </button>
                )}
                <button
                  type="button"
                  onClick={openAddModal}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#09635f]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Master Record
                </button>
              </div>
            }
            filters={[
              ...(tab === 'GEOGRAPHIC' && (subType === 'DISTRICT' || subType === 'BLOCK')
                ? [
                    {
                      key: 'state',
                      value: parentStateId,
                      onChange: (val: string) => {
                        setParentStateId(val)
                        setParentDistrictId('')
                        setPage(1)
                      },
                      options: [{ value: '', label: 'All States' }, ...states.map((s) => ({ value: s.id, label: s.name }))],
                      placeholder: 'All States',
                      widthClass: 'w-36',
                    },
                  ]
                : []),
              ...(tab === 'GEOGRAPHIC' && subType === 'BLOCK'
                ? [
                    {
                      key: 'district',
                      value: parentDistrictId,
                      onChange: (val: string) => {
                        setParentDistrictId(val)
                        setPage(1)
                      },
                      disabled: !parentStateId,
                      options: [{ value: '', label: 'All Districts' }, ...districts.map((d) => ({ value: d.id, label: d.name }))],
                      placeholder: 'All Districts',
                      widthClass: 'w-36',
                    },
                  ]
                : []),
              {
                key: 'status',
                value: statusFilter,
                onChange: (val) => {
                  setStatusFilter(val)
                  setPage(1)
                },
                options: [
                  { value: 'ALL', label: 'All Statuses' },
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ],
                placeholder: 'Status',
                widthClass: 'w-32',
              },
            ]}
          />

          {error && (
            <div className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">{error}</div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Code &amp; Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Parent / Details</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-14 text-center text-sm text-slate-500">
                      Loading live SIOS master records...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-14 text-center">
                      <div className="mx-auto flex max-w-md flex-col items-center">
                        <div className="text-sm font-semibold text-slate-800">
                          {authRequired ? 'Live Officer Session Required' : 'No master records found'}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {authRequired
                            ? 'Sign in with an authorized SIOS officer account to manage live master records.'
                            : 'No records match your current filter. Click "Add Master Record" to create one.'}
                        </p>
                        {authRequired && (
                          <button
                            type="button"
                            onClick={() => navigate('/auth/login')}
                            className="mt-3 rounded-lg bg-[#0B7A75] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#09635f]"
                          >
                            Sign In to Portal
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr key={row.id} className="transition hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {row.name}
                          {row.nameOdia ? <span className="ml-2 text-xs font-normal text-slate-500">({row.nameOdia})</span> : null}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono font-semibold text-[#0B7A75]">
                            {row.code}
                          </span>
                          {row.lgdCode && <span className="font-mono">LGD: {row.lgdCode}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {SUBTYPE_LABEL[row.subType] ?? row.subType}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{row.parentName || 'Root master'}</div>
                        {row.extraLabel && <div className="mt-0.5 text-[11px] text-slate-500">{row.extraLabel}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {row.status === 'ACTIVE' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            <XCircle className="h-3 w-3" /> Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {row.subType !== 'ID_DOCUMENT' && (
                            <button
                              type="button"
                              onClick={() => openEditModal(row)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3 w-3" /> Edit
                            </button>
                          )}
                          {tab !== 'ENROLMENT' && (
                            <>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={row.status === 'ACTIVE'}
                                aria-label={row.status === 'ACTIVE' ? `Deactivate ${row.name}` : `Activate ${row.name}`}
                                title={row.status === 'ACTIVE' ? 'Active — click to deactivate' : 'Inactive — click to activate'}
                                onClick={() => void handleToggleStatus(row)}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                                  row.status === 'ACTIVE' ? 'bg-[#0B7A75]' : 'bg-slate-300'
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                    row.status === 'ACTIVE' ? 'translate-x-4.5' : 'translate-x-1'
                                  }`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSoftDelete(row)}
                                aria-label={`Delete ${row.name}`}
                                title="Move to Recently Deleted"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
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
      )}

      {/* Recently Deleted Right Drawer */}
      {deletedDrawerOpen &&
        tab !== 'PORTAL' &&
        tab !== 'ENROLMENT' &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] flex justify-end bg-slate-900/45 backdrop-blur-xs"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setDeletedDrawerOpen(false)
            }}
          >
            <aside
              style={{ width: 'min(92vw, 480px)', height: '100%', maxHeight: '100%' }}
              className="flex flex-col border-l border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                    <Trash2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900">
                      Recently Deleted — {subType === 'ALL' ? TABS.find((t) => t.id === tab)?.label : (SUBTYPE_LABEL[subType] ?? subType)}
                    </h2>
                    <p className="text-[11px] text-slate-500">Restore archived records back to active list</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    {deletedItems.length} item(s)
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeletedDrawerOpen(false)}
                    aria-label="Close recently deleted drawer"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
                {deletedLoading ? (
                  <div className="py-12 text-center text-xs text-slate-500">Loading recently deleted records…</div>
                ) : deletedItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center text-xs text-slate-500">
                    No recently deleted records in{' '}
                    <span className="font-semibold text-slate-700">
                      {subType === 'ALL' ? TABS.find((t) => t.id === tab)?.label : (SUBTYPE_LABEL[subType] ?? subType)}
                    </span>
                    .
                  </div>
                ) : (
                  deletedItems.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-2xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700">
                            {row.code}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {SUBTYPE_LABEL[row.subType] ?? row.subType}
                          </span>
                        </div>
                        <div className="mt-1 truncate font-bold text-slate-900">{row.name}</div>
                        {(row.parentName || row.extraLabel) && (
                          <div className="truncate text-[11px] text-slate-500">
                            {[row.parentName, row.extraLabel].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={restoringId === row.id}
                        onClick={() => void handleRestore(row)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#0B7A75]/30 bg-[#e7f6f1] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B7A75] transition hover:bg-[#d6efe7] disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        {restoringId === row.id ? 'Restoring…' : 'Restore'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </aside>
          </div>,
          document.body,
        )}

      {/* Add / Edit Master Record Modal */}
      {modalOpen &&
        tab !== 'PORTAL' &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-md"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false)
            }}
          >
            <div className="w-full max-w-lg overflow-visible rounded-2xl border border-[#cfe3de] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <h2 className="text-base font-bold text-[#173f4a]">
                  {editingId ? `Edit ${SUBTYPE_LABEL[formSubType] ?? 'Master Record'}` : `Add ${SUBTYPE_LABEL[formSubType] ?? 'Master Record'}`}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={(e) => void handleSave(e)} className="space-y-4 p-6 text-xs">
                {!editingId && subType === 'ALL' && (
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Master Type *</label>
                    <SelectDropdown
                      value={formSubType}
                      onChange={(val) => {
                        setFormSubType(val)
                        setFormParentId('')
                        setFormErrors({})
                      }}
                      options={SUBTYPE_OPTIONS[tab].filter((o) => o.value !== 'ALL' && o.value !== 'ID_DOCUMENT')}
                    />
                  </div>
                )}

                {tab === 'GEOGRAPHIC' && formSubType === 'BLOCK' && (
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Parent State *</label>
                    <SelectDropdown
                      searchable
                      value={modalStateId}
                      onChange={(val) => {
                        setModalStateId(val)
                        setFormParentId('')
                        setFormErrors((p) => ({ ...p, parentId: '' }))
                      }}
                      options={states.map((x) => ({ value: x.id, label: x.name }))}
                      placeholder="Select State"
                    />
                  </div>
                )}

                {tab === 'GEOGRAPHIC' && (formSubType === 'DISTRICT' || formSubType === 'BLOCK') && (
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      {formSubType === 'DISTRICT' ? 'Parent State *' : 'Parent District *'}
                    </label>
                    <SelectDropdown
                      searchable
                      value={formParentId}
                      onChange={(val) => {
                        setFormParentId(val)
                        setFormErrors((p) => ({ ...p, parentId: '' }))
                      }}
                      options={(formSubType === 'DISTRICT' ? states : modalDistricts).map((x) => ({
                        value: x.id,
                        label: x.name,
                      }))}
                      placeholder={formSubType === 'DISTRICT' ? 'Select State' : 'Select District'}
                      error={formErrors.parentId}
                    />
                    {formErrors.parentId && <p className="mt-1 text-rose-600">{formErrors.parentId}</p>}
                  </div>
                )}

                {!(
                  tab === 'ACADEMIC' &&
                  (formSubType === 'GRADE' || formSubType === 'SUBJECT' || formSubType === 'SUBJECT_CATEGORY' || formSubType === 'SUBJECT_TYPE' || formSubType === 'CONTENT_CATEGORY' || formSubType === 'CONTENT_TYPE')
                ) && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-slate-700">Code *</label>
                    <input
                      type="text"
                      maxLength={30}
                      value={formCode}
                      onChange={(e) => {
                        setCodeManuallyEdited(true)
                        setFormCode(e.target.value.toUpperCase())
                        setFormErrors((p) => ({ ...p, code: '' }))
                      }}
                      placeholder={
                        formSubType === 'ACADEMIC_SESSION'
                          ? 'e.g. 2026-27'
                          : formSubType === 'EDUCATION_BOARD'
                            ? 'e.g. BSE-ODISHA'
                            : 'e.g. OD-CTK'
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm outline-none focus:border-[#0B7A75]"
                    />
                    {formErrors.code && <p className="mt-1 text-rose-600">{formErrors.code}</p>}
                  </div>

                  {tab === 'GEOGRAPHIC' && (
                    <div>
                      <label className="block font-semibold text-slate-700">LGD Code (Optional)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        value={formLgdCode}
                        onChange={(e) => {
                          setFormLgdCode(e.target.value.replace(/\D/g, ''))
                          setFormErrors((p) => ({ ...p, lgdCode: '' }))
                        }}
                        placeholder="Digits only"
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm outline-none focus:border-[#0B7A75]"
                      />
                      {formErrors.lgdCode && <p className="mt-1 text-rose-600">{formErrors.lgdCode}</p>}
                    </div>
                  )}
                </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700">Name (English) *</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={formName}
                    onChange={(e) => {
                      const nextName = e.target.value
                      setFormName(nextName)
                      setFormErrors((p) => ({ ...p, name: '' }))
                      if (!editingId && !codeManuallyEdited) {
                        const trimmed = nextName.trim()
                        if (formSubType === 'GRADE') {
                          const romanMap: Record<string, string> = {
                            I: '1', II: '2', III: '3', IV: '4', V: '5',
                            VI: '6', VII: '7', VIII: '8', IX: '9', X: '10', XI: '11', XII: '12',
                          }
                          const numMatch = trimmed.match(/\b(\d{1,2})\b/)
                          const romanMatch = trimmed.toUpperCase().match(/\b(XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\b/)
                          const gen = numMatch
                            ? `G${numMatch[1]}`
                            : romanMatch
                              ? `G${romanMap[romanMatch[1]]}`
                              : trimmed.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toUpperCase().slice(0, 16)
                          setFormCode(gen)
                        } else {
                          const words = trimmed.split(/[^a-zA-Z0-9]+/).filter(Boolean)
                          const gen =
                            words.length === 1
                              ? words[0].slice(0, 6).toUpperCase()
                              : words
                                  .slice(0, 3)
                                  .map((w) => w.slice(0, 3))
                                  .join('-')
                                  .toUpperCase()
                          setFormCode(gen)
                        }
                      }
                    }}
                    placeholder={
                      formSubType === 'GRADE'
                        ? 'e.g. Class X'
                        : formSubType === 'CONTENT_CATEGORY'
                          ? 'e.g. Textual & Notes, Visual & Video'
                          : formSubType === 'CONTENT_TYPE'
                            ? 'e.g. PDF Document, Video, Audio, E-Book'
                            : formSubType === 'SUBJECT_TYPE'
                          ? 'e.g. Compulsory, Optional, Elective'
                          : formSubType === 'SUBJECT_CATEGORY'
                          ? 'e.g. Language, Academic, Skill-Based'
                          : formSubType === 'SUBJECT'
                          ? 'e.g. Mathematics'
                          : formSubType === 'ACADEMIC_SESSION'
                            ? 'e.g. Academic Year 2026-27'
                            : formSubType === 'EDUCATION_BOARD'
                              ? 'e.g. Board of Secondary Education, Odisha'
                              : 'Official master name'
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-[#0B7A75]"
                  />
                  {formErrors.name && <p className="mt-1 text-rose-600">{formErrors.name}</p>}
                </div>

                {tab === 'GEOGRAPHIC' && (
                  <div>
                    <label className="block font-semibold text-slate-700">Odia Name (Optional)</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={formNameOdia}
                      onChange={(e) => setFormNameOdia(e.target.value)}
                      placeholder="ଓଡ଼ିଆ ନାମ"
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-[#0B7A75]"
                    />
                  </div>
                )}

                {tab === 'ACADEMIC' && formSubType === 'SUBJECT' && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Course / Grade *
                      </label>
                      {availableGrades.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-slate-500">
                          No active Grades found. Create a Course / Grade first.
                        </div>
                      ) : (
                        <SelectDropdown
                          value={formGradeIds[0] ?? ''}
                          onChange={(val) => {
                            setFormGradeIds(val ? [val] : [])
                            setFormErrors((p) => ({ ...p, gradeIds: '' }))
                          }}
                          placeholder="Select Course / Grade"
                          error={formErrors.gradeIds}
                          options={availableGrades.map((g) => ({
                            value: g.id,
                            label: `${g.name} (${g.code})`,
                          }))}
                        />
                      )}
                      {formErrors.gradeIds && <p className="mt-1 text-rose-600">{formErrors.gradeIds}</p>}
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Subject Category {availableSubjectCategories.length > 0 ? '*' : '(Optional)'}
                      </label>
                      {availableSubjectCategories.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-slate-500">
                          No active Subject Categories yet. Add them in the Subject Category tab.
                        </div>
                      ) : (
                        <SelectDropdown
                          value={formSubjectCategoryId}
                          onChange={(val) => {
                            setFormSubjectCategoryId(val)
                            setFormErrors((p) => ({ ...p, categoryId: '' }))
                          }}
                          placeholder="Select Subject Category"
                          error={formErrors.categoryId}
                          options={availableSubjectCategories.map((c) => ({
                            value: c.id,
                            label: c.name,
                          }))}
                        />
                      )}
                      {formErrors.categoryId && <p className="mt-1 text-rose-600">{formErrors.categoryId}</p>}
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block font-semibold text-slate-700">
                        Subject Type {availableSubjectTypes.length > 0 ? '*' : '(Optional)'}
                      </label>
                      {availableSubjectTypes.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-slate-500">
                          No active Subject Types yet. Add them in the Subject Type tab.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {availableSubjectTypes.map((st) => {
                            const selected = formSubjectTypeId === st.id
                            return (
                              <label
                                key={st.id}
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                                  selected
                                    ? 'border-[#0B7A75] bg-[#e7f6f1] text-[#0B7A75]'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="subjectTypeId"
                                  value={st.id}
                                  checked={selected}
                                  onChange={() => {
                                    setFormSubjectTypeId(st.id)
                                    setFormErrors((p) => ({ ...p, subjectTypeId: '' }))
                                  }}
                                  className="h-3.5 w-3.5 accent-[#0B7A75]"
                                />
                                <span>{st.name}</span>
                              </label>
                            )
                          })}
                        </div>
                      )}
                      {formErrors.subjectTypeId && <p className="mt-1 text-rose-600">{formErrors.subjectTypeId}</p>}
                    </div>
                  </div>
                )}

                {formErrors.form && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                    {formErrors.form}
                  </div>
                )}

                <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#0B7A75] px-5 py-2 text-xs font-semibold text-white hover:bg-[#09635f] disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : editingId ? 'Update Master' : 'Save Master'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
