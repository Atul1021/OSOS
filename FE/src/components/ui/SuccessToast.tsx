import { createPortal } from 'react-dom'
import { CheckCircle2, X } from 'lucide-react'

export function SuccessToast({
  message,
  onClose,
}: {
  message: string | null
  onClose?: () => void
}) {
  if (!message) return null

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed top-5 right-5 z-[220] flex max-w-md items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-semibold text-slate-900 shadow-xl ring-1 ring-emerald-500/15"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <CheckCircle2 className="h-4 w-4" />
      </span>
      <span className="flex-1 leading-snug text-slate-800">{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>,
    document.body,
  )
}
