import { useUiCopy } from '../../../../i18n/useUiCopy'
import { MapPin } from 'lucide-react'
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
    <div className="space-y-2.5 rounded-2xl border border-[#e5eeec] bg-white p-4">
      {events.map((ev) => {
        const active = ev.id === scene.highlightTarget.id
        return (
          <div
            key={ev.id}
            className={`flex gap-3 rounded-xl border p-3 ${
              active ? 'border-[#087ea4] bg-[#eaf7f2]' : 'border-[#edf2ef] bg-[#f8fbfa]'
            }`}
          >
            <span className="h-fit rounded-lg bg-[#087ea4] px-2.5 py-1 text-[11px] font-extrabold text-white">
              {displayCopy(ev.year)}
            </span>
            <div>
              <div className="text-xs font-bold text-[#173f4a]">{displayCopy(ev.title)}</div>
              <p className="mt-0.5 text-[11px] text-[#5c787b]">{displayCopy(ev.detail)}</p>
            </div>
          </div>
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

  return (
    <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-4">
      {data.title && <h4 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">{displayCopy(data.title)}</h4>}
      <p className="rounded-xl bg-[#f8fbfa] p-3.5 text-xs leading-relaxed text-[#173f4a]">{displayCopy(data.passage)}</p>
      {highlights.length > 0 && (
        <div className="space-y-1.5">
          {highlights.map((h) => (
            <div key={h.id} className="rounded-lg bg-[#eaf7f2] px-3 py-1.5 text-[11px] text-[#0f686e]">
              <b>{displayCopy(h.phrase)}:</b> {displayCopy(h.note)}
            </div>
          ))}
        </div>
      )}
    </div>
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
    <div className="rounded-2xl bg-[#102e3a] p-5 text-white shadow-sm">
      <div className="mb-3 border-b border-white/15 pb-2 font-[Manrope] text-sm font-extrabold text-[#7be0d0]">
        {data.heading ?? scene.sceneTitle}
      </div>
      <ul className="space-y-2 text-xs">
        {lines.map((ln) => (
          <li
            key={ln.id}
            className={`rounded-lg px-2.5 py-1.5 ${
              ln.highlight || ln.id === scene.highlightTarget.id ? 'bg-white/15 font-semibold text-[#fde047]' : 'text-white/90'
            }`}
          >
            • {displayCopy(ln.text)}
          </li>
        ))}
      </ul>
    </div>
  )
}
