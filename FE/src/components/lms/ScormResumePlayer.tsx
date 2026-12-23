import { useEffect, useRef, useState } from 'react'
import { BookmarkCheck, CheckCircle2, Play, RotateCcw, Save, Subtitles, Video, X } from 'lucide-react'
import { t } from '../../i18n/translations'
import {
  fetchLessonProgressApi,
  saveLessonProgressApi,
  type ContentPackItem,
  type LessonProgressState,
} from '../../services/contentClient'
import { useAppStore } from '../../store/useAppStore'

declare global {
  interface Window {
    API?: Record<string, (...args: string[]) => string>
    API_1484_11?: Record<string, (...args: string[]) => string>
  }
}

const DEFAULT_STATE: LessonProgressState = {
  lastPositionSec: 0,
  progressPct: 0,
  completed: false,
  scormVersion: 'NATIVE',
  lessonLocation: 'slide-1',
  suspendData: '',
  lessonStatus: 'not attempted',
  scoreRaw: null,
}

export function ScormResumePlayer({
  pack,
  onClose,
}: {
  pack: ContentPackItem
  onClose: () => void
}) {
  const language = useAppStore((s) => s.language)
  const notify = useAppStore((s) => s.notify)

  const totalSec = Math.max(300, pack.durationMins * 60)
  const [state, setState] = useState<LessonProgressState>(DEFAULT_STATE)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeSlide, setActiveSlide] = useState(1)
  const stateRef = useRef<LessonProgressState>(DEFAULT_STATE)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const resumedOnceRef = useRef(false)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  // Load saved bookmark/SCORM state from DB (with offline localStorage fallback)
  useEffect(() => {
    let active = true
    const localKey = `sios.progress.${pack.id}`
    const load = async () => {
      setLoading(true)
      try {
        const saved = await fetchLessonProgressApi(pack.id)
        if (!active) return
        setState(saved)
        const slideMatch = /slide-(\d+)/.exec(saved.lessonLocation || '')
        if (slideMatch) setActiveSlide(Number(slideMatch[1]))
      } catch {
        const raw = localStorage.getItem(localKey)
        if (raw && active) {
          const parsed = JSON.parse(raw) as LessonProgressState
          setState(parsed)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [pack.id])

  // Attach lightweight SCORM 1.2 (window.API) & SCORM 2004 (window.API_1484_11) bridges
  useEffect(() => {
    const cmiMap = new Map<string, string>([
      ['cmi.core.lesson_location', stateRef.current.lessonLocation],
      ['cmi.core.lesson_status', stateRef.current.lessonStatus],
      ['cmi.suspend_data', stateRef.current.suspendData],
      ['cmi.location', stateRef.current.lessonLocation],
      ['cmi.completion_status', stateRef.current.lessonStatus],
    ])

    const commitProgress = () => {
      const next: LessonProgressState = {
        ...stateRef.current,
        scormVersion: 'SCORM_1_2',
        lessonLocation: cmiMap.get('cmi.core.lesson_location') || cmiMap.get('cmi.location') || stateRef.current.lessonLocation,
        suspendData: cmiMap.get('cmi.suspend_data') || stateRef.current.suspendData,
        lessonStatus: (cmiMap.get('cmi.core.lesson_status') as LessonProgressState['lessonStatus']) || stateRef.current.lessonStatus,
      }
      localStorage.setItem(`sios.progress.${pack.id}`, JSON.stringify(next))
      void saveLessonProgressApi(pack.id, next).catch(() => null)
    }

    window.API = {
      LMSInitialize: () => 'true',
      LMSGetValue: (k: string) => cmiMap.get(k) ?? '',
      LMSSetValue: (k: string, v: string) => {
        cmiMap.set(k, String(v))
        return 'true'
      },
      LMSCommit: () => {
        commitProgress()
        return 'true'
      },
      LMSFinish: () => {
        commitProgress()
        return 'true'
      },
      LMSGetLastError: () => '0',
      LMSGetErrorString: () => 'No error',
      LMSGetDiagnostic: () => '',
    }

    window.API_1484_11 = {
      Initialize: () => 'true',
      GetValue: (k: string) => cmiMap.get(k) ?? '',
      SetValue: (k: string, v: string) => {
        cmiMap.set(k, String(v))
        return 'true'
      },
      Commit: () => {
        commitProgress()
        return 'true'
      },
      Terminate: () => {
        commitProgress()
        return 'true'
      },
      GetLastError: () => '0',
      GetErrorString: () => 'No error',
      GetDiagnostic: () => '',
    }

    return () => {
      delete window.API
      delete window.API_1484_11
    }
  }, [pack.id])

  const persistProgress = async (next: LessonProgressState) => {
    setState(next)
    localStorage.setItem(`sios.progress.${pack.id}`, JSON.stringify(next))
    setSaving(true)
    try {
      await saveLessonProgressApi(pack.id, next)
      notify(`Saved resume bookmark (${next.lessonLocation} · ${next.progressPct}%)`)
    } catch {
      notify('Saved bookmark offline (will sync when online)')
    } finally {
      setSaving(false)
    }
  }

  const jumpToSlide = (slideNum: number) => {
    setActiveSlide(slideNum)
    const pct = Math.min(100, Math.round((slideNum / 4) * 100))
    const pos = Math.round((pct / 100) * totalSec)
    const next: LessonProgressState = {
      ...state,
      lastPositionSec: pos,
      progressPct: pct,
      completed: pct === 100,
      scormVersion: 'SCORM_1_2',
      lessonLocation: `slide-${slideNum}`,
      suspendData: JSON.stringify({ slide: slideNum, sec: pos, chunk: `${pack.durationMins}m` }),
      lessonStatus: pct === 100 ? 'completed' : 'incomplete',
    }
    void persistProgress(next)
  }

  const syncFromVideo = (markDone = false) => {
    const vid = videoRef.current
    if (!vid) return
    const dur = vid.duration || totalSec
    const cur = Math.floor(vid.currentTime || 0)
    const pct = markDone ? 100 : Math.min(100, Math.round((cur / dur) * 100))
    const next: LessonProgressState = {
      ...stateRef.current,
      lastPositionSec: cur,
      progressPct: pct,
      completed: markDone || pct >= 98,
      scormVersion: 'NATIVE',
      lessonLocation: `video-${cur}s`,
      suspendData: JSON.stringify({ sec: cur, dur: Math.round(dur) }),
      lessonStatus: markDone || pct >= 98 ? 'completed' : 'incomplete',
    }
    void persistProgress(next)
  }

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 backdrop-blur-xs sm:p-5">
      <div className="flex max-h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Sticky Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#006d71]">
              <span>{pack.subject}</span>
              <span>·</span>
              <span>{pack.durationMins}m Chunk</span>
              <span>·</span>
              <span>SCORM 1.2 / 2004 &amp; Native Resume</span>
            </div>
            <h2 className="mt-0.5 truncate text-base font-bold text-slate-900 sm:text-lg">{pack.sampleTitle}</h2>
            <p className="truncate text-xs text-slate-500">{pack.learningOutcome}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close player"
            className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Restoring saved bookmark &amp; SCORM state...</div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left Column: Resume Bar + Video Player */}
              <div className="space-y-3 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#cde5e1] bg-[#eef7f6] px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#00575a]">
                    <BookmarkCheck className="h-4 w-4 shrink-0" />
                    <span>
                      Resume: <code className="rounded bg-white/80 px-1.5 py-0.5">{state.lessonLocation || 'slide-1'}</code>{' '}
                      <span className="font-normal text-slate-600">
                        ({formatTime(state.lastPositionSec)} / {formatTime(totalSec)})
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {pack.hasIslInterpreter && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs">
                        <Video className="h-3 w-3 text-[#006d71]" /> ISL
                      </span>
                    )}
                    {pack.hasCaptions && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs">
                        <Subtitles className="h-3 w-3 text-[#006d71]" /> Captions
                      </span>
                    )}
                  </div>
                </div>

                {pack.mediaUrl ? (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-black shadow-sm">
                    <video
                      ref={videoRef}
                      src={pack.mediaUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onLoadedMetadata={() => {
                        const vid = videoRef.current
                        if (!vid || resumedOnceRef.current) return
                        resumedOnceRef.current = true
                        if (state.lastPositionSec > 0 && state.lastPositionSec < (vid.duration || 9999)) {
                          vid.currentTime = state.lastPositionSec
                        }
                      }}
                      onPause={() => syncFromVideo(false)}
                      onSeeked={() => syncFromVideo(false)}
                      onEnded={() => syncFromVideo(true)}
                      className="aspect-video w-full"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    Interactive / ePUB lesson package ready in offline &lt;2GB RAM mode. Use the segments on the right to navigate.
                  </div>
                )}
              </div>

              {/* Right Column: Tri-Partite / SCORM Segments & Progress */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-white shadow-sm">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Section {activeSlide} of 4 · {state.lessonStatus.toUpperCase()}</span>
                    <span className="font-semibold text-[#7be0cf]">{state.progressPct}% Complete</span>
                  </div>
                  <div className="my-3">
                    <div className="text-sm font-bold text-[#7be0cf]">
                      {activeSlide === 1 && '1. Introduction & Day-to-Day Context'}
                      {activeSlide === 2 && '2. Core Concept Explanation (Animated / TLM)'}
                      {activeSlide === 3 && '3. Common Misconceptions & Examples'}
                      {activeSlide === 4 && '4. Check for Understanding & Summary'}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {pack.subject} ({pack.languages.join(', ').toUpperCase()}) · Standalone &lt;2GB RAM mode. SCORM{' '}
                      <code className="text-[#7be0cf]">cmi.core.lesson_location</code> synced to{' '}
                      <code className="text-[#7be0cf]">{state.lessonLocation || `slide-${activeSlide}`}</code>.
                    </p>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-[#19b59f] transition-all" style={{ width: `${state.progressPct}%` }} />
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Lesson Segments (Tri-Partite Structure)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { num: 1, label: '1. Introduction' },
                      { num: 2, label: '2. Explanation' },
                      { num: 3, label: '3. Examples' },
                      { num: 4, label: '4. Summary' },
                    ].map((seg) => (
                      <button
                        key={seg.num}
                        type="button"
                        onClick={() => jumpToSlide(seg.num)}
                        className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          activeSlide === seg.num
                            ? 'border-[#006d71] bg-[#006d71] text-white shadow-xs'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#006d71]/40 hover:bg-slate-50'
                        }`}
                      >
                        {seg.num === 4 && state.completed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        {seg.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3">
          <button
            type="button"
            onClick={() => void persistProgress({ ...DEFAULT_STATE })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Progress
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void persistProgress(state)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#006d71] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#00575a] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : t(language, 'sios014.saveProgress')}
          </button>
        </div>
      </div>
    </div>
  )
}
