import type { ChangeEvent } from 'react'

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function clampToMaxWords(text: string, maxWords: number): string {
  const trimmed = text.trimStart()
  if (!trimmed) return ''
  const parts = trimmed.split(/(\s+)/)
  let wordCount = 0
  let result = ''
  for (const part of parts) {
    if (/\S/.test(part)) {
      if (wordCount >= maxWords) break
      wordCount += 1
    }
    result += part
  }
  return result
}

export function RemarkTextarea({
  label = 'Verification Remark',
  value,
  onChange,
  maxChars = 200,
  placeholder = 'Optional for approve, required for reject',
  rows = 2,
  error,
  disabled = false,
}: {
  label?: string
  value: string
  onChange: (next: string) => void
  maxWords?: number
  maxChars?: number
  placeholder?: string
  rows?: number
  error?: string
  disabled?: boolean
}) {
  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value.slice(0, maxChars))
  }

  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-slate-700">{label}</label>
      <textarea
        rows={rows}
        maxLength={maxChars}
        value={value}
        disabled={disabled}
        onChange={handleChange}
        placeholder={placeholder}
        className={`w-full resize-none rounded-lg border bg-white px-3 py-2 text-xs text-slate-900 outline-none transition ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100'
            : 'border-slate-200 focus:border-[#0B7A75] focus:ring-2 focus:ring-[#0B7A75]/15'
        } disabled:opacity-60`}
      />
      {error && <p className="text-[11px] font-medium text-rose-600">{error}</p>}
    </div>
  )
}
