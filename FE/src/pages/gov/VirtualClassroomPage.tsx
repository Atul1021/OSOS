import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react'
import { usePermissionCheck } from '../../components/auth/PermissionGate'
import { ModuleLogDrawer } from '../../components/overlays/ModuleLogDrawer'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { apiDelete, apiGet, apiPatch, apiPost } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'

type VcProvider = 'GOOGLE_MEET' | 'ZOOM' | 'MS_TEAMS'
type VcStatus = 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED'

interface VcSessionItem {
  id: string
  title: string
  provider: VcProvider
  courseId: string | null
  courseTitle: string | null
  gradeId: string
  gradeName: string
  subjectId: string
  subjectName: string
  schoolId: string | null
  centreName: string
  academicSessionId: string | null
  academicSessionName: string | null
  sessionDate: string
  startTime: string
  endTime: string
  meetingUrl: string
  hostStartUrl: string | null
  passcode: string | null
  generationMode: 'AUTO_API' | 'MANUAL_LINK'
  status: VcStatus
  hostName: string
  attendanceCount: number
}

interface VcMetaResponse {
  ok: boolean
  courses: Array<{ id: string; code: string; title: string; subjectId: string }>
  grades: Array<{ id: string; code: string; name: string }>
  subjects: Array<{ id: string; code: string; name: string }>
  centres: Array<{ id: string; name: string; udiseCode: string }>
  academicSessions: Array<{ id: string; code: string; name: string; isCurrent: boolean }>
  providers: Record<
    VcProvider,
    { configured: boolean; label: string; supportsAttendanceSync: boolean }
  >
}

interface VcListResponse {
  ok: boolean
  total: number
  page: number
  limit: number
  items: VcSessionItem[]
}

interface VcAttendanceItem {
  id: string
  userId: string
  studentId: string | null
  usid: string | null
  studentName: string
  email: string
  platform: 'WEB' | 'ANDROID'
  joinedAt: string
  leftAt: string | null
  durationMinutes: number | null
  syncSource: string
}

const PROVIDER_META: Record<VcProvider, { label: string; badgeCls: string }> = {
  GOOGLE_MEET: {
    label: 'Google Meet',
    badgeCls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  ZOOM: {
    label: 'Zoom',
    badgeCls: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
  },
  MS_TEAMS: {
    label: 'MS Teams',
    badgeCls: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  },
}

const STATUS_BADGE: Record<VcStatus, { label: string; cls: string }> = {
  LIVE: { label: 'Live Now', cls: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' },
  SCHEDULED: { label: 'Scheduled', cls: 'bg-teal-50 text-[#0B7A75] ring-1 ring-teal-200' },
  COMPLETED: { label: 'Completed', cls: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' },
}

function addMinutesToTime(hhmm: string, minutesToAdd: number): { endTime: string; overflow: boolean } {
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return { endTime: hhmm, overflow: false }
  const total = h * 60 + m + minutesToAdd
  if (total >= 24 * 60) {
    return { endTime: '23:59', overflow: true }
  }
  const eh = String(Math.floor(total / 60)).padStart(2, '0')
  const em = String(total % 60).padStart(2, '0')
  return { endTime: `${eh}:${em}`, overflow: false }
}

function diffMinutes(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  if ([sh, sm, eh, em].some(Number.isNaN)) return 0
  return eh * 60 + em - (sh * 60 + sm)
}

function getTodayDateString(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function VirtualClassroomPage() {
  const { hasPermission, roleCodes } = usePermissionCheck()
  const roleId = useAppStore((s) => s.roleId)
  const notify = useAppStore((s) => s.notify)

  const isStudentOrParent =
    roleId === 'student' ||
    roleId === 'parent' ||
    roleCodes.some((r) => ['SIOS_LEARNER', 'STUDENT', 'PARENT', 'SIOS_PARENT'].includes(r))

  const canCreate = !isStudentOrParent && hasPermission('vc:create')
  const canEdit = !isStudentOrParent && hasPermission('vc:edit')
  const canDelete = !isStudentOrParent && hasPermission('vc:delete')

  const [meta, setMeta] = useState<VcMetaResponse | null>(null)
  const [items, setItems] = useState<VcSessionItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [courseId, setCourseId] = useState('')
  const [gradeId, setGradeId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [providerFilter, setProviderFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  // Drawers & Modals
  const [logsOpen, setLogsOpen] = useState(false)
  const [formModal, setFormModal] = useState<{
    mode: 'create' | 'edit'
    id?: string
    title: string
    provider: VcProvider
    courseId: string
    gradeId: string
    subjectId: string
    schoolId: string
    sessionDate: string
    startTime: string
    durationMinutes: number
    endTime: string
    generationMode: 'AUTO_API' | 'MANUAL_LINK'
    meetingUrl: string
    status: VcStatus
    saving: boolean
    error: string
  } | null>(null)

  const [attendanceDrawer, setAttendanceDrawer] = useState<{
    session: VcSessionItem
    items: VcAttendanceItem[]
    loading: boolean
    syncing: boolean
    syncNote: string | null
  } | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    apiGet<VcMetaResponse>('/api/vc/meta')
      .then((res) => setMeta(res))
      .catch(() => {})
  }, [])

  const loadSessions = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        status: statusFilter,
      })
      if (courseId) params.set('courseId', courseId)
      if (gradeId) params.set('gradeId', gradeId)
      if (subjectId) params.set('subjectId', subjectId)
      if (providerFilter) params.set('provider', providerFilter)
      if (debouncedSearch) params.set('search', debouncedSearch)

      const res = await apiGet<VcListResponse>(`/api/vc?${params.toString()}`)
      setItems(res.items ?? [])
      setTotal(res.total ?? 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Virtual Classroom sessions.')
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, statusFilter, courseId, gradeId, subjectId, providerFilter, debouncedSearch])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  const openCreateModal = () => {
    const today = getTodayDateString()
    const now = new Date()
    const nextHour = new Date(now.getTime() + 60 * 60 * 1000)
    const defaultStart = `${String(nextHour.getHours()).padStart(2, '0')}:00`
    const { endTime: defaultEnd } = addMinutesToTime(defaultStart, 60)
    setFormModal({
      mode: 'create',
      title: '',
      provider: 'GOOGLE_MEET',
      courseId: '',
      gradeId: meta?.grades[0]?.id ?? '',
      subjectId: meta?.subjects[0]?.id ?? '',
      schoolId: '',
      sessionDate: today,
      startTime: defaultStart,
      durationMinutes: 60,
      endTime: defaultEnd,
      generationMode: meta?.providers.GOOGLE_MEET.configured ? 'AUTO_API' : 'MANUAL_LINK',
      meetingUrl: '',
      status: 'SCHEDULED',
      saving: false,
      error: '',
    })
  }

  const openEditModal = (row: VcSessionItem) => {
    setFormModal({
      mode: 'edit',
      id: row.id,
      title: row.title,
      provider: row.provider,
      courseId: row.courseId ?? '',
      gradeId: row.gradeId,
      subjectId: row.subjectId,
      schoolId: row.schoolId ?? '',
      sessionDate: row.sessionDate,
      startTime: row.startTime,
      durationMinutes: Math.max(15, diffMinutes(row.startTime, row.endTime) || 60),
      endTime: row.endTime,
      generationMode: row.generationMode,
      meetingUrl: row.meetingUrl,
      status: row.status,
      saving: false,
      error: '',
    })
  }

  const handleFormSubmit = async () => {
    if (!formModal) return
    if (!formModal.title.trim() || formModal.title.trim().length < 3) {
      setFormModal((p) => (p ? { ...p, error: 'Event Title must be at least 3 characters.' } : p))
      return
    }
    if (!formModal.gradeId || !formModal.subjectId) {
      setFormModal((p) => (p ? { ...p, error: 'Class and Subject are required.' } : p))
      return
    }
    if (!formModal.sessionDate) {
      setFormModal((p) => (p ? { ...p, error: 'Date is required.' } : p))
      return
    }
    if (formModal.mode === 'create') {
      const today = getTodayDateString()
      if (formModal.sessionDate < today) {
        setFormModal((p) => (p ? { ...p, error: 'Session Date cannot be in the past.' } : p))
        return
      }
      if (formModal.sessionDate === today) {
        const now = new Date()
        const nowHHmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        if (formModal.startTime < nowHHmm) {
          setFormModal((p) => (p ? { ...p, error: 'Start Time cannot be in the past for today.' } : p))
          return
        }
      }
    }
    const mins = diffMinutes(formModal.startTime, formModal.endTime)
    if (mins <= 0) {
      setFormModal((p) => (p ? { ...p, error: 'End Time must be after Start Time.' } : p))
      return
    }
    if (mins < 15) {
      setFormModal((p) => (p ? { ...p, error: 'Duration must be at least 15 minutes.' } : p))
      return
    }
    if (mins > 480) {
      setFormModal((p) => (p ? { ...p, error: 'Duration cannot exceed 480 minutes (8 hours).' } : p))
      return
    }
    if (formModal.generationMode === 'MANUAL_LINK' && !formModal.meetingUrl.trim()) {
      setFormModal((p) => (p ? { ...p, error: 'Meeting Link is required.' } : p))
      return
    }

    setFormModal((p) => (p ? { ...p, saving: true, error: '' } : p))
    try {
      if (formModal.mode === 'create') {
        const res = await apiPost<{ ok: boolean; notifiedCount?: number }>('/api/vc', {
          title: formModal.title.trim(),
          provider: formModal.provider,
          courseId: formModal.courseId || null,
          gradeId: formModal.gradeId,
          subjectId: formModal.subjectId,
          schoolId: formModal.schoolId || null,
          sessionDate: formModal.sessionDate,
          startTime: formModal.startTime,
          endTime: formModal.endTime,
          generationMode: formModal.generationMode,
          meetingUrl: formModal.meetingUrl.trim() || undefined,
        })
        notify(
          `Virtual Classroom scheduled${res.notifiedCount ? ` (${res.notifiedCount} student(s) notified)` : ''}.`,
        )
        // Clear filters & go to page 1 so the newly created session is immediately visible
        setCourseId('')
        setGradeId('')
        setSubjectId('')
        setProviderFilter('')
        setStatusFilter('ALL')
        setSearchInput('')
        setDebouncedSearch('')
        setPage(1)
      } else if (formModal.id) {
        await apiPatch(`/api/vc/${formModal.id}`, {
          title: formModal.title.trim(),
          courseId: formModal.courseId || null,
          gradeId: formModal.gradeId,
          subjectId: formModal.subjectId,
          schoolId: formModal.schoolId || null,
          sessionDate: formModal.sessionDate,
          startTime: formModal.startTime,
          endTime: formModal.endTime,
          meetingUrl: formModal.meetingUrl.trim() || undefined,
          status: formModal.status,
        })
        notify('Virtual Classroom updated and mapped students notified.')
      }
      setFormModal(null)
      await loadSessions()
    } catch (err) {
      setFormModal((p) =>
        p ? { ...p, saving: false, error: err instanceof Error ? err.message : 'Save failed.' } : p,
      )
    }
  }

  const handleDelete = async (row: VcSessionItem) => {
    try {
      await apiDelete(`/api/vc/${row.id}`)
      notify(`Deleted "${row.title}" and notified students.`)
      await loadSessions()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.')
    }
  }

  const handleJoin = async (row: VcSessionItem) => {
    try {
      const res = await apiPost<{ ok: boolean; meetingUrl: string }>(`/api/vc/${row.id}/join`, {})
      window.open(res.meetingUrl || row.meetingUrl, '_blank', 'noopener,noreferrer')
      await loadSessions()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join session.')
    }
  }

  const openAttendance = async (row: VcSessionItem) => {
    setAttendanceDrawer({ session: row, items: [], loading: true, syncing: false, syncNote: null })
    try {
      const res = await apiGet<{ ok: boolean; items: VcAttendanceItem[] }>(`/api/vc/${row.id}/attendance`)
      setAttendanceDrawer((p) => (p ? { ...p, items: res.items ?? [], loading: false } : p))
    } catch {
      setAttendanceDrawer((p) => (p ? { ...p, loading: false } : p))
    }
  }

  const handleSyncAttendance = async () => {
    if (!attendanceDrawer) return
    setAttendanceDrawer((p) => (p ? { ...p, syncing: true, syncNote: null } : p))
    try {
      const syncRes = await apiPost<{ ok: boolean; synced: boolean; reason: string | null; matchedCount: number }>(
        `/api/vc/${attendanceDrawer.session.id}/sync-attendance`,
        {},
      )
      const listRes = await apiGet<{ ok: boolean; items: VcAttendanceItem[] }>(
        `/api/vc/${attendanceDrawer.session.id}/attendance`,
      )
      setAttendanceDrawer((p) =>
        p
          ? {
              ...p,
              syncing: false,
              items: listRes.items ?? [],
              syncNote: syncRes.synced
                ? `Synced ${syncRes.matchedCount} participant(s) from ${PROVIDER_META[p.session.provider].label}.`
                : syncRes.reason,
            }
          : p,
      )
    } catch (err) {
      setAttendanceDrawer((p) =>
        p ? { ...p, syncing: false, syncNote: err instanceof Error ? err.message : 'Sync failed.' } : p,
      )
    }
  }

  return (
    <div className="-mt-2 space-y-2.5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {meta && !isStudentOrParent && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {(['GOOGLE_MEET', 'ZOOM', 'MS_TEAMS'] as VcProvider[]).map((prov) => (
                <span
                  key={prov}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold ${
                    meta.providers[prov].configured
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'
                  }`}
                >
                  {meta.providers[prov].configured ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <Clock className="h-3 w-3" />
                  )}
                  {PROVIDER_META[prov].label}: {meta.providers[prov].configured ? 'API Ready' : 'Manual Link'}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isStudentOrParent && (
            <button
              type="button"
              onClick={() => setLogsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              <History className="h-3.5 w-3.5 text-[#0B7A75]" />
              Logs
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B7A75] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#096662]"
            >
              <Plus className="h-3.5 w-3.5" />
              Schedule VC Event
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
        <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Course</label>
            <SelectDropdown
              size="sm"
              value={courseId}
              onChange={(v) => {
                setCourseId(v)
                setPage(1)
              }}
              options={[
                { value: '', label: 'All Courses' },
                ...(meta?.courses ?? []).map((c) => ({ value: c.id, label: c.title })),
              ]}
            />
          </div>

          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Class</label>
            <SelectDropdown
              size="sm"
              value={gradeId}
              onChange={(v) => {
                setGradeId(v)
                setPage(1)
              }}
              options={[
                { value: '', label: 'All Classes' },
                ...(meta?.grades ?? []).map((g) => ({ value: g.id, label: g.name })),
              ]}
            />
          </div>

          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Subject</label>
            <SelectDropdown
              size="sm"
              value={subjectId}
              onChange={(v) => {
                setSubjectId(v)
                setPage(1)
              }}
              options={[
                { value: '', label: 'All Subjects' },
                ...(meta?.subjects ?? []).map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>

          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Platform</label>
            <SelectDropdown
              size="sm"
              value={providerFilter}
              onChange={(v) => {
                setProviderFilter(v)
                setPage(1)
              }}
              options={[
                { value: '', label: 'All Platforms' },
                { value: 'GOOGLE_MEET', label: 'Google Meet' },
                { value: 'ZOOM', label: 'Zoom' },
                { value: 'MS_TEAMS', label: 'Microsoft Teams' },
              ]}
            />
          </div>

          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">Status</label>
            <SelectDropdown
              size="sm"
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v)
                setPage(1)
              }}
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'SCHEDULED', label: 'Scheduled' },
                { value: 'LIVE', label: 'Live Now' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'CANCELLED', label: 'Cancelled' },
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
                placeholder="Event title, subject..."
                className="h-[34px] w-full rounded-xl border border-slate-200 bg-white pr-2.5 pl-8 text-xs outline-none focus:border-[#0B7A75]"
              />
            </div>
          </div>
        </div>
        {(courseId || gradeId || subjectId || providerFilter || statusFilter !== 'ALL' || searchInput) && (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setCourseId('')
                setGradeId('')
                setSubjectId('')
                setProviderFilter('')
                setStatusFilter('ALL')
                setSearchInput('')
                setDebouncedSearch('')
                setPage(1)
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* VC Grid */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <th className="px-3 py-2.5">Event Title</th>
                <th className="px-3 py-2.5">Platform</th>
                <th className="px-3 py-2.5">Course / Class / Subject</th>
                <th className="px-3 py-2.5">Date &amp; Time</th>
                <th className="px-3 py-2.5">Status</th>
                {!isStudentOrParent && <th className="px-3 py-2.5">Attendance</th>}
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading Virtual Classroom sessions...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No Virtual Classroom sessions found.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{row.title}</div>
                      <div className="text-[10px] text-slate-500">{row.centreName}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${PROVIDER_META[row.provider].badgeCls}`}
                      >
                        <Video className="h-3 w-3" />
                        {PROVIDER_META[row.provider].label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800">
                        {row.gradeName} · {row.subjectName}
                      </div>
                      {row.courseTitle && <div className="text-[10px] text-slate-500">{row.courseTitle}</div>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 font-medium text-slate-800">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {row.sessionDate}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {row.startTime} – {row.endTime} IST
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[row.status].cls}`}>
                        {STATUS_BADGE[row.status].label}
                      </span>
                    </td>
                    {!isStudentOrParent && (
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openAttendance(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Users className="h-3 w-3 text-[#0B7A75]" />
                          {row.attendanceCount}
                        </button>
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        {row.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => handleJoin(row)}
                            title="Join Virtual Classroom"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0B7A75] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#096662]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Join
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            title="Edit VC Event"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(row)}
                            title="Delete VC Event"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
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
            onPageSizeChange={(s) => {
              setPageSize(s)
              setPage(1)
            }}
          />
        </div>
      </div>

      {/* Create / Edit VC Event Modal */}
      {formModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900">
                  {formModal.mode === 'create' ? 'Schedule Virtual Classroom Event' : 'Update Virtual Classroom Event'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormModal(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 p-5 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Event Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formModal.title}
                    onChange={(e) => setFormModal((p) => (p ? { ...p, title: e.target.value, error: '' } : p))}
                    placeholder="e.g. Grade 10 Mathematics — Quadratic Equations"
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#0B7A75]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Platform <span className="text-rose-500">*</span>
                    </label>
                    <SelectDropdown
                      size="sm"
                      disabled={formModal.mode === 'edit'}
                      value={formModal.provider}
                      onChange={(v) => {
                        const prov = v as VcProvider
                        const isConfigured = Boolean(meta?.providers[prov]?.configured)
                        setFormModal((p) =>
                          p
                            ? {
                                ...p,
                                provider: prov,
                                generationMode: isConfigured ? 'AUTO_API' : 'MANUAL_LINK',
                                error: '',
                              }
                            : p,
                        )
                      }}
                      options={[
                        { value: 'GOOGLE_MEET', label: 'Google Meet' },
                        { value: 'ZOOM', label: 'Zoom' },
                        { value: 'MS_TEAMS', label: 'Microsoft Teams' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Course (Optional)</label>
                    <SelectDropdown
                      size="sm"
                      value={formModal.courseId}
                      onChange={(v) => {
                        const selectedCourse = meta?.courses.find((c) => c.id === v)
                        setFormModal((p) =>
                          p
                            ? {
                                ...p,
                                courseId: v,
                                subjectId: selectedCourse?.subjectId || p.subjectId,
                              }
                            : p,
                        )
                      }}
                      options={[
                        { value: '', label: 'Select Course' },
                        ...(meta?.courses ?? []).map((c) => ({ value: c.id, label: c.title })),
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Class <span className="text-rose-500">*</span>
                    </label>
                    <SelectDropdown
                      size="sm"
                      value={formModal.gradeId}
                      onChange={(v) => setFormModal((p) => (p ? { ...p, gradeId: v } : p))}
                      options={(meta?.grades ?? []).map((g) => ({ value: g.id, label: g.name }))}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Subject <span className="text-rose-500">*</span>
                    </label>
                    <SelectDropdown
                      size="sm"
                      value={formModal.subjectId}
                      onChange={(v) => setFormModal((p) => (p ? { ...p, subjectId: v } : p))}
                      options={(meta?.subjects ?? []).map((s) => ({ value: s.id, label: s.name }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Date <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      min={formModal.mode === 'create' ? getTodayDateString() : undefined}
                      value={formModal.sessionDate}
                      onChange={(e) =>
                        setFormModal((p) => (p ? { ...p, sessionDate: e.target.value, error: '' } : p))
                      }
                      className="h-9 w-full rounded-xl border border-slate-200 px-2 text-xs outline-none focus:border-[#0B7A75]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Start Time <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="time"
                      value={formModal.startTime}
                      onChange={(e) => {
                        const nextStart = e.target.value
                        setFormModal((p) => {
                          if (!p) return p
                          const { endTime, overflow } = addMinutesToTime(nextStart, p.durationMinutes || 60)
                          return {
                            ...p,
                            startTime: nextStart,
                            endTime,
                            error: overflow ? 'End Time capped at 23:59 (same day).' : '',
                          }
                        })
                      }}
                      className="h-9 w-full rounded-xl border border-slate-200 px-2 text-xs outline-none focus:border-[#0B7A75]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Duration (min) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={480}
                      step={5}
                      value={formModal.durationMinutes}
                      onChange={(e) => {
                        const raw = Number.parseInt(e.target.value, 10)
                        const dur = Number.isNaN(raw) ? 0 : raw
                        setFormModal((p) => {
                          if (!p) return p
                          const safeDur = Math.max(0, Math.min(480, dur))
                          const { endTime, overflow } =
                            safeDur > 0
                              ? addMinutesToTime(p.startTime, safeDur)
                              : { endTime: p.endTime, overflow: false }
                          return {
                            ...p,
                            durationMinutes: dur,
                            endTime,
                            error: overflow ? 'Duration extends past midnight; capped at 23:59.' : '',
                          }
                        })
                      }}
                      className="h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-[#0B7A75]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      End Time <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="time"
                      value={formModal.endTime}
                      onChange={(e) => {
                        const nextEnd = e.target.value
                        setFormModal((p) => {
                          if (!p) return p
                          const mins = diffMinutes(p.startTime, nextEnd)
                          return {
                            ...p,
                            endTime: nextEnd,
                            durationMinutes: mins > 0 ? mins : p.durationMinutes,
                            error: mins <= 0 ? 'End Time must be after Start Time.' : '',
                          }
                        })
                      }}
                      className="h-9 w-full rounded-xl border border-slate-200 px-2 text-xs outline-none focus:border-[#0B7A75]"
                    />
                  </div>
                </div>

                {formModal.mode === 'create' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Meeting Link Mode</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setFormModal((p) => (p ? { ...p, generationMode: 'AUTO_API', error: '' } : p))}
                        className={`flex-1 rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                          formModal.generationMode === 'AUTO_API'
                            ? 'border-[#0B7A75] bg-teal-50 text-[#0B7A75]'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        Auto-Generate (OAuth / API)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormModal((p) => (p ? { ...p, generationMode: 'MANUAL_LINK', error: '' } : p))
                        }
                        className={`flex-1 rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                          formModal.generationMode === 'MANUAL_LINK'
                            ? 'border-[#0B7A75] bg-teal-50 text-[#0B7A75]'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        Manual Meeting Link
                      </button>
                    </div>
                  </div>
                )}

                {(formModal.generationMode === 'MANUAL_LINK' || formModal.mode === 'edit') && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Meeting Link {formModal.generationMode === 'MANUAL_LINK' && <span className="text-rose-500">*</span>}
                    </label>
                    <input
                      type="url"
                      value={formModal.meetingUrl}
                      onChange={(e) => setFormModal((p) => (p ? { ...p, meetingUrl: e.target.value, error: '' } : p))}
                      placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                      className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#0B7A75]"
                    />
                  </div>
                )}

                {formModal.mode === 'edit' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Session Status</label>
                    <SelectDropdown
                      size="sm"
                      value={formModal.status}
                      onChange={(v) => setFormModal((p) => (p ? { ...p, status: v as VcStatus } : p))}
                      options={[
                        { value: 'SCHEDULED', label: 'Scheduled' },
                        { value: 'COMPLETED', label: 'Completed' },
                        { value: 'CANCELLED', label: 'Cancelled' },
                      ]}
                    />
                  </div>
                )}

                {formModal.error && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{formModal.error}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setFormModal(null)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleFormSubmit}
                  disabled={formModal.saving}
                  className="rounded-xl bg-[#0B7A75] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#096662] disabled:opacity-60"
                >
                  {formModal.saving ? 'Saving...' : formModal.mode === 'create' ? 'Schedule VC' : 'Update VC'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Attendance Right Drawer */}
      {attendanceDrawer &&
        createPortal(
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
            <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">VC Attendance — {attendanceDrawer.session.title}</h3>
                  <p className="text-xs text-slate-500">
                    {attendanceDrawer.session.sessionDate} · {attendanceDrawer.session.startTime}–{attendanceDrawer.session.endTime}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={handleSyncAttendance}
                      disabled={attendanceDrawer.syncing}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B7A75]/30 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-[#0B7A75] hover:bg-teal-100 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${attendanceDrawer.syncing ? 'animate-spin' : ''}`} />
                      Sync Attendance
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAttendanceDrawer(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {attendanceDrawer.syncNote && (
                <div className="border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-700">
                  {attendanceDrawer.syncNote}
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-5">
                {attendanceDrawer.loading ? (
                  <div className="py-12 text-center text-xs text-slate-500">Loading attendance records...</div>
                ) : attendanceDrawer.items.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">No students have joined this session yet.</div>
                ) : (
                  <div className="space-y-2">
                    {attendanceDrawer.items.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{a.studentName}</div>
                          <div className="text-[11px] text-slate-500">
                            {a.usid ? `USID: ${a.usid} · ` : ''}
                            {a.platform} · {a.syncSource}
                          </div>
                        </div>
                        <div className="text-right text-[11px] text-slate-500">
                          <div>{new Date(a.joinedAt).toLocaleTimeString()}</div>
                          {a.durationMinutes !== null && (
                            <div className="font-semibold text-emerald-700">{a.durationMinutes} min</div>
                          )}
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

      <ModuleLogDrawer open={logsOpen} onClose={() => setLogsOpen(false)} />
    </div>
  )
}
