import { demoProfile, t } from '../../i18n/translations'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'

const PLANNER_ITEMS = [
  {
    subject: 'learning.science',
    title: "learning.earth",
    accuracy: 47,
    route: '/app/student/learning-board?chapter=earths-movement',
  },
  {
    subject: 'learning.orf',
    title: "learning.earthPassage",
    route: '/app/student/oral-reading-orf',
  },
  {
    subject: 'learning.math',
    title: 'learning.fractions',
    accuracy: 74,
    route: '/app/student/learning-board?chapter=fractions',
  },
]

const SUBJECT_CHAPTERS: Record<string, { label: string; route: string }[]> = {
  'learning.science': [
    { label: "learning.earth", route: '/app/student/learning-board?chapter=earths-movement' },
  ],
  'learning.math': [
    { label: 'learning.fractions', route: '/app/student/learning-board?chapter=fractions' },
  ],
  'learning.englishFln': [
    { label: 'learning.orf', route: '/app/student/oral-reading-orf' },
  ],
}

export function StudentDashboard() {
  const navigate = useNavigate()
  const notify = useAppStore((s) => s.notify)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [selectedSubject, setSelectedSubject] = useState('learning.science')
  const [selectedChapterIdx, setSelectedChapterIdx] = useState(0)

  const chapters = SUBJECT_CHAPTERS[selectedSubject] ?? SUBJECT_CHAPTERS['learning.science']
  const chosenChapter = chapters[selectedChapterIdx] ?? chapters[0]

  const language = useAppStore((state) => state.language)
  const copy = (key: string, values?: Record<string, string | number>) => t(language, `studentDash.${key}`, values)

  return (
    <div className="mx-auto max-w-[1160px] space-y-8 py-2">
      {/* Centered AI Orb + Greeting */}
      <section className="flex flex-col items-center text-center">
        <div className="relative mb-3 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-[#00bfa6] via-[#087ea4] to-[#6366f1] shadow-[0_12px_32px_rgba(8,126,164,0.28)]">
          <div className="absolute inset-1 rounded-full bg-gradient-to-tr from-white/25 to-transparent" />
          <Sparkles size={26} className="relative text-white" />
        </div>
        <p className="text-xs font-medium text-[#6f8689]">
          {t(language, 'demo.welcome', {
            name:
              useAppStore.getState().authUser?.displayName?.trim().split(/\s+/)[0] ||
              demoProfile(language, 'student').firstName,
          })}
        </p>
        <h1 className="mt-1 font-[Manrope] text-2xl font-extrabold tracking-tight text-[#123f4a] sm:text-3xl">
          {copy('exploreToday')}
        </h1>
      </section>

      {/* 4 Clean Interactive Feature Cards (SIOS Odisha Ocean/Teal Design) */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* 1. Assessment / Homework */}
        <div className="flex min-h-[265px] flex-col justify-between rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#f2faf7] px-2.5 py-1 text-[10px] font-bold text-[#087ea4] uppercase">
                {copy('assessmentHomework')}
              </span>
              <button
                type="button"
                onClick={() => navigate('/app/student/assessments')}
                aria-label={copy('openAssessments')}
                className="grid h-7 w-7 place-items-center rounded-lg border border-[#e5eeec] text-[#173f4a] hover:bg-[#f2faf7]"
              >
                <ArrowUpRight size={14} />
              </button>
            </div>
            <h2 className="mt-3 font-[Manrope] text-lg font-extrabold leading-snug text-[#153944]">
              {copy('pendingAssessments')}
            </h2>
            <p className="mt-1 text-xs text-[#6f8689]">
              {copy('assessmentSummary', { count: 3 })}
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => navigate('/app/student/learning-board?chapter=earths-movement')}
              className="flex w-full items-center justify-between rounded-xl border border-[#e5eeec] bg-[#f7fbfa] px-3.5 py-2.5 text-left transition hover:border-[#087ea4]"
            >
              <div>
                <div className="text-xs font-bold text-[#153944]">{copy('sampleAssessment', { topic: t(language, 'learning.earth') })}</div>
                <div className="text-[11px] text-[#758d90]">{copy('questionCount', { subject: t(language, 'learning.science'), count: 10 })}</div>
              </div>
              <ChevronRight size={15} className="text-[#087ea4]" />
            </button>
            <div className="text-[11px] font-medium text-[#6f8689]">
              {copy('attempted', { attempted: 2, total: 5 })}
            </div>
          </div>
        </div>

        {/* 2. Daily Planner */}
        <div className="flex min-h-[265px] flex-col justify-between rounded-2xl bg-[#102e3a] p-5 text-white shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold text-[#7be0d0] uppercase">
                {copy('dailyPlanner')}
              </span>
              <button
                type="button"
                onClick={() => notify(copy('plannerRefreshed'))}
                aria-label={copy('refreshPlanner')}
                className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white/80 hover:bg-white/20"
              >
                <RefreshCw size={13} />
              </button>
            </div>
            <h2 className="mt-3 font-[Manrope] text-lg font-extrabold">{copy('todayPlan')}</h2>
            <p className="mt-0.5 text-[11px] text-white/70">{copy('recommendations', { count: PLANNER_ITEMS.length })}</p>

            <div className="mt-3 space-y-2">
              {PLANNER_ITEMS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/8 px-3 py-2 text-left transition hover:bg-white/15"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-[10px] text-white/65">{t(language, item.subject)}</div>
                    <div className="truncate text-xs font-bold text-white">{t(language, item.title)}</div>
                    <div className="text-[10px] text-[#7be0d0]">{item.accuracy === undefined ? copy('readAloud') : copy('accuracy', { value: item.accuracy })}</div>
                  </div>
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#00bfa6] text-[#102e3a]">
                    <Play size={10} fill="currentColor" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/app/student/learning-board?chapter=earths-movement')}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/12 py-2 text-xs font-semibold text-white hover:bg-white/20"
          >
            <CalendarDays size={13} /> {copy('startRecommended')} <ArrowRight size={13} />
          </button>
        </div>

        {/* 3. Personalised Learning */}
        <div className="flex min-h-[265px] flex-col justify-between rounded-2xl border border-[#cce9df] bg-gradient-to-br from-[#f2faf7] to-[#e4f5f0] p-5 shadow-xs">
          <div>
            <span className="inline-block rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#087ea4] uppercase">
              {copy('personalised')}
            </span>
            <h2 className="mt-3 font-[Manrope] text-lg font-extrabold leading-snug text-[#153944]">
              {copy('whiteboard')}
            </h2>
            <p className="mt-1 text-xs text-[#4b6c6f]">
              {copy('chooseLesson')}
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-[#3f6467]">
              {copy('lastTopic', { subject: t(language, 'learning.science') })}
            </div>
            <button
              type="button"
              onClick={() => navigate('/app/student/learning-board?chapter=earths-movement')}
              className="flex w-full items-center justify-between rounded-xl border border-[#d6ece5] bg-white px-3.5 py-2.5 text-xs font-bold text-[#153944] transition hover:border-[#087ea4]"
            >
              <span>{t(language, 'learning.earth')}</span>
              <ChevronRight size={15} className="text-[#087ea4]" />
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex w-full items-center justify-between rounded-xl bg-[#087ea4] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#066b8c]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Plus size={14} /> {copy('newSession')}
              </span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* 4. Knowledge Map & ORF */}
        <div className="flex min-h-[265px] flex-col justify-between rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
          <div>
            <span className="inline-block rounded-full bg-[#eaf7f2] px-2.5 py-1 text-[10px] font-bold text-[#0f766e] uppercase">
              {copy('progressFluency')}
            </span>
            <h2 className="mt-3 font-[Manrope] text-lg font-extrabold leading-snug text-[#153944]">
              {copy('knowledgeMap')}
            </h2>
            <p className="mt-1 text-xs text-[#6f8689]">
              {copy('trackMastery')}
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigate('/app/student/subjects')}
              className="flex w-full items-center justify-between rounded-xl border border-[#e5eeec] bg-[#f7fbfa] px-3.5 py-2.5 text-xs font-semibold text-[#153944] hover:border-[#087ea4]"
            >
              <span>{copy('exploreMastery')}</span>
              <ChevronRight size={15} className="text-[#087ea4]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/app/student/oral-reading-orf')}
              className="flex w-full items-center justify-between rounded-xl border border-[#cce9df] bg-[#f2faf7] px-3.5 py-2.5 text-xs font-bold text-[#087ea4] hover:bg-[#e5f5ef]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Mic size={13} /> {t(language, 'learning.orf')}
              </span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* Explore More Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-center gap-2 text-[11px] font-bold tracking-wider text-[#6f8689] uppercase">
          <Sparkles size={13} className="text-[#087ea4]" /> {copy('more')}
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => navigate('/app/student/learning-board?chapter=earths-movement')}
            className="flex items-center justify-between rounded-2xl border border-[#e5eeec] bg-white p-4 text-left shadow-xs transition hover:border-[#b9e1d8]"
          >
            <div>
              <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
                {copy('interactive')}
              </div>
              <div className="mt-1 font-[Manrope] text-sm font-bold text-[#173f4a]">
                {copy('sunQuestion')}
              </div>
              <div className="mt-0.5 text-xs text-[#6f8689]">
                {copy('rotationSlider')}
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0 text-[#087ea4]" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/app/student/oral-reading-orf')}
            className="flex items-center justify-between rounded-2xl border border-[#e5eeec] bg-white p-4 text-left shadow-xs transition hover:border-[#b9e1d8]"
          >
            <div>
              <div className="text-[10px] font-bold tracking-wider text-[#c25e1a] uppercase">
                {copy('fluencyCheck')}
              </div>
              <div className="mt-1 font-[Manrope] text-sm font-bold text-[#173f4a]">
                {copy('checkWcpm')}
              </div>
              <div className="mt-0.5 text-xs text-[#6f8689]">
                {copy('readFeedback')}
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0 text-[#087ea4]" />
          </button>
        </div>
      </section>

      {/* New Chat / Session Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#102e3a]/40 p-4 backdrop-blur-xs"
          onMouseDown={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-[Manrope] text-base font-extrabold text-[#173f4a]">
                {copy('startNew')}
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-lg p-1 text-[#758d90] hover:bg-[#f2faf7]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#5d787b]">{copy('selectSubject')}</label>
                <select
                  value={selectedSubject}
                  onChange={(e) => {
                    setSelectedSubject(e.target.value)
                    setSelectedChapterIdx(0)
                  }}
                  className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs font-bold text-[#173f4a]"
                >
                  {Object.keys(SUBJECT_CHAPTERS).map((subj) => (
                    <option key={subj} value={subj}>
                      {t(language, subj)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#5d787b]">{copy('selectChapter')}</label>
                <select
                  value={selectedChapterIdx}
                  onChange={(e) => setSelectedChapterIdx(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs font-bold text-[#173f4a]"
                >
                  {chapters.map((ch, idx) => (
                    <option key={ch.label} value={idx}>
                      {t(language, ch.label)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPickerOpen(false)
                  navigate(chosenChapter.route)
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#087ea4] py-2.5 text-xs font-bold text-white hover:bg-[#066b8c]"
              >
                Start Session <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
