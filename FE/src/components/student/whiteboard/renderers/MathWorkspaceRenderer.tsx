import { useUiCopy } from '../../../../i18n/useUiCopy'
import { motion } from 'framer-motion'
import type { TeachingScene } from '../types'

export function FractionBuilderRenderer({ scene }: { scene: TeachingScene }) {
  const { ui, displayCopy } = useUiCopy()
  const data = scene.visualData as {
    numerator?: number
    denominator?: number
    compareNumerator?: number
    compareDenominator?: number
    note?: string
  }
  const num = Math.max(0, Number(data.numerator ?? 1))
  const den = Math.max(1, Number(data.denominator ?? 2))
  const cNum = data.compareNumerator !== undefined ? Number(data.compareNumerator) : undefined
  const cDen = data.compareDenominator !== undefined ? Math.max(1, Number(data.compareDenominator)) : undefined

  return (
    <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-4">
      <div>
        <div className="mb-1 text-xs font-bold text-[#173f4a]">
          {ui('ui.fraction')}{' '} {displayCopy(num)}/{displayCopy(den)}
        </div>
        <div className="flex gap-1.5">
          {Array.from({ length: den }).map((_, i) => (
            <motion.div
              key={i}
              initial={{ scaleY: 0.7, opacity: 0.6 }}
              animate={{ scaleY: 1, opacity: 1 }}
              transition={{ delay: i * 0.06 }}
              className={`grid h-12 flex-1 place-items-center rounded-lg border text-xs font-bold ${
                i < num ? 'border-[#087ea4] bg-[#00bfa6] text-white' : 'border-[#dce8e5] bg-[#f8fbfa] text-[#6f8689]'
              }`}
            >
              1/{displayCopy(den)}
            </motion.div>
          ))}
        </div>
      </div>

      {cDen && cNum !== undefined && (
        <div>
          <div className="mb-1 text-xs font-bold text-[#087ea4]">
            {ui('ui.equivalent-comparison')}{' '} {displayCopy(cNum)}/{displayCopy(cDen)}
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: cDen }).map((_, i) => (
              <div
                key={i}
                className={`grid h-10 flex-1 place-items-center rounded-lg border text-[11px] font-bold ${
                  i < cNum ? 'border-[#087ea4] bg-[#087ea4] text-white' : 'border-[#dce8e5] bg-[#f8fbfa] text-[#6f8689]'
                }`}
              >
                1/{displayCopy(cDen)}
              </div>
            ))}
          </div>
        </div>
      )}

      {data.note && <p className="text-xs text-[#547073]">{displayCopy(data.note)}</p>}
    </div>
  )
}

export function NumberLineRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as { min?: number; max?: number; step?: number; highlightValue?: number; label?: string }
  const min = Number(data.min ?? 0)
  const max = Number(data.max ?? 10)
  const step = Math.max(0.1, Number(data.step ?? 1))
  const highlight = Number(data.highlightValue ?? min)
  const ticks: number[] = []
  for (let v = min; v <= max + 0.0001 && ticks.length < 15; v += step) {
    ticks.push(Math.round(v * 100) / 100)
  }

  return (
    <div className="rounded-2xl border border-[#e5eeec] bg-white p-5">
      <div className="mb-4 text-xs font-bold text-[#173f4a]">{data.label ?? scene.sceneTitle}</div>
      <div className="relative flex items-center justify-between border-t-2 border-[#087ea4] pt-3">
        {ticks.map((t) => {
          const isHot = Math.abs(t - highlight) < 0.01
          return (
            <div key={t} className="flex flex-col items-center">
              <span className={`-mt-5 h-3 w-3 rounded-full ${isHot ? 'bg-[#00bfa6] ring-4 ring-[#00bfa6]/30' : 'bg-[#087ea4]'}`} />
              <span className={`mt-1 text-[11px] font-bold ${isHot ? 'text-[#087ea4]' : 'text-[#6f8689]'}`}>{displayCopy(t)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function GeometryCanvasRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as {
    shape?: 'triangle' | 'rectangle' | 'angle' | 'circle'
    measurements?: { label: string; value: string }[]
    angleDeg?: number
  }
  const shape = data.shape ?? 'triangle'
  const measurements = Array.isArray(data.measurements) ? data.measurements : []

  return (
    <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-[#e5eeec] bg-white p-4 sm:grid-cols-2">
      <svg viewBox="0 0 200 130" className="h-36 w-full rounded-xl bg-[#f8fbfa]">
        {shape === 'triangle' && (
          <polygon points="100,18 35,108 165,108" fill="#00bfa6" fillOpacity="0.25" stroke="#087ea4" strokeWidth="2.5" />
        )}
        {shape === 'rectangle' && (
          <rect x="35" y="28" width="130" height="75" rx="4" fill="#00bfa6" fillOpacity="0.25" stroke="#087ea4" strokeWidth="2.5" />
        )}
        {shape === 'circle' && (
          <>
            <circle cx="100" cy="65" r="44" fill="#00bfa6" fillOpacity="0.2" stroke="#087ea4" strokeWidth="2.5" />
            <line x1="100" y1="65" x2="144" y2="65" stroke="#087ea4" strokeWidth="2" />
          </>
        )}
        {shape === 'angle' && (
          <>
            <line x1="40" y1="100" x2="160" y2="100" stroke="#087ea4" strokeWidth="2.5" />
            <line x1="40" y1="100" x2="135" y2="35" stroke="#00bfa6" strokeWidth="2.5" />
            <path d="M 75 100 A 35 35 0 0 0 68 80" fill="none" stroke="#f59e0b" strokeWidth="2" />
          </>
        )}
      </svg>
      <div className="space-y-1.5">
        {measurements.map((m) => (
          <div key={m.label} className="flex justify-between rounded-lg bg-[#f6faf9] px-3 py-1.5 text-xs">
            <span className="font-semibold text-[#5b7477]">{displayCopy(m.label)}</span>
            <span className="font-bold text-[#087ea4]">{displayCopy(m.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function EquationWorkspaceRenderer({ scene }: { scene: TeachingScene }) {
  const { displayCopy } = useUiCopy()
  const data = scene.visualData as {
    equation?: string
    steps?: { id: string; expression: string; note: string }[]
  }
  const steps = Array.isArray(data.steps) ? data.steps : []

  return (
    <div className="space-y-2.5">
      {data.equation && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl bg-gradient-to-r from-[#0f3440] to-[#0B7A75] px-4 py-3 text-center font-mono text-sm font-extrabold tracking-wide text-[#fef08a] shadow-sm"
        >
          {displayCopy(data.equation)}
        </motion.div>
      )}
      {steps.map((st, idx) => {
        const active = st.id === scene.highlightTarget.id
        return (
          <motion.div
            key={st.id}
            data-board-active={active ? 'true' : undefined}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.16 + idx * 0.14, duration: 0.3 }}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 shadow-xs ${
              active
                ? 'border-[#0B7A75] bg-[#eaf9f5] ring-2 ring-[#00bfa6]/30'
                : 'border-[#dcebe6] bg-white'
            }`}
          >
            <span className="font-mono text-xs font-bold text-[#173f4a]">
              <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#0B7A75] font-sans text-[10px] text-white">
                {idx + 1}
              </span>
              {displayCopy(st.expression)}
            </span>
            <span className="text-[11px] font-medium text-[#4d6e72]">{displayCopy(st.note)}</span>
          </motion.div>
        )
      })}
    </div>
  )
}
