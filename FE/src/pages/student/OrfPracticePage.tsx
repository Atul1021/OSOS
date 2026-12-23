import { useUiCopy } from '../../i18n/useUiCopy'
import { useEffect, useState } from 'react'
import { CheckCircle2, Mic, RotateCcw, Sparkles, Square } from 'lucide-react'
import enPassages from '../../i18n/locales/reading.en.json'
import hiPassages from '../../i18n/locales/reading.hi.json'
import orPassages from '../../i18n/locales/reading.or.json'
import { useAppStore } from '../../store/useAppStore'

const passagesByLanguage = { en: enPassages, hi: hiPassages, or: orPassages }

type PassageId = keyof typeof enPassages

function alignWords(refText: string, hypText: string) {
  const ref = refText.trim().split(/\s+/).filter(Boolean)
  const hyp = hypText.trim().split(/\s+/).filter(Boolean)
  const used = new Set<number>()
  let correct = 0
  const tokens = ref.map((w, idx) => {
    const cleanW = w.toLowerCase()
    const matchIdx = hyp.findIndex((h, hi) => !used.has(hi) && h.toLowerCase() === cleanW)
    if (matchIdx !== -1 && Math.abs(matchIdx - idx) <= 2) {
      used.add(matchIdx)
      correct++
      return { word: w, status: 'correct' as const }
    }
    if (hyp[idx] && !used.has(idx)) {
      used.add(idx)
      return { word: w, spoken: hyp[idx], status: 'substitution' as const }
    }
    return { word: w, status: 'deletion' as const }
  })
  const insertions = Math.max(0, hyp.length - used.size)
  return { tokens, correct, total: ref.length, insertions }
}

export function OrfPracticePage({ mode = 'student' }: { mode?: 'student' | 'teacher' }) {
  const { ui, displayCopy } = useUiCopy()
  const notify = useAppStore((s) => s.notify)
  const language = useAppStore((state) => state.language)
  const passages = passagesByLanguage[language]
  const [passageId, setPassageId] = useState<PassageId>('earth-orf')
  const passage = passages[passageId]
  const draftKey = `${language}:${passageId}`
  const [drafts, setDrafts] = useState<Record<string, { asr?: string; human?: string }>>({})
  const asrTranscript = drafts[draftKey]?.asr ?? passage.sampleAsr
  const humanTranscript = drafts[draftKey]?.human ?? passage.humanGold

  const updateDraft = (name: 'asr' | 'human', value: string) =>
    setDrafts((current) => ({ ...current, [draftKey]: { ...current[draftKey], [name]: value } }))

  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(14)
  const [evaluated, setEvaluated] = useState(true)

  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [recording])

  useEffect(() => {
    setSeconds(14)
    setRecording(false)
    setEvaluated(true)
  }, [language, passageId])

  const alignment = alignWords(passage.text, asrTranscript)
  const humanAlign = alignWords(passage.text, humanTranscript)
  const durationSec = Math.max(seconds, 5)
  const wcpm = Math.round((alignment.correct / durationSec) * 60)
  const humanWcpm = Math.round((humanAlign.correct / durationSec) * 60)
  const accuracy = Math.round((alignment.correct / Math.max(alignment.total, 1)) * 100)
  const band = ui(wcpm >= 65 ? 'learning.fluent' : wcpm >= 40 ? 'learning.developing' : 'learning.emergent')
  const asrVsHuman = alignWords(humanTranscript, asrTranscript)
  const wer = Math.round(((asrVsHuman.total - asrVsHuman.correct + asrVsHuman.insertions) / Math.max(asrVsHuman.total, 1)) * 100)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            {mode === 'teacher' ? ui('ui.teacher-verbatim-asr-benchmark') : ui('ui.oral-reading-fluency-orf')}
          </span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">
            {mode === 'teacher' ? ui('ui.asr-vs-human-fluency-evaluation') : ui('ui.read-aloud-verbatim-fluency-check')}
          </h1>
        </div>
        <select
          value={passageId}
          onChange={(event) => setPassageId(event.target.value as PassageId)}
          className="rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs font-bold text-[#173f4a]"
        >
          {Object.entries(passages).map(([id, option]) => (
            <option key={id} value={id}>
              {option.title} ({option.grade})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#173f4a]">{ui('ui.reference-passage')}</span>
            <span className="text-[11px] text-[#758d90]">{passage.grade}</span>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-4 leading-relaxed">
            {evaluated
              ? alignment.tokens.map((tok, i) => (
                  <span
                    key={i}
                    title={tok.spoken ? ui('ui.asr-heard-value1', { value1: tok.spoken }) : displayCopy(tok.status)}
                    className={`rounded-md px-1.5 py-0.5 text-sm font-medium ${
                      tok.status === 'correct'
                        ? 'bg-[#eaf7ef] text-[#187654]'
                        : tok.status === 'substitution'
                          ? 'bg-[#fff2e6] text-[#c25e1a] underline decoration-wavy'
                          : 'bg-[#fdecec] text-[#b43c3c] line-through'
                    }`}
                  >
                    {tok.word}
                  </span>
                ))
              : passage.text}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!recording ? (
              <button
                type="button"
                onClick={() => {
                  setRecording(true)
                  setSeconds(0)
                  setEvaluated(false)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#087ea4] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Mic size={14} /> {' '}{ui('ui.start-read-aloud')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRecording(false)
                  setEvaluated(true)
                  notify(ui('ui.read-aloud-captured-and-scored-with-verbatim-asr'))
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#c25e1a] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Square size={14} /> {' '}{ui('reading.stopAndScore', { seconds })}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEvaluated(true)
                notify(ui('ui.re-aligned-verbatim-asr-transcript'))
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce8e5] px-3 py-2 text-xs font-semibold text-[#173f4a]"
            >
              <RotateCcw size={13} /> {' '}{ui('ui.re-evaluate')}
            </button>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#5d787b]">
              {ui('ui.verbatim-asr-output-editable-to-test-alignment')}
            </label>
            <textarea
              rows={2}
              value={asrTranscript}
              onChange={(e) => updateDraft('asr', e.target.value)}
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] p-2.5 text-xs text-[#173f4a]"
            />
          </div>

          {mode === 'teacher' && (
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#5d787b]">
                {ui('ui.human-gold-standard-transcript-for-asr-wer-check')}
              </label>
              <textarea
                rows={2}
                value={humanTranscript}
                onChange={(e) => updateDraft('human', e.target.value)}
                className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] p-2.5 text-xs text-[#173f4a]"
              />
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#173f4a]">
            <Sparkles size={14} className="text-[#087ea4]" />
            {mode === 'teacher' ? ui('ui.asr-quality-wcpm-benchmark') : ui('ui.fluency-score-summary')}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.asr-wcpm')}</div>
              <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#087ea4]">{displayCopy(wcpm)}</div>
            </div>
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.accuracy')}</div>
              <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#1f8a65]">{displayCopy(accuracy)}%</div>
            </div>
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.fluency-band')}</div>
              <div className="mt-1 font-[Manrope] text-base font-extrabold text-[#173f4a]">{band}</div>
            </div>
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">
                {mode === 'teacher' ? ui('ui.verbatim-wer') : ui('ui.words-matched')}
              </div>
              <div className="mt-1 font-[Manrope] text-base font-extrabold text-[#173f4a]">
                {mode === 'teacher' ? `${wer}%` : `${alignment.correct}/${alignment.total}`}
              </div>
            </div>
          </div>

          {mode === 'teacher' && (
            <div className="flex items-center justify-between rounded-xl border border-[#d6ece5] bg-[#f2faf7] px-3 py-2.5 text-xs">
              <span className="font-semibold text-[#173f4a]">
                {ui('ui.human-wcpm')}{' '} <b>{displayCopy(humanWcpm)}</b> {' '}{ui('ui.diff')}{' '} {Math.abs(wcpm - humanWcpm)} {' '}{ui('ui.wcpm')}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[#1f8a65]">
                <CheckCircle2 size={14} /> {Math.abs(wcpm - humanWcpm) <= 5 ? ui('ui.within-5') : ui('ui.needs-review-3')}
              </span>
            </div>
          )}

          <div className="rounded-xl border border-[#e7eeec] p-3 text-xs text-[#547073]">
            <b>{ui('ui.legend')}</b> <span className="text-[#187654]">{ui('ui.green-correct')}</span> ·{' '}
            <span className="text-[#c25e1a]">{ui('ui.orange-substitution')}</span> ·{' '}
            <span className="text-[#b43c3c]">{ui('ui.red-omitted')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
