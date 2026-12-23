import { ChevronLeft, ChevronRight } from 'lucide-react'
import { t } from '../../i18n/translations'
import { useAppStore } from '../../store/useAppStore'
import { SelectDropdown } from './SelectDropdown'

export interface PaginationProps {
  page: number
  pageSize: number
  total: number
  onPageChange: (nextPage: number) => void
  onPageSizeChange?: (nextSize: number) => void
  pageSizeOptions?: number[]
  itemLabel?: string
}

function getPageNumbers(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const pages: Array<number | 'ellipsis'> = [1]
  const start = Math.max(2, currentPage - 1)
  const end = Math.min(totalPages - 1, currentPage + 1)

  if (start > 2) pages.push('ellipsis')
  for (let p = start; p <= end; p++) pages.push(p)
  if (end < totalPages - 1) pages.push('ellipsis')
  pages.push(totalPages)

  return pages
}

/**
 * Reusable table pagination bar with default length 10, range summary,
 * optional page-size selector, and accessible page navigation.
 */
export function Pagination({
  page,
  pageSize = 10,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
}: PaginationProps) {
  const language = useAppStore((s) => s.language)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const startItem = total === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endItem = Math.min(total, safePage * pageSize)
  const pageNumbers = getPageNumbers(safePage, totalPages)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          {total === 0 ? (
            <>{t(language, 'pagination.noRecords')}</>
          ) : (
            <>
              {t(language, 'pagination.showing')} <span className="font-semibold text-slate-900">{startItem}</span>–
              <span className="font-semibold text-slate-900">{endItem}</span> {t(language, 'pagination.of')}{' '}
              <span className="font-semibold text-slate-900">{total}</span>
            </>
          )}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">{t(language, 'pagination.rows')}</span>
            <div className="w-[72px]">
              <SelectDropdown
                size="sm"
                value={String(pageSize)}
                onChange={(val) => onPageSizeChange(Number(val) || 10)}
                options={pageSizeOptions.map((opt) => ({ value: String(opt), label: String(opt) }))}
                placeholder="10"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1 || total === 0}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          {t(language, 'pagination.prev')}
        </button>

        <div className="flex items-center gap-1">
          {pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`el-${idx}`} className="px-1.5 text-slate-400">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                className={`inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg border px-2 font-semibold transition ${
                  item === safePage
                    ? 'border-[#0B7A75] bg-[#0B7A75] text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item}
              </button>
            ),
          )}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages || total === 0}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {t(language, 'pagination.next')}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
