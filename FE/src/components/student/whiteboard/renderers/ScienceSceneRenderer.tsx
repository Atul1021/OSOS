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
    <div className="relative flex flex-col gap-2 py-1">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr">
        {stages.map((st, idx) => {
          const active = st.id === scene.highlightTarget.id
          return (
            <div key={st.id} className="relative flex items-stretch gap-2">
              <motion.div
                data-board-active={active ? 'true' : undefined}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: idx * 0.14, duration: 0.35, ease: 'easeOut' }}
                className={`relative flex-1 rounded-2xl border p-3.5 shadow-xs transition ${
                  active
                    ? 'border-[#0B7A75] bg-gradient-to-br from-[#eaf9f5] to-white ring-2 ring-[#00bfa6]/35'
                    : 'border-[#dcebe6] bg-white hover:border-[#9fd1c7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex h-5 items-center rounded-full px-2 text-[9.5px] font-extrabold tracking-wide uppercase ${
                    active ? 'bg-[#0B7A75] text-white' : 'bg-[#eaf6f3] text-[#0B7A75]'
                  }`}>
                    {st.badge ?? ui('ui.step-value1', { value1: idx + 1 })}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#8fb0ab]">0{idx + 1}</span>
                </div>
                <div className="mt-2 text-xs font-extrabold text-[#173f4a]">{displayCopy(st.title)}</div>
                <p className="mt-1 text-[11px] leading-snug text-[#537276]">{displayCopy(st.detail)}</p>
              </motion.div>
              {idx < stages.length - 1 && (
                <motion.div
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.14 + 0.1 }}
                  className="hidden items-center lg:flex"
                >
                  <ArrowRight size={15} className="shrink-0 text-[#0B7A75]" />
                </motion.div>
              )}
            </div>
          )
        })}
      </div>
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
  const count = branches.length

  const accents = [
    { ring: '#0B7A75', bg: 'from-[#edf9f6] to-white', badge: 'bg-[#0B7A75] text-white' },
    { ring: '#087EA4', bg: 'from-[#edf6fa] to-white', badge: 'bg-[#087EA4] text-white' },
    { ring: '#0E9F8B', bg: 'from-[#eefaf8] to-white', badge: 'bg-[#0E9F8B] text-white' },
    { ring: '#1F6F8B', bg: 'from-[#eef5f8] to-white', badge: 'bg-[#1F6F8B] text-white' },
  ]

  // Compute balanced branch x-anchor percentages for clean animated SVG connectors
  const branchAnchors = branches.map((_, idx) => {
    if (count === 1) return 50
    if (count === 2) return idx === 0 ? 25 : 75
    if (count === 3) return [17, 50, 83][idx]
    return ((idx + 0.5) / count) * 100
  })

  const gridColsClass =
    count === 1
      ? 'grid-cols-1 max-w-sm mx-auto'
      : count === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : count === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2'

  return (
    <div className="flex flex-col items-center py-1">
      {/* Central Hub Node */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative z-10 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0B7A75] to-[#087EA4] px-5 py-2.5 text-center text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(11,122,117,0.28)]"
      >
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#7be0d0]" />
        <span>{displayCopy(data.center ?? scene.sceneTitle)}</span>
      </motion.div>

      {/* Animated Curved SVG Connectors (desktop balanced tree) */}
      {count > 0 && count <= 3 && (
        <svg viewBox="0 0 100 18" preserveAspectRatio="none" className="hidden h-10 w-full overflow-visible sm:block">
          {branchAnchors.map((x, idx) => {
            const pathD = `M 50 0 C 50 10, ${x} 8, ${x} 18`
            const isActive = branches[idx]?.id === scene.highlightTarget.id
            return (
              <g key={branches[idx]?.id ?? idx}>
                <motion.path
                  d={pathD}
                  fill="none"
                  stroke={isActive ? '#0B7A75' : '#b7d7d0'}
                  strokeWidth={isActive ? 1.1 : 0.75}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.55, delay: 0.12 + idx * 0.1, ease: 'easeOut' }}
                />
                <motion.circle
                  cx={x}
                  cy="17.5"
                  r="1.35"
                  fill={isActive ? '#00bfa6' : '#0B7A75'}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.5 + idx * 0.1 }}
                />
              </g>
            )
          })}
        </svg>
      )}
      {count > 3 && (
        <div className="h-4 w-0.5 bg-gradient-to-b from-[#0B7A75] to-[#b7d7d0]" />
      )}

      {/* Balanced Branch Cards (no orphan bottom-left box!) */}
      <div className={`grid w-full gap-2.5 ${gridColsClass} ${count <= 3 ? 'mt-2 sm:mt-0' : ''}`}>
        {branches.map((b, idx) => {
          const active = b.id === scene.highlightTarget.id
          const accent = accents[idx % accents.length]
          return (
            <motion.div
              key={b.id}
              data-board-active={active ? 'true' : undefined}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.22 + idx * 0.14, duration: 0.35, ease: 'easeOut' }}
              className={`relative min-w-0 overflow-hidden rounded-2xl border bg-gradient-to-b ${accent.bg} p-2.5 shadow-xs transition ${
                active
                  ? 'border-[#0B7A75] shadow-[0_6px_16px_rgba(11,122,117,0.14)] ring-2 ring-[#00bfa6]/35'
                  : 'border-[#d7eae5] hover:border-[#8fc7bb]'
              }`}
            >
              <div className="mb-1 flex items-center gap-1.5">
                <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md text-[9.5px] font-extrabold ${accent.badge}`}>
                  {idx + 1}
                </span>
                <span className="min-w-0 text-[11px] font-extrabold leading-tight text-[#173f4a]">{displayCopy(b.label)}</span>
              </div>
              <p className="text-[10.5px] leading-snug text-[#4f6f73]">{displayCopy(b.detail)}</p>
            </motion.div>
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
