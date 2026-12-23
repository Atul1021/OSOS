import { useUiCopy } from '../../i18n/useUiCopy'
import { languageCode, t } from '../../i18n/translations'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  HelpCircle,
  Maximize2,
  Minimize2,
  Pause,
  RotateCcw,
  Volume2,
} from 'lucide-react'
import { MiniGameRegistry } from './whiteboard/games/MiniGameRegistry'
import { VisualRendererRegistry } from './whiteboard/renderers/VisualRendererRegistry'
import { TutorPresenter } from './whiteboard/TutorPresenter'
import type { WhiteboardState } from './whiteboard/types'

export type { WhiteboardState as WhiteboardData }

export function InteractiveWhiteboardStage({
  whiteboard,
  lang,
  onReward,
}: {
  whiteboard: WhiteboardState
  lang: string
  onReward?: (msg: string) => void
}) {
  const { displayCopy } = useUiCopy()
  const language = languageCode(lang.toLowerCase())
  const label = (key: string) => t(language, `board.${key}`)
  const scenes = whiteboard.scenes?.length ? whiteboard.scenes : []
  const [sceneIdx, setSceneIdx] = useState(0)
  const [speaking, setSpeaking] = useState(false)
  const [hideTutor, setHideTutor] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [activeActivity, setActiveActivity] = useState<'none' | 'quiz' | 'game'>('none')
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null)

  useEffect(() => {
    setSceneIdx(0)
    setSelectedOpt(null)
    setActiveActivity('none')
    setSpeaking(false)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [whiteboard.updatedAt, whiteboard.title, language])

  const activeScene = scenes[sceneIdx] ?? scenes[0]
  if (!activeScene) return null

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = `${language}-IN`
    utter.onstart = () => setSpeaking(true)
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utter)
  }

  const goScene = (nextIdx: number) => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setSpeaking(false)
    setSceneIdx(nextIdx)
  }

  return (
    <div
      className={`flex flex-col gap-3 ${
        fullscreen ? 'fixed inset-0 z-50 overflow-y-auto bg-[#fbfdfc] p-6' : ''
      }`}
    >
      {/* Scene Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            {t(language, 'board.scene', { current: sceneIdx + 1, total: scenes.length })} · {displayCopy(whiteboard.currentConcept)}
          </div>
          <h3 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">
            {displayCopy(activeScene.sceneTitle)}
          </h3>
          <p className="text-[11px] text-[#6f8689]">{displayCopy(activeScene.learningObjective)}</p>
        </div>

        <button
          type="button"
          onClick={() => setFullscreen(!fullscreen)}
          title={label(fullscreen ? 'exitFullscreen' : 'fullscreen')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#e5eeec] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#5b7477] hover:text-[#087ea4]"
        >
          {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          {label(fullscreen ? 'exit' : 'fullscreen')}
        </button>
      </div>

      {/* Primary Visual Teaching Stage + Laser Pointer + Fixed-Corner Tutor */}
      <div className="relative rounded-2xl border border-[#e5eeec] bg-white p-3 shadow-xs">
        <div className="relative">
          <VisualRendererRegistry scene={activeScene} />

          {/* Animated Laser Pointer Highlight */}
          <motion.div
            animate={{
              left: `${Math.min(90, Math.max(10, activeScene.highlightTarget.xPct ?? 50))}%`,
              top: `${Math.min(88, Math.max(12, activeScene.highlightTarget.yPct ?? 50))}%`,
            }}
            transition={{ type: 'spring', stiffness: 120, damping: 16 }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          >
            <span className="relative flex h-4 w-4">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#fde047] opacity-75" />
              <span className="relative inline-flex h-4 w-4 rounded-full border-2 border-white bg-[#ef4444] shadow-md" />
            </span>
          </motion.div>
        </div>

        {/* Fixed Corner Tutor Presenter */}
        <div className="mt-3 flex justify-end">
          <TutorPresenter
            language={language}
            speaking={speaking}
            narration={activeScene.narration}
            hidden={hideTutor}
            onToggleSpeak={() => speakText(activeScene.narration)}
            onToggleHide={() => setHideTutor(!hideTutor)}
          />
        </div>
      </div>

      {/* Concise Explanation Below Main Visual */}
      <div className="rounded-xl border border-[#e5eeec] bg-white px-4 py-3 text-xs leading-relaxed text-[#315659]">
        {activeScene.shortExplanation}
      </div>

      {/* Bottom Teaching Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5eeec] bg-white px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={sceneIdx === 0}
            onClick={() => goScene(sceneIdx - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#e5eeec] px-2.5 py-1.5 text-[11px] font-semibold text-[#173f4a] disabled:opacity-40"
          >
            <ChevronLeft size={13} /> {label('previous')}
          </button>
          <button
            type="button"
            disabled={sceneIdx >= scenes.length - 1}
            onClick={() => goScene(sceneIdx + 1)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#087ea4] px-2.5 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40"
          >
            {label('next')} <ChevronRight size={13} />
          </button>
          <button
            type="button"
            onClick={() => speakText(activeScene.narration)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#e5eeec] px-2.5 py-1.5 text-[11px] font-semibold text-[#087ea4]"
          >
            {speaking ? <Pause size={12} /> : <Volume2 size={12} />}
            {label(speaking ? 'pause' : 'speak')}
          </button>
          <button
            type="button"
            onClick={() => {
              goScene(0)
              setSelectedOpt(null)
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#e5eeec] px-2.5 py-1.5 text-[11px] font-semibold text-[#5b7477]"
          >
            <RotateCcw size={12} /> {label('replay')}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveActivity(activeActivity === 'quiz' ? 'none' : 'quiz')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
              activeActivity === 'quiz' ? 'bg-[#087ea4] text-white' : 'bg-[#eaf7f2] text-[#087ea4]'
            }`}
          >
            <HelpCircle size={12} /> {label('check')}
          </button>
          {whiteboard.miniGame && (
            <button
              type="button"
              onClick={() => setActiveActivity(activeActivity === 'game' ? 'none' : 'game')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                activeActivity === 'game' ? 'bg-[#087ea4] text-white' : 'bg-[#f4f9f7] text-[#173f4a]'
              }`}
            >
              <Gamepad2 size={12} /> {label('miniGame')}
            </button>
          )}
        </div>
      </div>

      {/* Understanding Check */}
      {activeActivity === 'quiz' && whiteboard.understandingCheck && (
        <div className="rounded-xl border border-[#e5eeec] bg-white p-4">
          <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            {label('check')}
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
                    if (isCorrect) onReward?.(label('correct'))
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
