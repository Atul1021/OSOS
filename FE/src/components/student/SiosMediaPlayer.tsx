import { useEffect, useState } from 'react'
import { Download, FileText, Hand, Headphones, Pause, Play, Subtitles, Video, X } from 'lucide-react'

export interface SiosMediaPack {
  id: string
  subject: string
  lessonCount: number
  languages: string[]
  sampleTitle: string
  learningOutcome: string
  durationMins: number
  formats: string[]
  hasIslInterpreter: boolean
  hasCaptions: boolean
}

export function SiosMediaPlayer({ pack, onClose }: { pack: SiosMediaPack; onClose: () => void }) {
  const [mode, setMode] = useState<'video' | 'audio' | 'pdf'>('video')
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(18)
  const [speed, setSpeed] = useState(1)
  const [islVisible, setIslVisible] = useState(pack.hasIslInterpreter)
  const [captionsVisible, setCaptionsVisible] = useState(pack.hasCaptions)

  useEffect(() => {
    if (!playing || mode !== 'video') return
    const timer = window.setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : Math.min(100, prev + speed * 2)))
    }, 500)
    return () => window.clearInterval(timer)
  }, [playing, mode, speed])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2933]/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[#d6e7e3] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5eeec] px-5 py-3.5">
          <div>
            <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
              SIOS Odisha Media Player · {pack.subject}
            </span>
            <h3 className="font-[Manrope] text-base font-extrabold text-[#173f4a]">{pack.sampleTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#dce8e5] p-1.5 text-[#5b7679] hover:bg-[#f4f9f7]"
            aria-label="Close media player"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef4f2] bg-[#f8fbfa] px-5 py-2.5">
          <div className="flex gap-1.5">
            {(
              [
                ['video', 'Video + ISL', Video],
                ['audio', 'Audiobook', Headphones],
                ['pdf', 'PDF / Study Guide', FileText],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                  mode === id ? 'bg-[#087ea4] text-white' : 'border border-[#dce8e5] bg-white text-[#45676a]'
                }`}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>

          <a
            href={`/api/portal/lessons/${pack.id}/media?format=offline`}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9d9d2] bg-white px-3 py-1.5 text-xs font-bold text-[#087ea4] hover:bg-[#eef7f5]"
          >
            <Download size={13} /> Offline HTML Pack
          </a>
        </div>

        <div className="p-5">
          {mode === 'video' && (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#0e3442] via-[#135468] to-[#0b7f82] p-6 text-white min-h-[250px] flex flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                      {pack.durationMins} min · {pack.languages.join(' / ').toUpperCase()}
                    </span>
                    <h4 className="mt-2 font-[Manrope] text-lg font-extrabold">{pack.sampleTitle}</h4>
                    <p className="mt-1 text-xs text-white/80">{pack.learningOutcome}</p>
                  </div>

                  {islVisible && (
                    <div className="w-36 shrink-0 rounded-xl border border-white/25 bg-[#0a232d]/90 p-2.5 text-center shadow-lg">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#00bfa6]/20 text-[#5eead4]">
                        <Hand size={22} />
                      </div>
                      <div className="mt-1.5 text-[10px] font-bold text-[#5eead4]">ISL INTERPRETER</div>
                      <div className="text-[9px] text-white/75">
                        {playing ? 'Signing active unit…' : 'Paused (PiP Ready)'}
                      </div>
                    </div>
                  )}
                </div>

                {captionsVisible && (
                  <div className="mt-4 rounded-lg bg-black/45 px-3 py-2 text-center text-xs font-medium text-white">
                    [Captions] {pack.subject}: {pack.learningOutcome} ({Math.round(progress)}%)
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e5eeec] bg-[#f8fbfa] px-3.5 py-2.5">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#087ea4] px-3 py-1.5 text-xs font-bold text-white"
                >
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="flex-1 accent-[#087ea4]"
                />
                <button
                  type="button"
                  onClick={() => setIslVisible((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    islVisible ? 'bg-[#e6f6f2] text-[#087ea4]' : 'bg-white text-[#6f8689] border border-[#dce8e5]'
                  }`}
                >
                  <Hand size={12} /> ISL {islVisible ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => setCaptionsVisible((c) => !c)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    captionsVisible ? 'bg-[#e6f6f2] text-[#087ea4]' : 'bg-white text-[#6f8689] border border-[#dce8e5]'
                  }`}
                >
                  <Subtitles size={12} /> CC
                </button>
                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="rounded-lg border border-[#dce8e5] bg-white px-2 py-1 text-[11px] font-bold text-[#173f4a]"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                </select>
              </div>
            </div>
          )}

          {mode === 'audio' && (
            <div className="space-y-3 rounded-xl border border-[#e5eeec] bg-[#f8fbfa] p-5">
              <div className="text-xs font-bold text-[#173f4a]">
                Audiobook Narration Stream ({pack.subject} · {pack.languages.join(', ').toUpperCase()})
              </div>
              <p className="text-xs text-[#6f8689]">{pack.learningOutcome}</p>
              <audio controls className="w-full" src={`/api/portal/lessons/${pack.id}/audio`}>
                Your browser does not support the audio element.
              </audio>
            </div>
          )}

          {mode === 'pdf' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#173f4a]">Study Guide PDF Viewer</span>
                <a
                  href={`/api/portal/lessons/${pack.id}/media?format=pdf`}
                  download
                  className="inline-flex items-center gap-1 rounded-lg bg-[#087ea4] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <Download size={12} /> Download PDF
                </a>
              </div>
              <iframe
                title={`${pack.subject} PDF`}
                src={`/api/portal/lessons/${pack.id}/media?format=pdf`}
                className="h-72 w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa]"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
