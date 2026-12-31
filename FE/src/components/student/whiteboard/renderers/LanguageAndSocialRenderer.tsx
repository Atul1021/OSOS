import { useUiCopy } from '../../../../i18n/useUiCopy'
import { motion } from 'framer-motion'
import { BookOpen, MapPin } from 'lucide-react'
import type { TeachingScene } from '../types'

export function ComparisonBoardRenderer({ scene }: { scene: TeachingScene }) {
  const { ui, displayCopy } = useUiCopy()
  const data = scene.visualData as {
    leftTitle?: string
    rightTitle?: string
    rows?: { id: string; aspect: string; left: string; right: string }[]
  }
  const rows = Array.isArray(data.rows) ? data.rows : []

  return (
    <div className="overflow-x-auto rounded-2xl border border-[#e5eeec] bg-white">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[#e5eeec] bg-[#f4fbf8] text-[11px] font-bold text-[#087ea4]">
            <th className="px-3.5 py-2.5">{ui('ui.aspect')}</th>
            <th className="px-3.5 py-2.5">{data.leftTitle ?? ui('ui.concept-a')}</th>
            <th className="px-3.5 py-2.5">{data.rightTitle ?? ui('ui.concept-b')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className={`border-b border-[#f1f5f3] ${r.id === scene.highlightTarget.id ? 'bg-[#eaf7f2]' : ''}`}
            >
              <td className="px-3.5 py-2.5 font-bold text-[#173f4a]">{displayCopy(r.aspect)}</td>
              <td className="px-3.5 py-2.5 text-[#45676a]">{displayCopy(r.left)}</td>
              <td className="px-3.5 py-2.5 text-[#45676a]">{displayCopy(r.right)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function HistoricalTimelineRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as {
    events?: { id: string; year: string; title: string; detail: string }[]
  }
  const events = Array.isArray(data.events) ? data.events : []

  return (
    <div className="relative space-y-2.5 rounded-2xl border border-[#dcebe6] bg-white p-4">
      <div className="pointer-events-none absolute top-7 bottom-7 left-[30px] w-0.5 bg-gradient-to-b from-[#0B7A75] via-[#7be0d0] to-[#dcebe6]" />
      {events.map((ev, idx) => {
        const active = ev.id === scene.highlightTarget.id
        return (
          <motion.div
            key={ev.id}
            data-board-active={active ? 'true' : undefined}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.12, duration: 0.32 }}
            className={`relative flex items-start gap-3 rounded-xl border p-3 transition ${
              active
                ? 'border-[#0B7A75] bg-[#eaf9f5] ring-2 ring-[#00bfa6]/30'
                : 'border-[#e8f0ed] bg-[#f9fcfb]'
            }`}
          >
            <span className="relative z-10 h-fit shrink-0 rounded-lg bg-[#0B7A75] px-2.5 py-1 text-[10.5px] font-extrabold text-white shadow-xs">
              {displayCopy(ev.year)}
            </span>
            <div>
              <div className="text-xs font-extrabold text-[#173f4a]">{displayCopy(ev.title)}</div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#527175]">{displayCopy(ev.detail)}</p>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

export function GeographyMapRenderer({ scene }: { scene: TeachingScene }) {
  const { ui, displayCopy } = useUiCopy()
  const data = scene.visualData as {
    region?: string
    features?: { id: string; name: string; category: string; detail: string; xPct: number; yPct: number }[]
  }
  const features = Array.isArray(data.features) ? data.features : []

  return (
    <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[#173f4a]">{ui('ui.map-explorer')}{' '} {data.region ?? ui('ui.india')}</span>
        <span className="text-[10px] font-semibold text-[#087ea4]">{displayCopy(features.length)} {' '}{ui('ui.features')}</span>
      </div>
      <div className="relative h-44 overflow-hidden rounded-xl bg-gradient-to-br from-[#e4f5f0] to-[#cfe9f2]">
        {features.map((f) => {
          const active = f.id === scene.highlightTarget.id
          return (
            <div
              key={f.id}
              style={{ left: `${Math.min(85, Math.max(10, f.xPct))}%`, top: `${Math.min(82, Math.max(12, f.yPct))}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[10px] font-bold shadow-xs ${
                active ? 'bg-[#087ea4] text-white ring-2 ring-[#fde047]' : 'bg-white text-[#173f4a]'
              }`}
            >
              <MapPin size={10} className="mr-1 inline" />
              {displayCopy(f.name)}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function SentenceBuilderRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as {
    sentence?: string
    tokens?: { id: string; word: string; role: string; color?: string }[]
  }
  const tokens = Array.isArray(data.tokens) ? data.tokens : []

  return (
    <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-4">
      {data.sentence && <div className="text-sm font-bold text-[#173f4a]">{displayCopy(data.sentence)}</div>}
      <div className="flex flex-wrap gap-2">
        {tokens.map((t) => {
          const active = t.id === scene.highlightTarget.id
          return (
            <div
              key={t.id}
              className={`rounded-xl border px-3 py-2 text-center ${
                active ? 'border-[#087ea4] bg-[#eaf7f2] ring-2 ring-[#00bfa6]/40' : 'border-[#dce8e5] bg-[#f8fbfa]'
              }`}
            >
              <div className="text-xs font-extrabold text-[#173f4a]">{displayCopy(t.word)}</div>
              <div className="text-[10px] font-bold text-[#087ea4]">{displayCopy(t.role)}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function ReadingPassageRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as {
    title?: string
    passage?: string
    highlights?: { id: string; phrase: string; note: string }[]
  }
  const highlights = Array.isArray(data.highlights) ? data.highlights : []
  const passageText = displayCopy(data.passage ?? '')

  // Highlight the first matching key phrase inline with a warm animated marker sweep
  const primaryPhrase = highlights[0]?.phrase ? displayCopy(highlights[0].phrase) : ''
  const renderedPassage = (() => {
    if (!primaryPhrase || primaryPhrase.length < 3) return passageText
    const idx = passageText.toLowerCase().indexOf(primaryPhrase.toLowerCase())
    if (idx === -1) return passageText
    const before = passageText.slice(0, idx)
    const match = passageText.slice(idx, idx + primaryPhrase.length)
    const after = passageText.slice(idx + primaryPhrase.length)
    return (
      <>
        {before}
        <motion.mark
          initial={{ backgroundSize: '0% 100%' }}
          animate={{ backgroundSize: '100% 100%' }}
          transition={{ duration: 0.7, delay: 0.25, ease: 'easeOut' }}
          className="rounded-sm bg-transparent px-1 font-semibold text-[#173f4a]"
          style={{
            backgroundImage: 'linear-gradient(120deg, #fef08a 0%, #fde047 100%)',
            backgroundRepeat: 'no-repeat',
          }}
        >
          {match}
        </motion.mark>
        {after}
      </>
    )
  })()

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-3"
    >
      {data.title && (
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#e6f5f2] text-[#0B7A75]">
            <BookOpen size={13} />
          </span>
          <h4 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">{displayCopy(data.title)}</h4>
        </div>
      )}
      <p className="rounded-2xl border-l-4 border-[#0B7A75] bg-[#fdfdf9] p-4 font-serif text-[13px] leading-7 text-[#1c3c46] shadow-xs">
        “{renderedPassage}”
      </p>
      {highlights.length > 0 && (
        <div className="space-y-1.5">
          {highlights.map((h, idx) => (
            <motion.div
              key={h.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + idx * 0.12 }}
              className="flex items-start gap-2 rounded-xl border border-[#d6ede7] bg-[#effaf7] px-3 py-2 text-[11px] text-[#0f5c5c]"
            >
              <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-[#0B7A75]" />
              <span>
                <b className="font-bold">{displayCopy(h.phrase)}:</b> {displayCopy(h.note)}
              </span>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  )
}

export function HandwrittenBoardRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as {
    heading?: string
    lines?: { id: string; text: string; highlight?: boolean }[]
  }
  const lines = Array.isArray(data.lines) ? data.lines : []

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="rounded-2xl border-4 border-[#0d4d4d]/40 bg-gradient-to-br from-[#0f3440] to-[#0a2630] p-5 text-white shadow-md"
    >
      <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-2">
        <span className="font-[Manrope] text-sm font-extrabold tracking-wide text-[#7be0d0]">
          {data.heading ?? scene.sceneTitle}
        </span>
        <span className="h-2 w-2 rounded-full bg-[#7be0d0]" />
      </div>
      <ul className="space-y-2 text-xs">
        {lines.map((ln, idx) => {
          const isHot = ln.highlight || ln.id === scene.highlightTarget.id
          return (
            <motion.li
              key={ln.id}
              data-board-active={isHot ? 'true' : undefined}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.14 + idx * 0.14, duration: 0.3 }}
              className={`rounded-lg px-3 py-1.5 leading-relaxed ${
                isHot ? 'border-l-2 border-[#fde047] bg-white/12 font-semibold text-[#fef08a]' : 'text-white/90'
              }`}
            >
              • {displayCopy(ln.text)}
            </motion.li>
          )
        })}
      </ul>
    </motion.div>
  )
}
