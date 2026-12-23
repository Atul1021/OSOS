import type { ReactNode } from 'react'

interface EmptyStateProps {
  imageSrc?: string
  imageAlt?: string
  title: string
  description?: string
  action?: ReactNode
}

/**
 * Reusable empty-state display with themed illustration and message below.
 */
export function EmptyState({
  imageSrc = '/images/empty-state-library.jpg',
  imageAlt = 'No items available',
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex w-full flex-col items-center justify-center px-6 py-10 text-center">
      <img
        src={imageSrc}
        alt={imageAlt}
        className="mb-4 h-36 w-auto rounded-2xl object-contain mix-blend-multiply"
      />
      <h4 className="text-sm font-bold text-slate-900">{title}</h4>
      {description && (
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
