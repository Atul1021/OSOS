import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  ChevronRight,
  ClipboardCheck,
  Download,
  GraduationCap,
  Layers3,
  RotateCcw,
  Users,
} from 'lucide-react'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { UiCard } from '../../components/ui/primitives'
import { apiGet } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'

interface FilterOption {
  id: string
  name: string
  code?: string
  isCurrent?: boolean
}

interface DashboardResponse {
  ok: boolean
  roleCodes: string[]
  defaultStateId: string
  lockedScope: {
    districtId: string
    blockId: string
    schoolId: string
  }
  filters: {
    academicSessions: FilterOption[]
    states: FilterOption[]
    districts: FilterOption[]
    blocks: FilterOption[]
    centres: FilterOption[]
    grades: FilterOption[]
    subjects: FilterOption[]
  }
  summary: {
    totalStudents: number
    totalCentres: number
    totalTeachers: number
    publishedContent: number
    totalQuizzes: number
  }
  drillLevel: 'district' | 'block' | 'centre' | 'subject'
  drillRows: Array<{
    id: string
    name: string
    sub: string
    students: number
    centres: number
    content: number
  }>
  courseContent: Array<{
    id: string
    name: string
    published: number
    inReview: number
    total: number
  }>
  courseQuizzes?: Array<{
    id: string
    name: string
    published: number
    draft: number
    total: number
    attempts: number
    passed: number
    passRate: number
  }>
  enrolmentBreakdown?: {
    byClass: Array<{ id: string; name: string; students: number }>
    bySubject: Array<{ id: string; name: string; students: number }>
  }
  registrationStatus?: {
    students: Array<{ status: string; count: number }>
    centres: Array<{ status: string; count: number }>
  }
  assessmentCompletion?: {
    homework: { total: number; published: number; submitted: number; evaluated: number }
    quizzes: { total: number; published: number; attempts: number; passed: number }
  }
  demographics?: {
    byGender: Array<{ label: string; students: number }>
    byCategory: Array<{ label: string; students: number }>
  }
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const s = String(val ?? '')
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function GovDashboardPage() {
  const roleId = useAppStore((s) => s.roleId)
  const topSession = useAppStore((s) => s.session)

  const [stateId, setStateId] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [blockId, setBlockId] = useState('')
  const [schoolId, setSchoolId] = useState('')
  const [gradeId, setGradeId] = useState('')
  const [subjectId, setSubjectId] = useState('')

  const [data, setData] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [chartMode, setChartMode] = useState<'area' | 'bar' | 'list'>('area')
  const [readinessView, setReadinessView] = useState<'chart' | 'list'>('chart')
  const [courseTab, setCourseTab] = useState<'content' | 'quizzes'>('content')
  const [courseView, setCourseView] = useState<'chart' | 'list'>('chart')
  const [insightTab, setInsightTab] = useState<'enrolment' | 'demographics' | 'registrations' | 'assessments'>('enrolment')
  const [insightView, setInsightView] = useState<'chart' | 'list'>('chart')
  const [enrolSplit, setEnrolSplit] = useState<'class' | 'subject'>('class')
  const [demoSplit, setDemoSplit] = useState<'gender' | 'category'>('gender')
  const pageSize = 6

  const resolvedSessionId = useMemo(() => {
    if (!topSession || topSession === 'All Sessions') return ''
    const matched = data?.filters.academicSessions.find(
      (s) => s.name === topSession || s.code === topSession || s.id === topSession,
    )
    return matched?.id ?? ''
  }, [topSession, data?.filters.academicSessions])

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (resolvedSessionId) params.set('academicSessionId', resolvedSessionId)
      if (stateId) params.set('stateId', stateId)
      if (districtId) params.set('districtId', districtId)
      if (blockId) params.set('blockId', blockId)
      if (schoolId) params.set('schoolId', schoolId)
      if (gradeId) params.set('gradeId', gradeId)
      if (subjectId) params.set('subjectId', subjectId)

      const res = await apiGet<DashboardResponse>(`/api/gov/dashboard?${params.toString()}`)
      if (res.ok) {
        setData(res)
        if (!stateId && res.defaultStateId) setStateId(res.defaultStateId)
        if (res.lockedScope.districtId && !districtId) setDistrictId(res.lockedScope.districtId)
        if (res.lockedScope.blockId && !blockId) setBlockId(res.lockedScope.blockId)
        if (res.lockedScope.schoolId && !schoolId) setSchoolId(res.lockedScope.schoolId)
      }
    } catch {
      // Keep previous data on transient error
    } finally {
      setLoading(false)
    }
  }, [resolvedSessionId, stateId, districtId, blockId, schoolId, gradeId, subjectId])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const locked = data?.lockedScope ?? { districtId: '', blockId: '', schoolId: '' }
  const filters = data?.filters ?? {
    academicSessions: [],
    states: [],
    districts: [],
    blocks: [],
    centres: [],
    grades: [],
    subjects: [],
  }

  const handleReset = () => {
    setStateId(data?.defaultStateId ?? '')
    setDistrictId(locked.districtId || '')
    setBlockId(locked.blockId || '')
    setSchoolId(locked.schoolId || '')
    setGradeId('')
    setSubjectId('')
    setPage(1)
  }

  const hasCustomFilter = Boolean(
    (stateId && data?.defaultStateId && stateId !== data.defaultStateId) ||
      (!locked.districtId && districtId) ||
      (!locked.blockId && blockId) ||
      (!locked.schoolId && schoolId) ||
      gradeId ||
      subjectId,
  )

  const summary = data?.summary ?? {
    totalStudents: 0,
    totalCentres: 0,
    totalTeachers: 0,
    publishedContent: 0,
    totalQuizzes: 0,
  }

  const summaryCards = useMemo(() => {
    if (roleId === 'student') {
      return [
        { label: 'Published Content', val: summary.publishedContent, icon: BookOpen, tone: 'text-[#0B7A75] bg-[#eaf7f3]' },
        { label: 'Available Quizzes', val: summary.totalQuizzes, icon: ClipboardCheck, tone: 'text-[#087ea4] bg-[#eaf7fb]' },
        { label: 'Courses / Classes', val: filters.grades.length, icon: Layers3, tone: 'text-[#488ab9] bg-[#edf4fc]' },
        { label: 'Subjects', val: filters.subjects.length, icon: GraduationCap, tone: 'text-[#7f64b5] bg-[#f3effb]' },
      ]
    }
    if (roleId === 'teacher') {
      return [
        { label: 'Enrolled Students', val: summary.totalStudents, icon: Users, tone: 'text-[#087ea4] bg-[#eaf7fb]' },
        { label: 'Active Centres', val: summary.totalCentres, icon: Building2, tone: 'text-[#c38b34] bg-[#fbf3e2]' },
        { label: 'Published Content', val: summary.publishedContent, icon: BookOpen, tone: 'text-[#0B7A75] bg-[#eaf7f3]' },
        { label: 'Quizzes', val: summary.totalQuizzes, icon: ClipboardCheck, tone: 'text-[#7f64b5] bg-[#f3effb]' },
      ]
    }
    return [
      { label: 'Enrolled Students', val: summary.totalStudents, icon: Users, tone: 'text-[#087ea4] bg-[#eaf7fb]' },
      { label: 'Active Centres', val: summary.totalCentres, icon: Building2, tone: 'text-[#c38b34] bg-[#fbf3e2]' },
      { label: 'Deployed Teachers', val: summary.totalTeachers, icon: GraduationCap, tone: 'text-[#1c9273] bg-[#eaf7ef]' },
      { label: 'Published Content', val: summary.publishedContent, icon: BookOpen, tone: 'text-[#0B7A75] bg-[#eaf7f3]' },
      { label: 'Quizzes', val: summary.totalQuizzes, icon: ClipboardCheck, tone: 'text-[#7f64b5] bg-[#f3effb]' },
    ]
  }, [roleId, summary, filters.grades.length, filters.subjects.length])

  const drillRows = data?.drillRows ?? []
  const drillLevel = data?.drillLevel ?? 'district'
  const pagedRows = useMemo(
    () => drillRows.slice((page - 1) * pageSize, page * pageSize),
    [drillRows, page],
  )
  const chartData = useMemo(() => drillRows.slice(0, 12), [drillRows])
  const courseContent = data?.courseContent ?? []
  const courseQuizzes = data?.courseQuizzes ?? []
  const byClassEnrol = data?.enrolmentBreakdown?.byClass ?? []
  const bySubjectEnrol = data?.enrolmentBreakdown?.bySubject ?? []
  const regStudents = data?.registrationStatus?.students ?? []
  const regCentres = data?.registrationStatus?.centres ?? []
  const hwStats = data?.assessmentCompletion?.homework ?? { total: 0, published: 0, submitted: 0, evaluated: 0 }
  const quizStats = data?.assessmentCompletion?.quizzes ?? { total: 0, published: 0, attempts: 0, passed: 0 }
  const byGender = data?.demographics?.byGender ?? []
  const byCategory = data?.demographics?.byCategory ?? []
  const activeDemoRows = demoSplit === 'gender' ? byGender : byCategory

  const activeEnrolRows = enrolSplit === 'class' ? byClassEnrol : bySubjectEnrol
  const assessmentChartRows = useMemo(
    () => [
      { name: 'Homework', published: hwStats.published, completed: hwStats.submitted, evaluated: hwStats.evaluated },
      { name: 'Quizzes', published: quizStats.published, completed: quizStats.attempts, evaluated: quizStats.passed },
    ],
    [hwStats, quizStats],
  )
  const registrationChartRows = useMemo(() => {
    const statuses = Array.from(new Set([...regStudents.map((s) => s.status), ...regCentres.map((c) => c.status)]))
    return statuses.map((st) => ({
      status: st,
      students: regStudents.find((s) => s.status === st)?.count ?? 0,
      centres: regCentres.find((c) => c.status === st)?.count ?? 0,
    }))
  }, [regStudents, regCentres])

  const contentPieData = useMemo(() => {
    const published = courseContent.reduce((sum, c) => sum + c.published, 0)
    const inReview = courseContent.reduce((sum, c) => sum + c.inReview, 0)
    const total = published + inReview
    const pct = total > 0 ? Math.round((published / total) * 100) : 0
    return {
      total,
      pct,
      slices: [
        { name: 'Published', value: published, color: '#0B7A75' },
        { name: 'Draft / In Review', value: inReview, color: '#d99b38' },
      ],
    }
  }, [courseContent])

  const maxDrillStudents = useMemo(
    () => Math.max(1, ...drillRows.map((r) => r.students)),
    [drillRows],
  )
  const maxDrillCentres = useMemo(
    () => Math.max(1, ...drillRows.map((r) => r.centres)),
    [drillRows],
  )

  const selectedStateName = filters.states.find((s) => s.id === (stateId || data?.defaultStateId))?.name ?? 'Odisha'
  const selectedDistrictName = filters.districts.find((d) => d.id === districtId)?.name
  const selectedBlockName = filters.blocks.find((b) => b.id === blockId)?.name
  const selectedCentreName = filters.centres.find((c) => c.id === schoolId)?.name

  const drillTitle =
    drillLevel === 'district'
      ? 'District-wise Overview'
      : drillLevel === 'block'
        ? `Block-wise Overview${selectedDistrictName ? ` · ${selectedDistrictName}` : ''}`
        : drillLevel === 'centre'
          ? `Centre-wise Overview${selectedBlockName ? ` · ${selectedBlockName}` : ''}`
          : `Subject-wise Overview${selectedCentreName ? ` · ${selectedCentreName}` : ''}`

  return (
    <div className="space-y-3">
      {/* Compact Thin Filter & Interactive Breadcrumb Bar */}
      <div className="rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-xs">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            <button
              type="button"
              disabled={Boolean(locked.districtId)}
              onClick={() => {
                setDistrictId('')
                setBlockId('')
                setSchoolId('')
                setPage(1)
              }}
              className="inline-flex items-center gap-1 rounded-md bg-[#eaf7f3] px-2 py-0.5 font-bold text-[#0B7A75] transition hover:bg-[#d7f0e9] disabled:cursor-default"
            >
              <Layers3 size={12} /> {selectedStateName}
            </button>
            {selectedDistrictName && (
              <>
                <ChevronRight size={12} className="text-slate-400" />
                <button
                  type="button"
                  disabled={Boolean(locked.blockId)}
                  onClick={() => {
                    setBlockId('')
                    setSchoolId('')
                    setPage(1)
                  }}
                  className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-800 transition hover:bg-slate-200 disabled:cursor-default"
                >
                  {selectedDistrictName}
                </button>
              </>
            )}
            {selectedBlockName && (
              <>
                <ChevronRight size={12} className="text-slate-400" />
                <button
                  type="button"
                  disabled={Boolean(locked.schoolId)}
                  onClick={() => {
                    setSchoolId('')
                    setPage(1)
                  }}
                  className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-800 transition hover:bg-slate-200 disabled:cursor-default"
                >
                  {selectedBlockName}
                </button>
              </>
            )}
            {selectedCentreName && (
              <>
                <ChevronRight size={12} className="text-slate-400" />
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-800">
                  {selectedCentreName}
                </span>
              </>
            )}
          </div>

          {hasCustomFilter && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw size={11} /> Reset
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          <SelectDropdown
            size="sm"
            value={stateId || data?.defaultStateId || ''}
            disabled={Boolean(locked.districtId)}
            onChange={(val) => {
              setStateId(val)
              setDistrictId('')
              setBlockId('')
              setSchoolId('')
              setPage(1)
            }}
            placeholder="State"
            options={filters.states.map((s) => ({ value: s.id, label: s.name }))}
          />

          <SelectDropdown
            size="sm"
            value={districtId}
            disabled={Boolean(locked.districtId)}
            onChange={(val) => {
              setDistrictId(val)
              setBlockId('')
              setSchoolId('')
              setPage(1)
            }}
            placeholder="All Districts"
            options={[
              { value: '', label: 'All Districts' },
              ...filters.districts.map((d) => ({ value: d.id, label: d.name })),
            ]}
          />

          <SelectDropdown
            size="sm"
            value={blockId}
            disabled={Boolean(locked.blockId)}
            onChange={(val) => {
              setBlockId(val)
              setSchoolId('')
              setPage(1)
            }}
            placeholder="All Blocks"
            options={[
              { value: '', label: 'All Blocks' },
              ...filters.blocks.map((b) => ({ value: b.id, label: b.name })),
            ]}
          />

          <SelectDropdown
            size="sm"
            value={schoolId}
            disabled={Boolean(locked.schoolId)}
            onChange={(val) => {
              setSchoolId(val)
              setPage(1)
            }}
            placeholder="All Centres"
            options={[
              { value: '', label: 'All Centres' },
              ...filters.centres.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />

          <SelectDropdown
            size="sm"
            value={gradeId}
            onChange={(val) => {
              setGradeId(val)
              setPage(1)
            }}
            placeholder="All Classes"
            options={[
              { value: '', label: 'All Classes' },
              ...filters.grades.map((g) => ({ value: g.id, label: g.name })),
            ]}
          />

          <SelectDropdown
            size="sm"
            value={subjectId}
            onChange={(val) => {
              setSubjectId(val)
              setPage(1)
            }}
            placeholder="All Subjects"
            options={[
              { value: '', label: 'All Subjects' },
              ...filters.subjects.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
        </div>
      </div>

      {/* Compact KPI Summary Strip */}
      <div
        className={`grid gap-2.5 transition-opacity duration-300 sm:grid-cols-2 lg:grid-cols-4 ${
          summaryCards.length === 5 ? 'xl:grid-cols-5' : ''
        } ${loading ? 'opacity-65' : 'opacity-100'}`}
      >
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-xs"
          >
            <div className="flex min-w-0 items-center gap-2">
              <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${card.tone}`}>
                <card.icon size={15} />
              </div>
              <span className="text-[11px] font-semibold leading-tight text-slate-600">{card.label}</span>
            </div>
            <span className="shrink-0 font-[Manrope] text-lg font-extrabold text-[#173f4a]">
              {card.val.toLocaleString()}
            </span>
          </div>
        ))}
      </div>

      {/* Row 1: Smooth Gradient Trend / Bar Chart + Donut Pie Chart */}
      <div
        className={`grid gap-3.5 transition-opacity duration-300 lg:grid-cols-12 ${
          loading ? 'opacity-65' : 'opacity-100'
        }`}
      >
        {/* Chart 1: Drill-down Enrolment & Centres (Area / Bar / List toggle) */}
        <UiCard className="p-4 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">{drillTitle}</h3>
              <p className="text-[11px] text-slate-500">Enrolment & centre distribution across {drillLevel}s</p>
            </div>
            <div className="flex items-center gap-1.5">
              {chartMode === 'list' && (
                <button
                  type="button"
                  onClick={() => {
                    const showCentres = drillLevel !== 'centre' && drillLevel !== 'subject'
                    const headers = showCentres
                      ? [drillLevel, 'Code / Detail', 'Students', 'Centres', 'Published Content']
                      : [drillLevel, 'Code / Detail', 'Students', 'Published Content']
                    const rows = pagedRows.map((r) =>
                      showCentres
                        ? [r.name, r.sub, r.students, r.centres, r.content]
                        : [r.name, r.sub, r.students, r.content],
                    )
                    downloadCsv(`${drillLevel}-overview-page-${page}.csv`, headers, rows)
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#0B7A75] hover:text-[#0B7A75]"
                >
                  <Download size={12} /> CSV
                </button>
              )}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setChartMode('area')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    chartMode === 'area' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Trend
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('bar')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    chartMode === 'bar' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Bars
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('list')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    chartMode === 'list' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Drill-Down
                </button>
              </div>
            </div>
          </div>
          <div className="h-64">
            {chartMode === 'list' ? (
              <div className="flex h-full flex-col justify-between overflow-hidden rounded-lg border border-slate-100">
                <div className="flex-1 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold capitalize">{drillLevel}</th>
                        {drillLevel !== 'centre' && drillLevel !== 'subject' && (
                          <th className="px-3 py-2 font-semibold">Centres</th>
                        )}
                        <th className="px-3 py-2 font-semibold">Students</th>
                        <th className="px-3 py-2 font-semibold">Content</th>
                        <th className="px-3 py-2 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                            No records found.
                          </td>
                        </tr>
                      ) : (
                        pagedRows.map((row) => {
                          const canDrill =
                            (drillLevel === 'district' && !locked.blockId) ||
                            (drillLevel === 'block' && !locked.schoolId) ||
                            drillLevel === 'centre'
                          const studentPct = Math.round((row.students / maxDrillStudents) * 100)
                          const centrePct = Math.round((row.centres / maxDrillCentres) * 100)
                          return (
                            <tr
                              key={row.id}
                              onClick={() => {
                                if (!canDrill) return
                                if (drillLevel === 'district') {
                                  setDistrictId(row.id)
                                  setBlockId('')
                                  setSchoolId('')
                                  setPage(1)
                                } else if (drillLevel === 'block') {
                                  setBlockId(row.id)
                                  setSchoolId('')
                                  setPage(1)
                                } else if (drillLevel === 'centre') {
                                  setSchoolId(row.id)
                                  setPage(1)
                                }
                              }}
                              className={
                                canDrill
                                  ? 'group cursor-pointer transition hover:bg-[#f2fbf8]'
                                  : 'hover:bg-slate-50/60'
                              }
                            >
                              <td className="px-3 py-1.5">
                                <div className="font-semibold text-slate-900 group-hover:text-[#0B7A75]">
                                  {row.name}
                                </div>
                                <div className="text-[10px] text-slate-500">{row.sub}</div>
                              </td>
                              {drillLevel !== 'centre' && drillLevel !== 'subject' && (
                                <td className="px-3 py-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="w-4 font-semibold text-slate-700">{row.centres}</span>
                                    <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-100">
                                      <div className="h-full rounded-full bg-[#2563eb]" style={{ width: `${centrePct}%` }} />
                                    </div>
                                  </div>
                                </td>
                              )}
                              <td className="px-3 py-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="w-4 font-semibold text-slate-700">{row.students}</span>
                                  <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-100">
                                    <div className="h-full rounded-full bg-[#0B7A75]" style={{ width: `${studentPct}%` }} />
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-1.5">
                                <span className="inline-flex rounded-full bg-[#eaf7f3] px-2 py-0.5 text-[11px] font-semibold text-[#0B7A75]">
                                  {row.content}
                                </span>
                              </td>
                              <td className="px-3 py-1.5 text-right">
                                {canDrill ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0B7A75] transition group-hover:border-[#0B7A75] group-hover:bg-[#0B7A75] group-hover:text-white">
                                    Drill <ArrowUpRight size={11} />
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination page={page} pageSize={pageSize} total={drillRows.length} onPageChange={setPage} />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === 'area' ? (
                <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <defs>
                    <linearGradient id="gradStudents" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0B7A75" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0B7A75" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradCentres" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    interval={0}
                    angle={chartData.length > 3 ? -40 : 0}
                    textAnchor={chartData.length > 3 ? 'end' : 'middle'}
                    height={chartData.length > 3 ? 64 : 30}
                    tickMargin={6}
                    tickFormatter={(value: string) => (value.length > 14 ? `${value.slice(0, 12)}…` : value)}
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 8px 20px -4px rgb(15 23 42 / 0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="students"
                    name="Students"
                    stroke="#0B7A75"
                    strokeWidth={2.5}
                    fill="url(#gradStudents)"
                    activeDot={{ r: 5, strokeWidth: 2, fill: '#ffffff', stroke: '#0B7A75' }}
                  />
                  {drillLevel !== 'centre' && drillLevel !== 'subject' && (
                    <Area
                      type="monotone"
                      dataKey="centres"
                      name="Centres"
                      stroke="#2563eb"
                      strokeWidth={2}
                      fill="url(#gradCentres)"
                      activeDot={{ r: 4, strokeWidth: 2, fill: '#ffffff', stroke: '#2563eb' }}
                    />
                  )}
                </AreaChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    interval={0}
                    angle={chartData.length > 3 ? -40 : 0}
                    textAnchor={chartData.length > 3 ? 'end' : 'middle'}
                    height={chartData.length > 3 ? 64 : 30}
                    tickMargin={6}
                    tickFormatter={(value: string) => (value.length > 14 ? `${value.slice(0, 12)}…` : value)}
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 8px 20px -4px rgb(15 23 42 / 0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="students"
                    name="Students"
                    fill="#0B7A75"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-out"
                  />
                  {drillLevel !== 'centre' && drillLevel !== 'subject' && (
                    <Bar
                      dataKey="centres"
                      name="Centres"
                      fill="#2563eb"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive
                      animationDuration={450}
                      animationEasing="ease-out"
                    />
                  )}
                </BarChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </UiCard>

        {/* Chart 2: Content Readiness Donut PieChart / List */}
        <UiCard className="p-4 lg:col-span-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Content Readiness</h3>
              <p className="text-[11px] text-slate-500">Published vs pending review materials</p>
            </div>
            <div className="flex items-center gap-1.5">
              {readinessView === 'list' && (
                <button
                  type="button"
                  onClick={() => {
                    const rows = contentPieData.slices.map((s) => [
                      s.name,
                      s.value,
                      contentPieData.total > 0 ? `${Math.round((s.value / contentPieData.total) * 100)}%` : '0%',
                    ])
                    downloadCsv('content-readiness.csv', ['Status', 'Count', 'Share'], rows)
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#0B7A75] hover:text-[#0B7A75]"
                >
                  <Download size={12} /> CSV
                </button>
              )}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setReadinessView('chart')}
                  className={`rounded-md px-2 py-1 transition ${
                    readinessView === 'chart' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Chart
                </button>
                <button
                  type="button"
                  onClick={() => setReadinessView('list')}
                  className={`rounded-md px-2 py-1 transition ${
                    readinessView === 'list' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  List
                </button>
              </div>
            </div>
          </div>
          {contentPieData.total === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">
              No content available for the selected filters.
            </div>
          ) : readinessView === 'list' ? (
            <div className="h-64 overflow-auto rounded-lg border border-slate-100">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 font-semibold">Count</th>
                    <th className="px-3 py-2 font-semibold">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contentPieData.slices.map((s) => (
                    <tr key={s.name} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-medium text-slate-800">{s.name}</td>
                      <td className="px-3 py-2 font-semibold text-[#0B7A75]">{s.value}</td>
                      <td className="px-3 py-2 text-slate-700">
                        {contentPieData.total > 0 ? Math.round((s.value / contentPieData.total) * 100) : 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid h-64 grid-cols-1 items-center gap-2 sm:grid-cols-2">
              <div className="relative isolate h-48 w-full">
                <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
                  <span className="font-[Manrope] text-xl font-extrabold text-[#173f4a]">
                    {contentPieData.pct}%
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500">Published</span>
                </div>
                <ResponsiveContainer width="100%" height="100%" className="relative z-10">
                  <PieChart>
                    <Pie
                      data={contentPieData.slices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={4}
                      cornerRadius={6}
                      stroke="none"
                    >
                      {contentPieData.slices.map((slice) => (
                        <Cell key={slice.name} fill={slice.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      wrapperStyle={{ zIndex: 50, pointerEvents: 'none' }}
                      allowEscapeViewBox={{ x: true, y: true }}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 8px 20px -4px rgb(15 23 42 / 0.12)',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5 pr-1">
                {contentPieData.slices.map((slice) => (
                  <div
                    key={slice.name}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="text-xs font-medium text-slate-700">{slice.name}</span>
                    </div>
                    <span className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                      {slice.value}
                    </span>
                  </div>
                ))}
                <div className="pt-1 text-[11px] text-slate-500">
                  Across <span className="font-semibold text-slate-700">{courseContent.length}</span> active course(s)
                </div>
              </div>
            </div>
          )}
        </UiCard>
      </div>

      {/* Row 2: Course-wise Content BarChart + Attractive Interactive Drill-Down */}
      <div
        className={`grid gap-3.5 transition-opacity duration-300 lg:grid-cols-12 ${
          loading ? 'opacity-65' : 'opacity-100'
        }`}
      >
        {/* Chart 3: Course-wise Content & Quizzes */}
        <UiCard className="p-4 lg:col-span-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                {courseTab === 'content' ? 'Course-wise Content' : 'Course-wise Quizzes'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {courseTab === 'content' ? 'Published vs in-review by course' : 'Quizzes & student attempts by course'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {courseView === 'list' && (
                <button
                  type="button"
                  onClick={() => {
                    if (courseTab === 'content') {
                      downloadCsv(
                        'course-wise-content.csv',
                        ['Course', 'Published', 'Draft / In Review', 'Total'],
                        courseContent.map((c) => [c.name, c.published, c.inReview, c.total]),
                      )
                    } else {
                      downloadCsv(
                        'course-wise-quizzes.csv',
                        ['Course', 'Published Quizzes', 'Draft Quizzes', 'Attempts', 'Passed', 'Pass Rate %'],
                        courseQuizzes.map((q) => [q.name, q.published, q.draft, q.attempts, q.passed, `${q.passRate}%`]),
                      )
                    }
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#0B7A75] hover:text-[#0B7A75]"
                >
                  <Download size={12} /> CSV
                </button>
              )}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCourseTab('content')}
                  className={`rounded-md px-2 py-1 transition ${
                    courseTab === 'content' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Content
                </button>
                <button
                  type="button"
                  onClick={() => setCourseTab('quizzes')}
                  className={`rounded-md px-2 py-1 transition ${
                    courseTab === 'quizzes' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Quizzes
                </button>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCourseView('chart')}
                  className={`rounded-md px-2 py-1 transition ${
                    courseView === 'chart' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Chart
                </button>
                <button
                  type="button"
                  onClick={() => setCourseView('list')}
                  className={`rounded-md px-2 py-1 transition ${
                    courseView === 'list' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  List
                </button>
              </div>
            </div>
          </div>
          <div className="h-64">
            {courseTab === 'content' ? (
              courseContent.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No content available for the selected filters.
                </div>
              ) : courseView === 'list' ? (
                <div className="h-full overflow-auto rounded-lg border border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Course</th>
                        <th className="px-3 py-2 font-semibold">Published</th>
                        <th className="px-3 py-2 font-semibold">In Review</th>
                        <th className="px-3 py-2 font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {courseContent.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-1.5 font-medium text-slate-800">{c.name}</td>
                          <td className="px-3 py-1.5 font-semibold text-[#0B7A75]">{c.published}</td>
                          <td className="px-3 py-1.5 text-amber-700">{c.inReview}</td>
                          <td className="px-3 py-1.5 font-semibold text-slate-700">{c.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={courseContent} margin={{ top: 10, right: 10, left: 12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      axisLine={{ stroke: '#e2e8f0' }}
                      tickLine={false}
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                      height={66}
                      tickMargin={6}
                      tickFormatter={(value: string) => (value.length > 18 ? `${value.slice(0, 16)}…` : value)}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="published"
                      name="Published"
                      stackId="content"
                      fill="#0B7A75"
                      radius={[0, 0, 0, 0]}
                      isAnimationActive
                      animationDuration={450}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey="inReview"
                      name="Draft / In Review"
                      stackId="content"
                      fill="#d99b38"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive
                      animationDuration={450}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : courseQuizzes.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                No quizzes available for the selected filters.
              </div>
            ) : courseView === 'list' ? (
              <div className="h-full overflow-auto rounded-lg border border-slate-100">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Course</th>
                      <th className="px-3 py-2 font-semibold">Quizzes</th>
                      <th className="px-3 py-2 font-semibold">Attempts</th>
                      <th className="px-3 py-2 font-semibold">Pass %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {courseQuizzes.map((q) => (
                      <tr key={q.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-1.5 font-medium text-slate-800">{q.name}</td>
                        <td className="px-3 py-1.5 font-semibold text-[#0B7A75]">{q.total}</td>
                        <td className="px-3 py-1.5 text-slate-700">{q.attempts}</td>
                        <td className="px-3 py-1.5 font-semibold text-[#2563eb]">{q.passRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={courseQuizzes} margin={{ top: 10, right: 10, left: 12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    height={66}
                    tickMargin={6}
                    tickFormatter={(value: string) => (value.length > 18 ? `${value.slice(0, 16)}…` : value)}
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="published"
                    name="Published Quizzes"
                    fill="#0B7A75"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-out"
                  />
                  <Bar
                    dataKey="attempts"
                    name="Attempts"
                    fill="#2563eb"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </UiCard>

        {/* Enrolment, Registration Status & Assessment Completion (Real-Data Card) */}
        <UiCard className="p-4 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                {insightTab === 'enrolment'
                  ? 'Class & Subject-wise Enrolment'
                  : insightTab === 'demographics'
                    ? 'Student Demographics'
                    : insightTab === 'registrations'
                      ? 'Students & Centres Registration Status'
                      : 'Homework & Quiz Completion'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {insightTab === 'enrolment'
                  ? 'Student enrolment distribution across classes and subjects'
                  : insightTab === 'demographics'
                    ? 'Distribution by gender and social category'
                    : insightTab === 'registrations'
                      ? 'Registered students and study centres by status'
                      : 'Published vs submitted & evaluated assessments'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {insightView === 'list' && (
                <button
                  type="button"
                  onClick={() => {
                    if (insightTab === 'enrolment') {
                      downloadCsv(
                        `enrolment-by-${enrolSplit}.csv`,
                        [enrolSplit === 'class' ? 'Class' : 'Subject', 'Enrolled Students'],
                        activeEnrolRows.map((r) => [r.name, r.students]),
                      )
                    } else if (insightTab === 'demographics') {
                      downloadCsv(
                        `student-demographics-${demoSplit}.csv`,
                        [demoSplit === 'gender' ? 'Gender' : 'Social Category', 'Students'],
                        activeDemoRows.map((r) => [r.label, r.students]),
                      )
                    } else if (insightTab === 'registrations') {
                      downloadCsv(
                        'registration-status.csv',
                        ['Status', 'Students', 'Centres'],
                        registrationChartRows.map((r) => [r.status, r.students, r.centres]),
                      )
                    } else {
                      downloadCsv(
                        'assessment-completion.csv',
                        ['Category', 'Published', 'Submitted / Attempts', 'Evaluated / Passed'],
                        assessmentChartRows.map((r) => [r.name, r.published, r.completed, r.evaluated]),
                      )
                    }
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#0B7A75] hover:text-[#0B7A75]"
                >
                  <Download size={12} /> CSV
                </button>
              )}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setInsightTab('enrolment')}
                  className={`rounded-md px-2 py-1 transition ${
                    insightTab === 'enrolment' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Enrolment
                </button>
                <button
                  type="button"
                  onClick={() => setInsightTab('demographics')}
                  className={`rounded-md px-2 py-1 transition ${
                    insightTab === 'demographics' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Demographics
                </button>
                <button
                  type="button"
                  onClick={() => setInsightTab('registrations')}
                  className={`rounded-md px-2 py-1 transition ${
                    insightTab === 'registrations' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Registrations
                </button>
                <button
                  type="button"
                  onClick={() => setInsightTab('assessments')}
                  className={`rounded-md px-2 py-1 transition ${
                    insightTab === 'assessments' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Assessments
                </button>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setInsightView('chart')}
                  className={`rounded-md px-2 py-1 transition ${
                    insightView === 'chart' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Chart
                </button>
                <button
                  type="button"
                  onClick={() => setInsightView('list')}
                  className={`rounded-md px-2 py-1 transition ${
                    insightView === 'list' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  List
                </button>
              </div>
            </div>
          </div>

          {insightTab === 'enrolment' && (
            <div className="mb-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEnrolSplit('class')}
                className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  enrolSplit === 'class' ? 'bg-[#eaf7f3] text-[#0B7A75]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                By Class ({byClassEnrol.length})
              </button>
              <button
                type="button"
                onClick={() => setEnrolSplit('subject')}
                className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  enrolSplit === 'subject' ? 'bg-[#eaf7f3] text-[#0B7A75]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                By Subject ({bySubjectEnrol.length})
              </button>
            </div>
          )}

          {insightTab === 'demographics' && (
            <div className="mb-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDemoSplit('gender')}
                className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  demoSplit === 'gender' ? 'bg-[#eaf7f3] text-[#0B7A75]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                By Gender ({byGender.length})
              </button>
              <button
                type="button"
                onClick={() => setDemoSplit('category')}
                className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  demoSplit === 'category' ? 'bg-[#eaf7f3] text-[#0B7A75]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                By Social Category ({byCategory.length})
              </button>
            </div>
          )}

          <div className={insightTab === 'enrolment' || insightTab === 'demographics' ? 'h-56' : 'h-64'}>
            {insightTab === 'demographics' ? (
              activeDemoRows.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No demographic records found for the selected filters.
                </div>
              ) : insightView === 'list' ? (
                <div className="h-full overflow-auto rounded-lg border border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">{demoSplit === 'gender' ? 'Gender' : 'Social Category'}</th>
                        <th className="px-3 py-2 font-semibold">Students</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeDemoRows.map((r) => (
                        <tr key={r.label} className="hover:bg-slate-50/70">
                          <td className="px-3 py-1.5 font-medium text-slate-800">{r.label}</td>
                          <td className="px-3 py-1.5 font-semibold text-[#0B7A75]">{r.students}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeDemoRows} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                    <Bar dataKey="students" name="Students" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : insightTab === 'enrolment' ? (
              activeEnrolRows.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No enrolment records found for the selected filters.
                </div>
              ) : insightView === 'list' ? (
                <div className="h-full overflow-auto rounded-lg border border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">{enrolSplit === 'class' ? 'Class' : 'Subject'}</th>
                        <th className="px-3 py-2 font-semibold">Enrolled Students</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeEnrolRows.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-1.5 font-medium text-slate-800">{r.name}</td>
                          <td className="px-3 py-1.5 font-semibold text-[#0B7A75]">{r.students}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeEnrolRows} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      axisLine={{ stroke: '#e2e8f0' }}
                      tickLine={false}
                      interval={0}
                      angle={activeEnrolRows.length > 4 ? -30 : 0}
                      textAnchor={activeEnrolRows.length > 4 ? 'end' : 'middle'}
                      height={activeEnrolRows.length > 4 ? 58 : 30}
                      tickFormatter={(v: string) => (v.length > 15 ? `${v.slice(0, 13)}…` : v)}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                    <Bar dataKey="students" name="Enrolled Students" fill="#0B7A75" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : insightTab === 'registrations' ? (
              insightView === 'list' ? (
                <div className="h-full overflow-auto rounded-lg border border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Status</th>
                        <th className="px-3 py-2 font-semibold">Students</th>
                        <th className="px-3 py-2 font-semibold">Centres</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {registrationChartRows.map((r) => (
                        <tr key={r.status} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 font-medium text-slate-800">{r.status}</td>
                          <td className="px-3 py-2 font-semibold text-[#0B7A75]">{r.students}</td>
                          <td className="px-3 py-2 font-semibold text-[#2563eb]">{r.centres}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={registrationChartRows} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                    <XAxis dataKey="status" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="students" name="Students" fill="#0B7A75" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="centres" name="Centres" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : insightView === 'list' ? (
              <div className="h-full overflow-auto rounded-lg border border-slate-100">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Type</th>
                      <th className="px-3 py-2 font-semibold">Published</th>
                      <th className="px-3 py-2 font-semibold">Submitted / Attempts</th>
                      <th className="px-3 py-2 font-semibold">Evaluated / Passed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assessmentChartRows.map((r) => (
                      <tr key={r.name} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-medium text-slate-800">{r.name}</td>
                        <td className="px-3 py-2 font-semibold text-[#0B7A75]">{r.published}</td>
                        <td className="px-3 py-2 font-semibold text-[#2563eb]">{r.completed}</td>
                        <td className="px-3 py-2 font-semibold text-emerald-700">{r.evaluated}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assessmentChartRows} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="published" name="Published" fill="#0B7A75" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="completed" name="Submitted / Attempts" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="evaluated" name="Evaluated / Passed" fill="#16a34a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </UiCard>
      </div>
    </div>
  )
}
