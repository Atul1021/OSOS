import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, CheckCircle2, Copy, MessageSquare, X } from 'lucide-react'

export interface ApprovalCredentialsData {
  kind: 'student' | 'centre'
  name: string
  codeLabel: string
  codeValue: string
  loginEmail: string
  temporaryPassword: string
  assignedSchoolName?: string | null
  smsResult?: {
    ok?: boolean
    skipped?: boolean
    mobileMasked?: string
    provider?: string
  } | null
}

export function ApprovalCredentialsModal({
  data,
  onClose,
}: {
  data: ApprovalCredentialsData | null
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)

  if (!data) return null

  const copyText = [
    `${data.kind === 'student' ? 'Student' : 'Study Centre'}: ${data.name}`,
    `${data.codeLabel}: ${data.codeValue}`,
    ...(data.loginEmail ? [`Login Email: ${data.loginEmail}`] : []),
    `Temporary Password: ${data.temporaryPassword}`,
    ...(data.assignedSchoolName ? [`Assigned Study Centre: ${data.assignedSchoolName}`] : []),
  ].join('\n')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-emerald-950">
                {data.kind === 'student'
                  ? 'Student Approved & USID Activated'
                  : 'Study Centre Approved & Activated'}
              </h3>
              <p className="text-[11px] text-emerald-800">
                Temporary login credentials generated (password change required on first sign-in).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close credentials popup"
            className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-xs">
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">
                {data.kind === 'student' ? 'Student Name' : 'Study Centre'}
              </span>
              <strong className="text-right text-slate-900">{data.name}</strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">{data.codeLabel}</span>
              <strong className="rounded bg-teal-50 px-2 py-0.5 font-mono text-[#0B7A75]">
                {data.codeValue}
              </strong>
            </div>
            {data.loginEmail && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Login Email</span>
                <strong className="text-right text-slate-900">{data.loginEmail}</strong>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Temporary Password</span>
              <strong className="rounded bg-amber-50 px-2 py-0.5 font-mono text-amber-900 ring-1 ring-amber-200">
                {data.temporaryPassword}
              </strong>
            </div>
            {data.assignedSchoolName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Assigned Study Centre</span>
                <strong className="text-right text-slate-900">{data.assignedSchoolName}</strong>
              </div>
            )}
          </div>

          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[11px] font-medium ${
              data.smsResult && !data.smsResult.skipped
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            {data.smsResult && !data.smsResult.skipped ? (
              <span>
                Credentials SMS dispatched to <strong>{data.smsResult.mobileMasked}</strong> (
                {data.smsResult.provider}).
              </span>
            ) : (
              <span>
                SMS notification skipped (disabled in SMS Management or no mobile number on file).
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy Credentials'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0B7A75] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#09635f]"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
