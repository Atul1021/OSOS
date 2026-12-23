import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, ExternalLink, Eye, FileText, Image as ImageIcon, Loader2, X } from 'lucide-react'
import { getAccessToken } from '../../services/apiClient'

export interface DossierDocumentItem {
  id: string
  label: string
  fileKey: string
  fileName?: string | null
  mimeType?: string | null
  subLabel?: string | null
  localPreviewUrl?: string | null
}

function isImageFile(fileKey: string, mimeType?: string | null): boolean {
  if (mimeType?.startsWith('image/')) return true
  return /\.(jpg|jpeg|png|webp|gif)$/i.test(fileKey)
}

function isPdfFile(fileKey: string, mimeType?: string | null): boolean {
  if (mimeType === 'application/pdf') return true
  return /\.pdf$/i.test(fileKey)
}

export function SecureDocumentModal({
  doc,
  onClose,
}: {
  doc: DossierDocumentItem | null
  onClose: () => void
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!doc?.fileKey && !doc?.localPreviewUrl) {
      setBlobUrl(null)
      return
    }
    if (doc.localPreviewUrl) {
      setError('')
      setLoading(false)
      setBlobUrl(doc.localPreviewUrl)
      return
    }
    let cancelled = false
    let objectUrl: string | null = null
    setLoading(true)
    setError('')
    const token = getAccessToken()
    fetch(`/api/approvals/document?key=${encodeURIComponent(doc.fileKey)}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load document from storage.')
        const blob = await res.blob()
        objectUrl = URL.createObjectURL(blob)
        if (!cancelled) setBlobUrl(objectUrl)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Preview unavailable')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [doc?.fileKey])

  if (!doc) return null

  const isImg = isImageFile(doc.fileKey, doc.mimeType)
  const isPdf = isPdfFile(doc.fileKey, doc.mimeType)

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/65 p-6 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={{ width: '80%', maxWidth: '960px', height: '86%', maxHeight: '86%' }}
        className="flex min-w-[320px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h4 className="truncate text-sm font-bold text-slate-900">{doc.label}</h4>
            <p className="truncate text-xs text-slate-500">{doc.fileName || doc.fileKey}</p>
          </div>
          <div className="flex items-center gap-2">
            {blobUrl && (
              <>
                <a
                  href={blobUrl}
                  download={doc.fileName || 'document'}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <a
                  href={blobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B7A75] hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  New Tab
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {loading ? (
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#0B7A75]" />
              Loading document…
            </div>
          ) : error || !blobUrl ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error || 'Document unavailable.'}
            </div>
          ) : isImg ? (
            <img
              src={blobUrl}
              alt={doc.fileName || doc.label}
              className="max-h-[74vh] max-w-full rounded-lg border border-slate-200 bg-white object-contain shadow-sm"
            />
          ) : isPdf ? (
            <iframe
              src={blobUrl}
              title={doc.label}
              className="h-[74vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="text-center text-xs text-slate-600">
              Preview not supported for this file type. Use <strong>Download</strong> above.
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function DocumentCardList({
  documents,
  onPreview,
}: {
  documents: DossierDocumentItem[]
  onPreview: (doc: DossierDocumentItem) => void
}) {
  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 text-center text-xs text-slate-500">
        No documents uploaded for this application.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {documents.map((doc) => {
        const isImg = isImageFile(doc.fileKey, doc.mimeType)
        return (
          <button
            key={doc.id}
            type="button"
            onClick={() => onPreview(doc)}
            className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-[#0B7A75] hover:bg-[#f4fbf9]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f6f1] text-[#0B7A75]">
                {isImg ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900">{doc.label}</div>
                <div className="truncate text-[11px] text-slate-500">
                  {doc.subLabel || doc.fileName || 'Uploaded file'}
                </div>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-[#0B7A75] group-hover:border-[#0B7A75]/40 group-hover:bg-white">
              <Eye className="h-3 w-3" />
              View
            </span>
          </button>
        )
      })}
    </div>
  )
}
