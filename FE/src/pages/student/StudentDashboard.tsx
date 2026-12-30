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
  GraduationCap,
  HelpCircle,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { formatTimeMMSS } from '../../utils/scormRuntime'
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
  const allMaterials = subjects.flatMap((s) => s.materials.map((m) => ({ ...m, subjectName: s.name })))
  const totalMaterials = allMaterials.length
  const totalChapters = subjects.reduce((acc, s) => acc + s.chapters.length, 0)
  const pdfCount = allMaterials.filter((m) => m.mimeType.includes('pdf') || /\.pdf$/i.test(m.fileName)).length
  const videoCount = allMaterials.filter((m) => m.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(m.fileName)).length
  const audioCount = allMaterials.filter((m) => m.mimeType.startsWith('audio/') || /\.(wav|mp3|ogg|m4a)$/i.test(m.fileName)).length
  const imageCount = allMaterials.filter((m) => m.mimeType.startsWith('image/') || /\.(png|jpg|jpeg|svg|webp)$/i.test(m.fileName)).length
  const breakdownParts = [
    pdfCount > 0 ? `${pdfCount} PDF${pdfCount > 1 ? 's' : ''}` : null,
    videoCount > 0 ? `${videoCount} Video` : null,
    audioCount > 0 ? `${audioCount} Audio` : null,
    imageCount > 0 ? `${imageCount} Diagram${imageCount > 1 ? 's' : ''}` : null,
  ].filter(Boolean)
  const completedLessons = allMaterials.filter(
    (m) => m.progress && (m.progress.lessonStatus === 'completed' || m.progress.lessonStatus === 'passed'),
  ).length
  const totalQuizzes = progress?.summary.totalQuizzes ?? 0
  const completedQuizzes = progress?.summary.completedQuizzes ?? 0
  const totalAssignments = progress?.summary.totalAssignments ?? 0
  const submittedAssignments = progress?.summary.submittedAssignments ?? 0
  const assignmentPct = totalAssignments > 0 ? Math.round((submittedAssignments / totalAssignments) * 100) : 0
  const sortedSubjects = [...subjects].sort(
    (a, b) => b.materials.length * 5 + b.chapters.length - (a.materials.length * 5 + a.chapters.length),
  )
  const latestMaterials = [...allMaterials].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
  const continueItems = allMaterials
    .filter((m) => m.progress && m.progress.lessonStatus === 'incomplete' && m.progress.lastPositionSec > 1)
    .slice(0, 3)

  return (
    <div className="mx-auto max-w-[1220px] space-y-3.5 py-1">
      {/* Slim 1-Row Greeting & Student Context Bar */}
      <section className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e5eeec] bg-white px-3.5 py-2.5 shadow-xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#00bfa6] via-[#0B7A75] to-[#087ea4] text-white shadow-xs">
            <Sparkles size={15} />
          </div>
          <div className="min-w-0">
            <div className="truncate font-[Manrope] text-sm font-extrabold text-[#123f4a]">
              Welcome, {profile?.fullName || useAppStore.getState().authUser?.displayName || 'Student'}
            </div>
            <div className="truncate text-[11px] text-[#5f787b]">
              What would you like to learn today?
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          {profile?.gradeName && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#c8e6de] bg-[#eef8f6] px-2.5 py-0.5 text-[#0B7A75]">
              <GraduationCap size={12} /> {profile.gradeName}
            </span>
          )}
          {profile?.studentCode && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[10.5px] text-slate-700">
              USID: {profile.studentCode}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
              profile?.schoolName
                ? 'border-slate-200 bg-white text-slate-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <Building2 size={12} className={profile?.schoolName ? 'text-[#0B7A75]' : 'text-amber-600'} />
            {profile?.schoolName
              ? `${profile.schoolName}${profile.schoolCode ? ` (${profile.schoolCode})` : ''}`
              : 'Study Centre: Not Assigned'}
          </span>
        </div>
      </section>

      {/* 4 Compact Responsive Feature Cards */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {/* 1. Pending Quizzes & Homework */}
        <div className="flex min-h-[212px] flex-col justify-between rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#f2faf7] px-2 py-0.5 text-[9.5px] font-bold text-[#0B7A75] uppercase">
                Quizzes &amp; Homework
              </span>
              <button
                type="button"
                onClick={() => navigate('/app/student/assessments')}
                aria-label="Open Quizzes"
                className="grid h-6 w-6 place-items-center rounded-lg border border-[#e5eeec] text-[#173f4a] hover:bg-[#f2faf7]"
              >
                <ArrowUpRight size={13} />
              </button>
            </div>
            <h2 className="mt-2.5 font-[Manrope] text-[15px] font-extrabold leading-snug text-[#153944]">
              {loading
                ? 'Loading…'
                : pendingQuizzes.length + pendingHomework.length === 0
                  ? 'All Caught Up'
                  : `${pendingQuizzes.length} Quizzes · ${pendingHomework.length} Homework`}
            </h2>
            <p className="mt-0.5 text-[11px] text-[#6f8689]">
              {pendingQuizzes.length + pendingHomework.length === 0
                ? `${submittedAssignments}/${totalAssignments} assignments submitted`
                : 'Pending tasks needing your attention.'}
            </p>
          </div>

          <div className="space-y-1.5">
            {pendingQuizzes[0] ? (
              <button
                type="button"
                onClick={() => navigate('/app/student/assessments')}
                className="flex w-full items-center justify-between rounded-xl border border-[#e5eeec] bg-[#f7fbfa] px-3 py-2 text-left transition hover:border-[#0B7A75]"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-xs font-bold text-[#153944]">{pendingQuizzes[0].title}</div>
                  <div className="text-[10.5px] text-[#758d90]">
                    {pendingQuizzes[0].subject.name} · {pendingQuizzes[0].questionsCount} Qs
                  </div>
                </div>
                <ChevronRight size={14} className="shrink-0 text-[#0B7A75]" />
              </button>
            ) : pendingHomework[0] ? (
              <button
                type="button"
                onClick={() => navigate('/app/student/homework')}
                className="flex w-full items-center justify-between rounded-xl border border-[#e5eeec] bg-[#f7fbfa] px-3 py-2 text-left transition hover:border-[#0B7A75]"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-xs font-bold text-[#153944]">{pendingHomework[0].title}</div>
                  <div className="text-[10.5px] text-[#758d90]">{pendingHomework[0].subject.name} · Homework</div>
                </div>
                <ChevronRight size={14} className="shrink-0 text-[#0B7A75]" />
              </button>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-500">
                All caught up! No pending tasks.
              </div>
            )}
            <div className="text-[10.5px] font-medium text-[#6f8689]">
              Completed {progress?.summary.completedQuizzes ?? 0}/{progress?.summary.totalQuizzes ?? 0} quizzes
            </div>
          </div>
        </div>

        {/* 2. Enrolled Subjects & Chapters */}
        <div className="flex min-h-[212px] flex-col justify-between rounded-2xl bg-[#102e3a] p-4 text-white shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/12 px-2 py-0.5 text-[9.5px] font-bold text-[#7be0d0] uppercase">
                Enrolled Subjects
              </span>
              <button
                type="button"
                onClick={() => {
                  void loadDashboard()
                  notify('Workspace refreshed')
                }}
                aria-label="Refresh workspace"
                className="grid h-6 w-6 place-items-center rounded-lg bg-white/10 text-white/80 hover:bg-white/20"
              >
                <RefreshCw size={12} />
              </button>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <h2 className="font-[Manrope] text-[15px] font-extrabold">
                {subjects.length} Subjects
              </h2>
              <span className="text-[10px] text-white/70">
                {totalChapters} ch · {totalMaterials} files
              </span>
            </div>

            <div className="mt-2 space-y-1.5">
              {sortedSubjects.slice(0, 2).map((subj) => (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => navigate(`/app/student/syllabus?subjectId=${subj.id}`)}
                  className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/8 px-2.5 py-1.5 text-left transition hover:bg-white/15"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-[11.5px] font-bold text-white">{subj.name}</div>
                    <div className="text-[10px] text-[#7be0d0]">
                      {subj.chapters.length} Ch · {subj.materials.length} Materials
                    </div>
                  </div>
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#00bfa6] text-[#102e3a]">
                    <Play size={9} fill="currentColor" />
                  </span>
                </button>
              ))}
              {!loading && subjects.length === 0 && (
                <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-white/70">
                  No subjects mapped yet.
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/app/student/syllabus')}
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/12 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20"
          >
            <CalendarDays size={12} /> Open Syllabus <ArrowRight size={12} />
          </button>
        </div>

        {/* 3. Content Library & AI Tutor */}
        <div className="flex min-h-[212px] flex-col justify-between rounded-2xl border border-[#cce9df] bg-gradient-to-br from-[#f2faf7] to-[#e4f5f0] p-4 shadow-xs">
          <div>
            <span className="inline-block rounded-full bg-white px-2 py-0.5 text-[9.5px] font-bold text-[#0B7A75] uppercase">
              Materials &amp; AI Tutor
            </span>
            <h2 className="mt-2.5 font-[Manrope] text-[15px] font-extrabold leading-snug text-[#153944]">
              {totalMaterials} Study Resources
            </h2>
            <p className="mt-0.5 text-[11px] text-[#4b6c6f]">
              {breakdownParts.length > 0 ? breakdownParts.join(' · ') : 'No resources uploaded yet.'}
            </p>
          </div>

          <div className="space-y-1.5">
            {latestMaterials[0] ? (
              <button
                type="button"
                onClick={() => navigate(`/app/student/study-materials?subjectId=${latestMaterials[0].subjectId}`)}
                className="flex w-full items-center justify-between rounded-xl border border-[#d6ece5] bg-white px-3 py-2 text-left text-[11.5px] font-bold text-[#153944] transition hover:border-[#0B7A75]"
              >
                <span className="flex min-w-0 items-center gap-1.5 pr-2">
                  <FileText size={13} className="shrink-0 text-[#0B7A75]" />
                  <span className="truncate">{latestMaterials[0].title}</span>
                </span>
                <ChevronRight size={14} className="shrink-0 text-[#0B7A75]" />
              </button>
            ) : (
              <div className="rounded-xl border border-[#d6ece5] bg-white/80 px-3 py-2 text-[11px] text-[#5c7376]">
                No study materials yet.
              </div>
            )}
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex w-full items-center justify-between rounded-xl bg-[#0B7A75] px-3 py-2 text-[11.5px] font-bold whitespace-nowrap text-white shadow-xs transition hover:bg-[#096662]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Plus size={13} /> Start AI Tutor
              </span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* 4. Progress & ORF */}
        <div className="flex min-h-[212px] flex-col justify-between rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
          <div>
            <span className="inline-block rounded-full bg-[#eaf7f2] px-2 py-0.5 text-[9.5px] font-bold text-[#0f766e] uppercase">
              Progress &amp; Fluency
            </span>
            <h2 className="mt-2.5 font-[Manrope] text-[15px] font-extrabold leading-snug text-[#153944]">
              {totalQuizzes > 0
                ? `${progress?.summary.overallAvgQuiz ?? 0}% Quiz Avg`
                : totalAssignments > 0
                  ? `${submittedAssignments}/${totalAssignments} Assignments`
                  : `${completedLessons} Lessons Done`}
            </h2>
            <div className="mt-1.5 space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0B7A75] transition-all"
                  style={{ width: `${totalQuizzes > 0 ? Math.round((completedQuizzes / totalQuizzes) * 100) : assignmentPct}%` }}
                />
              </div>
              <p className="text-[10.5px] text-[#6f8689]">
                {totalAssignments > 0 ? `${assignmentPct}% submitted` : 'No assignments yet'}
                {completedLessons > 0 ? ` · ${completedLessons} completed` : ''}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => navigate('/app/student/my-progress')}
              className="flex w-full items-center justify-between rounded-xl border border-[#e5eeec] bg-[#f7fbfa] px-3 py-2 text-[11.5px] font-semibold whitespace-nowrap text-[#153944] hover:border-[#0B7A75]"
            >
              <span className="inline-flex items-center gap-1.5">
                <BookOpen size={13} className="text-[#0B7A75]" /> My Progress
              </span>
              <ChevronRight size={14} className="text-[#0B7A75]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/app/student/oral-reading-orf')}
              className="flex w-full items-center justify-between rounded-xl border border-[#cce9df] bg-[#f2faf7] px-3 py-2 text-[11.5px] font-bold whitespace-nowrap text-[#0B7A75] hover:bg-[#e5f5ef]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Mic size={13} /> Reading Fluency (ORF)
              </span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Continue Learning (SCORM Resume) + Quick Access Strip */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="rounded-xl border border-[#e5eeec] bg-white px-3.5 py-2.5 shadow-xs lg:col-span-7">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10.5px] font-bold tracking-wider text-[#0B7A75] uppercase">
              Continue Learning
            </span>
            <button
              type="button"
              onClick={() => navigate('/app/student/study-materials')}
              className="text-[10.5px] font-semibold text-[#0B7A75] hover:underline"
            >
              View All
            </button>
          </div>
          {continueItems.length === 0 ? (
            <div className="text-[11px] text-slate-500">
              Start any video or audio lesson in Study Materials to resume right where you left off.
            </div>
          ) : (
            <div className="space-y-1.5">
              {continueItems.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    navigate(`/app/student/study-materials?subjectId=${encodeURIComponent(m.subjectId)}${m.chapterId ? `&chapterId=${encodeURIComponent(m.chapterId)}` : ''}`)
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-[#f8fbfa] px-2.5 py-1.5 text-left text-xs hover:border-[#b9ddd6]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">{m.title}</div>
                    <div className="text-[10px] text-slate-500">{m.subjectName}</div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#eef8f6] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0B7A75]">
                    {formatTimeMMSS(m.progress?.lastPositionSec ?? 0)} · {m.progress?.progressPct ?? 0}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#e5eeec] bg-white px-3.5 py-2.5 shadow-xs lg:col-span-5">
          <div className="mb-1.5 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
            Quick Access
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Syllabus', path: '/app/student/syllabus' },
              { label: 'Study Materials', path: '/app/student/study-materials' },
              { label: 'AI Tutor', path: '/app/student/ai-tutor' },
              { label: 'Quizzes', path: '/app/student/assessments' },
              { label: 'Homework', path: '/app/student/homework' },
              { label: 'Helpdesk', path: '/app/student/helpdesk', icon: true },
            ].map((q) => (
              <button
                key={q.path}
                type="button"
                onClick={() => navigate(q.path)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#0B7A75] hover:bg-[#eef8f6] hover:text-[#0B7A75]"
              >
                {q.icon && <HelpCircle size={11} />}
                {q.label}
              </button>
            ))}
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
