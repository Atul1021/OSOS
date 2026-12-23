import { useUiCopy } from '../../i18n/useUiCopy'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Award, Bell, CheckCircle2, Clock, Download, Headphones, HelpCircle, Lightbulb, Megaphone, MessageSquare, Mic, Play, ShieldCheck, Sparkles } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { SiosMediaPlayer } from '../../components/student/SiosMediaPlayer'
import { portalFetch } from '../../services/portalClient'

export function StudentMyLearningPage() {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const [selectedSubject, setSelectedSubject] = useState('Science')

  const subjects = [
    {
      name: 'Science',
      grade: 'Grade 5 · CBSE / State Board · English Medium',
      chapters: [
        { id: 'earths-movement', title: "Earth's movement", desc: 'Rotation, revolution, day & night, and moon phases.', done: 1, total: 5, progress: 27 },
        { id: 'earths-movement', title: 'States of matter', desc: 'Solids, liquids, gases, and thermal changes.', done: 3, total: 4, progress: 75 },
      ],
    },
    {
      name: 'Mathematics',
      grade: 'Grade 5 · CBSE / State Board · English Medium',
      chapters: [
        { id: 'fractions', title: 'Fractions & Decimals', desc: 'Equivalent fractions, comparing, and number lines.', done: 2, total: 4, progress: 74 },
      ],
    },
    {
      name: 'English (Language & ORF)',
      grade: 'Grade 5 · Foundational Literacy',
      chapters: [
        { id: 'orf', title: 'Reading Practice & Oral Fluency (ORF)', desc: 'Read-aloud passages with verbatim ASR WCPM feedback.', done: 2, total: 3, progress: 68, isOrf: true },
      ],
    },
  ]

  const current = subjects.find((s) => s.name === selectedSubject) ?? subjects[0]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.my-learning-curriculum')}</span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{ui('ui.select-subject-chapter')}</h1>
          <p className="text-xs text-[#6f8689]">{displayCopy(current.grade)}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {subjects.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => setSelectedSubject(s.name)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                selectedSubject === s.name
                  ? 'bg-[#087ea4] text-white'
                  : 'border border-[#dce8e5] bg-[#f8fbfa] text-[#45676a] hover:bg-[#eef7f5]'
              }`}
            >
              {displayCopy(s.name)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {current.chapters.map((ch) => (
          <div key={ch.title} className="flex flex-col justify-between rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#eaf7f2] px-2.5 py-0.5 text-[10px] font-bold text-[#087ea4]">
                  {displayCopy(ch.done)}/{displayCopy(ch.total)} {' '}{ui('ui.topics-completed')}
                </span>
                <span className="text-xs font-extrabold text-[#087ea4]">{displayCopy(ch.progress)}%</span>
              </div>
              <h3 className="mt-2 font-[Manrope] text-base font-extrabold text-[#173f4a]">{displayCopy(ch.title)}</h3>
              <p className="mt-1 text-xs text-[#6f8689]">{displayCopy(ch.desc)}</p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#edf3f1]">
                <div className="h-full rounded-full bg-[#00bfa6]" style={{ width: `${ch.progress}%` }} />
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                navigate(
                  'isOrf' in ch && ch.isOrf
                    ? '/app/student/oral-reading-orf'
                    : `/app/student/learning-board?chapter=${ch.id}`,
                )
              }
              className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white hover:bg-[#066b8c]"
            >
              {'isOrf' in ch && ch.isOrf ? <Mic size={13} /> : <Play size={13} />}
              {ch.progress > 0 ? ui('ui.resume-learning') : ui('ui.start-learning')}
            </button>
          </div>
        ))}
      </div>

      <SiosGrade10Library />
    </div>
  )
}

interface SiosSubjectPack {
  id: string
  subject: string
  lessonCount: number
  languages: string[]
  sampleTitle: string
  learningOutcome: string
  durationMins: number
  formats: string[]
  hasIslInterpreter: boolean
  hasCaptions: boolean
}

function SiosGrade10Library() {
  const [items, setItems] = useState<SiosSubjectPack[]>([])
  const [totalLessons, setTotalLessons] = useState(300)
  const [search, setSearch] = useState('')
  const [langFilter, setLangFilter] = useState('')
  const [activePack, setActivePack] = useState<SiosSubjectPack | null>(null)

  useEffect(() => {
    const params = new URLSearchParams()
    if (search.trim()) params.set('subject', search.trim())
    if (langFilter) params.set('language', langFilter)
    void portalFetch<{ totalLessons: number; items: SiosSubjectPack[] }>(`/curriculum?${params.toString()}`)
      .then((res) => {
        setItems(res.items)
        setTotalLessons(res.totalLessons)
      })
      .catch(() => {})
  }, [search, langFilter])

  return (
    <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            SIOS Odisha Grade 10 Repository · {totalLessons} Lessons
          </span>
          <h2 className="font-[Manrope] text-base font-extrabold text-[#173f4a]">
            12-Subject E-Content Library (5–20 min Chunks, ISL & Offline Ready)
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subject..."
            className="rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-1.5 text-xs text-[#173f4a]"
          />
          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-1.5 text-xs font-semibold text-[#173f4a]"
          >
            <option value="">All Languages</option>
            <option value="or">Odia (or)</option>
            <option value="en">English (en)</option>
            <option value="hi">Hindi (hi)</option>
            <option value="sa">Sanskrit (sa)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {items.map((s) => (
          <div key={s.id} className="flex flex-col justify-between rounded-xl border border-[#e3eeeb] bg-[#f8fbfa] p-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">{s.subject}</span>
                <span className="rounded-full bg-[#eaf7f2] px-2 py-0.5 text-[10px] font-bold text-[#087ea4]">
                  {s.lessonCount} lessons
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-[#31565a]">{s.sampleTitle}</p>
              <p className="mt-1 text-[11px] text-[#6f8689]">{s.learningOutcome}</p>
              <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold text-[#45676a]">
                <span className="rounded bg-white px-1.5 py-0.5 border border-[#dce8e5]">{s.durationMins} min</span>
                {s.hasIslInterpreter && <span className="rounded bg-white px-1.5 py-0.5 border border-[#dce8e5]">ISL + Captions</span>}
                {s.formats.slice(0, 2).map((f) => (
                  <span key={f} className="rounded bg-white px-1.5 py-0.5 border border-[#dce8e5]">{f}</span>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActivePack(s)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#087ea4] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#06698a]"
              >
                <Play size={12} /> Open Player
              </button>
              <a
                href={`/api/portal/lessons/${s.id}/media?format=offline`}
                download
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9d9d2] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#087ea4] hover:bg-[#eef7f5]"
              >
                <Download size={12} /> Offline Pack
              </a>
            </div>
          </div>
        ))}
      </div>
      {activePack && <SiosMediaPlayer pack={activePack} onClose={() => setActivePack(null)} />}
    </div>
  )
}

export function StudentAssessmentsPage() {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'Pending' | 'In Progress' | 'Completed'>('Pending')

  const items = {
    Pending: [
      { title: 'Science - Solar System', meta: 'Science · 5 Qs · Due 30 Oct', route: '/app/student/learning-board?chapter=earths-movement' },
      { title: "Oral Reading Fluency: Earth's Movement", meta: 'FLN Reading · Read-Aloud', route: '/app/student/oral-reading-orf' },
    ],
    'In Progress': [
      { title: "MST of Earth's movement", meta: 'Science · 0/10 answered', route: '/app/student/learning-board?chapter=earths-movement' },
    ],
    Completed: [
      { title: 'Equivalent Fractions Check', meta: 'Mathematics · Score: 8/10 (80%)', route: '/app/student/learning-board?chapter=fractions' },
    ],
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.student-assessments')}</span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{ui('ui.assessments-results')}</h1>
        </div>
        <div className="flex gap-1 rounded-xl border border-[#e5eeec] bg-[#f8fbfa] p-1">
          {(['Pending', 'In Progress', 'Completed'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                tab === t ? 'bg-[#087ea4] text-white' : 'text-[#5b7477]'
              }`}
            >
              {displayCopy(t)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {items[tab].map((a) => (
          <div key={a.title} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
            <div>
              <h3 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">{displayCopy(a.title)}</h3>
              <p className="text-xs text-[#6f8689]">{displayCopy(a.meta)}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate(a.route)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#087ea4] px-3.5 py-2 text-xs font-bold text-white"
            >
              {tab === 'Completed' ? ui('ui.view-results') : tab === 'In Progress' ? ui('ui.resume-assessment') : ui('ui.start-assessment')}
              <ArrowRight size={13} />
            </button>
          </div>
        ))}
      </div>

      <SiosAutoGradedPractice />
    </div>
  )
}

export function StudentHomeworkPage() {
  const { ui, displayCopy } = useUiCopy()
  const notify = useAppStore((s) => s.notify)
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({})

  const list = [
    { id: 'hw-1', title: "Draw & label Earth's Day/Night diagram", subject: 'Science', due: 'Tomorrow', status: 'Assigned' },
    { id: 'hw-2', title: 'Read aloud 1-minute FLN passage', subject: 'English', due: 'Fri, Dec 4', status: 'Assigned' },
    { id: 'hw-3', title: 'Fractions worksheet (5 problems)', subject: 'Mathematics', due: 'Completed', status: 'Evaluated · 9/10' },
  ]

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.student-homework')}</span>
        <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{ui('ui.assigned-homework')}</h1>
      </div>

      <div className="space-y-2.5">
        {list.map((hw) => {
          const isDone = submitted[hw.id] || hw.status.startsWith('Evaluated')
          return (
            <div key={hw.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
              <div>
                <div className="text-[10px] font-bold text-[#087ea4] uppercase">{displayCopy(hw.subject)}</div>
                <h3 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">{displayCopy(hw.title)}</h3>
                <p className="text-xs text-[#6f8689]">
                  <Clock size={11} className="mr-1 inline" />
                  {displayCopy(hw.due)} · {submitted[hw.id] ? ui('ui.submitted') : displayCopy(hw.status)}
                </p>
              </div>
              {isDone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf7ef] px-3 py-1 text-xs font-bold text-[#1f8a65]">
                  <CheckCircle2 size={13} /> {submitted[hw.id] ? ui('ui.submitted') : displayCopy(hw.status)}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted((prev) => ({ ...prev, [hw.id]: true }))
                    notify(ui('ui.submitted-value1', { value1: displayCopy(hw.title) }))
                  }}
                  className="rounded-xl bg-[#087ea4] px-3.5 py-2 text-xs font-bold text-white"
                >
                  {ui('ui.mark-submit')}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function StudentMyProgressPage() {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'Overview' | 'Subjects' | 'Knowledge Map' | 'Reading' | 'Improvement Areas' | 'Achievements'>('Overview')

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.my-progress-evidence-based')}</span>
        <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{ui('ui.learning-progress-milestones')}</h1>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(['Overview', 'Subjects', 'Knowledge Map', 'Reading', 'Improvement Areas', 'Achievements'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                tab === t ? 'bg-[#087ea4] text-white' : 'border border-[#e5eeec] bg-[#f8fbfa] text-[#5b7477]'
              }`}
            >
              {displayCopy(t)}
            </button>
          ))}
        </div>
      </div>

      {tab === 'Overview' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-4">
            <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.verified-mastery')}</div>
            <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#087ea4]">74%</div>
            <p className="mt-1 text-xs text-[#6f8689]">{ui('ui.based-on-completed-quizzes-assessments')}</p>
          </div>
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-4">
            <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.oral-reading-wcpm')}</div>
            <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#1f8a65]">{ui('ui.64-wcpm')}</div>
            <p className="mt-1 text-xs text-[#6f8689]">{ui('ui.developing-fluent-benchmark')}</p>
          </div>
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-4">
            <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.completed-topics')}</div>
            <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#173f4a]">7 / 12</div>
            <p className="mt-1 text-xs text-[#6f8689]">{ui('ui.across-science-maths-english')}</p>
          </div>
        </div>
      )}

      {tab === 'Subjects' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            { name: 'Mathematics', score: '84%', chapter: 'Fractions & Decimals' },
            { name: 'Science', score: '67%', chapter: "Earth's movement" },
            { name: 'English FLN', score: '88%', chapter: 'Oral Reading Fluency' },
          ].map((s) => (
            <div key={s.name} className="rounded-2xl border border-[#e5eeec] bg-white p-4">
              <div className="text-xs font-bold text-[#087ea4]">{displayCopy(s.name)}</div>
              <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#173f4a]">{displayCopy(s.score)}</div>
              <div className="text-xs text-[#6f8689]">{ui('ui.active-2')}{' '} {displayCopy(s.chapter)}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'Knowledge Map' && (
        <div className="rounded-2xl border border-[#e5eeec] bg-white p-5">
          <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">{ui('ui.competency-map')}</h3>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[
              { c: 'Sun, Earth & Moon', s: 'Mastered' },
              { c: "Earth's Axis & Rotation", s: 'In Progress' },
              { c: 'Equivalent Fractions', s: 'Mastered' },
            ].map((item) => (
              <div key={item.c} className="rounded-xl border border-[#dcebe6] bg-[#f7fbfa] p-3">
                <div className="text-xs font-bold text-[#173f4a]">{displayCopy(item.c)}</div>
                <div className="mt-1 text-[11px] font-semibold text-[#087ea4]">{displayCopy(item.s)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'Reading' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-5">
          <div>
            <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">{ui('ui.oral-reading-fluency-orf-2')}</h3>
            <p className="text-xs text-[#6f8689]">{ui('ui.latest-score-64-wcpm-89-word-accuracy-developing-band')}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/app/student/oral-reading-orf')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#087ea4] px-3.5 py-2 text-xs font-bold text-white"
          >
            <Mic size={13} /> {' '}{ui('ui.practice-read-aloud')}
          </button>
        </div>
      )}

      {tab === 'Improvement Areas' && (
        <div className="rounded-2xl border border-[#e5eeec] bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#c25e1a]">
            <Sparkles size={14} /> {' '}{ui('ui.recommended-focus-areas')}
          </div>
          <ul className="mt-2 space-y-2 text-xs text-[#436467]">
            <li>• <b>{ui('ui.earths-axis-rotation')}</b> {' '}{ui('ui.review-day-night-simulation-before-attempting-mst-quiz')}</li>
            <li>• <b>{ui('ui.verb-endings-in-oral-reading')}</b> {' '}{ui('ui.practice-plurals-and-past-tense-suffixes-in-fln-passages')}</li>
          </ul>
        </div>
      )}

      {tab === 'Achievements' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { title: '7-Day Learning Streak', desc: 'Consistent daily practice across Science & Maths' },
            { title: 'Fraction Explorer', desc: 'Scored 80%+ on Equivalent Fractions assessment' },
          ].map((b) => (
            <div key={b.title} className="flex items-center gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eaf7f2] text-[#087ea4]">
                <Award size={18} />
              </span>
              <div>
                <div className="text-xs font-bold text-[#173f4a]">{displayCopy(b.title)}</div>
                <div className="text-[11px] text-[#6f8689]">{displayCopy(b.desc)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface AssignmentItem {
  id: string
  subject: string
  title: string
  bloomLevel: string
  hints: string[]
  questions: { id: string; prompt: string; options: string[] }[]
}

function SiosAutoGradedPractice() {
  const [assignment, setAssignment] = useState<AssignmentItem | null>(null)
  const [hintStep, setHintStep] = useState(0)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<{ scorePct: number; feedback: { id: string; correct: boolean; explanation: string }[] } | null>(null)

  useEffect(() => {
    void portalFetch<{ items: AssignmentItem[] }>('/assignments')
      .then((res) => setAssignment(res.items[0] ?? null))
      .catch(() => {})
  }, [])

  if (!assignment) return null

  const submit = async () => {
    const arr = assignment.questions.map((_, i) => answers[i] ?? 0)
    const res = await portalFetch<{ scorePct: number; feedback: { id: string; correct: boolean; explanation: string }[] }>(
      `/assignments/${assignment.id}/submit`,
      { method: 'POST', body: JSON.stringify({ answers: arr }) },
    )
    setResult(res)
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            Automated Grading & Scaffolding · {assignment.bloomLevel}
          </span>
          <h3 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">{assignment.title}</h3>
        </div>
        <button
          type="button"
          onClick={() => setHintStep((h) => Math.min(assignment.hints.length, h + 1))}
          className="inline-flex items-center gap-1 rounded-lg border border-[#dce8e5] bg-[#f8fbfa] px-2.5 py-1 text-[11px] font-bold text-[#087ea4]"
        >
          <Lightbulb size={12} /> Show Hint ({hintStep}/{assignment.hints.length})
        </button>
      </div>

      {hintStep > 0 && (
        <div className="rounded-xl border border-[#d6ede7] bg-[#f2faf8] p-3 text-xs text-[#1d5b5e]">
          {assignment.hints.slice(0, hintStep).map((h, i) => (
            <div key={i}>Hint {i + 1}: {h}</div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {assignment.questions.map((q, qi) => (
          <div key={q.id} className="rounded-xl border border-[#e7eeec] p-3">
            <div className="text-xs font-bold text-[#173f4a]">{q.prompt}</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {q.options.map((opt, oi) => (
                <label key={opt} className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce8e5] px-2.5 py-1 text-xs">
                  <input
                    type="radio"
                    name={`asg-${q.id}`}
                    checked={answers[qi] === oi}
                    onChange={() => setAnswers({ ...answers, [qi]: oi })}
                  />
                  {opt}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => void submit()}
        className="rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white hover:bg-[#066b8c]"
      >
        Submit for Auto-Grading
      </button>

      {result && (
        <div className="rounded-xl border border-[#cde8e1] bg-[#f4fbf8] p-3 text-xs">
          <div className="font-bold text-[#0f7b55]">Auto-Graded Score: {result.scorePct}%</div>
          <ul className="mt-1 space-y-1 text-[#31565a]">
            {result.feedback.map((f) => (
              <li key={f.id}>{f.correct ? '✓' : '✗'} {f.explanation}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function StudentCommunicationPage() {
  const notify = useAppStore((s) => s.notify)
  const [tab, setTab] = useState<'enrolment' | 'announcements' | 'forums' | 'helpdesk' | 'wellbeing'>('enrolment')
  const [announcements, setAnnouncements] = useState<{ id: string; title: string; audience: string; date: string; body: string }[]>([])
  const [forums, setForums] = useState<{ id: string; title: string; author: string; subject: string; replies: { author: string; text: string }[] }[]>([])
  const [faqs, setFaqs] = useState<{ id: string; category: string; q: string; a: string }[]>([])
  const [replyText, setReplyText] = useState<Record<string, string>>({})
  const [docType, setDocType] = useState('APAAR')
  const [docRef, setDocRef] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [ticketTitle, setTicketTitle] = useState('')
  const [dailyLimitMins, setDailyLimitMins] = useState(90)
  const [dpdpAccepted, setDpdpAccepted] = useState(true)

  useEffect(() => {
    void portalFetch<{ announcements: typeof announcements; forums: typeof forums }>('/communication')
      .then((res) => {
        setAnnouncements(res.announcements)
        setForums(res.forums)
      })
      .catch(() => {})
    void portalFetch<{ faqs: typeof faqs }>('/helpdesk')
      .then((res) => setFaqs(res.faqs))
      .catch(() => {})
  }, [])

  const submitEnrolment = async () => {
    if (!docRef.trim() && !docFile) return
    const formData = new FormData()
    formData.append('applicantName', 'SIOS Learner')
    formData.append('role', 'LEARNER')
    formData.append('centreName', 'SIOS Study Centre Khordha-01')
    formData.append('district', 'Khordha')
    formData.append('documentType', docType)
    if (docRef.trim()) formData.append('documentRef', docRef.trim())
    if (docFile) formData.append('document', docFile)

    const res = await fetch('/api/portal/enrolments', {
      method: 'POST',
      credentials: 'include',
      body: formData,
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      notify(data?.error ?? 'Enrolment upload failed')
      return
    }
    setDocRef('')
    setDocFile(null)
    notify('SIOS Enrolment & document uploaded for Centre USID verification')
  }

  const submitTicket = async () => {
    if (ticketTitle.trim().length < 5) return
    await portalFetch('/helpdesk/tickets', {
      method: 'POST',
      body: JSON.stringify({ title: ticketTitle.trim(), category: 'Software', channel: 'Web' }),
    })
    setTicketTitle('')
    notify('Support ticket logged with SIOS Centralised Helpdesk')
  }

  const postReply = async (threadId: string) => {
    const text = (replyText[threadId] ?? '').trim()
    if (!text) return
    const res = await portalFetch<{ thread: (typeof forums)[number] }>(`/forums/${threadId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ author: 'Student Learner', text }),
    })
    setForums((prev) => prev.map((t) => (t.id === threadId ? res.thread : t)))
    setReplyText((prev) => ({ ...prev, [threadId]: '' }))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">SIOS Learner Services</span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">
            Enrolment, Communication, Helpdesk & Wellbeing
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['enrolment', 'USID & Enrolment', ShieldCheck],
              ['announcements', 'Announcements', Megaphone],
              ['forums', 'Discussion Forums', MessageSquare],
              ['helpdesk', 'Helpdesk & FAQ', Headphones],
              ['wellbeing', 'Wellbeing & DPDP', Bell],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                tab === id ? 'bg-[#087ea4] text-white' : 'border border-[#dce8e5] bg-[#f8fbfa] text-[#45676a]'
              }`}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'enrolment' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Your SIOS Learner ID</h2>
            <div className="rounded-xl border border-[#d6ede7] bg-[#f2faf8] p-4 text-xs space-y-1">
              <div><b>USID:</b> OD-SIOS-2026-00104 (Verified)</div>
              <div><b>BSE Roll No.:</b> BSE-26-10482</div>
              <div><b>Study Centre:</b> SIOS Study Centre Khordha-01</div>
            </div>
          </div>
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Submit / Update Enrolment Document</h2>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs font-semibold text-[#173f4a]"
            >
              <option value="AADHAAR">Aadhaar Card</option>
              <option value="PAN">PAN Card</option>
              <option value="VOTER_ID">Voter ID</option>
              <option value="DRIVING_LICENSE">Driving License</option>
              <option value="CLASS_4_TC">Last School TC (Class 4 Pass)</option>
              <option value="MLC_UNDERTAKING">Local MLC Undertaking</option>
              <option value="PARENT_REQUEST">Parent Request + Parent Govt ID</option>
              <option value="UDISE">UDISE ID</option>
              <option value="APAAR">APAAR ID</option>
              <option value="STATE_REGISTRY">State Student Registry</option>
            </select>
            <input
              value={docRef}
              onChange={(e) => setDocRef(e.target.value)}
              placeholder="Enter Document / ID Reference No."
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs text-[#173f4a]"
            />
            <label className="block text-[11px] font-semibold text-[#45676a]">
              Upload Document Scan (PDF, PNG, JPG — max 5MB)
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full rounded-xl border border-dashed border-[#b9d6d0] bg-[#f8fbfa] px-3 py-2 text-xs text-[#173f4a]"
              />
            </label>
            <button
              type="button"
              onClick={() => void submitEnrolment()}
              className="rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white"
            >
              Submit for USID Verification
            </button>
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
              <div className="text-xs font-bold text-[#173f4a]">{a.title}</div>
              <div className="text-[11px] text-[#6f8689]">{a.date} · {a.audience}</div>
              <p className="mt-1 text-xs text-[#436467]">{a.body}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'forums' && (
        <div className="space-y-3">
          {forums.map((t) => (
            <div key={t.id} className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#173f4a]">{t.title}</span>
                <span className="rounded-full bg-[#eaf7f2] px-2 py-0.5 text-[10px] font-bold text-[#087ea4]">{t.subject}</span>
              </div>
              <div className="text-[11px] text-[#6f8689]">Posted by {t.author}</div>
              <div className="space-y-1.5 border-l-2 border-[#d6ede7] pl-3">
                {t.replies.map((r, i) => (
                  <div key={i} className="text-xs text-[#31565a]">
                    <b>{r.author}:</b> {r.text}
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  value={replyText[t.id] ?? ''}
                  onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                  placeholder="Write a reply..."
                  className="grow rounded-lg border border-[#dce8e5] bg-[#f8fbfa] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void postReply(t.id)}
                  className="rounded-lg bg-[#087ea4] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'helpdesk' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Raise Helpdesk Ticket</h2>
            <input
              value={ticketTitle}
              onChange={(e) => setTicketTitle(e.target.value)}
              placeholder="Describe your software, login, or content issue..."
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => void submitTicket()}
              className="rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white"
            >
              Submit Ticket
            </button>
          </div>
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#173f4a]">
              <HelpCircle size={14} className="text-[#087ea4]" /> FAQ Knowledge Base
            </div>
            {faqs.map((f) => (
              <div key={f.id} className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
                <div className="text-xs font-bold text-[#173f4a]">{f.q}</div>
                <div className="mt-1 text-[11px] text-[#5c787b]">{f.a}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'wellbeing' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Learner Wellbeing · Digital Time Limit</h2>
            <p className="text-xs text-[#6f8689]">Today's usage: <b>45 mins</b> / {dailyLimitMins} mins daily limit</p>
            <input
              type="range"
              min={30}
              max={180}
              step={15}
              value={dailyLimitMins}
              onChange={(e) => setDailyLimitMins(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">DPDP Act 2023 Data Consent</h2>
            <label className="flex items-start gap-2 text-xs text-[#31565a]">
              <input
                type="checkbox"
                checked={dpdpAccepted}
                onChange={(e) => {
                  setDpdpAccepted(e.target.checked)
                  if (e.target.checked) {
                    void portalFetch('/dpdp/consent', { method: 'POST', body: JSON.stringify({ accepted: true, role: 'student' }) })
                    notify('DPDP Act 2023 consent recorded')
                  }
                }}
              />
              I consent to SIOS Odisha processing my academic & attendance records in compliance with DPDP Act 2023.
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
