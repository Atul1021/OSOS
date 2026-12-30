import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Eye, EyeOff } from 'lucide-react'
import { t } from '../../../i18n/translations'
import type { LanguageCode } from '../../../types/gov'

export interface TutorCharacterConfig {
  id: string
  name: string
  roleLabel: string
  mode: 'ANIMATED_FRAMES' | 'STATIC_IMAGE' | 'RIVE' | 'VIDEO_API'
  idleImageUrl: string
  blinkImageUrl?: string | null
  talkImageUrl?: string | null
  riveUrl?: string | null
  pointerTipX: number
  pointerTipY: number
  voiceRate: number
  voicePitch: number
  voiceGender: 'FEMALE' | 'MALE' | 'AUTO'
  isDefault: boolean
  isActive: boolean
}

const DEFAULT_FALLBACK_CHARACTER: TutorCharacterConfig = {
  id: 'default-ananya',
  name: 'Ms. Ananya',
  roleLabel: 'Class X Teacher',
  mode: 'ANIMATED_FRAMES',
  idleImageUrl: '/sios-teacher.jpg',
  blinkImageUrl: '/sios-teacher-blink.jpg',
  talkImageUrl: '/sios-teacher-talk.jpg',
  pointerTipX: 10.6,
  pointerTipY: 23.0,
  voiceRate: 0.95,
  voicePitch: 1.0,
  voiceGender: 'FEMALE',
  isDefault: true,
  isActive: true,
}

export type TutorReaction = 'idle' | 'explaining' | 'pointing' | 'encouraging' | 'curious' | 'celebrating'

export function TutorPresenter({
  language,
  speaking,
  celebrating = false,
  reaction = 'idle',
  speechPulse = 0,
  mouthLevel,
  character,
  hidden,
  onToggleHide,
  compact = false,
}: {
  language: LanguageCode
  speaking: boolean
  celebrating?: boolean
  reaction?: TutorReaction
  pointAngleDeg?: number
  speechPulse?: number
  /** Real-time normalized vocal amplitude (0..1) from Web Audio AnalyserNode when neural TTS plays */
  mouthLevel?: number | null
  character?: TutorCharacterConfig | null
  hidden: boolean
  onToggleHide: () => void
  compact?: boolean
}) {
  const label = (key: string) => t(language, `board.${key}`)
  const activeChar = character ?? DEFAULT_FALLBACK_CHARACTER
  const [blinking, setBlinking] = useState(false)
  const [mouthOpen, setMouthOpen] = useState(false)
  const [pointingHigh, setPointingHigh] = useState(false)

  // Pointing arm gesture frame (available for both Ms. Ananya and Mr. Arjun animated sets)
  const pointImageUrl =
    activeChar.idleImageUrl === '/sios-teacher.jpg'
      ? '/sios-teacher-point.jpg'
      : activeChar.idleImageUrl === '/sios-teacher-male.jpg'
        ? '/sios-teacher-male-point.jpg'
        : null

  // Preload animation frames so swaps are 100% instant & flicker-free
  useEffect(() => {
    const urls = [
      activeChar.idleImageUrl,
      activeChar.blinkImageUrl,
      activeChar.talkImageUrl,
      pointImageUrl,
    ].filter((u): u is string => Boolean(u))
    urls.forEach((url) => {
      const img = new Image()
      img.src = url
    })
  }, [activeChar.idleImageUrl, activeChar.blinkImageUrl, activeChar.talkImageUrl, pointImageUrl])

  // Raise & lower pointer arm naturally while actively speaking/explaining
  useEffect(() => {
    if (!speaking || !pointImageUrl) {
      setPointingHigh(false)
      return
    }
    setPointingHigh(true)
    let alive = true
    let timerId: number | undefined
    const cycle = () => {
      const wait = 1600 + Math.random() * 1400
      timerId = window.setTimeout(() => {
        if (!alive) return
        setPointingHigh((prev) => !prev)
        cycle()
      }, wait)
    }
    cycle()
    return () => {
      alive = false
      if (timerId) window.clearTimeout(timerId)
    }
  }, [speaking, pointImageUrl])

  // Natural blinking every 3.0 - 5.2 seconds when blink frame is available
  useEffect(() => {
    if (!activeChar.blinkImageUrl || activeChar.mode === 'STATIC_IMAGE') {
      setBlinking(false)
      return
    }
    let alive = true
    let timeoutId: number | undefined
    const scheduleBlink = () => {
      const wait = 3000 + Math.random() * 2200
      timeoutId = window.setTimeout(() => {
        if (!alive) return
        setBlinking(true)
        window.setTimeout(() => {
          if (!alive) return
          setBlinking(false)
          scheduleBlink()
        }, 145)
      }, wait)
    }
    scheduleBlink()
    return () => {
      alive = false
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [activeChar.blinkImageUrl, activeChar.mode])

  // Natural talking mouth cadence when speaking without live neural audio waveform
  useEffect(() => {
    if (!speaking || !activeChar.talkImageUrl || activeChar.mode === 'STATIC_IMAGE' || mouthLevel !== null && mouthLevel !== undefined) {
      if (!speaking) setMouthOpen(false)
      return
    }
    let alive = true
    let timerId: number | undefined
    let open = true
    const tick = () => {
      if (!alive) return
      setMouthOpen(open)
      open = !open
      const delay = open ? 115 + Math.random() * 75 : 155 + Math.random() * 95
      timerId = window.setTimeout(tick, delay)
    }
    tick()
    return () => {
      alive = false
      if (timerId) window.clearTimeout(timerId)
    }
  }, [speaking, activeChar.talkImageUrl, activeChar.mode, mouthLevel])

  // Real-time amplitude-driven mouth state when neural TTS MP3 is playing
  useEffect(() => {
    if (!speaking || mouthLevel === null || mouthLevel === undefined) return
    setMouthOpen(mouthLevel > 0.14)
  }, [speaking, mouthLevel])

  // Immediate mouth pulse on exact spoken word boundary when browser emits it
  useEffect(() => {
    if (!speaking || !activeChar.talkImageUrl || speechPulse === 0) return
    setMouthOpen(true)
    const id = window.setTimeout(() => setMouthOpen(false), 110)
    return () => window.clearTimeout(id)
  }, [speechPulse, speaking, activeChar.talkImageUrl])

  if (hidden) {
    return (
      <button
        type="button"
        onClick={onToggleHide}
        className="inline-flex items-center gap-1 rounded-full border border-[#d6ece5] bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#0B7A75] shadow-xs hover:bg-[#f2faf7]"
      >
        <Eye size={12} /> {label('showTutor')}
      </button>
    )
  }

  // Layer priority: blink > real-time lip-sync (pointing frame has arm raised + open talking mouth) > idle
  const showBlink = Boolean(blinking && activeChar.blinkImageUrl && activeChar.mode !== 'STATIC_IMAGE')
  const showPoint = Boolean(!showBlink && speaking && mouthOpen && pointingHigh && pointImageUrl && activeChar.mode !== 'STATIC_IMAGE')
  const showTalk = Boolean(!showBlink && speaking && mouthOpen && !showPoint && activeChar.talkImageUrl && activeChar.mode !== 'STATIC_IMAGE')

  const effectiveReaction: TutorReaction = celebrating
    ? 'celebrating'
    : speaking
      ? reaction === 'pointing'
        ? 'pointing'
        : 'explaining'
      : reaction

  const motionPose = (() => {
    switch (effectiveReaction) {
      case 'celebrating':
        return { y: [0, -7, 0, -4, 0], rotate: [0, -2, 1.8, 0], scale: [1, 1.025, 1] }
      case 'encouraging':
        return { y: [0, -4, 0], rotate: [0, -1.4, 0.8, 0], scale: [1, 1.015, 1] }
      case 'pointing':
        return { x: [0, -3.5, 0], y: [0, -2, 0], rotate: [0, -1.8, -0.4, 0] }
      case 'curious':
        return { y: [0, -1.5, 0], rotate: [0, 1.8, 0.8, 0] }
      case 'explaining':
        return { y: [0, -2.5, 0], rotate: [0, -1.1, 0.7, 0], scale: [1, 1.014, 1] }
      default:
        return { y: [0, -1.2, 0] }
    }
  })()

  const motionDuration =
    effectiveReaction === 'celebrating'
      ? 0.95
      : effectiveReaction === 'encouraging'
        ? 1.5
        : effectiveReaction === 'pointing' || effectiveReaction === 'explaining'
          ? 2.0
          : 3.6

  const reactionEmoji =
    effectiveReaction === 'celebrating'
      ? '🎉'
      : effectiveReaction === 'encouraging'
        ? '👍'
        : effectiveReaction === 'curious'
          ? '💡'
          : null

  return (
    <div
      className={`group relative flex shrink-0 flex-col items-center justify-end select-none ${
        compact ? 'w-[140px]' : 'w-[178px] sm:w-[196px]'
      }`}
    >
      {!compact && reactionEmoji && (
        <motion.span
          key={effectiveReaction}
          initial={{ opacity: 0, y: 6, scale: 0.7 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          className="pointer-events-none absolute top-2 left-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-[#dcebe6] bg-white text-sm shadow-sm"
        >
          {reactionEmoji}
        </motion.span>
      )}
      {!compact && (
        <button
          type="button"
          onClick={onToggleHide}
          title={label('hideTutor')}
          className="absolute top-1 right-1 z-20 grid h-6 w-6 place-items-center rounded-full border border-[#e3efec] bg-white/95 text-[#7a9497] opacity-0 shadow-xs transition group-hover:opacity-100 hover:text-[#0B7A75]"
        >
          <EyeOff size={11} />
        </button>
      )}

      {/* Multi-frame animated classroom teacher (pure white blends seamlessly into dot-grid) */}
      <motion.div
        className="relative w-full"
        style={{ transformOrigin: '55% 100%' }}
        animate={motionPose}
        transition={{
          repeat: Infinity,
          duration: motionDuration,
          ease: 'easeInOut',
        }}
      >
        {/* Base idle frame */}
        <img
          src={activeChar.idleImageUrl}
          alt={activeChar.name}
          draggable={false}
          className={`pointer-events-none block h-auto w-full object-contain mix-blend-multiply ${
            showBlink || showTalk || showPoint ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* Raised pointing arm gesture frame (smooth hand/stick motion while explaining) */}
        {pointImageUrl && (
          <img
            src={pointImageUrl}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`pointer-events-none absolute inset-0 block h-full w-full object-contain mix-blend-multiply ${
              showPoint ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* Talking mouth frame (stacked directly over base for 0ms flicker-free swap) */}
        {activeChar.talkImageUrl && (
          <img
            src={activeChar.talkImageUrl}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`pointer-events-none absolute inset-0 block h-full w-full object-contain mix-blend-multiply ${
              showTalk ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* Blinking eyes frame (stacked directly over base) */}
        {activeChar.blinkImageUrl && (
          <img
            src={activeChar.blinkImageUrl}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`pointer-events-none absolute inset-0 block h-full w-full object-contain mix-blend-multiply ${
              showBlink ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* Subtle glowing pulse right at the wooden pointer tip while explaining */}
        {speaking && (
          <motion.span
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#00bfa6] bg-[#00bfa6]/20"
            style={{ left: `${activeChar.pointerTipX}%`, top: `${activeChar.pointerTipY}%` }}
            animate={{ scale: [0.85, 1.75, 0.85], opacity: [0.95, 0.15, 0.95] }}
            transition={{ repeat: Infinity, duration: 1.25, ease: 'easeInOut' }}
          />
        )}
      </motion.div>
    </div>
  )
}
