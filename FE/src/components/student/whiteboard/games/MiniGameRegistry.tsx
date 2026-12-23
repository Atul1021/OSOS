import { useUiCopy } from '../../../../i18n/useUiCopy'
import { useEffect, useState } from 'react'
import { CheckCircle2, RotateCcw } from 'lucide-react'
import type { MiniGameSpec } from '../types'

export function MiniGameRegistry({
  game,
  onWin,
}: {
  game: MiniGameSpec
  onWin?: (msg: string) => void
}) {
  const { displayCopy, ui } = useUiCopy()
  const [won, setWon] = useState(false)
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null)
  const [matched, setMatched] = useState<number[]>([])
  const [ordered, setOrdered] = useState<string[]>([])
  const [pickedIndices, setPickedIndices] = useState<number[]>([])
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)

  useEffect(() => {
    setWon(false)
    setSelectedLeft(null)
    setMatched([])
    setOrdered([])
    setPickedIndices([])
    setSelectedChoice(null)
  }, [game.title, game.prompt])

  const markWon = (msg: string) => {
    if (!won) {
      setWon(true)
      onWin?.(msg)
    }
  }

  return (
    <div className="rounded-xl border border-[#e5eeec] bg-white p-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{displayCopy(game.title)}</span>
          <p className="mt-0.5 text-xs font-bold text-[#173f4a]">{displayCopy(game.prompt)}</p>
        </div>
        {won && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf7ef] px-2.5 py-0.5 text-[11px] font-bold text-[#1f8a65]">
            <CheckCircle2 size={12} /> {' '}{ui('ui.completed-4')}
          </span>
        )}
      </div>

      {game.type === 'match-pairs' && (() => {
        const pairs = Array.isArray(game.data.pairs)
          ? (game.data.pairs as { left: string; right: string }[])
          : []
        return (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              {pairs.map((p, idx) => (
                <button
                  key={p.left}
                  type="button"
                  disabled={matched.includes(idx)}
                  onClick={() => setSelectedLeft(idx)}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold ${
                    matched.includes(idx)
                      ? 'border-[#1f8a65] bg-[#eaf7ef] text-[#1f8a65]'
                      : selectedLeft === idx
                        ? 'border-[#087ea4] bg-[#eaf7f2] text-[#087ea4]'
                        : 'border-[#dce8e5] bg-[#f8fbfa]'
                  }`}
                >
                  {displayCopy(p.left)}
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              {pairs.map((p, idx) => (
                <button
                  key={p.right}
                  type="button"
                  disabled={matched.includes(idx)}
                  onClick={() => {
                    if (selectedLeft === idx) {
                      const next = [...matched, idx]
                      setMatched(next)
                      setSelectedLeft(null)
                      if (next.length === pairs.length) markWon('All pairs matched!')
                    }
                  }}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-xs ${
                    matched.includes(idx) ? 'border-[#1f8a65] bg-[#eaf7ef] text-[#1f8a65]' : 'border-[#dce8e5] bg-white'
                  }`}
                >
                  {displayCopy(p.right)}
                </button>
              ))}
            </div>
          </div>
        )
      })()}

      {(game.type === 'order-steps' || game.type === 'sentence-builder') && (() => {
        const items = Array.isArray(game.data.steps)
          ? (game.data.steps as string[])
          : Array.isArray(game.data.words)
            ? (game.data.words as string[])
            : []
        const shuffled = [...items].sort((a, b) => a.localeCompare(b))
        return (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {shuffled.map((it) => {
                const used = ordered.includes(it)
                return (
                  <button
                    key={it}
                    type="button"
                    disabled={used || won}
                    onClick={() => {
                      const next = [...ordered, it]
                      setOrdered(next)
                      if (next.length === items.length && next.every((val, idx) => val === items[idx])) {
                        markWon('Perfect order!')
                      }
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      used ? 'border-[#dce8e5] bg-[#f1f5f3] text-[#9aaeb0]' : 'border-[#087ea4] bg-[#f4fbf8] text-[#087ea4]'
                    }`}
                  >
                    {displayCopy(it)}
                  </button>
                )
              })}
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#f8fbfa] px-3 py-2 text-xs text-[#173f4a]">
              <span>{ui('ui.your-sequence')}{' '} {ordered.join(' → ') || ui('ui.tap-items-above-in-order')}</span>
              <button
                type="button"
                onClick={() => setOrdered([])}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#087ea4]"
              >
                <RotateCcw size={11} /> {' '}{ui('ui.reset')}
              </button>
            </div>
          </div>
        )
      })()}

      {game.type === 'fraction-builder' && (() => {
        const num = Number(game.data.numerator ?? 2)
        const den = Math.max(1, Number(game.data.denominator ?? 4))
        return (
          <div className="mt-3 space-y-2">
            <div className="flex gap-2">
              {Array.from({ length: den }).map((_, i) => {
                const active = pickedIndices.includes(i)
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      if (won) return
                      const next = active ? pickedIndices.filter((x) => x !== i) : [...pickedIndices, i]
                      setPickedIndices(next)
                      if (next.length === num) markWon(`Built ${num}/${den}!`)
                    }}
                    className={`h-11 flex-1 rounded-xl border-2 text-xs font-bold ${
                      active ? 'border-[#087ea4] bg-[#00bfa6] text-white' : 'border-[#dce8e5] bg-[#f8fbfa] text-[#5b7477]'
                    }`}
                  >
                    1/{displayCopy(den)}
                  </button>
                )
              })}
            </div>
            <div className="text-[11px] text-[#6f8689]">
              {ui('ui.selected-2')}{' '} <b>{displayCopy(pickedIndices.length)}/{displayCopy(den)}</b>
            </div>
          </div>
        )
      })()}

      {(game.type === 'fill-gap' || game.type === 'correct-mistake' || game.type === 'sort-objects') && (() => {
        const choices = Array.isArray(game.data.choices)
          ? (game.data.choices as string[])
          : Array.isArray(game.data.options)
            ? (game.data.options as string[])
            : []
        const answer =
          typeof game.data.answer === 'string'
            ? game.data.answer
            : typeof game.data.correctIndex === 'number'
              ? choices[game.data.correctIndex]
              : choices[0]
        return (
          <div className="mt-3 space-y-2">
            {typeof game.data.sentenceWithBlank === 'string' && (
              <div className="text-xs font-semibold text-[#173f4a]">{displayCopy(game.data.sentenceWithBlank)}</div>
            )}
            <div className="flex flex-wrap gap-2">
              {choices.map((c) => {
                const picked = selectedChoice === c
                const isRight = c === answer
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setSelectedChoice(c)
                      if (isRight) markWon('Correct answer!')
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      selectedChoice
                        ? isRight
                          ? 'border-[#1f8a65] bg-[#eaf7ef] text-[#1f8a65]'
                          : picked
                            ? 'border-[#c25e1a] bg-[#fff2e6] text-[#c25e1a]'
                            : 'border-[#dce8e5] text-[#6f8689]'
                        : 'border-[#dce8e5] bg-[#f8fbfa] text-[#173f4a]'
                    }`}
                  >
                    {displayCopy(c)}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })()}
    </div>
  )
}
