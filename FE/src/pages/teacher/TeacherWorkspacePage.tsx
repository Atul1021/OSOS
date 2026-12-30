import { useUiCopy } from '../../i18n/useUiCopy'
import { useCallback, useEffect, useState } from 'react'
import {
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
import { ArrowLeft, CheckCircle2, Download, Eye, Plus, RefreshCw, Sparkles } from 'lucide-react'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { apiGet } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'

interface TeacherDashboardResponse {
  ok: boolean
  centre: { id: string; name: string; udiseCode?: string }
  filters: {
    grades: Array<{ id: string; name: string }>
    subjects: Array<{ id: string; name: string }>
  }
  summary: {
    totalStudents: number
    studentsNeedingSupport: number
    publishedQuizzes: number
    passRate: number
    totalAttempts: number
  }
  performanceBands: Array<{ name: string; value: number; color: string }>
  subjectBreakdown: Array<{
    id: string
    name: string
    students: number
    quizzes: number
    attempts: number
    avgScorePct: number
  }>
  myStudents: Array<{
    id: string
    studentCode: string
    name: string
    grade: string
    subjectsCount: number
    attendanceCount: number
    quizAttempts: number
    avgScorePct: number
    progressPct: number
    needsSupport: boolean
  }>
}

function downloadTeacherCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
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

interface TeacherAssessment {
  id: string
  title: string
  subject: string
  chapter: string
  type: string
  questions: number
  status: string
  attempts: { student: string; status: 'Attempted' | 'Not attempted'; score: string; time: string }[]
}

const INITIAL_ASSESSMENTS: TeacherAssessment[] = [
  {
    id: 'sci-solar',
    title: 'Science - Solar System',
    subject: 'Science',
    chapter: "Earth's movement",
    type: 'Multiple Choice',
    questions: 5,
    status: 'Published',
    attempts: [
      { student: 'Ananya Das', status: 'Attempted', score: '4/5 (80%)', time: '4 mins' },
      { student: 'Ishaan Mohanty', status: 'Attempted', score: '3/5 (60%)', time: '5 mins' },
      { student: 'Vivaan Sahu', status: 'Not attempted', score: '—', time: '—' },
      { student: 'Diya Patnaik', status: 'Not attempted', score: '—', time: '—' },
      { student: 'Aditya Pradhan', status: 'Not attempted', score: '—', time: '—' },
    ],
  },
  {
    id: 'mst-earth',
    title: "MST of Earth's movement",
    subject: 'Science',
    chapter: "Earth's movement",
    type: 'Mixed',
    questions: 10,
    status: 'Published',
    attempts: [
      { student: 'Ananya Das', status: 'Attempted', score: '8/10 (80%)', time: '9 mins' },
      { student: 'Ishaan Mohanty', status: 'Not attempted', score: '—', time: '—' },
    ],
  },
]

export function TeacherDashboardView() {
  const { ui } = useUiCopy()
  const [gradeId, setGradeId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [data, setData] = useState<TeacherDashboardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [perfView, setPerfView] = useState<'chart' | 'list'>('chart')
  const [subjectView, setSubjectView] = useState<'chart' | 'list'>('chart')
  const [studentView, setStudentView] = useState<'chart' | 'list'>('list')

  const loadTeacherDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (gradeId) params.set('gradeId', gradeId)
      if (subjectId) params.set('subjectId', subjectId)
      const res = await apiGet<TeacherDashboardResponse>(`/api/gov/teacher-dashboard?${params.toString()}`)
      setData(res)
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false)
    }
  }, [gradeId, subjectId])

  useEffect(() => {
    void loadTeacherDashboard()
  }, [loadTeacherDashboard])

  const summary = data?.summary ?? {
    totalStudents: 0,
    studentsNeedingSupport: 0,
    publishedQuizzes: 0,
    passRate: 0,
    totalAttempts: 0,
  }
  const bands = data?.performanceBands ?? []
  const bandTotal = bands.reduce((s, b) => s + b.value, 0)
  const subjectBreakdown = data?.subjectBreakdown ?? []
  const myStudents = data?.myStudents ?? []

  return (
    <div className="space-y-3">
      {/* Compact Header & Teacher Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#eaf7f3] px-2 py-0.5 text-[11px] font-bold text-[#0B7A75]">
            {data?.centre?.name ?? 'SIOS Study Centre'}
          </span>
          <h1 className="font-[Manrope] text-sm font-extrabold text-[#173f4a] sm:text-base">
            {ui('ui.classroom-intelligence-overview')}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
            <SelectDropdown
              size="sm"
              value={gradeId}
              onChange={setGradeId}
              placeholder="All Classes"
              options={[
                { value: '', label: 'All Classes' },
                ...(data?.filters.grades ?? []).map((g) => ({ value: g.id, label: g.name })),
              ]}
            />
          </div>
          <div className="w-40">
            <SelectDropdown
              size="sm"
              value={subjectId}
              onChange={setSubjectId}
              placeholder="All Subjects"
              options={[
                { value: '', label: 'All Subjects' },
                ...(data?.filters.subjects ?? []).map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>
          <button
            type="button"
            onClick={() => void loadTeacherDashboard()}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:border-[#0B7A75] hover:text-[#0B7A75]"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* 4 Compact Dynamic KPIs */}
      <div className={`grid grid-cols-2 gap-2.5 lg:grid-cols-4 ${loading ? 'opacity-65' : ''}`}>
        {[
          { label: 'Assigned Students', val: String(summary.totalStudents), sub: data?.centre?.name ?? 'Centre' },
          { label: 'Needs Support', val: String(summary.studentsNeedingSupport), sub: 'Score < 60%' },
          { label: 'Published Quizzes', val: String(summary.publishedQuizzes), sub: `${summary.totalAttempts} attempt(s)` },
          { label: 'Quiz Pass Rate', val: `${summary.passRate}%`, sub: 'Across attempts' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-xs">
            <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <span className="font-[Manrope] text-xl font-extrabold text-[#173f4a]">{k.val}</span>
              <span className="truncate text-[10px] font-medium text-[#0B7A75]">{k.sub}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row: Performance Donut + Teacher vs Students vs Subjects */}
      <div className={`grid grid-cols-1 gap-3.5 lg:grid-cols-12 ${loading ? 'opacity-65' : ''}`}>
        {/* Performance Breakdown Donut */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs lg:col-span-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Student Performance</h3>
              <p className="text-[11px] text-slate-500">Quiz mastery distribution</p>
            </div>
            <div className="flex items-center gap-1.5">
              {perfView === 'list' && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTeacherCsv(
                      'teacher-student-performance.csv',
                      ['Band', 'Students', 'Share %'],
                      bands.map((b) => [b.name, b.value, bandTotal > 0 ? `${Math.round((b.value / bandTotal) * 100)}%` : '0%']),
                    )
                  }
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:border-[#0B7A75] hover:text-[#0B7A75]"
                >
                  <Download size={12} /> CSV
                </button>
              )}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPerfView('chart')}
                  className={`rounded-md px-2 py-1 ${perfView === 'chart' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500'}`}
                >
                  Chart
                </button>
                <button
                  type="button"
                  onClick={() => setPerfView('list')}
                  className={`rounded-md px-2 py-1 ${perfView === 'list' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500'}`}
                >
                  List
                </button>
              </div>
            </div>
          </div>

          {perfView === 'list' ? (
            <div className="h-56 overflow-auto rounded-lg border border-slate-100">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Band</th>
                    <th className="px-3 py-2 font-semibold">Students</th>
                    <th className="px-3 py-2 font-semibold">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bands.map((b) => (
                    <tr key={b.name}>
                      <td className="px-3 py-2 font-medium text-slate-800">{b.name}</td>
                      <td className="px-3 py-2 font-semibold text-[#0B7A75]">{b.value}</td>
                      <td className="px-3 py-2 text-slate-600">
                        {bandTotal > 0 ? Math.round((b.value / bandTotal) * 100) : 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid h-56 grid-cols-1 items-center gap-2 sm:grid-cols-2">
              <div className="relative isolate h-44 w-full">
                <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
                  <span className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{summary.passRate}%</span>
                  <span className="text-[10px] font-semibold text-slate-500">Pass Rate</span>
                </div>
                <ResponsiveContainer width="100%" height="100%" className="relative z-10">
                  <PieChart>
                    <Pie
                      data={bands}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={46}
                      outerRadius={66}
                      paddingAngle={4}
                      cornerRadius={6}
                      stroke="none"
                    >
                      {bands.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip wrapperStyle={{ zIndex: 50, pointerEvents: 'none' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {bands.map((d) => (
                  <div key={d.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-slate-700">
                      <i className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                      {d.name}
                    </span>
                    <span className="font-bold text-[#173f4a]">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Teacher vs Students vs Subjects */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs lg:col-span-7">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                Subject-wise Students & Quiz Performance
              </h3>
              <p className="text-[11px] text-slate-500">Enrolled students vs average quiz score across subjects</p>
            </div>
            <div className="flex items-center gap-1.5">
              {subjectView === 'list' && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTeacherCsv(
                      'teacher-subject-breakdown.csv',
                      ['Subject', 'Students', 'Quizzes', 'Attempts', 'Avg Score %'],
                      subjectBreakdown.map((s) => [s.name, s.students, s.quizzes, s.attempts, `${s.avgScorePct}%`]),
                    )
                  }
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:border-[#0B7A75] hover:text-[#0B7A75]"
                >
                  <Download size={12} /> CSV
                </button>
              )}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setSubjectView('chart')}
                  className={`rounded-md px-2 py-1 ${subjectView === 'chart' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500'}`}
                >
                  Chart
                </button>
                <button
                  type="button"
                  onClick={() => setSubjectView('list')}
                  className={`rounded-md px-2 py-1 ${subjectView === 'list' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500'}`}
                >
                  List
                </button>
              </div>
            </div>
          </div>

          <div className="h-56">
            {subjectBreakdown.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                No subject data found for the selected filters.
              </div>
            ) : subjectView === 'list' ? (
              <div className="h-full overflow-auto rounded-lg border border-slate-100">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Subject</th>
                      <th className="px-3 py-2 font-semibold">Students</th>
                      <th className="px-3 py-2 font-semibold">Quizzes</th>
                      <th className="px-3 py-2 font-semibold">Avg Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subjectBreakdown.map((s) => (
                      <tr key={s.id}>
                        <td className="px-3 py-1.5 font-medium text-slate-800">{s.name}</td>
                        <td className="px-3 py-1.5 font-semibold text-[#0B7A75]">{s.students}</td>
                        <td className="px-3 py-1.5 text-slate-700">{s.quizzes}</td>
                        <td className="px-3 py-1.5 font-semibold text-[#2563eb]">{s.avgScorePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectBreakdown} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    interval={0}
                    angle={subjectBreakdown.length > 3 ? -30 : 0}
                    textAnchor={subjectBreakdown.length > 3 ? 'end' : 'middle'}
                    height={subjectBreakdown.length > 3 ? 58 : 30}
                    tickFormatter={(v: string) => (v.length > 15 ? `${v.slice(0, 13)}…` : v)}
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="students" name="Students" fill="#0B7A75" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="avgScorePct" name="Avg Score %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Teacher vs Students: My Students Progress & Assessments */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
          <div>
            <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">My Students Progress & Assessments</h3>
            <p className="text-[11px] text-slate-500">Centre-scoped student attendance, quiz scores & lesson progress</p>
          </div>
          <div className="flex items-center gap-1.5">
            {studentView === 'list' && (
              <button
                type="button"
                onClick={() =>
                  downloadTeacherCsv(
                    'teacher-my-students.csv',
                    ['Student', 'Code', 'Class', 'Subjects', 'Attendance', 'Quiz Attempts', 'Avg Score %', 'Progress %'],
                    myStudents.map((s) => [
                      s.name,
                      s.studentCode,
                      s.grade,
                      s.subjectsCount,
                      s.attendanceCount,
                      s.quizAttempts,
                      `${s.avgScorePct}%`,
                      `${s.progressPct}%`,
                    ]),
                  )
                }
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#0B7A75] hover:text-[#0B7A75]"
              >
                <Download size={12} /> CSV
              </button>
            )}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setStudentView('chart')}
                className={`rounded-md px-2 py-1 ${studentView === 'chart' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500'}`}
              >
                Chart
              </button>
              <button
                type="button"
                onClick={() => setStudentView('list')}
                className={`rounded-md px-2 py-1 ${studentView === 'list' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500'}`}
              >
                List
              </button>
            </div>
          </div>
        </div>

        {studentView === 'chart' ? (
          <div className="h-56 p-4">
            {myStudents.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">No students found.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={myStudents.slice(0, 12)} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={52}
                    tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 12)}…` : v)}
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="avgScorePct" name="Avg Score %" fill="#0B7A75" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="progressPct" name="Progress %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] text-slate-600">
                <tr>
                  <th className="px-4 py-2 font-semibold">Student</th>
                  <th className="px-3 py-2 font-semibold">Class</th>
                  <th className="px-3 py-2 font-semibold">Subjects</th>
                  <th className="px-3 py-2 font-semibold">Attendance</th>
                  <th className="px-3 py-2 font-semibold">Quiz Avg</th>
                  <th className="px-4 py-2 font-semibold">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      No students assigned to this centre yet.
                    </td>
                  </tr>
                ) : (
                  myStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2">
                        <div className="font-semibold text-slate-900">{st.name}</div>
                        <div className="text-[10px] text-slate-500">{st.studentCode}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-700">{st.grade}</td>
                      <td className="px-3 py-2 text-slate-700">{st.subjectsCount}</td>
                      <td className="px-3 py-2 text-slate-700">{st.attendanceCount}</td>
                      <td className="px-3 py-2 font-semibold text-[#0B7A75]">
                        {st.avgScorePct}% <span className="text-[10px] font-normal text-slate-400">({st.quizAttempts})</span>
                      </td>
                      <td className="px-4 py-2 font-semibold text-[#2563eb]">{st.progressPct}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bilingual SOPs */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-xs">
        <span className="text-xs font-semibold text-[#173f4a]">Teacher Training Manuals & SOPs (Odia & English)</span>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/portal/sop/teacher?lang=or"
            download="SIOS-Teacher-SOP-Odia.pdf"
            className="rounded-lg border border-[#b9d9d2] bg-[#f8fbfa] px-2.5 py-1 text-xs font-bold text-[#087ea4] hover:bg-[#eef7f5]"
          >
            Odia Teacher SOP (PDF)
          </a>
          <a
            href="/api/portal/sop/teacher?lang=en"
            download="SIOS-Teacher-SOP-English.pdf"
            className="rounded-lg border border-[#b9d9d2] bg-[#f8fbfa] px-2.5 py-1 text-xs font-bold text-[#087ea4] hover:bg-[#eef7f5]"
          >
            English Teacher SOP (PDF)
          </a>
        </div>
      </div>
    </div>
  )
}

export function TeacherAssessmentsView() {
  const { ui, displayCopy } = useUiCopy()
  const notify = useAppStore((s) => s.notify)
  const [assessments, setAssessments] = useState(INITIAL_ASSESSMENTS)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const selected = assessments.find((a) => a.id === selectedId) ?? null

  if (selected) {
    const attemptedCount = selected.attempts.filter((a) => a.status === 'Attempted').length
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#087ea4]"
        >
          <ArrowLeft size={14} /> {' '}{ui('ui.back-to-assessments')}
        </button>

        <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
          <h2 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{displayCopy(selected.title)}</h2>
          <p className="text-xs text-[#6f8689]">
            {displayCopy(selected.subject)} → {displayCopy(selected.chapter)} · {displayCopy(selected.type)} · {displayCopy(selected.questions)} {' '}{ui('ui.questions')}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.total-students')}</div>
              <div className="font-[Manrope] text-xl font-extrabold text-[#173f4a]">{displayCopy(selected.attempts.length)}</div>
            </div>
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.attempted')}</div>
              <div className="font-[Manrope] text-xl font-extrabold text-[#1f8a65]">{displayCopy(attemptedCount)}</div>
            </div>
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.not-attempted-2')}</div>
              <div className="font-[Manrope] text-xl font-extrabold text-[#c25e1a]">
                {selected.attempts.length - attemptedCount}
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e7eeec] bg-[#f8fbfa] text-[10px] font-bold text-[#758f91] uppercase">
                  <th className="px-3 py-2.5">{ui("nav.Student")}</th>
                  <th className="px-3 py-2.5">{ui('pilot.status')}</th>
                  <th className="px-3 py-2.5">{ui('ui.score-3')}</th>
                  <th className="px-3 py-2.5">{ui('ui.time-taken')}</th>
                  <th className="px-3 py-2.5">{ui('ui.action-2')}</th>
                </tr>
              </thead>
              <tbody>
                {selected.attempts.map((row) => (
                  <tr key={row.student} className="border-b border-[#f1f5f3]">
                    <td className="px-3 py-2.5 font-semibold text-[#173f4a]">{displayCopy(row.student)}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          row.status === 'Attempted'
                            ? 'bg-[#eaf7ef] text-[#1f8a65]'
                            : 'bg-[#fff2e6] text-[#c25e1a]'
                        }`}
                      >
                        {displayCopy(row.status)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[#36575a]">{displayCopy(row.score)}</td>
                    <td className="px-3 py-2.5 text-[#758d90]">{displayCopy(row.time)}</td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        disabled={row.status !== 'Attempted'}
                        onClick={() => notify(ui('ui.opened-attempt-review-for-value1', { value1: row.student }))}
                        className="rounded-lg border border-[#dce8e5] px-2.5 py-1 text-[11px] font-semibold text-[#087ea4] disabled:opacity-40"
                      >
                        {ui('ui.review')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            {ui('ui.teacher-manage-assessments')}
          </span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">
            {ui('ui.published-ai-assessments')}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setAssessments((prev) => [
              {
                id: `gen-${Date.now()}`,
                title: 'Quick Check: Day & Night Cycle',
                subject: 'Science',
                chapter: "Earth's movement",
                type: 'Multiple Choice',
                questions: 5,
                status: 'Published',
                attempts: [
                  { student: 'Ananya Das', status: 'Not attempted', score: '—', time: '—' },
                  { student: 'Ishaan Mohanty', status: 'Not attempted', score: '—', time: '—' },
                ],
              },
              ...prev,
            ])
            notify(ui('ui.generated-new-ai-assessment-for-science-earths-movement'))
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#087ea4] px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Plus size={14} /> {' '}{ui('ui.generate-assessment')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {assessments.map((a) => (
          <div key={a.id} className="flex flex-col justify-between rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#eaf7ef] px-2.5 py-0.5 text-[10px] font-bold text-[#1f8a65]">
                  <CheckCircle2 size={10} className="mr-1 inline" />
                  {displayCopy(a.status)}
                </span>
                <span className="text-[11px] text-[#758d90]">
                  {displayCopy(a.type)} · {displayCopy(a.questions)} {' '}{ui('ui.qs')}
                </span>
              </div>
              <h3 className="mt-2 font-[Manrope] text-base font-extrabold text-[#173f4a]">{displayCopy(a.title)}</h3>
              <p className="text-xs text-[#6f8689]">
                {displayCopy(a.subject)} → {displayCopy(a.chapter)}
              </p>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedId(a.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#087ea4] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Eye size={13} /> {' '}{ui('ui.view-attempts')}
              </button>
              <button
                type="button"
                onClick={() => notify(ui('ui.regenerated-questions-for-value1', { value1: a.title }))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#dce8e5] px-3 py-1.5 text-xs font-semibold text-[#173f4a]"
              >
                <RefreshCw size={12} /> {' '}{ui('ui.regenerate')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function TeacherStudentsView() {
  const { ui, displayCopy } = useUiCopy()
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null)
  const [profileTab, setProfileTab] = useState('Overview')

  const students = [
    { id: 'STU-501', name: 'Ishaan Mohanty', cls: 'Grade 5 · Sec A', progress: '68%', assessment: '60%', wcpm: '64 WCPM', status: 'Needs Support' },
    { id: 'STU-502', name: 'Ananya Das', cls: 'Grade 5 · Sec A', progress: '86%', assessment: '80%', wcpm: '78 WCPM', status: 'On Track' },
    { id: 'STU-503', name: 'Vivaan Sahu', cls: 'Grade 5 · Sec A', progress: '54%', assessment: 'Pending', wcpm: '49 WCPM', status: 'Needs Support' },
    { id: 'STU-504', name: 'Diya Patnaik', cls: 'Grade 5 · Sec A', progress: '79%', assessment: '75%', wcpm: '71 WCPM', status: 'On Track' },
  ]

  const current = students.find((s) => s.id === selectedStudent)

  if (current) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedStudent(null)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#087ea4]"
        >
          <ArrowLeft size={14} /> {' '}{ui('ui.back-to-my-students')}
        </button>

        <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold text-[#087ea4] uppercase">{current.id} · {displayCopy(current.cls)}</span>
              <h2 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{displayCopy(current.name)}</h2>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${
              current.status === 'On Track' ? 'bg-[#eaf7ef] text-[#1f8a65]' : 'bg-[#fff2e6] text-[#c25e1a]'
            }`}>
              {displayCopy(current.status)}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5 border-b border-[#edf2ef] pb-3">
            {['Overview', 'Learning Progress', 'Assessments', 'Homework', 'Reading Performance', 'Learning Gaps', 'Interventions', 'Teacher Feedback'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setProfileTab(t)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                  profileTab === t ? 'bg-[#087ea4] text-white' : 'bg-[#f6faf9] text-[#5b7477]'
                }`}
              >
                {displayCopy(t)}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.learning-progress')}</div>
              <div className="mt-1 font-[Manrope] text-xl font-extrabold text-[#087ea4]">{displayCopy(current.progress)}</div>
            </div>
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.assessment-score')}</div>
              <div className="mt-1 font-[Manrope] text-xl font-extrabold text-[#173f4a]">{displayCopy(current.assessment)}</div>
            </div>
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.reading-proficiency')}</div>
              <div className="mt-1 font-[Manrope] text-xl font-extrabold text-[#1f8a65]">{displayCopy(current.wcpm)}</div>
            </div>
          </div>
          <p className="mt-3 text-xs text-[#547073]">
            {ui('ui.viewing')}{' '} <b>{displayCopy(profileTab)}</b> {' '}{ui('ui.record-for')}{' '} {displayCopy(current.name)}{ui('ui.authorized-teacher-view-only')}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.teacher-my-students')}</span>
        <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{ui('ui.class-roster-profiles')}</h1>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#e5eeec] bg-white shadow-xs">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#e7eeec] bg-[#f8fbfa] text-[10px] font-bold text-[#758f91] uppercase">
              <th className="px-4 py-3">{ui("nav.Student")}</th>
              <th className="px-4 py-3">{ui('ui.class')}</th>
              <th className="px-4 py-3">{ui('ui.progress')}</th>
              <th className="px-4 py-3">{ui('masters.cat.assessment')}</th>
              <th className="px-4 py-3">{ui('ui.reading-wcpm')}</th>
              <th className="px-4 py-3">{ui('pilot.status')}</th>
              <th className="px-4 py-3">{ui('ui.action-2')}</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id} className="border-b border-[#f1f5f3]">
                <td className="px-4 py-3 font-bold text-[#173f4a]">{displayCopy(s.name)}</td>
                <td className="px-4 py-3 text-[#6f8689]">{displayCopy(s.cls)}</td>
                <td className="px-4 py-3 font-semibold text-[#087ea4]">{displayCopy(s.progress)}</td>
                <td className="px-4 py-3">{displayCopy(s.assessment)}</td>
                <td className="px-4 py-3 font-semibold text-[#1f8a65]">{displayCopy(s.wcpm)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    s.status === 'On Track' ? 'bg-[#eaf7ef] text-[#1f8a65]' : 'bg-[#fff2e6] text-[#c25e1a]'
                  }`}>
                    {displayCopy(s.status)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(s.id)}
                    className="rounded-lg bg-[#087ea4] px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    {ui('ui.view-profile')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function TeacherHomeworkView() {
  const { ui, displayCopy } = useUiCopy()
  const notify = useAppStore((s) => s.notify)
  const [items, setItems] = useState([
    { title: "Draw & label Earth's Day/Night diagram", cls: 'Grade 5 · Sec A', due: 'Tomorrow', submitted: '3/5' },
    { title: '1-minute FLN Oral Reading Practice', cls: 'Grade 5 · Sec A', due: 'Fri, Dec 4', submitted: '4/5' },
  ])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.teacher-homework')}</span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{ui('ui.homework-submissions')}</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setItems((prev) => [
              { title: 'Moon Phases Observation Log', cls: 'Grade 5 · Sec A', due: 'Next Mon', submitted: '0/5' },
              ...prev,
            ])
            notify(ui('ui.created-assigned-new-homework-to-grade-5-sec-a'))
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#087ea4] px-3.5 py-2 text-xs font-semibold text-white"
        >
          <Plus size={14} /> {' '}{ui('ui.create-homework')}
        </button>
      </div>

      <div className="space-y-2.5">
        {items.map((hw) => (
          <div key={hw.title} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
            <div>
              <h3 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">{displayCopy(hw.title)}</h3>
              <p className="text-xs text-[#6f8689]">{displayCopy(hw.cls)} {' '}{ui('ui.due')}{' '} {displayCopy(hw.due)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#eaf7f2] px-3 py-1 text-xs font-bold text-[#087ea4]">
                {displayCopy(hw.submitted)} {' '}{ui('ui.submitted')}
              </span>
              <button
                type="button"
                onClick={() => notify(ui('ui.opened-submissions-for-value1', { value1: hw.title }))}
                className="rounded-lg border border-[#dce8e5] px-3 py-1.5 text-xs font-semibold text-[#173f4a]"
              >
                {ui('ui.review')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function TeacherAiAssistantView() {
  const { ui, displayCopy } = useUiCopy()
  const notify = useAppStore((s) => s.notify)
  const [output, setOutput] = useState(
    "Lesson Plan (Grade 5 Science — Earth's Movement): 10 min Globe & Torch Demo → 15 min Interactive Whiteboard Rotation → 10 min 5-Question Quick Check.",
  )

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.teacher-ai-assistant')}</span>
        <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{ui('ui.lesson-planning-question-generator')}</h1>
        <p className="text-xs text-[#6f8689]">{ui('ui.all-ai-generated-academic-resources-require-teacher-review-before')}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { label: 'Generate Lesson Plan', text: "Lesson Plan (Grade 5 Science — Earth's Movement): 10 min Globe & Torch Demo → 15 min Interactive Whiteboard Rotation → 10 min 5-Question Quick Check." },
          { label: 'Generate 5 MCQs', text: 'Draft MCQs: 1) What causes day and night? 2) Which direction does Earth spin? 3) Why do we see Moon phases?' },
          { label: 'Generate Reading Passage (ORF)', text: 'Grade 5 ORF Passage (60 words): Earth spins gently on its tilted axis once every twenty four hours...' },
          { label: 'Suggest Intervention', text: 'Intervention for 3 struggling learners: Assign 5-min Earth Rotation Playground + 1-on-1 ORF fluency check.' },
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={() => setOutput(btn.text)}
            className="rounded-xl border border-[#d6ece5] bg-[#f4fbf8] px-3 py-2 text-xs font-bold text-[#087ea4] hover:bg-[#e5f5ef]"
          >
            <Sparkles size={12} className="mr-1 inline" /> {displayCopy(btn.label)}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
        <div className="text-[10px] font-bold text-[#087ea4] uppercase">{ui('ui.generated-draft-review-required')}</div>
        <p className="mt-2 text-sm leading-relaxed text-[#173f4a]">{displayCopy(output)}</p>
        <button
          type="button"
          onClick={() => notify(ui('ui.approved-and-saved-draft-to-classroom-resources'))}
          className="mt-4 rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white"
        >
          {ui('ui.approve-save-resource')}
        </button>
      </div>
    </div>
  )
}
