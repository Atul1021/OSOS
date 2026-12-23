import { useRef, useState } from 'react'
import { CheckCircle2, FileText, Loader2, Upload, X } from 'lucide-react'
import { uploadStudentDocument, type UploadedDocumentMeta } from '../../services/authClient'

const ALLOWED_DOC_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_DOC_EXTS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp'])
const ALLOWED_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp'])

interface DocumentUploadFieldProps {
  label: string
  hint?: string
  mode?: 'document' | 'image'
  maxSizeMb?: number
  blockDoubleExt?: boolean
  error?: string
  value?: UploadedDocumentMeta | null
  disabled?: boolean
  onChange: (file: UploadedDocumentMeta | null) => void
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function DocumentUploadField({
  label,
  hint,
  mode = 'document',
  maxSizeMb = 5,
  blockDoubleExt = true,
  error: externalError,
  value,
  disabled,
  onChange,
}: DocumentUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [internalError, setInternalError] = useState('')
  const error = internalError || externalError || ''
  const maxBytes = maxSizeMb * 1024 * 1024

  const handleFile = async (file: File | undefined) => {
    if (!file || disabled) return
    setInternalError('')

    const parts = file.name.trim().split('.')
    if (blockDoubleExt && parts.length !== 2) {
      setInternalError('Invalid filename. Double extensions (e.g. photo.jpg.png) are not allowed.')
      return
    }
    const ext = (parts[parts.length - 1] ?? '').toLowerCase()

    if (mode === 'image') {
      if (!ALLOWED_IMAGE_TYPES.has(file.type) || !ALLOWED_IMAGE_EXTS.has(ext)) {
        setInternalError('Only JPG, JPEG, PNG, or WebP image files are allowed.')
        return
      }
    } else if (!ALLOWED_DOC_TYPES.has(file.type) || !ALLOWED_DOC_EXTS.has(ext)) {
      setInternalError('Only PDF, JPG, JPEG, PNG, or WebP files are allowed.')
      return
    }

    if (file.size > maxBytes) {
      setInternalError(`File size must be ${maxSizeMb} MB or less.`)
      return
    }

    setUploading(true)
    try {
      const uploaded = await uploadStudentDocument(file, mode)
      onChange({ ...uploaded, localPreviewUrl: URL.createObjectURL(file) })
    } catch (err) {
      setInternalError(err instanceof Error ? err.message : 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="block">
      <div className="text-xs font-semibold text-[#3f5f63]">{label}</div>
      {hint && <p className="mt-0.5 text-[11px] text-[#6e8a8d]">{hint}</p>}

      <input
        ref={inputRef}
        type="file"
        accept={
          mode === 'image'
            ? '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
            : '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
        }
        disabled={disabled || uploading}
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {value ? (
        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-[#b8dfd3] bg-[#f3fbf8] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2 size={15} className="shrink-0 text-[#0c7a72]" />
            <FileText size={14} className="shrink-0 text-[#3f5f63]" />
            <span className="truncate text-xs font-semibold text-[#173f4a]">{value.fileName}</span>
            <span className="shrink-0 text-[11px] text-[#547376]">({formatBytes(value.fileSize)})</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="rounded border border-[#cfe0dc] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0c7a72] hover:bg-[#f0f9f6]"
            >
              Replace
            </button>
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => {
                setInternalError('')
                onChange(null)
              }}
              className="rounded p-1 text-[#7b9497] hover:bg-red-50 hover:text-red-600"
              title="Remove file"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={() => !disabled && !uploading && inputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !disabled && !uploading) {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            void handleFile(e.dataTransfer.files?.[0])
          }}
          className={`mt-1.5 flex items-center justify-between gap-3 rounded-lg border border-dashed px-3 py-2.5 text-xs transition ${
            disabled
              ? 'cursor-not-allowed border-[#dce8e4] bg-[#f8fbfa] text-[#98aeb0]'
              : dragging
                ? 'cursor-pointer border-[#0c7a72] bg-[#e7f6f1] text-[#0c7a72]'
                : error
                  ? 'cursor-pointer border-red-400 bg-red-50/40 text-[#3f5f63]'
                  : 'cursor-pointer border-[#c5dbd5] bg-white text-[#3f5f63] hover:border-[#128c83] hover:bg-[#f6fbf9]'
          }`}
        >
          <span className="flex items-center gap-2">
            {uploading ? (
              <Loader2 size={15} className="animate-spin text-[#0c7a72]" />
            ) : (
              <Upload size={15} className="text-[#0c7a72]" />
            )}
            <span className="truncate">
              {uploading
                ? 'Uploading…'
                : mode === 'image'
                  ? `Drop image or click Browse (max ${maxSizeMb} MB)`
                  : `Drop PDF / image or click Browse (max ${maxSizeMb} MB)`}
            </span>
          </span>
          <span className="rounded bg-[#eef6f3] px-2 py-0.5 text-[10px] font-semibold text-[#0c7a72]">
            Browse
          </span>
        </div>
      )}

      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  )
}
