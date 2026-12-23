import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Film,
  History,
  Image as ImageIcon,
  Music,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react'
import { ModuleLogDrawer } from '../../components/overlays/ModuleLogDrawer'
import { EmptyState } from '../../components/ui/EmptyState'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { getAccessToken } from '../../services/apiClient'
import {
  fetchContentItemsApi,
  fetchSyllabusMeta,
  reviewContentItemApi,
  type ContentLibraryItem,
  type SyllabusMetaGrade,
  type SyllabusMetaSubject,
} from '../../services/syllabusClient'
import { useAppStore } from '../../store/useAppStore'

function fileIcon(mime: string, name: string) {
  const lower = `${mime} ${name}`.toLowerCase()
  if (lower.includes('video') || lower.endsWith('.mp4') || lower.endsWith('.webm')) return <Film className="h-4 w-4 text-violet-600" />
  if (lower.includes('audio') || lower.endsWith('.mp3') || lower.endsWith('.wav')) return <Music className="h-4 w-4 text-amber-600" />
  if (lower.includes('image') || /\.(png|jpg|jpeg|webp|svg)$/.test(lower)) return <ImageIcon className="h-4 w-4 text-emerald-600" />
  return <FileText className="h-4 w-4 text-[#0B7A75]" />
}

function stageBadge(stage: ContentLibraryItem['reviewStage']) {
  if (stage === 'APPROVED') return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  if (stage === 'REJECTED') return 'bg-rose-50 text-rose-700 ring-rose-200'
  if (stage === 'DRAFT') return 'bg-slate-100 text-slate-600 ring-slate-200'
  return 'bg-amber-50 text-amber-700 ring-amber-200'
}

export function ContentApprovalsPage() {
  const notify = useAppStore((s) => s.notify)

  const [items, setItems] = useState<ContentLibraryItem[]>([])
  const [grades, setGrades] = useState<SyllabusMetaGrade[]>([])
  const [subjects, setSubjects] = useState<SyllabusMetaSubject[]>([])
  const [loading, setLoading] = useState(true)

  const [statusFilter, setStatusFilter] = useState<'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING_REVIEW')
  const [gradeFilter, setGradeFilter] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [q, setQ] = useState('')

  const [remarks, setRemarks] = useState<Record<string, string>>({})
  const [logsOpen, setLogsOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [previewData, setPreviewData] = useState<{
    title: string
    fileName: string
    mimeType: string
    url: string
  } | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [metaRes, itemsRes] = await Promise.all([
        fetchSyllabusMeta(),
        fetchContentItemsApi({
          q: q.trim() || undefined,
          gradeId: gradeFilter || undefined,
          subjectId: subjectFilter || undefined,
        }),
      ])
      setGrades(metaRes.grades)
      setSubjects(metaRes.subjects)
      setItems(itemsRes.items)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load Content Approvals')
    } finally {
      setLoading(false)
    }
  }, [q, gradeFilter, subjectFilter, notify])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredItems = useMemo(() => {
    if (statusFilter === 'ALL') return items
    return items.filter((i) => i.reviewStage === statusFilter)
  }, [items, statusFilter])

  const pagedItems = useMemo(
    () => filteredItems.slice((page - 1) * pageSize, page * pageSize),
    [filteredItems, page, pageSize],
  )

  const pendingCount = items.filter((i) => i.reviewStage === 'PENDING_REVIEW').length
  const approvedCount = items.filter((i) => i.reviewStage === 'APPROVED').length
  const rejectedCount = items.filter((i) => i.reviewStage === 'REJECTED').length

  const openPreview = async (item: ContentLibraryItem) => {
    try {
      const token = getAccessToken()
      const res = await fetch(item.fileUrl, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error('Unable to load file preview')
      const blob = await res.blob()
      const objUrl = URL.createObjectURL(blob)
      setPreviewData({ title: item.title, fileName: item.fileName, mimeType: item.mimeType || blob.type, url: objUrl })
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Preview failed')
    }
  }

  const closePreview = () => {
    if (previewData?.url) URL.revokeObjectURL(previewData.url)
    setPreviewData(null)
  }

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter('PENDING_REVIEW')}
          className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-amber-400 ${
            statusFilter === 'PENDING_REVIEW' ? 'border-amber-500 ring-1 ring-amber-200' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Pending Review</span>
            <span className="rounded-lg bg-amber-50 p-1.5 text-amber-600"><Clock className="h-4 w-4" /></span>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600">{pendingCount}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('APPROVED')}
          className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-emerald-400 ${
            statusFilter === 'APPROVED' ? 'border-emerald-500 ring-1 ring-emerald-200' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Approved</span>
            <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600"><CheckCircle2 className="h-4 w-4" /></span>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600">{approvedCount}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('REJECTED')}
          className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-rose-400 ${
            statusFilter === 'REJECTED' ? 'border-rose-500 ring-1 ring-rose-200' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Rejected</span>
            <span className="rounded-lg bg-rose-50 p-1.5 text-rose-600"><XCircle className="h-4 w-4" /></span>
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600">{rejectedCount}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-[#0B7A75]/50 ${
            statusFilter === 'ALL' ? 'border-[#0B7A75] ring-1 ring-[#0B7A75]/20' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">All Submissions</span>
            <span className="rounded-lg bg-[#eef8f6] p-1.5 text-[#0B7A75]"><FileText className="h-4 w-4" /></span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{items.length}</div>
        </button>
      </div>

      {/* Main Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, code, tags…"
                className="w-60 rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75]"
              />
            </div>
            <div className="w-44">
              <SelectDropdown
                size="sm"
                value={gradeFilter}
                placeholder="All Course / Grades"
                options={[{ value: '', label: 'All Course / Grades' }, ...grades.map((g) => ({ value: g.id, label: g.name }))]}
                onChange={(v) => {
                  setGradeFilter(v)
                  setSubjectFilter('')
                  setPage(1)
                }}
              />
            </div>
            <div className="w-44">
              <SelectDropdown
                size="sm"
                searchable
                value={subjectFilter}
                placeholder="All Subjects"
                options={[
                  { value: '', label: 'All Subjects' },
                  ...subjects
                    .filter((s) => !gradeFilter || s.gradeIds.includes(gradeFilter))
                    .map((s) => ({ value: s.id, label: s.name })),
                ]}
                onChange={(v) => {
                  setSubjectFilter(v)
                  setPage(1)
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLogsOpen(true)}
              title="Content Approval Logs"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <History className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto p-4">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading content approvals…</div>
          ) : filteredItems.length === 0 ? (
            <EmptyState
              title="No Content Submissions Found"
              description="Learning materials submitted for review will appear here for verification and approval."
            />
          ) : (
            <>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-3 py-2.5">Content &amp; File</th>
                  <th className="px-3 py-2.5">Syllabus Mapping</th>
                  <th className="px-3 py-2.5">Uploaded By</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Remark</th>
                  <th className="px-3 py-2.5 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <div className="flex items-start gap-2">
                        <div className="mt-0.5">{fileIcon(item.mimeType, item.fileName)}</div>
                        <div>
                          <div className="font-bold text-slate-900">{item.title}</div>
                          <div className="text-[11px] text-slate-500">
                            <span className="font-mono text-[#0B7A75]">{item.code}</span> · {item.fileName} · v{item.currentVersion}.0
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-800">{item.grade.name} · {item.subject.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {[item.chapter?.title, item.topic?.title, item.subtopic?.title].filter(Boolean).join(' › ') || 'General'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{item.createdBy || '—'}</td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${stageBadge(item.reviewStage)}`}>
                        {item.reviewStage.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      {item.reviewStage === 'PENDING_REVIEW' ? (
                        <input
                          value={remarks[item.id] ?? ''}
                          onChange={(e) => setRemarks((p) => ({ ...p, [item.id]: e.target.value }))}
                          placeholder="Verification remark…"
                          className="w-44 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-[#0B7A75]"
                        />
                      ) : (
                        <span className="text-slate-600">{item.approvalRemark || '—'}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openPreview(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Preview
                        </button>
                        {item.reviewStage !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await reviewContentItemApi(item.id, { decision: 'APPROVED', remark: remarks[item.id] })
                              notify('Content approved & published')
                              await loadData()
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        {item.reviewStage !== 'REJECTED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await reviewContentItemApi(item.id, { decision: 'REJECTED', remark: remarks[item.id] })
                              notify('Content rejected')
                              await loadData()
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Pagination
                page={page}
                pageSize={pageSize}
                total={filteredItems.length}
                onPageChange={setPage}
                onPageSizeChange={(n) => {
                  setPageSize(n)
                  setPage(1)
                }}
              />
            </div>
            </>
          )}
        </div>
      </div>

      {/* Preview Modal */}
      {previewData && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{previewData.title}</h3>
                <p className="text-[11px] text-slate-500">{previewData.fileName}</p>
              </div>
              <button type="button" onClick={closePreview} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-4">
              {previewData.mimeType.startsWith('image/') || /\.(png|jpg|jpeg|webp|svg)$/i.test(previewData.fileName) ? (
                <img src={previewData.url} alt={previewData.title} className="mx-auto max-h-[70vh] rounded-lg object-contain shadow" />
              ) : previewData.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(previewData.fileName) ? (
                <video src={previewData.url} controls className="mx-auto max-h-[70vh] w-full rounded-lg bg-black shadow" />
              ) : previewData.mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(previewData.fileName) ? (
                <div className="mx-auto max-w-md rounded-xl bg-white p-6 text-center shadow">
                  <Music className="mx-auto mb-3 h-10 w-10 text-[#0B7A75]" />
                  <audio src={previewData.url} controls className="w-full" />
                </div>
              ) : previewData.mimeType === 'application/pdf' || previewData.fileName.toLowerCase().endsWith('.pdf') ? (
                <iframe src={previewData.url} title={previewData.title} className="h-[72vh] w-full rounded-lg border bg-white" />
              ) : (
                <div className="mx-auto max-w-md rounded-xl bg-white p-6 text-center shadow">
                  <FileText className="mx-auto mb-2 h-10 w-10 text-[#0B7A75]" />
                  <div className="text-sm font-bold text-slate-900">{previewData.fileName}</div>
                  <a
                    href={previewData.url}
                    download={previewData.fileName}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460]"
                  >
                    Download File
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ModuleLogDrawer open={logsOpen} onClose={() => setLogsOpen(false)} />
    </div>
  )
}
