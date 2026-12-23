import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'

export interface MultiSelectOption {
  value: string
  label: string
  sublabel?: string
  badge?: string | null
  locked?: boolean
}

interface MultiSelectDropdownProps {
  values: string[]
  options: MultiSelectOption[]
  placeholder?: string
  disabled?: boolean
  error?: string
  searchable?: boolean
  searchPlaceholder?: string
  maxSelect?: number
  onChange: (values: string[]) => void
}

export function MultiSelectDropdown({
  values,
  options,
  placeholder = 'Select options',
  disabled = false,
  error,
  searchable = true,
  searchPlaceholder = 'Search…',
  maxSelect,
  onChange,
}: MultiSelectDropdownProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selectedOptions = useMemo(
    () => options.filter((o) => values.includes(o.value)),
    [options, values],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)) ||
        (o.badge && o.badge.toLowerCase().includes(q)),
    )
  }, [options, query])

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  useEffect(() => {
    if (open && searchable) {
      setTimeout(() => searchRef.current?.focus(), 0)
    }
  }, [open, searchable])

  const toggleOption = (opt: MultiSelectOption) => {
    if (opt.locked) return
    if (values.includes(opt.value)) {
      onChange(values.filter((v) => v !== opt.value))
    } else {
      onChange([...values, opt.value])
    }
  }

  const selectAll = () => {
    const allIds = Array.from(new Set([...values, ...options.map((o) => o.value)]))
    onChange(allIds)
  }

  const clearUnlocked = () => {
    const lockedIds = new Set(options.filter((o) => o.locked).map((o) => o.value))
    onChange(values.filter((v) => lockedIds.has(v)))
  }

  return (
    <div ref={containerRef} className="relative mt-1">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev)
        }}
        className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-sm transition outline-none ${
          disabled
            ? 'cursor-not-allowed border-[#dce8e4] bg-[#f5f9f8] text-[#94a8aa]'
            : error
              ? 'border-red-500 bg-white text-[#173f4a] focus:ring-2 focus:ring-red-100'
              : open
                ? 'border-[#128c83] bg-white text-[#173f4a] ring-2 ring-[#e7f6f1]'
                : 'border-[#d3e2de] bg-white text-[#173f4a] hover:border-[#9ec7be]'
        }`}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {selectedOptions.length === 0 ? (
            <span className="text-[#8aa2a4]">{placeholder}</span>
          ) : (
            selectedOptions.map((opt) => (
              <span
                key={opt.value}
                className="inline-flex items-center gap-1 rounded-md bg-[#e7f6f1] px-2 py-0.5 text-xs font-semibold text-[#0B7A75]"
              >
                <span className="truncate max-w-[160px]">{opt.label}</span>
                {!opt.locked && !disabled && (
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={`Remove ${opt.label}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleOption(opt)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation()
                        toggleOption(opt)
                      }
                    }}
                    className="rounded hover:bg-[#d2ede4]"
                  >
                    <X size={12} />
                  </span>
                )}
              </span>
            ))
          )}
        </div>
        <ChevronDown
          size={15}
          className={`shrink-0 text-[#547376] transition-transform ${open ? 'rotate-180 text-[#0c7a72]' : ''}`}
        />
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 z-50 mt-1.5 w-full overflow-hidden rounded-xl border border-[#cfe0dc] bg-white shadow-lg"
        >
          {searchable && (
            <div className="border-b border-[#eaf2ef] p-2">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#7b9497]" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-8 w-full rounded-lg border border-[#dce8e4] bg-[#f8fcfa] pr-2.5 pl-8 text-xs text-[#173f4a] outline-none focus:border-[#128c83] focus:bg-white"
                />
              </div>
            </div>
          )}

          {options.length > 0 && (
            <div className="flex items-center justify-between border-b border-[#eaf2ef] bg-[#f8fcfa] px-3 py-1.5 text-[11px] font-semibold">
              <span className="text-[#547376]">{selectedOptions.length} selected</span>
              <div className="flex items-center gap-3">
                {!maxSelect && (
                  <button type="button" onClick={selectAll} className="text-[#0B7A75] hover:underline">
                    Select All
                  </button>
                )}
                <button type="button" onClick={clearUnlocked} className="text-[#64748b] hover:underline">
                  Clear
                </button>
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-center text-xs text-[#7b9497]">No matching options</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = values.includes(opt.value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggleOption(opt)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                      isSelected
                        ? 'bg-[#e7f6f1]/70 font-semibold text-[#0c7a72]'
                        : 'text-[#173f4a] hover:bg-[#f4faf8]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          isSelected
                            ? 'border-[#0B7A75] bg-[#0B7A75] text-white'
                            : 'border-[#c5d8d3] bg-white'
                        }`}
                      >
                        {isSelected && <Check size={11} />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="truncate text-[11px] font-normal text-[#6e8a8d]">{opt.sublabel}</div>
                        )}
                      </div>
                    </div>
                    {opt.badge && (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {opt.badge}
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
