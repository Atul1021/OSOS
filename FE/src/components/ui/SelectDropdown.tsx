import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'

export interface SelectOption {
  value: string
  label: string
  sublabel?: string
  hasDot?: boolean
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

interface MenuCoords {
  left: number
  width: number
  top?: number
  bottom?: number
  maxHeight: number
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
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [coords, setCoords] = useState<MenuCoords | null>(null)

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || (o.sublabel && o.sublabel.toLowerCase().includes(q)),
    )
  }, [options, query])

  const updatePosition = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    // Compensate for html { zoom: 1.28 } so portal coordinates match CSS pixels
    const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1
    const raw = el.getBoundingClientRect()
    const rect = {
      left: raw.left / zoom,
      top: raw.top / zoom,
      bottom: raw.bottom / zoom,
      width: raw.width / zoom,
    }
    const vw = window.innerWidth / zoom
    const vh = window.innerHeight / zoom
    const margin = 8
    const gap = 6
    const spaceBelow = vh - rect.bottom - margin
    const spaceAbove = rect.top - margin
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow
    const available = Math.max(120, (openUp ? spaceAbove : spaceBelow) - gap)
    const maxHeight = Math.min(240, available)

    setCoords(
      openUp
        ? {
            left: Math.max(margin, Math.min(rect.left, vw - rect.width - margin)),
            width: rect.width,
            bottom: vh - rect.top + gap,
            maxHeight,
          }
        : {
            left: Math.max(margin, Math.min(rect.left, vw - rect.width - margin)),
            width: rect.width,
            top: rect.bottom + gap,
            maxHeight,
          },
    )
  }, [])

  useEffect(() => {
    if (!open) return
    updatePosition()

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        containerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return
      }
      setOpen(false)
      setQuery('')
      onBlur?.()
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery('')
        onBlur?.()
      }
    }
    const handleReposition = () => updatePosition()

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [open, onBlur, updatePosition])

  useEffect(() => {
    if (open && searchable) {
      setTimeout(() => searchRef.current?.focus(), 0)
    }
  }, [open, searchable])

  return (
    <div ref={containerRef} className={`relative ${size === 'sm' ? '' : 'mt-1'}`}>
      <button
        ref={triggerRef}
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

      {open &&
        !disabled &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              left: coords.left,
              width: coords.width,
              top: coords.top,
              bottom: coords.bottom,
              zIndex: 120,
            }}
            className="overflow-hidden rounded-xl border border-[#cfe2dd] bg-white shadow-xl"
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

            <div
              style={{ maxHeight: coords.maxHeight }}
              className="overflow-y-auto py-1"
            >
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
                      <span className="flex min-w-0 items-center gap-2 truncate">
                        {opt.hasDot && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" title="Has study materials" />
                        )}
                        <span className="truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="ml-1 text-[10px] font-normal text-[#6f878a]">
                            {opt.sublabel}
                          </span>
                        )}
                      </span>
                      {isSelected && <Check size={13} className="shrink-0 text-[#0c7a72]" />}
                    </button>
                  )
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
