import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, RotateCcw } from 'lucide-react'
import type { MaterialScormProgress } from '../../services/studentClient'
import {
  createScormMediaAdapter,
  formatScormTime,
  formatTimeMMSS,
  type ScormMediaAdapter,
} from '../../utils/scormRuntime'

interface ScormMediaPreviewProps {
  contentItemId: string
  url: string
  mimeType: string
  title: string
  initialProgress?: MaterialScormProgress | null
  onProgressUpdate: (progress: MaterialScormProgress) => void
}

export function ScormMediaPreview({
  contentItemId,
  url,
  mimeType,
  title,
  initialProgress,
  onProgressUpdate,
}: ScormMediaPreviewProps) {
  const isVideo = mimeType.startsWith('video/')
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null)
  const adapterRef = useRef<ScormMediaAdapter | null>(null)
  const resumedOnceRef = useRef(false)
  const sessionStartRef = useRef<number>(Date.now())
  const lastPeriodicSaveRef = useRef<number>(0)

  const [currentTime, setCurrentTime] = useState(initialProgress?.lastPositionSec ?? 0)
  const [duration, setDuration] = useState(initialProgress?.durationSec ?? 0)
  const [progressPct, setProgressPct] = useState(initialProgress?.progressPct ?? 0)
  const [lessonStatus, setLessonStatus] = useState<MaterialScormProgress['lessonStatus']>(
    initialProgress?.lessonStatus ?? 'not attempted',
  )
  const [resumedFromSec, setResumedFromSec] = useState<number | null>(null)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle')

  const syncCmiState = (el: HTMLMediaElement, forceStatus?: MaterialScormProgress['lessonStatus']) => {
    const adapter = adapterRef.current
    if (!adapter) return
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration
    const pos = Math.max(0, el.currentTime || 0)
    const pct = dur > 0 ? Math.min(100, Math.round((pos / dur) * 100)) : progressPct
    const nextPct = Math.max(progressPct, pct)
    const sessionSec = Math.max(0, Math.floor((Date.now() - sessionStartRef.current) / 1000))
    const alreadyDone = lessonStatus === 'completed' || lessonStatus === 'passed'
    const nextStatus: MaterialScormProgress['lessonStatus'] =
      forceStatus ?? (alreadyDone || nextPct >= 90 ? 'completed' : pos > 0 ? 'incomplete' : lessonStatus)

    adapter.api.LMSSetValue('cmi.core.lesson_location', String(Math.floor(pos)))
    adapter.api.LMSSetValue('cmi.core.lesson_status', nextStatus)
    adapter.api.LMSSetValue('cmi.core.session_time', formatScormTime(sessionSec))
    adapter.api.LMSSetValue('cmi.core.exit', 'suspend')
    adapter.api.LMSSetValue(
      'cmi.suspend_data',
      JSON.stringify({
        lastPositionSec: Math.round(pos * 10) / 10,
        durationSec: Math.round(dur * 10) / 10,
        progressPct: nextPct,
        updatedAt: Date.now(),
      }),
    )
    setCurrentTime(pos)
    if (dur > 0) setDuration(dur)
    setProgressPct(nextPct)
    setLessonStatus(nextStatus)
  }

  const commit = (keepalive = false) => {
    const el = mediaRef.current
    if (el) syncCmiState(el)
    const adapter = adapterRef.current
    if (!adapter) return
    setSaveState('saving')
    void adapter.commitNow(keepalive).then((saved) => {
      if (saved) {
        setProgressPct(saved.progressPct)
        setLessonStatus(saved.lessonStatus)
        setSaveState('saved')
      } else {
        setSaveState('idle')
      }
    })
  }

  useEffect(() => {
    sessionStartRef.current = Date.now()
    lastPeriodicSaveRef.current = Date.now()
    resumedOnceRef.current = false

    const adapter = createScormMediaAdapter(contentItemId, initialProgress, (saved) => {
      onProgressUpdate(saved)
    })
    adapterRef.current = adapter
    adapter.mount()

    const handlePageHide = () => {
      const el = mediaRef.current
      if (el) syncCmiState(el)
      adapter.unmount(true)
    }

    window.addEventListener('pagehide', handlePageHide)
    window.addEventListener('beforeunload', handlePageHide)

    return () => {
      window.removeEventListener('pagehide', handlePageHide)
      window.removeEventListener('beforeunload', handlePageHide)
      const el = mediaRef.current
      if (el) syncCmiState(el)
      adapter.unmount(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentItemId])

  const handleLoadedMetadata = (el: HTMLMediaElement) => {
    const dur = Number.isFinite(el.duration) ? el.duration : 0
    if (dur > 0) setDuration(dur)

    if (!resumedOnceRef.current) {
      resumedOnceRef.current = true
      const savedPos = initialProgress?.lastPositionSec ?? 0
      if (savedPos > 1 && dur > 0 && savedPos < dur - 1) {
        el.currentTime = savedPos
        setCurrentTime(savedPos)
        setResumedFromSec(savedPos)
      }
    }
  }

  const handleTimeUpdate = (el: HTMLMediaElement) => {
    setCurrentTime(el.currentTime || 0)
    if (Number.isFinite(el.duration) && el.duration > 0) {
      const pct = Math.min(100, Math.round((el.currentTime / el.duration) * 100))
      if (pct > progressPct) setProgressPct(pct)
    }
    const now = Date.now()
    if (now - lastPeriodicSaveRef.current >= 5000) {
      lastPeriodicSaveRef.current = now
      commit(false)
    }
  }

  const handleEnded = (el: HTMLMediaElement) => {
    syncCmiState(el, 'completed')
    setProgressPct(100)
    setLessonStatus('completed')
    commit(false)
  }

  const handleStartOver = () => {
    const el = mediaRef.current
    if (!el) return
    el.currentTime = 0
    setCurrentTime(0)
    setResumedFromSec(null)
    syncCmiState(el)
    commit(false)
    void el.play().catch(() => {})
  }

  const isCompleted = lessonStatus === 'completed' || lessonStatus === 'passed'
  const statusLabel = isCompleted
    ? 'Completed'
    : lessonStatus === 'incomplete'
      ? 'In Progress'
      : 'Not Started'

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex flex-1 items-center justify-center overflow-hidden rounded-xl bg-slate-950/95 p-3">
        {isVideo ? (
          <video
            ref={(node) => {
              mediaRef.current = node
            }}
            src={url}
            controls
            controlsList="nodownload"
            aria-label={title}
            onLoadedMetadata={(e) => handleLoadedMetadata(e.currentTarget)}
            onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget)}
            onPause={() => commit(false)}
            onSeeked={() => commit(false)}
            onEnded={(e) => handleEnded(e.currentTarget)}
            className="max-h-full w-full rounded-lg bg-black object-contain"
          />
        ) : (
          <div className="w-full max-w-lg space-y-4 rounded-xl border border-slate-700/60 bg-slate-900 p-6 text-center">
            <div className="text-sm font-semibold text-white">{title}</div>
            <audio
              ref={(node) => {
                mediaRef.current = node
              }}
              src={url}
              controls
              controlsList="nodownload"
              onLoadedMetadata={(e) => handleLoadedMetadata(e.currentTarget)}
              onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget)}
              onPause={() => commit(false)}
              onSeeked={() => commit(false)}
              onEnded={(e) => handleEnded(e.currentTarget)}
              className="w-full"
            />
          </div>
        )}
      </div>

      {/* Compact SCORM 1.2 Playback & Resume Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isCompleted
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : lessonStatus === 'incomplete'
                  ? 'bg-[#eef8f6] text-[#0B7A75] ring-1 ring-[#b9ddd6]'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isCompleted && <CheckCircle2 size={12} />}
            {statusLabel}
          </span>

          {resumedFromSec != null && resumedFromSec > 1 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
              Resumed from {formatTimeMMSS(resumedFromSec)}
              <button
                type="button"
                onClick={handleStartOver}
                className="inline-flex items-center gap-0.5 font-semibold text-amber-900 underline hover:opacity-80"
              >
                <RotateCcw size={10} /> Start Over
              </button>
            </span>
          )}

          {!resumedFromSec && currentTime > 1 && (
            <button
              type="button"
              onClick={handleStartOver}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw size={11} /> Restart
            </button>
          )}
        </div>

        <div className="flex min-w-[180px] flex-1 items-center justify-end gap-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-slate-500">
              {formatTimeMMSS(currentTime)} / {formatTimeMMSS(duration)}
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full transition-all ${isCompleted ? 'bg-emerald-500' : 'bg-[#0B7A75]'}`}
                style={{ width: `${Math.min(100, progressPct)}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-semibold text-slate-700">
              {progressPct}%
            </span>
          </div>
          <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 sm:inline">
            SCORM 1.2{saveState === 'saving' ? ' · Saving…' : saveState === 'saved' ? ' · Saved' : ''}
          </span>
        </div>
      </div>
    </div>
  )
}
