import { useUiCopy } from '../../../i18n/useUiCopy'
import { t } from '../../../i18n/translations'
import type { LanguageCode } from '../../../types/gov'
import { Eye, EyeOff, Pause, Play } from 'lucide-react'
import { motion } from 'framer-motion'

export function TutorPresenter({
  language,
  speaking,
  narration,
  hidden,
  onToggleSpeak,
  onToggleHide,
}: {
  language: LanguageCode
  speaking: boolean
  narration: string
  hidden: boolean
  onToggleSpeak: () => void
  onToggleHide: () => void
}) {
  const { displayCopy } = useUiCopy()
  const label = (key: string) => t(language, `board.${key}`)
  if (hidden) {
    return (
      <button
        type="button"
        onClick={onToggleHide}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#d6ece5] bg-white px-3 py-1.5 text-[11px] font-bold text-[#087ea4] shadow-sm hover:bg-[#f2faf7]"
      >
        <Eye size={12} /> {label('showTutor')}
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-[#d6ece5] bg-white/95 p-2 pr-3 shadow-md backdrop-blur-xs">
      <div className="relative h-11 w-11 shrink-0">
        {speaking && (
          <motion.span
            className="absolute -inset-1 rounded-full border-2 border-[#00bfa6]"
            animate={{ scale: [1, 1.14, 1], opacity: [0.9, 0.35, 0.9] }}
            transition={{ repeat: Infinity, duration: 1.2 }}
          />
        )}
        <img
          src="/tutor-avatar.jpg"
          alt={label('tutor')}
          className="h-11 w-11 rounded-full border border-[#cce9df] object-cover"
        />
        <span
          className={`absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white ${
            speaking ? 'bg-[#00bfa6]' : 'bg-[#087ea4]'
          }`}
        />
      </div>

      <div className="min-w-0 max-w-[200px]">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-extrabold tracking-wide text-[#087ea4] uppercase">
            {label('tutor')}
          </span>
          {speaking && (
            <span className="flex items-end gap-0.5">
              {[4, 8, 5, 9].map((h, i) => (
                <motion.i
                  key={i}
                  className="w-0.5 rounded-full bg-[#00bfa6]"
                  animate={{ height: [3, h, 3] }}
                  transition={{ repeat: Infinity, duration: 0.5, delay: i * 0.1 }}
                />
              ))}
            </span>
          )}
        </div>
        <p className="truncate text-[11px] font-medium text-[#315659]" title={displayCopy(narration)}>
          {displayCopy(narration)}
        </p>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleSpeak}
          title={label(speaking ? 'pauseNarration' : 'narration')}
          className="grid h-7 w-7 place-items-center rounded-lg bg-[#087ea4] text-white hover:bg-[#066b8c]"
        >
          {speaking ? <Pause size={12} /> : <Play size={12} fill="currentColor" />}
        </button>
        <button
          type="button"
          onClick={onToggleHide}
          title={label('hideTutor')}
          className="grid h-7 w-7 place-items-center rounded-lg text-[#758d90] hover:bg-[#f2faf7]"
        >
          <EyeOff size={12} />
        </button>
      </div>
    </div>
  )
}
