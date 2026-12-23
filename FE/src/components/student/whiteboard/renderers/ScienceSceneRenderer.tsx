import { useUiCopy } from '../../../../i18n/useUiCopy'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import type { TeachingScene } from '../types'

export function IllustratedSceneRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as {
    sceneKey?: string
    caption?: string
    labels?: { id: string; text: string; xPct: number; yPct: number }[]
  }
  const sceneKey = data.sceneKey ?? 'generic'
  const labels = Array.isArray(data.labels) ? data.labels : []

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e2a36] to-[#123d4e] p-4 text-white">
      <svg viewBox="0 0 360 160" className="h-44 w-full">
        {sceneKey === 'water-cycle' ? (
          <>
            <rect x="0" y="122" width="360" height="38" fill="#087ea4" opacity="0.65" />
            <motion.circle cx="52" cy="36" r="20" fill="#fbbf24" animate={{ scale: [1, 1.07, 1] }} transition={{ repeat: Infinity, duration: 2.5 }} />
            <motion.path d="M 85 118 Q 95 85 115 62" fill="none" stroke="#7be0d0" strokeWidth="2.5" strokeDasharray="4 3" animate={{ strokeDashoffset: [0, -14] }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }} />
            <ellipse cx="190" cy="42" rx="44" ry="18" fill="#e2e8f0" />
            <ellipse cx="220" cy="46" rx="34" ry="15" fill="#cbd5e1" />
            {[178, 198, 218].map((x, idx) => (
              <motion.line key={x} x1={x} y1="64" x2={x - 4} y2="112" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 4" animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 1.2 + idx * 0.2 }} />
            ))}
          </>
        ) : sceneKey === 'earth-rotation' || sceneKey === 'day-night' ? (
          <>
            <motion.circle cx="62" cy="80" r="24" fill="#fbbf24" animate={{ scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: 2.5 }} />
            {[62, 80, 98].map((y) => (
              <motion.line key={y} x1="94" y1={y} x2="152" y2={y} stroke="#fde68a" strokeWidth="1.6" strokeDasharray="5 4" animate={{ strokeDashoffset: [0, -18] }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }} />
            ))}
            <g transform="translate(210,80)">
              <line x1="14" y1="-44" x2="-14" y2="44" stroke="#5eead4" strokeWidth="1.8" strokeDasharray="3 2" />
              <circle r="32" fill="#087ea4" />
              <path d="M 0 -32 A 32 32 0 0 1 0 32 Z" fill="#081b24" opacity="0.72" />
            </g>
          </>
        ) : (
          <>
            <circle cx="180" cy="80" r="46" fill="#087ea4" opacity="0.35" />
            <circle cx="180" cy="80" r="28" fill="#00bfa6" opacity="0.55" />
          </>
        )}
      </svg>

      {labels.map((lb) => {
        const isHighlighted = lb.id === scene.highlightTarget.id
        return (
          <div
            key={lb.id}
            style={{ left: `${Math.min(82, Math.max(8, lb.xPct))}%`, top: `${Math.min(82, Math.max(10, lb.yPct))}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg px-2 py-0.5 text-[10px] font-bold shadow-sm transition ${
              isHighlighted ? 'bg-[#fde047] text-[#102e3a] ring-2 ring-white' : 'bg-white/90 text-[#173f4a]'
            }`}
          >
            {displayCopy(lb.text)}
          </div>
        )
      })}
      {data.caption && <p className="mt-2 text-center text-[11px] text-[#bfe8e0]">{data.caption}</p>}
    </div>
  )
}

export function ScientificProcessRenderer({ scene }: { scene: TeachingScene }) {
  const { ui, displayCopy } = useUiCopy()
  const data = scene.visualData as {
    stages?: { id: string; title: string; detail: string; badge?: string }[]
  }
  const stages = Array.isArray(data.stages) ? data.stages : []

  return (
    <div className="flex flex-wrap items-center gap-2">
      {stages.map((st, idx) => {
        const active = st.id === scene.highlightTarget.id
        return (
          <div key={st.id} className="flex items-center gap-2">
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              className={`w-40 rounded-xl border p-3 transition ${
                active ? 'border-[#087ea4] bg-[#eaf7f2] shadow-sm' : 'border-[#e5eeec] bg-white'
              }`}
            >
              <span className="rounded-full bg-[#087ea4]/10 px-2 py-0.5 text-[9px] font-bold text-[#087ea4]">
                {st.badge ?? ui('ui.step-value1', { value1: idx + 1 })}
              </span>
              <div className="mt-1.5 text-xs font-extrabold text-[#173f4a]">{displayCopy(st.title)}</div>
              <p className="mt-0.5 text-[11px] text-[#5c787b]">{displayCopy(st.detail)}</p>
            </motion.div>
            {idx < stages.length - 1 && <ArrowRight size={14} className="shrink-0 text-[#00bfa6]" />}
          </div>
        )
      })}
    </div>
  )
}

export function ConceptMapRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as {
    center?: string
    branches?: { id: string; label: string; detail: string }[]
  }
  const branches = Array.isArray(data.branches) ? data.branches : []

  return (
    <div className="rounded-2xl border border-[#e5eeec] bg-[#f8fbfa] p-4">
      <div className="mx-auto w-fit rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-extrabold text-white shadow-xs">
        {data.center ?? scene.sceneTitle}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {branches.map((b) => {
          const active = b.id === scene.highlightTarget.id
          return (
            <div
              key={b.id}
              className={`rounded-xl border p-3 transition ${
                active ? 'border-[#087ea4] bg-[#eaf7f2]' : 'border-[#dcebe6] bg-white'
              }`}
            >
              <div className="text-xs font-bold text-[#173f4a]">{displayCopy(b.label)}</div>
              <p className="mt-0.5 text-[11px] text-[#5c787b]">{displayCopy(b.detail)}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function SafeSvgRenderer({ scene }: { scene: TeachingScene }) {
  const svgMarkup = typeof scene.visualData.svgMarkup === 'string' ? scene.visualData.svgMarkup : ''
  if (!svgMarkup.startsWith('<svg')) {
    return (
      <div className="rounded-xl border border-[#e5eeec] bg-white p-4 text-xs text-[#436467]">
        {scene.shortExplanation}
      </div>
    )
  }
  return (
    <div
      className="flex justify-center rounded-2xl border border-[#e5eeec] bg-white p-4"
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  )
}
