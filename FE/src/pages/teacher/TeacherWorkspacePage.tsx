import { useUiCopy } from '../../i18n/useUiCopy'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowLeft, CheckCircle2, Eye, Plus, RefreshCw, Sparkles } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'

const DONUT_DATA = [
  { name: 'Excellent', value: 35, color: '#00bfa6' },
  { name: 'Good', value: 40, color: '#087ea4' },
  { name: 'Needs Improvement', value: 25, color: '#f59e0b' },
]

const RETENTION_DATA = [
  { topic: 'Sun & Moon', learn: 82, retention: 76 },
  { topic: "Earth's Axis", learn: 64, retention: 58 },
  { topic: 'Day & Night', learn: 74, retention: 69 },
  { topic: 'Sunrise/Sunset', learn: 55, retention: 48 },
]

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
  const { ui, displayCopy } = useUiCopy()
  const notify = useAppStore((s) => s.notify)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            {ui('ui.teacher-workspace-class-5a')}
          </span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">
            {ui('ui.classroom-intelligence-overview')}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => notify(ui('ui.refreshed-ai-classroom-suggestions'))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs font-semibold text-[#173f4a]"
        >
          <RefreshCw size={13} /> {' '}{ui('ui.refresh-ai-suggestions')}
        </button>
      </div>

      {/* 4 Clean KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Topics Needing Attention', val: '4', sub: "e.g. Earth's Axis & Rotation" },
          { label: 'Students Needing Support', val: '6', sub: 'Below 60% mastery' },
          { label: 'Assessments Sent', val: '12', sub: 'Science · Maths · FLN' },
          { label: 'Completion Rate', val: '87%', sub: '+6% vs last week' },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold text-[#758d90]">{displayCopy(k.label)}</div>
            <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#173f4a]">{displayCopy(k.val)}</div>
            <div className="mt-0.5 text-[11px] text-[#087ea4]">{displayCopy(k.sub)}</div>
          </div>
        ))}
      </div>

      {/* Class Average + Retention Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs lg:col-span-5">
          <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">{ui('ui.class-average-score')}</h3>
          <div className="mt-2 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={DONUT_DATA} dataKey="value" innerRadius={48} outerRadius={72} paddingAngle={3}>
                  {DONUT_DATA.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip labelFormatter={displayCopy} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 text-[11px] font-semibold text-[#48686b]">
            {DONUT_DATA.map((d) => (
              <span key={d.name} className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                {displayCopy(d.name)} ({displayCopy(d.value)}%)
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
              {ui('ui.science-earths-movement-learn-meter-vs-retention')}
            </h3>
            <span className="rounded-lg bg-[#eaf7f2] px-2 py-0.5 text-[10px] font-bold text-[#087ea4]">
              {ui('ui.science-grade-5')}
            </span>
          </div>
          <div className="mt-2 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={RETENTION_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8efed" />
                <XAxis dataKey="topic" tick={{ fontSize: 10 }} tickFormatter={displayCopy} />
                <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} />
                <Tooltip labelFormatter={displayCopy} />
                <Bar dataKey="learn" name={ui('learning.chartLearn')} fill="#087ea4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="retention" name={ui('learning.chartRetention')} fill="#00bfa6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Suggestions */}
      <div className="rounded-2xl border border-[#d6ece5] bg-[#f4fbf8] p-4">
        <div className="flex items-center gap-2 text-xs font-bold text-[#087ea4]">
          <Sparkles size={14} /> {' '}{ui('ui.ai-suggestions-for-you')}
        </div>
        <p className="mt-1 text-xs text-[#315659]">
          {ui('ui.3-students-scored-below-60-on')}{' '} <b>{ui('ui.earths-axis-rotation-2')}</b>{ui('ui.assign-the-5-minute-interactive-playground-check-in-or')}{' '} <b>{ui('ui.oral-reading-orf')}</b> {' '}{ui('ui.fluency-review')}
        </p>
      </div>

      {/* SIOS Classroom Timetabling & Bilingual SOPs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
          <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">SIOS Classroom Timetabling (Grade 10)</h3>
          <div className="mt-2 space-y-2 text-xs">
            {[
              { slot: '10:00 – 10:20 AM', subject: 'Math · Linear Equations (20-min Video + Quiz)' },
              { slot: '10:25 – 10:40 AM', subject: 'Life Science · Nutrition (15-min ISL + TLM)' },
              { slot: '10:45 – 11:00 AM', subject: 'Odia · Prose & Grammar (Offline ePUB)' },
            ].map((row) => (
              <div key={row.slot} className="flex items-center justify-between rounded-xl border border-[#e7eeec] bg-[#f8fbfa] px-3 py-2">
                <span className="font-bold text-[#087ea4]">{row.slot}</span>
                <span className="text-[#315659]">{row.subject}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
          <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Teacher Training Manuals & SOPs (Odia & English)</h3>
          <p className="mt-1 text-xs text-[#6f8689]">
            Bilingual classroom administration guides, annual refresher schedules, and blended-learning SOPs.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href="/api/portal/sop/teacher?lang=or"
              download="SIOS-Teacher-SOP-Odia.pdf"
              className="rounded-xl border border-[#b9d9d2] bg-[#f8fbfa] px-3 py-2 text-xs font-bold text-[#087ea4] hover:bg-[#eef7f5]"
            >
              Odia Teacher SOP (PDF)
            </a>
            <a
              href="/api/portal/sop/teacher?lang=en"
              download="SIOS-Teacher-SOP-English.pdf"
              className="rounded-xl border border-[#b9d9d2] bg-[#f8fbfa] px-3 py-2 text-xs font-bold text-[#087ea4] hover:bg-[#eef7f5]"
            >
              English Teacher SOP (PDF)
            </a>
          </div>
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
