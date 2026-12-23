import { useState, type ReactNode } from 'react'
import { History, RefreshCw, RotateCcw, Search } from 'lucide-react'
import { t } from '../../i18n/translations'
import { useAppStore } from '../../store/useAppStore'
import { ModuleLogDrawer } from '../overlays/ModuleLogDrawer'
import { SelectDropdown, type SelectOption } from './SelectDropdown'

export interface TableFilterConfig {
  key: string
  value: string
  onChange: (val: string) => void
  options: SelectOption[]
  placeholder: string
  disabled?: boolean
  widthClass?: string
}

interface TableFilterBarProps {
  searchValue: string
  onSearchChange: (val: string) => void
  searchPlaceholder?: string
  filters?: TableFilterConfig[]
  hasActiveFilters?: boolean
  onReset?: () => void
  onRefresh?: () => void
  loading?: boolean
  showLogButton?: boolean
  rightActions?: ReactNode
  secondaryRow?: ReactNode
}

/**
 * Compact, reusable toolbar for searchable & filterable data tables.
 */
export function TableFilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  filters = [],
  hasActiveFilters = false,
  onReset,
  onRefresh,
  loading = false,
  showLogButton = true,
  rightActions,
  secondaryRow,
}: TableFilterBarProps) {
  const language = useAppStore((s) => s.language)
  const [logOpen, setLogOpen] = useState(false)
  return (
    <div className="border-b border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder || t(language, 'filterBar.search')}
            className="h-8 w-full rounded-lg border border-[#d3e2de] bg-white pr-3 pl-8 text-xs text-slate-800 outline-none transition focus:border-[#0B7A75] focus:ring-2 focus:ring-[#0B7A75]/15"
          />
        </div>

        {filters.map((f) => (
          <div key={f.key} className={f.widthClass ?? 'w-32'}>
            <SelectDropdown
              size="sm"
              value={f.value}
              onChange={f.onChange}
              disabled={f.disabled}
              options={f.options}
              placeholder={f.placeholder}
            />
          </div>
        ))}

        {hasActiveFilters && onReset && (
          <button
            type="button"
            onClick={onReset}
            title={t(language, 'filterBar.reset')}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <RotateCcw className="h-3 w-3" />
            {t(language, 'filterBar.reset')}
          </button>
        )}

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t(language, 'filterBar.refresh')}
          </button>
        )}

        {showLogButton && (
          <button
            type="button"
            onClick={() => setLogOpen(true)}
            title="Activity & Audit Log History"
            aria-label="Open Activity & Audit Log History"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B7A75] transition hover:border-[#0B7A75]/40 hover:bg-[#f4fbf9]"
          >
            <History className="h-3.5 w-3.5" />
          </button>
        )}

        {rightActions}
      </div>

      <ModuleLogDrawer open={logOpen} onClose={() => setLogOpen(false)} />

      {secondaryRow && (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-200/60 pt-2">
          {secondaryRow}
        </div>
      )}
    </div>
  )
}
