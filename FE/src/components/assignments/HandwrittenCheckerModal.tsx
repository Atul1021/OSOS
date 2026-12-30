import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import * as pdfjsLib from 'pdfjs-dist'
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Loader2,
  PenTool,
  Redo2,
  RotateCcw,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { getAccessToken } from '../../services/apiClient'
import type { RegistrationFieldConfig } from '../../services/authClient'
import { validateConfiguredText } from '../../utils/formConfigRules'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

export type CheckerTool = 'pen' | 'highlight' | 'tick' | 'cross' | 'text'

export type CheckerAnnotation =
  | {
      type: 'pen' | 'highlight'
      color: string
      width: number
      points: Array<{ x: number; y: number }>
    }
  | {
      type: 'tick' | 'cross'
      color: string
      x: number
      y: number
      size: number
    }
  | {
      type: 'text'
      color: string
      x: number
      y: number
      text: string
    }

export type AnnotationsMap = Record<string, CheckerAnnotation[]>

interface HandwrittenCheckerModalProps {
  open: boolean
  mode: 'evaluate' | 'readonly'
  submissionId: string
  fileName: string
  fileMime?: string | null
  studentName?: string
  studentUsid?: string
  assignmentTitle: string
  maxMarks: number
  initialAnnotations?: AnnotationsMap | null
  // evaluate mode
  initialMarks?: number
  initialStatus?: 'EVALUATED' | 'REVISION_NEEDED'
  initialFeedback?: string
  marksCfg?: RegistrationFieldConfig
  feedbackCfg?: RegistrationFieldConfig
  onSaveEvaluation?: (payload: {
    marksAwarded: number
    status: 'EVALUATED' | 'REVISION_NEEDED'
    feedback?: string
    annotations: AnnotationsMap
  }) => Promise<void>
  // readonly mode
  fileUrlOverride?: string
  hideEvaluationSummary?: boolean
  readOnlyMarks?: number | null
  readOnlyStatus?: string
  readOnlyFeedback?: string | null
  onClose: () => void
}

const PEN_COLORS = [
  { value: '#e11d48', label: 'Red' },
  { value: '#16a34a', label: 'Green' },
  { value: '#2563eb', label: 'Blue' },
  { value: '#0f172a', label: 'Dark' },
]

export function HandwrittenCheckerModal({
  open,
  mode,
  submissionId,
  fileName,
  fileMime,
  studentName,
  studentUsid,
  assignmentTitle,
  maxMarks,
  initialAnnotations,
  initialMarks = 0,
  initialStatus = 'EVALUATED',
  initialFeedback = '',
  marksCfg,
  feedbackCfg,
  onSaveEvaluation,
  fileUrlOverride,
  hideEvaluationSummary,
  readOnlyMarks,
  readOnlyStatus,
  readOnlyFeedback,
  onClose,
}: HandwrittenCheckerModalProps) {
  const isPdf =
    (fileMime ?? '').toLowerCase() === 'application/pdf' ||
    fileName.toLowerCase().endsWith('.pdf')

  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [pageNum, setPageNum] = useState(1)
  const [numPages, setNumPages] = useState(1)
  const [zoom, setZoom] = useState(1)

  const [tool, setTool] = useState<CheckerTool>('pen')
  const [color, setColor] = useState('#e11d48')
  const [strokeWidth, setStrokeWidth] = useState(3)

  const [annotations, setAnnotations] = useState<AnnotationsMap>({})
  const [redoMap, setRedoMap] = useState<AnnotationsMap>({})
  const [isDrawing, setIsDrawing] = useState(false)
  const activeStrokeRef = useRef<CheckerAnnotation | null>(null)

  // Pending text note placement
  const [pendingNote, setPendingNote] = useState<{ x: number; y: number } | null>(null)
  const [noteInput, setNoteInput] = useState('')

  // Grading state
  const [marks, setMarks] = useState(initialMarks)
  const [status, setStatus] = useState<'EVALUATED' | 'REVISION_NEEDED'>(initialStatus)
  const [feedback, setFeedback] = useState(initialFeedback)
  const [formErrors, setFormErrors] = useState<{ marks?: string; feedback?: string }>({})
  const [saving, setSaving] = useState(false)

  // Sync props when opened
  useEffect(() => {
    if (!open) return
    setAnnotations(initialAnnotations ? JSON.parse(JSON.stringify(initialAnnotations)) : {})
    setRedoMap({})
    setMarks(initialMarks)
    setStatus(initialStatus)
    setFeedback(initialFeedback)
    setFormErrors({})
    setPageNum(1)
    setZoom(1)
    setPendingNote(null)
    setNoteInput('')
  }, [open, submissionId, initialAnnotations, initialMarks, initialStatus, initialFeedback])

  const pageKey = String(pageNum)

  const renderAnnotations = useCallback(() => {
    const canvas = drawCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const items = [...(annotations[pageKey] ?? [])]
    if (activeStrokeRef.current) items.push(activeStrokeRef.current)

    for (const ann of items) {
      if (ann.type === 'pen' || ann.type === 'highlight') {
        if (ann.points.length < 2) continue
        ctx.save()
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.strokeStyle = ann.type === 'highlight' ? '#facc15' : ann.color
        ctx.globalAlpha = ann.type === 'highlight' ? 0.35 : 1
        ctx.lineWidth = ann.width * (canvas.width / 800)
        ctx.beginPath()
        ctx.moveTo(ann.points[0].x * canvas.width, ann.points[0].y * canvas.height)
        for (let i = 1; i < ann.points.length; i++) {
          ctx.lineTo(ann.points[i].x * canvas.width, ann.points[i].y * canvas.height)
        }
        ctx.stroke()
        ctx.restore()
      } else if (ann.type === 'tick') {
        const x = ann.x * canvas.width
        const y = ann.y * canvas.height
        const s = ann.size * (canvas.width / 800)
        ctx.save()
        ctx.strokeStyle = ann.color
        ctx.lineWidth = Math.max(3, 4 * (canvas.width / 800))
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(x - s * 0.45, y)
        ctx.lineTo(x - s * 0.1, y + s * 0.4)
        ctx.lineTo(x + s * 0.55, y - s * 0.45)
        ctx.stroke()
        ctx.restore()
      } else if (ann.type === 'cross') {
        const x = ann.x * canvas.width
        const y = ann.y * canvas.height
        const s = ann.size * (canvas.width / 800) * 0.42
        ctx.save()
        ctx.strokeStyle = ann.color
        ctx.lineWidth = Math.max(3, 4 * (canvas.width / 800))
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(x - s, y - s)
        ctx.lineTo(x + s, y + s)
        ctx.moveTo(x + s, y - s)
        ctx.lineTo(x - s, y + s)
        ctx.stroke()
        ctx.restore()
      } else if (ann.type === 'text') {
        const x = ann.x * canvas.width
        const y = ann.y * canvas.height
        const fontSize = Math.max(12, Math.round(14 * (canvas.width / 800)))
        ctx.save()
        ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`
        const metrics = ctx.measureText(ann.text)
        const padX = 8
        const padY = 5
        const boxW = metrics.width + padX * 2
        const boxH = fontSize + padY * 2
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'
        ctx.strokeStyle = ann.color
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.roundRect(x, y - fontSize, boxW, boxH, 6)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = ann.color
        ctx.fillText(ann.text, x + padX, y + padY - 3)
        ctx.restore()
      }
    }
  }, [annotations, pageKey])

  const renderBasePage = useCallback(async () => {
    const base = baseCanvasRef.current
    const draw = drawCanvasRef.current
    if (!base || !draw) return

    if (isPdf && pdfDocRef.current) {
      const page = await pdfDocRef.current.getPage(pageNum)
      const viewport = page.getViewport({ scale: 1.5 * zoom })
      base.width = Math.floor(viewport.width)
      base.height = Math.floor(viewport.height)
      draw.width = base.width
      draw.height = base.height
      const ctx = base.getContext('2d')
      if (ctx) {
        ctx.clearRect(0, 0, base.width, base.height)
        await page.render({ canvasContext: ctx, viewport } as any).promise
      }
    } else if (!isPdf && imgRef.current) {
      const img = imgRef.current
      const targetW = Math.max(300, Math.round(Math.min(img.naturalWidth || 900, 1200) * zoom))
      const ratio = (img.naturalHeight || 600) / (img.naturalWidth || 900)
      const targetH = Math.max(200, Math.round(targetW * ratio))
      base.width = targetW
      base.height = targetH
      draw.width = targetW
      draw.height = targetH
      const ctx = base.getContext('2d')
      if (ctx) {
        ctx.clearRect(0, 0, base.width, base.height)
        ctx.drawImage(img, 0, 0, targetW, targetH)
      }
    }
    renderAnnotations()
  }, [isPdf, pageNum, zoom, renderAnnotations])

  // Load submission file once
  useEffect(() => {
    if (!open || !submissionId) return
    let cancelled = false
    let objectUrl: string | null = null
    setLoading(true)
    setLoadError('')
    pdfDocRef.current = null
    imgRef.current = null

    const loadFile = async () => {
      try {
        const token = getAccessToken()
        const targetUrl = fileUrlOverride || `/api/student/assignments/submissions/${submissionId}/file`
        const res = await fetch(targetUrl, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!res.ok) throw new Error(`Unable to load submission file (${res.status})`)

        if (isPdf) {
          const buf = await res.arrayBuffer()
          const doc = await pdfjsLib.getDocument({ data: buf }).promise
          if (cancelled) {
            await doc.destroy()
            return
          }
          pdfDocRef.current = doc
          setNumPages(doc.numPages)
        } else {
          const blob = await res.blob()
          objectUrl = URL.createObjectURL(blob)
          await new Promise<void>((resolve, reject) => {
            const img = new Image()
            img.onload = () => {
              if (!cancelled) imgRef.current = img
              resolve()
            }
            img.onerror = () => reject(new Error('Failed to decode image file'))
            img.src = objectUrl!
          })
          setNumPages(1)
        }
        if (!cancelled) setLoading(false)
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load file')
          setLoading(false)
        }
      }
    }
    void loadFile()

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      if (pdfDocRef.current) {
        void pdfDocRef.current.destroy()
        pdfDocRef.current = null
      }
    }
  }, [open, submissionId, fileUrlOverride, isPdf])

  useEffect(() => {
    if (!open || loading || loadError) return
    void renderBasePage()
  }, [open, loading, loadError, renderBasePage])

  useEffect(() => {
    if (!open || loading || loadError) return
    renderAnnotations()
  }, [open, loading, loadError, annotations, renderAnnotations])

  const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    }
  }

  const pushAnnotation = (ann: CheckerAnnotation) => {
    setAnnotations((prev) => ({
      ...prev,
      [pageKey]: [...(prev[pageKey] ?? []), ann],
    }))
    setRedoMap((prev) => ({ ...prev, [pageKey]: [] }))
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'evaluate' || loading || loadError) return
    const pt = getNormPoint(e)

    if (tool === 'tick') {
      pushAnnotation({ type: 'tick', color: '#16a34a', x: pt.x, y: pt.y, size: 28 })
      return
    }
    if (tool === 'cross') {
      pushAnnotation({ type: 'cross', color: '#e11d48', x: pt.x, y: pt.y, size: 28 })
      return
    }
    if (tool === 'text') {
      setPendingNote(pt)
      setNoteInput('')
      return
    }

    e.currentTarget.setPointerCapture(e.pointerId)
    setIsDrawing(true)
    activeStrokeRef.current = {
      type: tool === 'highlight' ? 'highlight' : 'pen',
      color: tool === 'highlight' ? '#facc15' : color,
      width: tool === 'highlight' ? 18 : strokeWidth,
      points: [pt],
    }
    renderAnnotations()
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !activeStrokeRef.current) return
    const pt = getNormPoint(e)
    if (activeStrokeRef.current.type === 'pen' || activeStrokeRef.current.type === 'highlight') {
      activeStrokeRef.current.points.push(pt)
      renderAnnotations()
    }
  }

  const handlePointerUp = () => {
    if (!isDrawing || !activeStrokeRef.current) return
    const finished = activeStrokeRef.current
    activeStrokeRef.current = null
    setIsDrawing(false)
    if (
      (finished.type === 'pen' || finished.type === 'highlight') &&
      finished.points.length >= 2
    ) {
      pushAnnotation(finished)
    } else {
      renderAnnotations()
    }
  }

  const handleUndo = () => {
    const list = annotations[pageKey] ?? []
    if (list.length === 0) return
    const last = list[list.length - 1]
    setAnnotations((prev) => ({ ...prev, [pageKey]: list.slice(0, -1) }))
    setRedoMap((prev) => ({ ...prev, [pageKey]: [...(prev[pageKey] ?? []), last] }))
  }

  const handleRedo = () => {
    const rList = redoMap[pageKey] ?? []
    if (rList.length === 0) return
    const restored = rList[rList.length - 1]
    setRedoMap((prev) => ({ ...prev, [pageKey]: rList.slice(0, -1) }))
    setAnnotations((prev) => ({ ...prev, [pageKey]: [...(prev[pageKey] ?? []), restored] }))
  }

  const handleClearPage = () => {
    setAnnotations((prev) => ({ ...prev, [pageKey]: [] }))
    setRedoMap((prev) => ({ ...prev, [pageKey]: [] }))
  }

  const handleConfirmNote = () => {
    if (pendingNote && noteInput.trim()) {
      pushAnnotation({
        type: 'text',
        color,
        x: pendingNote.x,
        y: pendingNote.y,
        text: noteInput.trim().slice(0, 80),
      })
    }
    setPendingNote(null)
    setNoteInput('')
  }

  const handleSave = async () => {
    if (!onSaveEvaluation) return
    const errs: { marks?: string; feedback?: string } = {}
    if (Number.isNaN(marks) || marks < 0 || marks > maxMarks) {
      errs.marks = marksCfg?.errorMessage || `Marks must be between 0 and ${maxMarks}.`
    }
    const fbCfg: RegistrationFieldConfig = feedbackCfg ?? {
      key: 'evalFeedback',
      step: 3,
      label: 'Teacher Feedback',
      kind: 'text',
      visible: true,
      required: true,
      minLength: 5,
      maxLength: 500,
      errorMessage: 'Teacher feedback must be between 5 and 500 characters.',
    }
    if (fbCfg.visible !== false) {
      const fbErr = validateConfiguredText(feedback, fbCfg)
      if (fbErr) errs.feedback = fbErr
    }
    if (errs.marks || errs.feedback) {
      setFormErrors(errs)
      return
    }
    setSaving(true)
    try {
      await onSaveEvaluation({
        marksAwarded: marks,
        status,
        feedback: feedback.trim() || undefined,
        annotations,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  const fbMax = feedbackCfg?.maxLength || 500
  const fbReq = feedbackCfg?.required !== false
  const canUndo = (annotations[pageKey] ?? []).length > 0
  const canRedo = (redoMap[pageKey] ?? []).length > 0

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 p-2 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-900">
              {mode === 'evaluate' ? 'Check Handwritten Copy' : 'Checked Copy'} — {assignmentTitle}
            </h3>
            <p className="truncate text-[11px] text-slate-500">
              {studentName ? `${studentName}${studentUsid ? ` (${studentUsid})` : ''} · ` : ''}
              {fileName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
          {mode === 'evaluate' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'pen', label: 'Pen', icon: PenTool },
                { id: 'highlight', label: 'Highlight', icon: Highlighter },
                { id: 'tick', label: 'Tick', icon: Check },
                { id: 'cross', label: 'Cross', icon: X },
                { id: 'text', label: 'Note', icon: Type },
              ] as const).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTool(id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    tool === id
                      ? 'bg-[#0B7A75] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}

              <span className="mx-1 h-5 w-px bg-slate-200" />

              <div className="flex items-center gap-1">
                {PEN_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onClick={() => setColor(c.value)}
                    className={`h-5 w-5 rounded-full border-2 transition ${
                      color === c.value ? 'scale-110 border-slate-900' : 'border-white ring-1 ring-slate-300'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>

              <select
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
                className="h-7 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] font-semibold text-slate-700"
                title="Pen size"
              >
                <option value={2}>Thin</option>
                <option value={3}>Normal</option>
                <option value={6}>Thick</option>
              </select>

              <span className="mx-1 h-5 w-px bg-slate-200" />

              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                title="Undo"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={handleRedo}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                title="Redo"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={!canUndo}
                onClick={handleClearPage}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                title="Clear page annotations"
              >
                <RotateCcw className="h-3 w-3" /> Clear
              </button>
            </div>
          ) : (
            <span className="rounded-full bg-[#eef8f6] px-2.5 py-1 text-[11px] font-semibold text-[#0B7A75]">
              Read-Only Checked Copy
            </span>
          )}

          {/* Page & Zoom controls */}
          <div className="flex items-center gap-1.5">
            {numPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={pageNum <= 1}
                  onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[46px] text-center text-[11px] font-semibold text-slate-700">
                  {pageNum} / {numPages}
                </span>
                <button
                  type="button"
                  disabled={pageNum >= numPages}
                  onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[40px] text-center text-[11px] font-semibold text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Body: Canvas + Side Panel */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Canvas Workspace */}
          <div className="relative flex-1 overflow-auto bg-slate-200/80 p-3 sm:p-5">
            {loading ? (
              <div className="flex h-full items-center justify-center gap-2 text-xs font-semibold text-slate-600">
                <Loader2 className="h-5 w-5 animate-spin text-[#0B7A75]" />
                Loading handwritten submission…
              </div>
            ) : loadError ? (
              <div className="flex h-full items-center justify-center text-xs font-semibold text-rose-600">
                {loadError}
              </div>
            ) : (
              <div className="relative mx-auto inline-block rounded-lg bg-white shadow-lg">
                <canvas ref={baseCanvasRef} className="block rounded-lg" />
                <canvas
                  ref={drawCanvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className={`absolute inset-0 touch-none rounded-lg ${
                    mode === 'evaluate'
                      ? tool === 'text'
                        ? 'cursor-text'
                        : 'cursor-crosshair'
                      : 'cursor-default'
                  }`}
                />

                {pendingNote && (
                  <div
                    className="absolute z-10 w-56 rounded-xl border border-slate-300 bg-white p-2.5 shadow-xl"
                    style={{
                      left: `${Math.min(72, pendingNote.x * 100)}%`,
                      top: `${Math.min(82, pendingNote.y * 100)}%`,
                    }}
                  >
                    <input
                      autoFocus
                      value={noteInput}
                      maxLength={80}
                      onChange={(e) => setNoteInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleConfirmNote()
                        if (e.key === 'Escape') setPendingNote(null)
                      }}
                      placeholder="Type short remark…"
                      className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs outline-none focus:border-[#0B7A75]"
                    />
                    <div className="mt-1.5 flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPendingNote(null)}
                        className="rounded px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmNote}
                        className="rounded bg-[#0B7A75] px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Panel: Evaluation / Read-Only Summary */}
          {!hideEvaluationSummary && (
          <div className="w-full shrink-0 border-t border-slate-200 bg-white p-4 lg:w-72 lg:border-t-0 lg:border-l">
            {mode === 'evaluate' ? (
              <div className="space-y-3 text-xs">
                <div className="text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                  Evaluation Panel
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    Marks (0–{maxMarks}) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={maxMarks}
                    value={marks}
                    onChange={(e) => {
                      setMarks(Number(e.target.value))
                      setFormErrors((p) => ({ ...p, marks: '' }))
                    }}
                    className={`h-9 w-full rounded-lg border px-3 text-xs font-semibold outline-none focus:border-[#0B7A75] ${
                      formErrors.marks ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.marks && <p className="mt-1 text-[11px] font-medium text-rose-600">{formErrors.marks}</p>}
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'EVALUATED' | 'REVISION_NEEDED')}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#0B7A75]"
                  >
                    <option value="EVALUATED">Evaluated</option>
                    <option value="REVISION_NEEDED">Revision Needed</option>
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      {feedbackCfg?.label || 'Teacher Feedback'}
                      {fbReq && <span className="ml-0.5 text-rose-500">*</span>}
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {feedback.length}/{fbMax}
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={fbMax}
                    value={feedback}
                    onChange={(e) => {
                      setFeedback(e.target.value)
                      setFormErrors((p) => ({ ...p, feedback: '' }))
                    }}
                    placeholder="Enter feedback for the student…"
                    className={`w-full rounded-lg border p-2.5 text-xs outline-none focus:border-[#0B7A75] ${
                      formErrors.feedback ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.feedback && <p className="mt-1 text-[11px] font-medium text-rose-600">{formErrors.feedback}</p>}
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B7A75] px-4 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {saving ? 'Saving…' : 'Save Checked Copy & Grade'}
                </button>
                <p className="text-[10px] text-slate-400">
                  Tip: Use Pen, Tick (✓), Cross (✗), Highlight, or Note to mark directly on the student&apos;s page.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                  Evaluation Summary
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                  <div className="text-sm font-bold">
                    {readOnlyMarks ?? 0} / {maxMarks} Marks
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold">
                    Status: {readOnlyStatus === 'REVISION_NEEDED' ? 'Revision Needed' : readOnlyStatus === 'EVALUATED' ? 'Evaluated' : readOnlyStatus || 'Submitted'}
                  </div>
                </div>
                {readOnlyFeedback && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      Teacher Feedback
                    </div>
                    <p className="text-slate-700">{readOnlyFeedback}</p>
                  </div>
                )}
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
