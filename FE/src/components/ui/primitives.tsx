import { useUiCopy } from '../../i18n/useUiCopy'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Check, ChevronDown, X } from 'lucide-react'
import { cn } from '../../lib/utils'

export function UiCard({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#e7eeec] bg-[var(--surface,#fff)] p-4 shadow-[0_3px_14px_rgba(30,71,75,0.035)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function StatusBadge({
  status,
  label = status,
  className,
}: {
  status: string
  label?: string
  className?: string
}) {
  const { displayCopy } = useUiCopy()
  const s = status.toLowerCase()
  const tone =
    s.includes('ready') && !s.includes('partially')
      ? 'bg-[#eaf7ef] text-[#1f8a65] border-[#cdebd9]'
      : s.includes('active') || s.includes('approved') || s.includes('completed') || s.includes('resolved') || s.includes('functional') || s.includes('published') || s.includes('committed') || s.includes('fixed') || s.includes('complete')
        ? 'bg-[#eaf7ef] text-[#1f8a65] border-[#cdebd9]'
        : s.includes('attention') || s.includes('critical') || s.includes('high') || s.includes('urgent') || s.includes('rejected') || s.includes('repair') || s.includes('inactive') || s.includes('offline')
          ? 'bg-[#fff1ec] text-[#c75b39] border-[#f8d7cb]'
          : s.includes('pending') || s.includes('review') || s.includes('partial') || s.includes('progress') || s.includes('investigating') || s.includes('mitigating') || s.includes('warning') || s.includes('open')
            ? 'bg-[#fff8e6] text-[#9b6c17] border-[#f2e2b5]'
            : 'bg-[#eef6fb] text-[#286c91] border-[#d2e7f4]'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        tone,
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {displayCopy(label)}
    </span>
  )
}

export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number }[]
  active: T
  onChange: (id: T) => void
}) {
  const { displayCopy } = useUiCopy()
  return (
    <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e7eeec] bg-[#f6faf9] p-1">
      {tabs.map((tab) => {
        const isActive = tab.id === active
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
              isActive
                ? 'bg-white text-[#087ea4] shadow-xs'
                : 'text-[#6c8386] hover:text-[#173f4a]',
            )}
          >
            {displayCopy(tab.label)}
            {typeof tab.count === 'number' && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px]',
                  isActive ? 'bg-[#e8f6f3] text-[#087e85]' : 'bg-[#e7efed] text-[#6a8184]',
                )}
              >
                {displayCopy(tab.count)}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function SimulatedBanner(_props: { label?: string }) {
  return null
}

export function DrawerPanel({
  title,
  subtitle,
  onClose,
  children,
  wide,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const { displayCopy, ui } = useUiCopy()
  return (
    <motion.div
      className="fixed inset-0 z-50 flex justify-end bg-[#102e3a66] backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={onClose}
    >
      <motion.aside
        initial={{ x: 460 }}
        animate={{ x: 0 }}
        exit={{ x: 460 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        onMouseDown={(e) => e.stopPropagation()}
        className={cn(
          'flex h-full flex-col bg-[var(--surface,#fff)] text-[var(--ink,#173f4a)] shadow-2xl',
          wide ? 'w-full max-w-2xl' : 'w-full max-w-lg',
        )}
      >
        <div className="flex items-start justify-between border-b border-[#e7eeec] px-5 py-4">
          <div>
            {subtitle && (
              <div className="text-[10px] font-bold tracking-wider text-[#729194] uppercase">
                {displayCopy(subtitle)}
              </div>
            )}
            <h3 className="mt-0.5 font-[Manrope] text-lg font-bold text-[#173f4a]">{displayCopy(title)}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={ui('ui.close-panel')}
            className="rounded-lg p-1.5 text-[#758d90] hover:bg-[#eef6f3] hover:text-[#087e85]"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </motion.aside>
    </motion.div>
  )
}

export function ProgressBar({ value, tone = 'teal' }: { value: number; tone?: 'teal' | 'blue' | 'amber' }) {
  const fill =
    tone === 'blue'
      ? 'from-[#087ea4] to-[#38bdf8]'
      : tone === 'amber'
        ? 'from-[#e59d43] to-[#f2be6b]'
        : 'from-[#087ea4] to-[#00bfa6]'
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#eaf1ef]">
      <div
        className={cn('h-full rounded-full bg-gradient-to-r transition-all', fill)}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}

export interface CustomSelectOption {
  value: string
  label: string
}

export function CustomSelect({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: string
  onChange: (value: string) => void
  options: CustomSelectOption[]
  ariaLabel?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const selected = options.find((o) => o.value === value) ?? options[0]

  return (
    <div ref={ref} className={cn('relative inline-block', className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 min-w-[165px] items-center justify-between gap-2 rounded-lg border border-[#dce8e4] bg-white px-2.5 text-xs font-semibold text-[#173f4a] transition hover:border-[#087ea4]"
      >
        <span className="truncate">{selected?.label ?? ''}</span>
        <ChevronDown size={14} className={cn('shrink-0 text-[#6f8689] transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute left-0 z-30 mt-1.5 max-h-60 min-w-full overflow-y-auto rounded-xl border border-[#dce8e4] bg-white p-1 shadow-lg"
        >
          {options.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition',
                  active ? 'bg-[#eaf7f3] font-bold text-[#087e85]' : 'text-[#173f4a] hover:bg-[#f4f9f7]',
                )}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check size={13} className="shrink-0 text-[#087e85]" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
