import { useUiCopy } from '../../i18n/useUiCopy'
import { languageCode, t } from '../../i18n/translations'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  HelpCircle,
  Loader2,
  Pause,
  RotateCcw,
  Volume2,
} from 'lucide-react'
import { MiniGameRegistry } from './whiteboard/games/MiniGameRegistry'
import { VisualRendererRegistry } from './whiteboard/renderers/VisualRendererRegistry'
import { TutorPresenter, type TutorCharacterConfig, type TutorReaction } from './whiteboard/TutorPresenter'
import { tutorRequest } from '../../services/tutorClient'
import type { WhiteboardState } from './whiteboard/types'

export type { WhiteboardState as WhiteboardData }

export function InteractiveWhiteboardStage({
  whiteboard,
  lang,
  onReward,
  onOpenQuiz,
}: {
  whiteboard: WhiteboardState
  lang: string
  onReward?: (msg: string) => void
  onOpenQuiz?: () => void
}) {
  const { displayCopy } = useUiCopy()
  const language = languageCode(lang.toLowerCase())
  const label = (key: string) => t(language, `board.${key}`)
  const scenes = whiteboard.scenes?.length ? whiteboard.scenes : []
  const [sceneIdx, setSceneIdx] = useState(0)
  const [speaking, setSpeaking] = useState(false)
  const [loadingAudio, setLoadingAudio] = useState(false)
  const [mouthLevel, setMouthLevel] = useState<number | null>(null)
  const [activeItemIdx, setActiveItemIdx] = useState<number | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)
  const prefetchedUrlsRef = useRef<Map<string, string>>(new Map())
  const stageRef = useRef<HTMLDivElement | null>(null)
  const tutorRef = useRef<HTMLDivElement | null>(null)
  const [beamCoords, setBeamCoords] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  const [celebrating, setCelebrating] = useState(false)
  const [reaction, setReaction] = useState<TutorReaction>('idle')
  const [hideTutor, setHideTutor] = useState(false)
  const [activeCharacter, setActiveCharacter] = useState<TutorCharacterConfig | null>(null)
  const [activeActivity, setActiveActivity] = useState<'none' | 'quiz' | 'game'>('none')
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    tutorRequest('/api/ai/tutor/characters')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; activeCharacter?: TutorCharacterConfig | null } | null) => {
        if (alive && data?.activeCharacter) setActiveCharacter(data.activeCharacter)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  const stopAllSpeech = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeaking(false)
    setLoadingAudio(false)
    setMouthLevel(null)
    setActiveItemIdx(null)
  }

  useEffect(() => {
    setSceneIdx(0)
    setSelectedOpt(null)
    setActiveActivity('none')
    stopAllSpeech()
  }, [whiteboard.updatedAt, whiteboard.title, language])

  useEffect(() => () => {
    stopAllSpeech()
    prefetchedUrlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    prefetchedUrlsRef.current.clear()
  }, [])

  const activeScene = scenes[sceneIdx] ?? scenes[0]

  // Ordered items inside the active whiteboard scene with text weights for realistic speech timing
  const getSceneItems = (scene: typeof activeScene): Array<{ id: string; weight: number }> => {
    if (!scene?.visualData) return []
    const vd = scene.visualData as Record<string, unknown>
    const lists = [vd.branches, vd.stages, vd.steps, vd.lines, vd.rows, vd.events]
    for (const lst of lists) {
      if (Array.isArray(lst) && lst.length > 0) {
        return (lst as Array<Record<string, unknown>>)
          .map((x) => {
            const id = typeof x.id === 'string' ? x.id : ''
            const txt = [x.label, x.title, x.detail, x.text, x.note, x.expression, x.left, x.right]
              .filter((v) => typeof v === 'string')
              .join(' ')
            return { id, weight: Math.max(12, txt.length) }
          })
          .filter((x) => Boolean(x.id))
      }
    }
    return []
  }
  const sceneItems = getSceneItems(activeScene)
  const sceneItemIds = sceneItems.map((i) => i.id)
  const displayedScene =
    activeScene && activeItemIdx !== null && sceneItemIds[activeItemIdx]
      ? {
          ...activeScene,
          highlightTarget: {
            ...activeScene.highlightTarget,
            id: sceneItemIds[activeItemIdx],
          },
        }
      : activeScene

  // Measure live pointer-stick tip -> active highlighted card edge (compensating for html { zoom })
  useEffect(() => {
    if (!speaking) {
      setBeamCoords(null)
      return
    }
    const measure = () => {
      const stage = stageRef.current
      const tutor = tutorRef.current
      if (!stage || !tutor) return
      const target = stage.querySelector('[data-board-active="true"]') as HTMLElement | null
      if (!target) {
        setBeamCoords(null)
        return
      }
      const zoom = parseFloat(window.getComputedStyle(document.documentElement).zoom) || 1
      const sr = stage.getBoundingClientRect()
      const tr = tutor.getBoundingClientRect()
      const cr = target.getBoundingClientRect()
      const tipX = ((activeCharacter?.pointerTipX ?? 10.6) / 100) * tr.width
      const tipY = ((activeCharacter?.pointerTipY ?? 23.0) / 100) * tr.height
      setBeamCoords({
        x1: (tr.left + tipX - sr.left) / zoom,
        y1: (tr.top + tipY - sr.top) / zoom,
        x2: (cr.left + cr.width * 0.5 - sr.left) / zoom,
        y2: (cr.top - sr.top) / zoom,
      })
    }
    const raf = window.requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', measure)
    }
  }, [speaking, activeItemIdx, sceneIdx, activeCharacter?.pointerTipX, activeCharacter?.pointerTipY])

  // Build a rich spoken script covering BOTH the whiteboard items AND the explanation
  const buildSceneSpeechScript = (scene: typeof activeScene): string => {
    if (!scene) return ''
    const parts: string[] = []
    if (scene.sceneTitle) parts.push(`${scene.sceneTitle}.`)
    if (scene.narration) parts.push(scene.narration)

    const vd = (scene.visualData ?? {}) as Record<string, unknown>
    const narrationLower = (scene.narration || '').toLowerCase()

    if (Array.isArray(vd.branches)) {
      const unread = (vd.branches as Array<{ label?: string; detail?: string }>).filter(
        (b) => b.label && !narrationLower.includes(b.label.toLowerCase()),
      )
      if (unread.length > 0) {
        parts.push(
          unread
            .slice(0, 3)
            .map((b, i) => `Point ${i + 1}: ${b.label}. ${b.detail || ''}`.trim())
            .join(' '),
        )
      }
    } else if (Array.isArray(vd.lines)) {
      const unread = (vd.lines as Array<{ text?: string }>).filter(
        (l) => l.text && !narrationLower.includes(l.text.slice(0, 18).toLowerCase()),
      )
      if (unread.length > 0) {
        parts.push(unread.slice(0, 3).map((l) => l.text).join('. '))
      }
    } else if (Array.isArray(vd.stages)) {
      const unread = (vd.stages as Array<{ title?: string; detail?: string }>).filter(
        (s) => s.title && !narrationLower.includes(s.title.toLowerCase()),
      )
      if (unread.length > 0) {
        parts.push(unread.slice(0, 3).map((s) => `${s.title}: ${s.detail || ''}`.trim()).join('. '))
      }
    } else if (Array.isArray(vd.steps)) {
      const unread = (vd.steps as Array<{ expression?: string; note?: string }>).filter(
        (s) => s.expression && !narrationLower.includes(s.expression.slice(0, 12).toLowerCase()),
      )
      if (unread.length > 0) {
        parts.push(unread.slice(0, 3).map((s) => `${s.note || s.expression}`).join('. '))
      }
    } else if (typeof vd.passage === 'string' && !narrationLower.includes(vd.passage.slice(0, 20).toLowerCase())) {
      parts.push(vd.passage.slice(0, 260))
    }

    if (scene.shortExplanation && !narrationLower.includes(scene.shortExplanation.slice(0, 20).toLowerCase())) {
      parts.push(scene.shortExplanation)
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 1200)
  }

  const activeSpeechScript = buildSceneSpeechScript(activeScene)

  // Silently pre-warm neural TTS audio in background so clicking Speak plays instantly
  useEffect(() => {
    const narration = activeSpeechScript
    if (!narration) return
    const key = `${activeCharacter?.voiceGender ?? 'FEMALE'}|${activeCharacter?.voiceRate ?? 0.95}|${narration}`
    if (prefetchedUrlsRef.current.has(key)) return
    let alive = true
    void tutorRequest('/api/ai/tutor/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: narration,
        voiceGender: activeCharacter?.voiceGender ?? 'FEMALE',
        speed: activeCharacter?.voiceRate ?? 0.95,
      }),
    })
      .then(async (res) => {
        if (!alive || !res.ok) return
        const blob = await res.blob()
        if (!alive) return
        prefetchedUrlsRef.current.set(key, URL.createObjectURL(blob))
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [activeSpeechScript, activeCharacter?.voiceGender, activeCharacter?.voiceRate])

  if (!activeScene) return null

  const speakText = async (text: string) => {
    if (speaking || loadingAudio) {
      stopAllSpeech()
      return
    }
    stopAllSpeech()
    const key = `${activeCharacter?.voiceGender ?? 'FEMALE'}|${activeCharacter?.voiceRate ?? 0.95}|${text.trim()}`
    let url = prefetchedUrlsRef.current.get(key) ?? null
    if (!url) {
      setLoadingAudio(true)
      try {
        const res = await tutorRequest('/api/ai/tutor/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceGender: activeCharacter?.voiceGender ?? 'FEMALE',
            speed: activeCharacter?.voiceRate ?? 0.95,
          }),
        })
        if (!res.ok) {
          setLoadingAudio(false)
          const err = (await res.json().catch(() => null)) as { error?: string } | null
          onReward?.(err?.error || 'No voice (TTS) service is configured in AI Management → Voice Configuration.')
          return
        }
        const blob = await res.blob()
        url = URL.createObjectURL(blob)
        prefetchedUrlsRef.current.set(key, url)
      } catch {
        setLoadingAudio(false)
        onReward?.('Voice playback failed. Please verify your active TTS provider in AI Management.')
        return
      }
      setLoadingAudio(false)
    }

    try {
      const audio = new Audio(url)
      audioRef.current = audio

      // Real-time Web Audio waveform amplitude drives mouth lip-sync directly
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        const ctx = audioCtxRef.current ?? new AudioCtx()
        audioCtxRef.current = ctx
        const source = ctx.createMediaElementSource(audio)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        source.connect(analyser)
        analyser.connect(ctx.destination)
        const bins = new Uint8Array(analyser.frequencyBinCount)
        const pump = () => {
          if (!audioRef.current || audioRef.current.paused || audioRef.current.ended) return
          analyser.getByteTimeDomainData(bins)
          let sum = 0
          for (let i = 0; i < bins.length; i += 1) {
            const v = (bins[i] - 128) / 128
            sum += v * v
          }
          const rms = Math.sqrt(sum / bins.length)
          setMouthLevel(Math.min(1, rms * 4.5))
          if (audioRef.current.duration && Number.isFinite(audioRef.current.duration) && sceneItems.length > 0) {
            const pct = Math.min(0.999, audioRef.current.currentTime / audioRef.current.duration)
            const totalW = sceneItems.reduce((acc, it) => acc + it.weight, 0) || 1
            let accW = 0
            let chosen = sceneItems.length - 1
            for (let i = 0; i < sceneItems.length; i += 1) {
              accW += sceneItems[i].weight
              if (pct <= accW / totalW) {
                chosen = i
                break
              }
            }
            setActiveItemIdx(chosen)
          }
          rafRef.current = window.requestAnimationFrame(pump)
        }
        audio.onplay = () => {
          setSpeaking(true)
          void ctx.resume().catch(() => undefined)
          pump()
        }
      } catch {
        audio.onplay = () => setSpeaking(true)
      }

      audio.onended = () => stopAllSpeech()
      audio.onerror = () => stopAllSpeech()
      await audio.play()
    } catch {
      stopAllSpeech()
      onReward?.('Voice playback failed. Please verify your active TTS provider in AI Management.')
    }
  }

  const pointAngleDeg = (() => {
    const yPct = activeScene.highlightTarget?.yPct ?? 45
    if (yPct < 35) return -38
    if (yPct > 65) return -8
    return -24
  })()

  const goScene = (nextIdx: number) => {
    stopAllSpeech()
    setSceneIdx(nextIdx)
    setReaction('encouraging')
    window.setTimeout(() => setReaction('idle'), 1600)
  }

  return (
    <div className="flex flex-1 flex-col gap-2">
      {/* Scene Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-bold tracking-wider text-[#0B7A75] uppercase">
            {t(language, 'board.scene', { current: sceneIdx + 1, total: scenes.length })} · {displayCopy(whiteboard.currentConcept)}
          </div>
          <h3 className="truncate font-[Manrope] text-sm font-extrabold text-[#173f4a]">
            {displayCopy(activeScene.sceneTitle)}
          </h3>
          <p className="truncate text-[11px] text-[#6f8689]">{displayCopy(activeScene.learningObjective)}</p>
        </div>
      </div>

      {/* Primary Visual Teaching Stage with Animated Pointer-Stick Teacher */}
      <div
        ref={stageRef}
        className="relative flex min-h-[250px] flex-1 items-end gap-2 overflow-hidden rounded-2xl border border-[#dcebe6] bg-white p-3.5 shadow-xs"
        style={{
          backgroundImage: 'radial-gradient(#d5e6e1 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        <div className="relative z-10 min-w-0 flex-1 self-stretch">
          <VisualRendererRegistry scene={displayedScene} />
        </div>

        <div ref={tutorRef} className="relative z-10 hidden shrink-0 self-end sm:block">
          <TutorPresenter
            language={language}
            speaking={speaking}
            celebrating={celebrating}
            reaction={reaction}
            pointAngleDeg={pointAngleDeg}
            mouthLevel={mouthLevel}
            character={activeCharacter}
            hidden={hideTutor}
            onToggleHide={() => setHideTutor(!hideTutor)}
          />
        </div>

        {/* Pure-SVG curved overhead arc from stick tip -> top-center of active card (never crosses text!) */}
        {speaking && beamCoords && (
          <svg className="pointer-events-none absolute inset-0 z-20 hidden h-full w-full overflow-visible sm:block">
            <motion.path
              animate={{
                d: `M ${beamCoords.x1} ${beamCoords.y1} Q ${(beamCoords.x1 + beamCoords.x2) / 2} ${Math.max(4, Math.min(beamCoords.y1, beamCoords.y2) - 44)} ${beamCoords.x2} ${beamCoords.y2}`,
              }}
              transition={{ type: 'spring', stiffness: 130, damping: 20 }}
              fill="none"
              stroke="#0B7A75"
              strokeWidth="2"
              strokeDasharray="4 4"
              strokeOpacity="0.65"
            />
            <motion.circle
              animate={{ cx: beamCoords.x2, cy: beamCoords.y2, r: [5, 8.5, 5] }}
              transition={{
                cx: { type: 'spring', stiffness: 130, damping: 20 },
                cy: { type: 'spring', stiffness: 130, damping: 20 },
                r: { repeat: Infinity, duration: 1.2 },
              }}
              fill="#00bfa6"
              fillOpacity="0.28"
              stroke="#0B7A75"
              strokeWidth="1.8"
            />
            <motion.circle
              animate={{ cx: beamCoords.x2, cy: beamCoords.y2 }}
              transition={{ type: 'spring', stiffness: 130, damping: 20 }}
              r="3"
              fill="#0B7A75"
            />
          </svg>
        )}
      </div>

      {/* Slim Single-Row Explanation & Narrate Strip */}
      <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#e5eeec] bg-white px-3 py-2">
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-[#315659]">
          {activeScene.shortExplanation}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          {hideTutor && (
            <button
              type="button"
              onClick={() => setHideTutor(false)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#e5eeec] px-2 py-1 text-[11px] font-semibold text-[#5b7477] hover:text-[#0B7A75]"
            >
              {label('showTutor')}
            </button>
          )}
          <button
            type="button"
            onClick={() => speakText(activeSpeechScript)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              speaking
                ? 'bg-[#087ea4] text-white'
                : loadingAudio
                  ? 'border border-[#dcebe6] bg-[#eef8f6] text-[#0B7A75]'
                  : 'border border-[#dcebe6] bg-[#f4faf9] text-[#0B7A75] hover:bg-[#e5f5f1]'
            }`}
          >
            {speaking ? (
              <Pause size={12} />
            ) : loadingAudio ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Volume2 size={12} />
            )}
            {speaking ? label('pause') : loadingAudio ? label('loadingAudio') : label('speak')}
          </button>
        </div>
      </div>

      {/* Slim Single-Row Teaching Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5eeec] bg-white px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={sceneIdx === 0}
            onClick={() => goScene(sceneIdx - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#e5eeec] px-2.5 py-1 text-[11px] font-semibold text-[#173f4a] disabled:opacity-40"
          >
            <ChevronLeft size={13} /> {label('previous')}
          </button>
          <button
            type="button"
            disabled={sceneIdx >= scenes.length - 1}
            onClick={() => goScene(sceneIdx + 1)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0B7A75] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
          >
            {label('next')} <ChevronRight size={13} />
          </button>
          {onOpenQuiz && (
            <button
              type="button"
              onClick={onOpenQuiz}
              className="inline-flex items-center gap-1 rounded-lg bg-[#087ea4] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#066b8c]"
            >
              <HelpCircle size={12} /> {label('quiz')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              goScene(0)
              setSelectedOpt(null)
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#e5eeec] px-2 py-1 text-[11px] font-semibold text-[#5b7477] hover:bg-slate-50"
            title={label('replay')}
          >
            <RotateCcw size={12} />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {whiteboard.miniGame && (
            <button
              type="button"
              onClick={() => setActiveActivity(activeActivity === 'game' ? 'none' : 'game')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                activeActivity === 'game' ? 'bg-[#0B7A75] text-white' : 'bg-slate-100 text-[#173f4a] hover:bg-slate-200'
              }`}
            >
              <Gamepad2 size={12} /> Game
            </button>
          )}
        </div>
      </div>

      {/* Understanding Check (only shown when toggled) */}
      {activeActivity === 'quiz' && whiteboard.understandingCheck && (
        <div className="rounded-xl border border-[#dcebe6] bg-white p-3.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#0B7A75] uppercase">
            <HelpCircle size={12} /> {label('check')}
          </div>
          <div className="mt-1 text-xs font-bold text-[#173f4a]">{displayCopy(whiteboard.understandingCheck.question)}</div>
          <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            {whiteboard.understandingCheck.options.map((opt, idx) => {
              const picked = selectedOpt === idx
              const isCorrect = idx === whiteboard.understandingCheck.correctIndex
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setSelectedOpt(idx)
                    if (isCorrect) {
                      setCelebrating(true)
                      window.setTimeout(() => setCelebrating(false), 2200)
                      onReward?.(label('correct'))
                    }
                  }}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                    selectedOpt !== null
                      ? isCorrect
                        ? 'border-[#1f8a65] bg-[#eaf7ef] text-[#1f8a65]'
                        : picked
                          ? 'border-[#c25e1a] bg-[#fff2e6] text-[#c25e1a]'
                          : 'border-[#edf2ef] text-[#758d90]'
                      : 'border-[#dce8e5] bg-[#f8fbfa] text-[#173f4a] hover:border-[#087ea4]'
                  }`}
                >
                  {displayCopy(opt)}
                </button>
              )
            })}
          </div>
          {selectedOpt !== null && (
            <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-[#f2faf7] px-3 py-2 text-xs text-[#0f686e]">
              <CheckCircle2 size={14} className="shrink-0 text-[#1f8a65]" />
              <span>{displayCopy(whiteboard.understandingCheck.explanation)}</span>
            </div>
          )}
        </div>
      )}

      {/* Universal Mini-Game */}
      {activeActivity === 'game' && whiteboard.miniGame && (
        <MiniGameRegistry
          game={whiteboard.miniGame}
          onWin={(msg) => onReward?.(msg)}
        />
      )}
    </div>
  )
}
