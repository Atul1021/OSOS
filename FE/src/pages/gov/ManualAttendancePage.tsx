import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  ClipboardList,
  Eye,
  History,
  Pencil,
  Save,
  Search,
  X,
} from 'lucide-react'
import { usePermissionCheck } from '../../components/auth/PermissionGate'
import { ModuleLogDrawer } from '../../components/overlays/ModuleLogDrawer'
import { AcademicGeoFilters } from '../../components/ui/AcademicGeoFilters'
import { Pagination } from '../../components/ui/Pagination'
import { useUiCopy } from '../../i18n/useUiCopy'
import { apiGet, apiPost } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'

type AttendanceChoice = 'PRESENT' | 'ABSENT' | 'LEAVE'

interface SessionOption {
  id: string
  code: string
  name: string
  startDate: string
  endDate: string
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

interface GradeOption {
  id: string
  code: string
  name: string
}

interface SubjectOption {
  id: string
  code: string
  name: string
}

interface FiltersResponse {
  ok: boolean
  academicSessions: SessionOption[]
  states: GeoOption[]
  districts: GeoOption[]
  blocks: GeoOption[]
  centres: CentreOption[]
  grades: GradeOption[]
  subjects: SubjectOption[]
}

interface AttendanceStudentRow {
  studentId: string
  usid: string
  studentName: string
  fatherName: string
  attendanceId: string | null
  status: AttendanceChoice | null
  markedByName: string | null
  entryDate: string | null
  updatedAt: string | null
}

interface StudentsResponse {
  ok: boolean
  total: number
  page: number
  limit: number
  alreadyMarked: boolean
  attendanceDate: string
  items: AttendanceStudentRow[]
}

interface DailySummaryRow {
  key: string
  attendanceDate: string
  academicSessionId: string
  academicSessionName: string
  schoolId: string
  centreName: string
  gradeId: string
  gradeName: string
  subjectId: string
  subjectName: string
  total: number
  present: number
  absent: number
  leave: number
  markedByName: string
  updatedAt: string
}

interface StudentHistoryResponse {
  ok: boolean
  records: Array<{
    id: string
    attendanceDate: string
    status: AttendanceChoice
    centreName: string
    gradeName: string
    subjectName: string
    markedByName: string
    updatedAt: string
  }>
  history: Array<{
    id: string
    attendanceDate: string
    previousStatus: string | null
    newStatus: string
    action: string
    changedByName: string
    changedByRole: string
    createdAt: string
  }>
}

function getTodayDateString(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function ManualAttendancePage() {
  const { ui } = useUiCopy()
  const { hasPermission } = usePermissionCheck()
  const notify = useAppStore((s) => s.notify)

  const canCreate = hasPermission('attendance:create')
  const canEdit = hasPermission('attendance:edit')

  const [activeTab, setActiveTab] = useState<'mark' | 'daily'>('mark')
  const [fromDailyList, setFromDailyList] = useState(false)

  // Filters
  const [academicSessionId, setAcademicSessionId] = useState('')
  const [stateId, setStateId] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [blockId, setBlockId] = useState('')
  const [schoolId, setSchoolId] = useState('')
  const [gradeId, setGradeId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [attendanceDate, setAttendanceDate] = useState(getTodayDateString())

  // Filter options
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [states, setStates] = useState<GeoOption[]>([])
  const [districts, setDistricts] = useState<GeoOption[]>([])
  const [blocks, setBlocks] = useState<GeoOption[]>([])
  const [centres, setCentres] = useState<CentreOption[]>([])
  const [grades, setGrades] = useState<GradeOption[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])

  // Student Attendance Grid state
  const [proceeded, setProceeded] = useState(false)
  const [dateError, setDateError] = useState('')
  const [students, setStudents] = useState<AttendanceStudentRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(15)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [alreadyMarked, setAlreadyMarked] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Draft attendance choices keyed by studentId
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceChoice>>({})

  // Daily Attendance Status list
  const [dailyItems, setDailyItems] = useState<DailySummaryRow[]>([])
  const [dailyTotal, setDailyTotal] = useState(0)
  const [dailyPage, setDailyPage] = useState(1)
  const [dailyLoading, setDailyLoading] = useState(false)

  // Drawers
  const [logsOpen, setLogsOpen] = useState(false)
  const [historyDrawer, setHistoryDrawer] = useState<{
    student: AttendanceStudentRow
    loading: boolean
    data: StudentHistoryResponse | null
  } | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Load cascading filters
  useEffect(() => {
    const params = new URLSearchParams()
    if (stateId) params.set('stateId', stateId)
    if (districtId) params.set('districtId', districtId)
    if (blockId) params.set('blockId', blockId)

    apiGet<FiltersResponse>(`/api/manual-attendance/filters?${params.toString()}`)
      .then((res) => {
        setSessions(res.academicSessions ?? [])
        setStates(res.states ?? [])
        setDistricts(res.districts ?? [])
        setBlocks(res.blocks ?? [])
        setCentres(res.centres ?? [])
        setGrades(res.grades ?? [])
        setSubjects(res.subjects ?? [])

        if (!academicSessionId && res.academicSessions?.length) {
          const current = res.academicSessions.find((s) => s.isCurrent) ?? res.academicSessions[0]
          setAcademicSessionId(current.id)
        }
        if (!schoolId && res.centres?.length === 1) {
          setSchoolId(res.centres[0].id)
        }
        if (!gradeId && res.grades?.length) {
          setGradeId(res.grades[0].id)
        }
      })
      .catch(() => {})
  }, [stateId, districtId, blockId, academicSessionId, schoolId, gradeId])

  const selectedSession = sessions.find((s) => s.id === academicSessionId) ?? null
  const selectedCentre = centres.find((c) => c.id === schoolId) ?? null
  const selectedGrade = grades.find((g) => g.id === gradeId) ?? null
  const selectedSubject = subjects.find((s) => s.id === subjectId) ?? null

  const validateDate = useCallback(
    (dateStr: string): string => {
      if (!dateStr) return 'Attendance date is required.'
      const today = getTodayDateString()
      if (dateStr > today) return 'Attendance date cannot be in the future.'
      if (selectedSession) {
        if (dateStr < selectedSession.startDate) {
          return `Attendance date cannot be before session start date (${selectedSession.startDate}).`
        }
        if (dateStr > selectedSession.endDate) {
          return `Attendance date cannot be after session end date (${selectedSession.endDate}).`
        }
      }
      return ''
    },
    [selectedSession],
  )

  const loadStudents = useCallback(async () => {
    if (!academicSessionId || !schoolId || !gradeId || !attendanceDate) return
    const dErr = validateDate(attendanceDate)
    if (dErr) {
      setDateError(dErr)
      return
    }
    setDateError('')
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({
        academicSessionId,
        schoolId,
        gradeId,
        subjectId,
        attendanceDate,
        page: String(page),
        limit: String(pageSize),
      })
      if (debouncedSearch) params.set('search', debouncedSearch)

      const res = await apiGet<StudentsResponse>(`/api/manual-attendance/students?${params.toString()}`)
      setStudents(res.items ?? [])
      setTotal(res.total ?? 0)
      setAlreadyMarked(Boolean(res.alreadyMarked))

      const initial: Record<string, AttendanceChoice> = {}
      for (const s of res.items ?? []) {
        initial[s.studentId] = s.status ?? 'PRESENT'
      }
      setDraftStatuses(initial)
      setProceeded(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load students.')
    } finally {
      setLoading(false)
    }
  }, [academicSessionId, schoolId, gradeId, subjectId, attendanceDate, page, pageSize, debouncedSearch, validateDate])

  useEffect(() => {
    if (proceeded && activeTab === 'mark') {
      void loadStudents()
    }
  }, [proceeded, activeTab, loadStudents])

  const loadDailySummary = useCallback(async () => {
    setDailyLoading(true)
    try {
      const params = new URLSearchParams({ page: String(dailyPage), limit: '15' })
      if (academicSessionId) params.set('academicSessionId', academicSessionId)
      if (stateId) params.set('stateId', stateId)
      if (districtId) params.set('districtId', districtId)
      if (blockId) params.set('blockId', blockId)
      if (schoolId) params.set('schoolId', schoolId)
      if (gradeId) params.set('gradeId', gradeId)
      if (subjectId) params.set('subjectId', subjectId)

      const res = await apiGet<{ ok: boolean; total: number; items: DailySummaryRow[] }>(
        `/api/manual-attendance/daily-summary?${params.toString()}`,
      )
      setDailyItems(res.items ?? [])
      setDailyTotal(res.total ?? 0)
    } catch {
      setDailyItems([])
    } finally {
      setDailyLoading(false)
    }
  }, [dailyPage, academicSessionId, stateId, districtId, blockId, schoolId, gradeId, subjectId])

  useEffect(() => {
    if (activeTab === 'daily') {
      void loadDailySummary()
    }
  }, [activeTab, loadDailySummary])

  const handleProceed = () => {
    const missing: string[] = []
    if (!academicSessionId) missing.push(ui('manualAttendance.academicSession'))
    if (!schoolId) missing.push(ui('manualAttendance.centre'))
    if (!gradeId) missing.push(ui('manualAttendance.class'))
    if (!attendanceDate) missing.push(ui('manualAttendance.attendanceDate'))

    if (missing.length > 0) {
      setError(`Please select ${missing.join(', ')}.`)
      return
    }
    const dErr = validateDate(attendanceDate)
    if (dErr) {
      setDateError(dErr)
      return
    }
    setPage(1)
    setJustSaved(false)
    setProceeded(true)
    void loadStudents()
  }

  const handleSelectAll = (choice: AttendanceChoice) => {
    const next: Record<string, AttendanceChoice> = { ...draftStatuses }
    for (const s of students) {
      next[s.studentId] = choice
    }
    setDraftStatuses(next)
  }

  const allSelected = (choice: AttendanceChoice) =>
    students.length > 0 && students.every((s) => draftStatuses[s.studentId] === choice)

  const handleSave = async () => {
    if (students.length === 0) return
    const dErr = validateDate(attendanceDate)
    if (dErr) {
      setDateError(dErr)
      return
    }

    setSaving(true)
    setError('')
    try {
      const payload = {
        academicSessionId,
        schoolId,
        gradeId,
        subjectId: subjectId || null,
        attendanceDate,
        mode: alreadyMarked ? 'UPDATE' : 'CREATE',
        items: students.map((s) => ({
          studentId: s.studentId,
          status: draftStatuses[s.studentId] ?? 'PRESENT',
        })),
      }
      const res = await apiPost<{ ok: boolean; createdCount: number; updatedCount: number }>(
        '/api/manual-attendance/save',
        payload,
      )
      notify(
        alreadyMarked
          ? `Updated attendance (${res.updatedCount} change(s) saved).`
          : `Saved attendance for ${res.createdCount} student(s).`,
      )
      setJustSaved(true)
      await loadStudents()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance.')
    } finally {
      setSaving(false)
    }
  }

  const openStudentHistory = async (row: AttendanceStudentRow) => {
    setHistoryDrawer({ student: row, loading: true, data: null })
    try {
      const res = await apiGet<StudentHistoryResponse>(
        `/api/manual-attendance/student-history/${encodeURIComponent(row.studentId)}`,
      )
      setHistoryDrawer({ student: row, loading: false, data: res })
    } catch {
      setHistoryDrawer({ student: row, loading: false, data: null })
    }
  }

  const canModifyCurrent = alreadyMarked ? canEdit : canCreate

  return (
    <div className="-mt-2 space-y-3">
      {/* Top Bar: Tabs + Logs (hidden on the dedicated next-page marking view) */}
      {!proceeded && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => {
                setActiveTab('mark')
                setFromDailyList(false)
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'mark' ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              {ui('manualAttendance.markTab')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'daily' ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              {ui('manualAttendance.registerTab')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLogsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5 text-[#0B7A75]" />
            Logs
          </button>
        </div>
      )}

      {/* Step 1 & 2: Filters + Date Selection (shown before Proceed) */}
      {!proceeded && (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <AcademicGeoFilters
              values={{
                academicSessionId,
                stateId,
                districtId,
                blockId,
                schoolId,
                gradeId,
                subjectId,
              }}
              options={{
                sessions,
                states,
                districts,
                blocks,
                centres,
                grades,
                subjects,
              }}
              showSession
              showState
              showDistrict
              showBlock
              showCentre
              showClass
              showSubject
              allowAllCentre={false}
              allowAllClass={false}
              allowAllSubject={true}
              labels={{
                session: ui('manualAttendance.academicSession'),
                state: ui('manualAttendance.state'),
                district: ui('manualAttendance.district'),
                block: ui('manualAttendance.block'),
                centre: ui('manualAttendance.centre'),
                classLabel: ui('manualAttendance.class'),
                subject: ui('manualAttendance.subject'),
              }}
              onChange={(next) => {
                setAcademicSessionId(next.academicSessionId)
                setStateId(next.stateId)
                setDistrictId(next.districtId)
                setBlockId(next.blockId)
                setSchoolId(next.schoolId)
                setGradeId(next.gradeId)
                setSubjectId(next.subjectId)
                setProceeded(false)
                setDateError('')
              }}
            />

            {/* HSDM-style Summary Banner */}
            {(selectedCentre || selectedSession) && (
              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-teal-200/70 bg-teal-50/50 px-3.5 py-2.5 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-[10px] font-semibold text-[#0B7A75] uppercase">Centre</div>
                  <div className="truncate font-semibold text-slate-900" title={selectedCentre?.name}>
                    {selectedCentre?.name ?? '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#0B7A75] uppercase">Class &amp; Subject</div>
                  <div className="font-semibold text-slate-900">
                    {selectedGrade?.name ?? '—'} · {selectedSubject?.name ?? 'All Subjects'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#0B7A75] uppercase">Session Start</div>
                  <div className="font-semibold text-slate-900">{selectedSession?.startDate ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#0B7A75] uppercase">Session End</div>
                  <div className="font-semibold text-slate-900">{selectedSession?.endDate ?? '—'}</div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'mark' ? (
        <>
          {/* Step 2: Attendance Date & Proceed (hidden once proceeded) */}
          {!proceeded ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {ui('manualAttendance.attendanceDate')}
                  </label>
                  <input
                    type="date"
                    max={getTodayDateString()}
                    value={attendanceDate}
                    onChange={(e) => {
                      const next = e.target.value
                      setAttendanceDate(next)
                      setDateError(validateDate(next))
                      setProceeded(false)
                    }}
                    className={`h-9 rounded-xl border px-3 text-xs outline-none ${
                      dateError
                        ? 'border-rose-400 bg-rose-50/40 text-rose-900'
                        : 'border-slate-200 bg-white text-slate-900 focus:border-[#0B7A75]'
                    }`}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleProceed}
                  disabled={Boolean(dateError) || loading}
                  className="h-9 rounded-xl bg-[#0B7A75] px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#096662] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? 'Loading...' : ui('manualAttendance.proceed')}
                </button>
              </div>

              {dateError && <div className="mt-1.5 text-xs font-medium text-rose-600">{dateError}</div>}
            </div>
          ) : (
            /* Next-Step Attendance Header Bar */
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/50 px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-5 text-xs">
                <div>
                  <div className="text-[10px] font-semibold text-[#0B7A75] uppercase">{ui('manualAttendance.centre')}</div>
                  <div className="font-bold text-slate-900">{selectedCentre?.name ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#0B7A75] uppercase">{ui('manualAttendance.class')} &amp; {ui('manualAttendance.subject')}</div>
                  <div className="font-bold text-slate-900">
                    {selectedGrade?.name ?? '—'} · {selectedSubject?.name ?? 'All Subjects'}
                  </div>
                </div>
                <div>
                  <div className="mb-0.5 text-[10px] font-semibold text-[#0B7A75] uppercase">
                    {ui('manualAttendance.attendanceDate')}
                  </div>
                  <input
                    type="date"
                    max={getTodayDateString()}
                    value={attendanceDate}
                    onChange={(e) => {
                      const next = e.target.value
                      setAttendanceDate(next)
                      setJustSaved(false)
                      setDateError(validateDate(next))
                      setPage(1)
                    }}
                    className={`h-8 rounded-lg border px-2.5 text-xs font-bold outline-none ${
                      dateError
                        ? 'border-rose-400 bg-rose-50 text-rose-900'
                        : 'border-teal-200 bg-white text-slate-900 focus:border-[#0B7A75]'
                    }`}
                  />
                  {dateError && <div className="mt-1 text-[11px] font-medium text-rose-600">{dateError}</div>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProceeded(false)
                  setJustSaved(false)
                  if (fromDailyList) {
                    setActiveTab('daily')
                    setFromDailyList(false)
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {ui('manualAttendance.backToList')}
              </button>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {proceeded && (
            <div className="space-y-2.5">
              {justSaved ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                  Attendance saved successfully for {attendanceDate}.
                </div>
              ) : (
                alreadyMarked && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800">
                    {ui('manualAttendance.alreadyMarkedBanner')}
                  </div>
                )
              )}

              {/* Step 3: Student Attendance Grid (HSDM Style) */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                  <div className="relative w-full max-w-xs">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder={ui('manualAttendance.searchPlaceholder')}
                      className="h-8 w-full rounded-xl border border-slate-200 pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75]"
                    />
                  </div>

                  <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      {ui('manualAttendance.present')} (P)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                      {ui('manualAttendance.absent')} (A)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                      {ui('manualAttendance.leave')} (L)
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                        <th className="w-10 px-3 py-2.5">#</th>
                        <th className="w-32 px-3 py-2.5">USID</th>
                        <th className="px-3 py-2.5">Student Name</th>
                        <th className="w-28 px-3 py-2.5 text-center">
                          <label className="inline-flex cursor-pointer flex-col items-center gap-1">
                            <span>{ui('manualAttendance.selectAll')} P</span>
                            <input
                              type="radio"
                              name="select-all"
                              disabled={!canModifyCurrent}
                              checked={allSelected('PRESENT')}
                              onChange={() => handleSelectAll('PRESENT')}
                              className="h-3.5 w-3.5 accent-emerald-600"
                            />
                          </label>
                        </th>
                        <th className="w-28 px-3 py-2.5 text-center">
                          <label className="inline-flex cursor-pointer flex-col items-center gap-1">
                            <span>{ui('manualAttendance.selectAll')} A</span>
                            <input
                              type="radio"
                              name="select-all"
                              disabled={!canModifyCurrent}
                              checked={allSelected('ABSENT')}
                              onChange={() => handleSelectAll('ABSENT')}
                              className="h-3.5 w-3.5 accent-rose-600"
                            />
                          </label>
                        </th>
                        <th className="w-28 px-3 py-2.5 text-center">
                          <label className="inline-flex cursor-pointer flex-col items-center gap-1">
                            <span>{ui('manualAttendance.selectAll')} L</span>
                            <input
                              type="radio"
                              name="select-all"
                              disabled={!canModifyCurrent}
                              checked={allSelected('LEAVE')}
                              onChange={() => handleSelectAll('LEAVE')}
                              className="h-3.5 w-3.5 accent-amber-500"
                            />
                          </label>
                        </th>
                        <th className="w-36 px-3 py-2.5 text-right">Updated By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                            Loading mapped students...
                          </td>
                        </tr>
                      ) : students.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                            {ui('manualAttendance.noStudents')}
                          </td>
                        </tr>
                      ) : (
                        students.map((row, idx) => {
                          const choice = draftStatuses[row.studentId] ?? 'PRESENT'
                          return (
                            <tr key={row.studentId} className="hover:bg-slate-50/70">
                              <td className="px-3 py-2.5 font-medium text-slate-400">
                                {(page - 1) * pageSize + idx + 1}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-emerald-700">
                                {row.usid}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-900">{row.studentName}</span>
                                  <button
                                    type="button"
                                    onClick={() => openStudentHistory(row)}
                                    title={ui('manualAttendance.studentHistory')}
                                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-[#0B7A75]"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="radio"
                                  name={`att-${row.studentId}`}
                                  disabled={!canModifyCurrent}
                                  checked={choice === 'PRESENT'}
                                  onChange={() =>
                                    setDraftStatuses((p) => ({ ...p, [row.studentId]: 'PRESENT' }))
                                  }
                                  className="h-4 w-4 accent-emerald-600"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="radio"
                                  name={`att-${row.studentId}`}
                                  disabled={!canModifyCurrent}
                                  checked={choice === 'ABSENT'}
                                  onChange={() =>
                                    setDraftStatuses((p) => ({ ...p, [row.studentId]: 'ABSENT' }))
                                  }
                                  className="h-4 w-4 accent-rose-600"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="radio"
                                  name={`att-${row.studentId}`}
                                  disabled={!canModifyCurrent}
                                  checked={choice === 'LEAVE'}
                                  onChange={() =>
                                    setDraftStatuses((p) => ({ ...p, [row.studentId]: 'LEAVE' }))
                                  }
                                  className="h-4 w-4 accent-amber-500"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right text-[11px] text-slate-500">
                                {row.markedByName ? (
                                  <div>
                                    <div className="font-medium text-slate-700">{row.markedByName}</div>
                                    {row.updatedAt && (
                                      <div className="text-[10px] text-slate-400">
                                        {new Date(row.updatedAt).toLocaleDateString()}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  '—'
                                )}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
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

                  {canModifyCurrent && students.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B7A75] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#096662] disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving
                        ? 'Saving...'
                        : alreadyMarked
                          ? ui('manualAttendance.updateAttendance')
                          : ui('manualAttendance.saveAttendance')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        /* Daily Attendance Status Register */
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Study Centre</th>
                  <th className="px-3 py-2.5">Class &amp; Subject</th>
                  <th className="px-3 py-2.5 text-center">Present</th>
                  <th className="px-3 py-2.5 text-center">Absent</th>
                  <th className="px-3 py-2.5 text-center">Leave</th>
                  <th className="px-3 py-2.5">Marked By</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dailyLoading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Loading daily attendance register...
                    </td>
                  </tr>
                ) : dailyItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      No daily attendance records found.
                    </td>
                  </tr>
                ) : (
                  dailyItems.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {row.attendanceDate}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">{row.centreName}</td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {row.gradeName} · {row.subjectName}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                          {row.present}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                          {row.absent}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">
                          {row.leave}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{row.markedByName}</td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setAcademicSessionId(row.academicSessionId)
                            setSchoolId(row.schoolId)
                            setGradeId(row.gradeId)
                            setSubjectId(row.subjectId)
                            setAttendanceDate(row.attendanceDate)
                            setFromDailyList(true)
                            setActiveTab('mark')
                            setProceeded(true)
                          }}
                          title="Edit Attendance"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-[#0B7A75]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-4 py-3">
            <Pagination page={dailyPage} pageSize={15} total={dailyTotal} onPageChange={setDailyPage} />
          </div>
        </div>
      )}

      {/* Student-wise Attendance History Right Drawer */}
      {historyDrawer &&
        createPortal(
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
            <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {ui('manualAttendance.studentHistory')} — {historyDrawer.student.studentName}
                  </h3>
                  <p className="text-xs text-slate-500">USID: {historyDrawer.student.usid}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryDrawer(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                {historyDrawer.loading ? (
                  <div className="py-12 text-center text-slate-500">Loading attendance history...</div>
                ) : !historyDrawer.data || historyDrawer.data.records.length === 0 ? (
                  <div className="py-12 text-center text-slate-500">No attendance records found for this student.</div>
                ) : (
                  <>
                    <div>
                      <div className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                        Daily Attendance Records
                      </div>
                      <div className="space-y-2">
                        {historyDrawer.data.records.map((r) => (
                          <div
                            key={r.id}
                            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                          >
                            <div>
                              <div className="font-semibold text-slate-900">
                                {r.attendanceDate} · {r.subjectName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {r.centreName} · Marked by {r.markedByName}
                              </div>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                r.status === 'PRESENT'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : r.status === 'ABSENT'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {historyDrawer.data.history.length > 0 && (
                      <div>
                        <div className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                          Modification History
                        </div>
                        <div className="space-y-2">
                          {historyDrawer.data.history.map((h) => (
                            <div
                              key={h.id}
                              className="flex items-center justify-between rounded-xl border border-slate-200 p-3"
                            >
                              <div>
                                <div className="font-semibold text-slate-800">
                                  {h.attendanceDate}:{' '}
                                  {h.previousStatus ? `${h.previousStatus} → ${h.newStatus}` : h.newStatus}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  By {h.changedByName} ({h.changedByRole})
                                </div>
                              </div>
                              <span className="text-[10px] text-slate-400">
                                {new Date(h.createdAt).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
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
