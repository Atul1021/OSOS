import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'

export interface SelectOption {
  value: string
  label: string
  sublabel?: string
}

interface SelectDropdownProps {
  value: string
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  error?: string
  searchable?: boolean
  searchPlaceholder?: string
  size?: 'sm' | 'md'
  onChange: (value: string) => void
  onBlur?: () => void
}

export function SelectDropdown({
  value,
  options,
  placeholder = 'Select an option',
  disabled = false,
  error,
  searchable = false,
  searchPlaceholder = 'Search…',
  size = 'md',
  onChange,
  onBlur,
}: SelectDropdownProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || (o.sublabel && o.sublabel.toLowerCase().includes(q)),
    )
  }, [options, query])

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
        onBlur?.()
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery('')
        onBlur?.()
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open, onBlur])

  useEffect(() => {
    if (open && searchable) {
      setTimeout(() => searchRef.current?.focus(), 0)
    }
  }, [open, searchable])

  return (
    <div ref={containerRef} className={`relative ${size === 'sm' ? '' : 'mt-1'}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return
          setOpen((prev) => {
            if (prev) onBlur?.()
            return !prev
          })
        }}
        className={`flex w-full items-center justify-between gap-1.5 rounded-lg border text-left transition outline-none ${
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-10 px-3 text-sm'
        } ${
          disabled
            ? 'cursor-not-allowed border-[#dce8e4] bg-[#f5f9f8] text-[#94a8aa]'
            : error
              ? 'border-red-500 bg-white text-[#173f4a] focus:ring-2 focus:ring-red-100'
              : open
                ? 'border-[#128c83] bg-white text-[#173f4a] ring-2 ring-[#e7f6f1]'
                : 'border-[#d3e2de] bg-white text-[#173f4a] hover:border-[#9ec7be]'
        }`}
      >
        <span className={`truncate ${selected ? 'text-[#173f4a]' : 'text-[#8aa2a4]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-[#547376] transition-transform ${open ? 'rotate-180 text-[#0c7a72]' : ''}`}
        />
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-[#cfe2dd] bg-white shadow-lg"
        >
          {searchable && (
            <div className="border-b border-[#ebf2ef] p-2">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-2.5 text-[#7b9497]" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-8 w-full rounded-lg border border-[#dce8e4] bg-[#fafdfc] pl-8 pr-2.5 text-xs text-[#173f4a] outline-none focus:border-[#128c83]"
                />
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-[#7b9497]">No matching options</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value)
                      setOpen(false)
                      setQuery('')
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                      isSelected
                        ? 'bg-[#e7f6f1] font-semibold text-[#0c7a72]'
                        : 'text-[#173f4a] hover:bg-[#f5faf8]'
                    }`}
                  >
                    <span className="truncate">
                      {opt.label}
                      {opt.sublabel && <span className="ml-1.5 text-[11px] text-[#6e8a8d]">({opt.sublabel})</span>}
                    </span>
                    {isSelected && <Check size={14} className="shrink-0 text-[#0c7a72]" />}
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
