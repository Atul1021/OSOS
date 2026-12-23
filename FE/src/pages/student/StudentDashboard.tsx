import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronRight,
  FileText,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import {
  fetchStudentAssignmentsApi,
  fetchStudentProgressApi,
  fetchStudentQuizzesApi,
  fetchStudentWorkspaceApi,
  type StudentHomeworkItem,
  type StudentProgressResponse,
  type StudentQuizSummary,
  type StudentWorkspaceProfile,
  type StudentWorkspaceSubject,
} from '../../services/studentClient'
import { useAppStore } from '../../store/useAppStore'

export function StudentDashboard() {
  const navigate = useNavigate()
  const notify = useAppStore((s) => s.notify)

  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<StudentWorkspaceProfile | null>(null)
  const [subjects, setSubjects] = useState<StudentWorkspaceSubject[]>([])
  const [pendingQuizzes, setPendingQuizzes] = useState<StudentQuizSummary[]>([])
  const [pendingHomework, setPendingHomework] = useState<StudentHomeworkItem[]>([])
  const [progress, setProgress] = useState<StudentProgressResponse | null>(null)

  const [pickerOpen, setPickerOpen] = useState(false)
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [selectedChapterId, setSelectedChapterId] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const [wsRes, qzRes, hwRes, progRes] = await Promise.all([
        fetchStudentWorkspaceApi(),
        fetchStudentQuizzesApi({ status: 'PENDING', pageSize: 3 }),
        fetchStudentAssignmentsApi({ status: 'PENDING', pageSize: 3 }),
        fetchStudentProgressApi(),
      ])
      setProfile(wsRes.profile)
      setSubjects(wsRes.subjects)
      setPendingQuizzes(qzRes.items)
      setPendingHomework(hwRes.items)
      setProgress(progRes)
      if (wsRes.subjects.length > 0 && !selectedSubjectId) {
        setSelectedSubjectId(wsRes.subjects[0].id)
        setSelectedChapterId(wsRes.subjects[0].chapters[0]?.id ?? '')
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load student workspace')
    } finally {
      setLoading(false)
    }
  }, [notify, selectedSubjectId])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0]
  const totalMaterials = subjects.reduce((acc, s) => acc + s.materials.length, 0)
  const latestMaterials = subjects.flatMap((s) => s.materials.map((m) => ({ ...m, subjectName: s.name }))).slice(0, 3)

  return (
    <div className="mx-auto max-w-[1160px] space-y-6 py-2">
      {/* Centered AI Orb + Real Student Profile Greeting */}
      <section className="flex flex-col items-center text-center">
        <div className="relative mb-3 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-[#00bfa6] via-[#087ea4] to-[#6366f1] shadow-[0_12px_32px_rgba(8,126,164,0.28)]">
          <div className="absolute inset-1 rounded-full bg-gradient-to-tr from-white/25 to-transparent" />
          <Sparkles size={26} className="relative text-white" />
        </div>
        <p className="text-xs font-medium text-[#6f8689]">
          Welcome, {profile?.fullName || useAppStore.getState().authUser?.displayName || 'Student'}
          {profile?.studentCode ? ` · ${profile.studentCode}` : ''}
        </p>
        <h1 className="mt-1 font-[Manrope] text-2xl font-extrabold tracking-tight text-[#123f4a] sm:text-3xl">
          What would you like to learn today?
        </h1>
        {(profile?.gradeName || profile?.schoolName) && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-[#45676a]">
            {profile.gradeName && (
              <span className="rounded-full border border-[#d6ece5] bg-[#f2faf7] px-3 py-0.5 text-[#0B7A75]">
                {profile.gradeName}
              </span>
            )}
            {profile.schoolName && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-0.5 text-slate-700">
                <Building2 size={12} className="text-[#087ea4]" />
                {profile.schoolName}
              </span>
            )}
          </div>
        )}
      </section>

      {/* 4 Clean Live Feature Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* 1. Pending Quizzes & Homework */}
        <div className="flex min-h-[265px] flex-col justify-between rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#f2faf7] px-2.5 py-1 text-[10px] font-bold text-[#087ea4] uppercase">
                Quizzes &amp; Homework
              </span>
              <button
                type="button"
                onClick={() => navigate('/app/student/assessments')}
                aria-label="Open Quizzes"
                className="grid h-7 w-7 place-items-center rounded-lg border border-[#e5eeec] text-[#173f4a] hover:bg-[#f2faf7]"
              >
                <ArrowUpRight size={14} />
              </button>
            </div>
            <h2 className="mt-3 font-[Manrope] text-lg font-extrabold leading-snug text-[#153944]">
              {loading ? 'Loading…' : `${pendingQuizzes.length} Quizzes · ${pendingHomework.length} Homework`}
            </h2>
            <p className="mt-1 text-xs text-[#6f8689]">
              Pending tasks assigned for your enrolled subjects.
            </p>
          </div>

          <div className="space-y-2">
            {pendingQuizzes[0] ? (
              <button
                type="button"
                onClick={() => navigate('/app/student/assessments')}
                className="flex w-full items-center justify-between rounded-xl border border-[#e5eeec] bg-[#f7fbfa] px-3.5 py-2.5 text-left transition hover:border-[#087ea4]"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-xs font-bold text-[#153944]">{pendingQuizzes[0].title}</div>
                  <div className="text-[11px] text-[#758d90]">
                    {pendingQuizzes[0].subject.name} · {pendingQuizzes[0].questionsCount} Qs
                  </div>
                </div>
                <ChevronRight size={15} className="shrink-0 text-[#087ea4]" />
              </button>
            ) : pendingHomework[0] ? (
              <button
                type="button"
                onClick={() => navigate('/app/student/homework')}
                className="flex w-full items-center justify-between rounded-xl border border-[#e5eeec] bg-[#f7fbfa] px-3.5 py-2.5 text-left transition hover:border-[#087ea4]"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-xs font-bold text-[#153944]">{pendingHomework[0].title}</div>
                  <div className="text-[11px] text-[#758d90]">{pendingHomework[0].subject.name} · Homework</div>
                </div>
                <ChevronRight size={15} className="shrink-0 text-[#087ea4]" />
              </button>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5 text-[11px] text-slate-500">
                All caught up! No pending quizzes or homework.
              </div>
            )}
            <div className="text-[11px] font-medium text-[#6f8689]">
              Completed {progress?.summary.completedQuizzes ?? 0}/{progress?.summary.totalQuizzes ?? 0} quizzes
            </div>
          </div>
        </div>

        {/* 2. Enrolled Subjects & Chapters */}
        <div className="flex min-h-[265px] flex-col justify-between rounded-2xl bg-[#102e3a] p-5 text-white shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold text-[#7be0d0] uppercase">
                Enrolled Subjects
              </span>
              <button
                type="button"
                onClick={() => {
                  void loadDashboard()
                  notify('Workspace refreshed')
                }}
                aria-label="Refresh workspace"
                className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white/80 hover:bg-white/20"
              >
                <RefreshCw size={13} />
              </button>
            </div>
            <h2 className="mt-3 font-[Manrope] text-lg font-extrabold">
              {subjects.length} {subjects.length === 1 ? 'Subject' : 'Subjects'}
            </h2>
            <p className="mt-0.5 text-[11px] text-white/70">{totalMaterials} study materials available</p>

            <div className="mt-3 space-y-2">
              {subjects.slice(0, 3).map((subj) => (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => navigate(`/app/student/my-learning?subjectId=${subj.id}`)}
                  className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/8 px-3 py-2 text-left transition hover:bg-white/15"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-bold text-white">{subj.name}</div>
                    <div className="text-[10px] text-[#7be0d0]">
                      {subj.chapters.length} Ch · {subj.materials.length} Materials
                    </div>
                  </div>
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#00bfa6] text-[#102e3a]">
                    <Play size={10} fill="currentColor" />
                  </span>
                </button>
              ))}
              {!loading && subjects.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-white/70">
                  No subjects mapped to your profile yet.
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/app/student/my-learning')}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/12 py-2 text-xs font-semibold text-white hover:bg-white/20"
          >
            <CalendarDays size={13} /> Open My Learning <ArrowRight size={13} />
          </button>
        </div>

        {/* 3. Content Library & AI Tutor */}
        <div className="flex min-h-[265px] flex-col justify-between rounded-2xl border border-[#cce9df] bg-gradient-to-br from-[#f2faf7] to-[#e4f5f0] p-5 shadow-xs">
          <div>
            <span className="inline-block rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#087ea4] uppercase">
              Study Materials &amp; Tutor
            </span>
            <h2 className="mt-3 font-[Manrope] text-lg font-extrabold leading-snug text-[#153944]">
              Latest Resources
            </h2>
            <p className="mt-1 text-xs text-[#4b6c6f]">
              PDFs, videos, audio, and interactive AI tutoring for your syllabus.
            </p>
          </div>

          <div className="space-y-2">
            {latestMaterials[0] ? (
              <button
                type="button"
                onClick={() => navigate(`/app/student/my-learning?subjectId=${latestMaterials[0].subjectId}`)}
                className="flex w-full items-center justify-between rounded-xl border border-[#d6ece5] bg-white px-3.5 py-2.5 text-left text-xs font-bold text-[#153944] transition hover:border-[#087ea4]"
              >
                <span className="flex min-w-0 items-center gap-2 pr-2">
                  <FileText size={14} className="shrink-0 text-[#087ea4]" />
                  <span className="truncate">{latestMaterials[0].title}</span>
                </span>
                <ChevronRight size={15} className="shrink-0 text-[#087ea4]" />
              </button>
            ) : (
              <div className="rounded-xl border border-[#d6ece5] bg-white/80 px-3 py-2 text-[11px] text-[#5c7376]">
                No study materials uploaded for your subjects yet.
              </div>
            )}
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex w-full items-center justify-between rounded-xl bg-[#087ea4] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#066b8c]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Plus size={14} /> Start AI Tutor Session
              </span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* 4. Progress & ORF */}
        <div className="flex min-h-[265px] flex-col justify-between rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs">
          <div>
            <span className="inline-block rounded-full bg-[#eaf7f2] px-2.5 py-1 text-[10px] font-bold text-[#0f766e] uppercase">
              Progress &amp; Fluency
            </span>
            <h2 className="mt-3 font-[Manrope] text-lg font-extrabold leading-snug text-[#153944]">
              {progress?.summary.overallAvgQuiz ?? 0}% Quiz Avg
            </h2>
            <p className="mt-1 text-xs text-[#6f8689]">
              {progress?.summary.submittedAssignments ?? 0}/{progress?.summary.totalAssignments ?? 0} assignments submitted
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigate('/app/student/my-progress')}
              className="flex w-full items-center justify-between rounded-xl border border-[#e5eeec] bg-[#f7fbfa] px-3.5 py-2.5 text-xs font-semibold text-[#153944] hover:border-[#087ea4]"
            >
              <span className="inline-flex items-center gap-1.5">
                <BookOpen size={13} className="text-[#087ea4]" /> View My Progress
              </span>
              <ChevronRight size={15} className="text-[#087ea4]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/app/student/oral-reading-orf')}
              className="flex w-full items-center justify-between rounded-xl border border-[#cce9df] bg-[#f2faf7] px-3.5 py-2.5 text-xs font-bold text-[#087ea4] hover:bg-[#e5f5ef]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Mic size={13} /> Oral Reading Fluency (ORF)
              </span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* New AI Tutor Session Modal (Real Subjects & Chapters) */}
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
              <h3 className="font-[Manrope] text-base font-extrabold text-[#173f4a]">Start AI Tutor Session</h3>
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
                <label className="mb-1 block text-[11px] font-bold text-[#5d787b]">Subject</label>
                <SelectDropdown
                  size="sm"
                  value={selectedSubjectId}
                  placeholder="Select Subject"
                  options={subjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
                  onChange={(val) => {
                    setSelectedSubjectId(val)
                    const nextSubj = subjects.find((s) => s.id === val)
                    setSelectedChapterId(nextSubj?.chapters[0]?.id ?? '')
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#5d787b]">Chapter</label>
                <SelectDropdown
                  size="sm"
                  value={selectedChapterId}
                  placeholder="All Chapters"
                  options={[
                    { value: '', label: 'General Subject Practice' },
                    ...(selectedSubject?.chapters ?? []).map((c) => ({ value: c.id, label: c.title })),
                  ]}
                  onChange={setSelectedChapterId}
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setPickerOpen(false)
                  const chapterSlug = selectedChapterId || selectedSubject?.code || 'general'
                  navigate(`/app/student/learning-board?chapter=${encodeURIComponent(chapterSlug)}`)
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
