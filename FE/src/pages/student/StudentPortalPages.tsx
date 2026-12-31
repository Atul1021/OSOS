import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  Headphones,
  HelpCircle,
  Megaphone,
  MessageSquare,
  Mic,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { HandwrittenCheckerModal, type AnnotationsMap } from '../../components/assignments/HandwrittenCheckerModal'
import { ScormMediaPreview } from '../../components/student/ScormMediaPreview'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { getAccessToken } from '../../services/apiClient'
import { formatTimeMMSS } from '../../utils/scormRuntime'
import { fetchRegistrationConfig, type RegistrationFieldConfig } from '../../services/authClient'
import { toFieldConfigMap, validateConfiguredText } from '../../utils/formConfigRules'
import {
  fetchStudentAssignmentsApi,
  fetchStudentProgressApi,
  fetchStudentQuizDetailApi,
  fetchStudentQuizzesApi,
  fetchStudentWorkspaceApi,
  submitStudentAssignmentApi,
  submitStudentQuizAttemptApi,
  type StudentHomeworkItem,
  type MaterialScormProgress,
  type StudentProgressResponse,
  type StudentQuizDetail,
  type StudentQuizSummary,
  type StudentWorkspaceMaterial,
  type StudentWorkspaceSubject,
} from '../../services/studentClient'
import { useAppStore } from '../../store/useAppStore'
import { portalFetch } from '../../services/portalClient'

export function StudentMyLearningPage({ initialSection = 'all' }: { initialSection?: 'all' | 'subjects' | 'materials' }) {
  const navigate = useNavigate()
  const notify = useAppStore((s) => s.notify)
  const setPageHeaderCount = useAppStore((s) => s.setPageHeaderCount)
  const [searchParams, setSearchParams] = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [subjects, setSubjects] = useState<StudentWorkspaceSubject[]>([])
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({})
  const [chapterQuery, setChapterQuery] = useState('')
  const [showOutcomes, setShowOutcomes] = useState(false)

  // Materials filter & accordion
  const [q, setQ] = useState('')
  const [langFilter, setLangFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'PDF' | 'VIDEO' | 'AUDIO' | 'IMAGE'>('ALL')
  const chapterFilter = searchParams.get('chapterId') || ''
  const [expandedMatGroups, setExpandedMatGroups] = useState<Record<string, boolean>>({})

  // Preview Modal
  const [previewData, setPreviewData] = useState<{
    contentItemId: string
    title: string
    fileName: string
    mimeType: string
    url: string
    initialProgress?: MaterialScormProgress | null
  } | null>(null)

  const handleMaterialProgressSaved = useCallback((saved: MaterialScormProgress) => {
    setSubjects((prev) =>
      prev.map((subj) => ({
        ...subj,
        materials: subj.materials.map((m) =>
          m.id === saved.contentItemId ? { ...m, progress: saved } : m,
        ),
      })),
    )
  }, [])

  const loadWorkspace = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchStudentWorkspaceApi()
      setSubjects(res.subjects)
      const paramSubj = searchParams.get('subjectId')
      if (paramSubj && res.subjects.some((s) => s.id === paramSubj)) {
        setSelectedSubjectId(paramSubj)
      } else {
        // Default both Syllabus and Study Materials to All Subjects
        setSelectedSubjectId((prev) => (prev && res.subjects.some((s) => s.id === prev) ? prev : ''))
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load My Learning')
    } finally {
      setLoading(false)
    }
  }, [notify, searchParams])

  useEffect(() => {
    void loadWorkspace()
  }, [loadWorkspace])

  const current = subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0]

  const syllabusSubjects = useMemo(
    () => (selectedSubjectId ? subjects.filter((s) => s.id === selectedSubjectId) : subjects),
    [subjects, selectedSubjectId],
  )

  const totalAllChapters = useMemo(
    () => subjects.reduce((sum, s) => sum + s.chapters.length, 0),
    [subjects],
  )

  const visibleLearningOutcomes = useMemo(
    () =>
      syllabusSubjects.flatMap((s) =>
        s.learningOutcomes.map((lo) => ({ ...lo, _subjectName: s.name, _subjectCode: s.code })),
      ),
    [syllabusSubjects],
  )

  const filteredChapters = useMemo(() => {
    const needle = chapterQuery.trim().toLowerCase()
    const rows = syllabusSubjects.flatMap((s) =>
      s.chapters.map((ch) => ({
        ...ch,
        _subjectId: s.id,
        _subjectName: s.name,
        _subjectCode: s.code,
        _materialsCount: s.materials.filter((m) => m.chapterId === ch.id).length,
      })),
    )
    if (!needle) return rows
    return rows.filter(
      (ch) =>
        ch.title.toLowerCase().includes(needle) ||
        ch._subjectName.toLowerCase().includes(needle) ||
        ch._subjectCode.toLowerCase().includes(needle) ||
        (ch.description ?? '').toLowerCase().includes(needle) ||
        ch.topics.some(
          (tp) =>
            tp.title.toLowerCase().includes(needle) ||
            tp.subtopics.some((sb) => sb.title.toLowerCase().includes(needle)),
        ),
    )
  }, [syllabusSubjects, chapterQuery])

  const totalAllMaterials = useMemo(
    () => subjects.reduce((sum, s) => sum + s.materials.length, 0),
    [subjects],
  )

  const detectMaterialKind = (m: StudentWorkspaceMaterial): 'PDF' | 'VIDEO' | 'AUDIO' | 'IMAGE' | 'OTHER' => {
    const mime = (m.mimeType ?? '').toLowerCase()
    const name = (m.fileName ?? '').toLowerCase()
    if (mime.includes('pdf') || name.endsWith('.pdf')) return 'PDF'
    if (mime.startsWith('video/') || /\.(mp4|webm|mov)$/.test(name)) return 'VIDEO'
    if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/.test(name)) return 'AUDIO'
    if (mime.startsWith('image/') || /\.(png|jpg|jpeg|webp|svg)$/.test(name)) return 'IMAGE'
    return 'OTHER'
  }

  const filteredMaterials = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const sourceSubjects = selectedSubjectId
      ? subjects.filter((s) => s.id === selectedSubjectId)
      : subjects
    const allRows = sourceSubjects.flatMap((s) => {
      const chMap = new Map(s.chapters.map((c) => [c.id, c.title]))
      return s.materials.map((m) => ({
        ...m,
        _subjectName: s.name,
        _subjectCode: s.code,
        _chapterTitle: m.chapterId ? chMap.get(m.chapterId) ?? null : null,
        _kind: detectMaterialKind(m),
      }))
    })
    const list = allRows.filter((m) => {
      if (chapterFilter && m.chapterId !== chapterFilter) return false
      if (langFilter && m.language !== langFilter) return false
      if (typeFilter !== 'ALL' && m._kind !== typeFilter) return false
      if (
        needle &&
        !m.title.toLowerCase().includes(needle) &&
        !m.code.toLowerCase().includes(needle) &&
        !m._subjectName.toLowerCase().includes(needle)
      ) {
        return false
      }
      return true
    })
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  }, [subjects, selectedSubjectId, chapterFilter, q, langFilter, typeFilter])

  useEffect(() => {
    if (subjects.length === 0) {
      setPageHeaderCount(null)
    } else if (initialSection === 'materials') {
      setPageHeaderCount(filteredMaterials.length)
    } else {
      setPageHeaderCount(filteredChapters.length)
    }
    return () => setPageHeaderCount(null)
  }, [subjects.length, initialSection, filteredMaterials.length, filteredChapters.length, setPageHeaderCount])

  const materialGroups = useMemo(() => {
    const subjectHasChapters = new Map<string, boolean>()
    for (const m of filteredMaterials) {
      if (m.chapterId && m._chapterTitle) subjectHasChapters.set(m._subjectCode, true)
    }
    const groupsMap = new Map<
      string,
      {
        key: string
        subjectName: string
        subjectCode: string
        chapterLabel: string | null
        items: typeof filteredMaterials
      }
    >()
    for (const m of filteredMaterials) {
      const hasCh = Boolean(m.chapterId && m._chapterTitle)
      const key = `${m._subjectCode}::${hasCh ? m.chapterId : 'GENERAL'}`
      const chapterLabel = hasCh
        ? m._chapterTitle
        : subjectHasChapters.get(m._subjectCode)
          ? 'General'
          : null
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          subjectName: m._subjectName,
          subjectCode: m._subjectCode,
          chapterLabel,
          items: [],
        })
      }
      groupsMap.get(key)!.items.push(m)
    }
    return Array.from(groupsMap.values())
  }, [filteredMaterials])

  const allExpanded =
    filteredChapters.length > 0 && filteredChapters.every((ch) => Boolean(expandedChapters[ch.id]))

  const openMaterialPreview = async (mat: StudentWorkspaceMaterial) => {
    try {
      const token = getAccessToken()
      const targetUrl = mat.fileUrl || `/api/content-library/files/${encodeURIComponent(mat.fileName)}`
      const res = await fetch(targetUrl, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => null)
        throw new Error(errBody?.error || 'Unable to load file preview')
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const effectiveMime =
        mat.mimeType && mat.mimeType !== 'application/octet-stream'
          ? mat.mimeType
          : blob.type && blob.type !== 'application/octet-stream'
            ? blob.type
            : (() => {
                const kind = detectMaterialKind(mat)
                if (kind === 'VIDEO') return 'video/mp4'
                if (kind === 'AUDIO') return 'audio/mpeg'
                if (kind === 'IMAGE') return 'image/svg+xml'
                if (kind === 'PDF') return 'application/pdf'
                return mat.mimeType || blob.type
              })()
      let latestProgress = mat.progress ?? null
      if (effectiveMime.startsWith('video/') || effectiveMime.startsWith('audio/')) {
        try {
          const pRes = await fetch(`/api/student/materials/${encodeURIComponent(mat.id)}/progress`, {
            credentials: 'include',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          })
          if (pRes.ok) {
            const pJson = (await pRes.json()) as { ok: boolean; progress?: MaterialScormProgress }
            if (pJson.ok && pJson.progress) latestProgress = pJson.progress
          }
        } catch {
          // fallback to workspace snapshot
        }
      }
      setPreviewData({
        contentItemId: mat.id,
        title: mat.title,
        fileName: mat.fileName,
        mimeType: effectiveMime,
        url,
        initialProgress: latestProgress,
      })
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Preview failed')
    }
  }

  const closePreview = () => {
    if (previewData?.url) URL.revokeObjectURL(previewData.url)
    setPreviewData(null)
  }

  return (
    <div className="min-w-0 space-y-2.5">
      {/* Slim 1-Row Subject & Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e5eeec] bg-white px-2.5 py-1.5 shadow-xs">
        <div className="w-full min-w-[200px] sm:w-64">
          <SelectDropdown
            size="sm"
            searchable
            value={selectedSubjectId}
            placeholder={
              initialSection === 'materials'
                ? `All Subjects (${totalAllMaterials} ${totalAllMaterials === 1 ? 'file' : 'files'})`
                : `All Subjects (${totalAllChapters} ch)`
            }
            options={[
              {
                value: '',
                label:
                  initialSection === 'materials'
                    ? `All Subjects (${totalAllMaterials} ${totalAllMaterials === 1 ? 'file' : 'files'})`
                    : `All Subjects (${totalAllChapters} ch)`,
              },
              ...subjects.map((s) => ({
                value: s.id,
                label:
                  initialSection === 'materials'
                    ? `${s.name} (${s.code}) · ${s.materials.length} ${s.materials.length === 1 ? 'file' : 'files'}`
                    : `${s.name} (${s.code}) · ${s.chapters.length} ch`,
              })),
            ]}
            onChange={(nextId) => {
              setSelectedSubjectId(nextId)
              setChapterQuery('')
              setExpandedChapters({})
              if (chapterFilter) {
                const next = new URLSearchParams(searchParams)
                next.delete('chapterId')
                next.set('subjectId', nextId)
                setSearchParams(next)
              }
            }}
          />
        </div>

        {initialSection === 'subjects' && (
          <>
            <div className="relative min-w-[160px] flex-1">
              <Search size={13} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
              <input
                value={chapterQuery}
                onChange={(e) => setChapterQuery(e.target.value)}
                placeholder="Search chapters or topics…"
                className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75]"
              />
            </div>
            {filteredChapters.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const nextState: Record<string, boolean> = {}
                  if (!allExpanded) {
                    filteredChapters.forEach((ch) => {
                      nextState[ch.id] = true
                    })
                  }
                  setExpandedChapters(nextState)
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                {allExpanded ? 'Collapse All' : 'Expand All'}
              </button>
            )}
            {visibleLearningOutcomes.length > 0 && (
              <button
                type="button"
                onClick={() => setShowOutcomes((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  showOutcomes
                    ? 'bg-[#0B7A75] text-white'
                    : 'border border-[#b9ddd6] bg-[#eef8f6] text-[#0B7A75] hover:bg-[#dff2ee]'
                }`}
              >
                <Target size={12} /> {visibleLearningOutcomes.length} LOs
              </button>
            )}
          </>
        )}

        {initialSection === 'materials' && (
          <>
            <div className="relative min-w-[160px] flex-1">
              <Search size={13} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                }}
                placeholder="Search title or code…"
                className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75]"
              />
            </div>
            <div className="w-28">
              <SelectDropdown
                size="sm"
                value={typeFilter}
                placeholder="All Types"
                options={[
                  { value: 'ALL', label: 'All Types' },
                  { value: 'PDF', label: 'PDF' },
                  { value: 'VIDEO', label: 'Video' },
                  { value: 'AUDIO', label: 'Audio' },
                  { value: 'IMAGE', label: 'Image' },
                ]}
                onChange={(v) => {
                  setTypeFilter(v as 'ALL' | 'PDF' | 'VIDEO' | 'AUDIO' | 'IMAGE')
                }}
              />
            </div>
            <div className="w-32">
              <SelectDropdown
                size="sm"
                value={langFilter}
                placeholder="All Languages"
                options={[
                  { value: '', label: 'All Languages' },
                  { value: 'en', label: 'English' },
                  { value: 'or', label: 'Odia' },
                  { value: 'hi', label: 'Hindi' },
                ]}
                onChange={(v) => {
                  setLangFilter(v)
                }}
              />
            </div>
            {chapterFilter && (
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams)
                  next.delete('chapterId')
                  setSearchParams(next)
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B7A75]"
              >
                Filtered Chapter <X size={12} />
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => void loadWorkspace()}
          className="ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#dce8e5] bg-white text-[#45676a] hover:bg-[#f8fbfa]"
          title="Refresh"
        >
          <RefreshCw size={13} />
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#e5eeec] bg-white py-12 text-center text-xs text-[#6f8689]">
          Loading your subjects, syllabus &amp; materials…
        </div>
      ) : !current ? (
        <div className="rounded-2xl border border-[#e5eeec] bg-white p-6">
          <EmptyState
            title="No Enrolled Subjects Found"
            description="Your enrolled subjects will appear here once your admission and subject mapping are active."
          />
        </div>
      ) : (
        <>
          {(initialSection === 'all' || initialSection === 'subjects') && (
          <div className="rounded-xl border border-[#e5eeec] bg-white p-2.5 shadow-xs space-y-2">
            {showOutcomes && visibleLearningOutcomes.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-[#b9ddd6] bg-[#f7fbfa] p-3">
                <div className="text-[10px] font-bold tracking-wider text-[#0B7A75] uppercase">
                  Learning Outcomes ({visibleLearningOutcomes.length})
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {visibleLearningOutcomes.map((lo) => (
                    <div key={lo.id} className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-[11px] text-slate-700">
                      <strong className="font-mono text-[#0B7A75]">{lo.code}</strong>
                      {!selectedSubjectId && (
                        <span className="ml-1.5 rounded bg-slate-100 px-1 py-0.5 text-[9px] font-semibold text-slate-600">
                          {lo._subjectCode}
                        </span>
                      )}
                      {' '}— {lo.description}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {filteredChapters.length === 0 ? (
              <EmptyState
                title={selectedSubjectId && current?.chapters.length === 0 ? 'No Syllabus Chapters Published Yet' : 'No Matching Chapters'}
                description={
                  selectedSubjectId && current?.chapters.length === 0
                    ? `Chapters and topics for ${current.name} will appear here once added.`
                    : chapterQuery.trim()
                      ? 'Try clearing your chapter search.'
                      : 'Chapters and topics will appear here once published.'
                }
              />
            ) : (
              <div className="space-y-2">
                {filteredChapters.map((ch) => {
                  const isOpen = expandedChapters[ch.id] ?? false
                  return (
                    <div key={ch.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <div className="flex w-full flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-3.5 py-2.5 hover:bg-slate-100/70">
                        <button
                          type="button"
                          onClick={() => setExpandedChapters((p) => ({ ...p, [ch.id]: !isOpen }))}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <span className="text-slate-500">
                            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </span>
                          {!selectedSubjectId && (
                            <span className="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                              {ch._subjectName}
                            </span>
                          )}
                          <span className="shrink-0 rounded bg-[#eef8f6] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B7A75]">
                            Ch {ch.displayOrder}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-slate-900">{ch.title}</div>
                            {ch.description && <div className="truncate text-[11px] text-slate-500">{ch.description}</div>}
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            {ch.topics.length} Topics
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/app/student/study-materials?subjectId=${encodeURIComponent(ch._subjectId)}&chapterId=${encodeURIComponent(ch.id)}`,
                              )
                            }
                            className="rounded-full bg-[#eef8f6] px-2 py-0.5 text-[10px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                            title="View study materials for this chapter"
                          >
                            {ch._materialsCount} Materials
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/app/student/ai-tutor?chapter=${encodeURIComponent(ch.id)}`)
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#b9ddd6] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0B7A75] hover:bg-[#eef8f6]"
                            title="Ask AI Tutor about this chapter"
                          >
                            <Sparkles size={10} /> Ask AI
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="divide-y divide-slate-100 border-t border-slate-200 bg-white px-5 py-2.5">
                          {ch.topics.length === 0 ? (
                            <p className="py-2 text-xs text-slate-400">No topics listed under this chapter yet.</p>
                          ) : (
                            ch.topics.map((topic) => (
                              <div key={topic.id} className="py-2">
                                <div className="text-xs font-semibold text-slate-800">
                                  {topic.displayOrder}. {topic.title}
                                </div>
                                {topic.subtopics.length > 0 && (
                                  <div className="mt-1.5 ml-4 flex flex-wrap gap-1.5">
                                    {topic.subtopics.map((sub) => (
                                      <span
                                        key={sub.id}
                                        className="rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 ring-1 ring-slate-200"
                                      >
                                        {topic.displayOrder}.{sub.displayOrder} {sub.title}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          )}

          {(initialSection === 'all' || initialSection === 'materials') && (
          <div className="overflow-hidden rounded-xl border border-[#e5eeec] bg-white p-2 shadow-xs space-y-2">
            {initialSection === 'all' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">
                  Study Materials ({filteredMaterials.length})
                </h2>
              </div>
            )}

            {filteredMaterials.length === 0 ? (
              <EmptyState
                title="No Study Materials Found"
                description={
                  selectedSubjectId && current
                    ? `No PDFs, videos, or notes match your filters for ${current.name}.`
                    : 'No study materials match your current filters.'
                }
              />
            ) : (
              <div className="space-y-2">
                {materialGroups.map((grp) => {
                  const autoOpen = materialGroups.length <= 2 || Boolean(q.trim()) || Boolean(chapterFilter)
                  const isOpen = expandedMatGroups[grp.key] ?? autoOpen
                  const counts: string[] = []
                  const vidCount = grp.items.filter((x) => x._kind === 'VIDEO').length
                  const pdfCount = grp.items.filter((x) => x._kind === 'PDF').length
                  const audCount = grp.items.filter((x) => x._kind === 'AUDIO').length
                  const imgCount = grp.items.filter((x) => x._kind === 'IMAGE').length
                  const otherCount = grp.items.filter((x) => x._kind === 'OTHER').length
                  if (vidCount) counts.push(`${vidCount} ${vidCount === 1 ? 'Video' : 'Videos'}`)
                  if (pdfCount) counts.push(`${pdfCount} ${pdfCount === 1 ? 'PDF' : 'PDFs'}`)
                  if (audCount) counts.push(`${audCount} Audio`)
                  if (imgCount) counts.push(`${imgCount} ${imgCount === 1 ? 'Image' : 'Images'}`)
                  if (otherCount) counts.push(`${otherCount} ${otherCount === 1 ? 'File' : 'Files'}`)

                  return (
                    <div key={grp.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => setExpandedMatGroups((p) => ({ ...p, [grp.key]: !isOpen }))}
                        className="flex w-full flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-3 py-2 text-left hover:bg-slate-100/70"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-slate-500">
                            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </span>
                          <span className="truncate text-xs font-bold text-slate-900">
                            {grp.subjectName}
                            {grp.chapterLabel ? ` · ${grp.chapterLabel}` : ''}
                          </span>
                          <span className="hidden rounded bg-[#eef8f6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0B7A75] sm:inline-block">
                            {grp.subjectCode}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {counts.map((c) => (
                            <span
                              key={c}
                              className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="divide-y divide-slate-100 border-t border-slate-200">
                          {grp.items.map((mat) => {
                            const kindCls =
                              mat._kind === 'VIDEO'
                                ? 'bg-indigo-50 text-indigo-700 ring-indigo-200'
                                : mat._kind === 'AUDIO'
                                  ? 'bg-amber-50 text-amber-700 ring-amber-200'
                                  : mat._kind === 'IMAGE'
                                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                    : 'bg-rose-50 text-rose-700 ring-rose-200'
                            return (
                              <div
                                key={mat.id}
                                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50/70"
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ring-1 ${kindCls}`}>
                                    {mat._kind === 'OTHER' ? 'FILE' : mat._kind}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="truncate font-semibold text-slate-900">{mat.title}</div>
                                    {mat.description && (
                                      <div className="truncate text-[11px] text-slate-500">{mat.description}</div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  {(mat._kind === 'VIDEO' || mat._kind === 'AUDIO') && mat.progress && (
                                    mat.progress.lessonStatus === 'completed' || mat.progress.lessonStatus === 'passed' ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                        <CheckCircle2 size={10} /> Completed
                                      </span>
                                    ) : mat.progress.lastPositionSec > 1 ? (
                                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef8f6] px-2 py-0.5 text-[10px] font-semibold text-[#0B7A75] ring-1 ring-[#b9ddd6]">
                                        <span className="font-mono">{formatTimeMMSS(mat.progress.lastPositionSec)}</span>
                                        <span>· {mat.progress.progressPct}%</span>
                                      </span>
                                    ) : null
                                  )}
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                    {mat.language.toUpperCase()}
                                  </span>
                                  <span className="hidden text-[11px] text-slate-400 sm:inline">
                                    {new Date(mat.createdAt).toLocaleDateString()}
                                  </span>
                                  {(() => {
                                    const isMedia = mat._kind === 'VIDEO' || mat._kind === 'AUDIO'
                                    const isCompleted =
                                      isMedia &&
                                      (mat.progress?.lessonStatus === 'completed' ||
                                        mat.progress?.lessonStatus === 'passed')
                                    const isInProgress =
                                      isMedia &&
                                      mat.progress?.lessonStatus === 'incomplete' &&
                                      (mat.progress?.lastPositionSec ?? 0) > 1
                                    const label =
                                      mat._kind === 'VIDEO'
                                        ? isInProgress
                                          ? 'Resume'
                                          : isCompleted
                                            ? 'Rewatch'
                                            : 'Watch'
                                        : mat._kind === 'AUDIO'
                                          ? isInProgress
                                            ? 'Resume'
                                            : isCompleted
                                              ? 'Replay'
                                              : 'Listen'
                                          : mat._kind === 'IMAGE'
                                            ? 'View'
                                            : 'Read'
                                    const icon =
                                      mat._kind === 'VIDEO' ? (
                                        <Play size={11} className="fill-current" />
                                      ) : mat._kind === 'AUDIO' ? (
                                        <Headphones size={12} />
                                      ) : mat._kind === 'IMAGE' ? (
                                        <Eye size={12} />
                                      ) : (
                                        <BookOpen size={12} />
                                      )
                                    const btnCls = isInProgress
                                      ? 'border-[#0B7A75] bg-[#0B7A75] text-white hover:bg-[#096662]'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => void openMaterialPreview(mat)}
                                        className={`inline-flex min-w-[82px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${btnCls}`}
                                      >
                                        {icon} {label}
                                      </button>
                                    )
                                  })()}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          )}
        </>
      )}

      {/* Material Preview Modal */}
      {previewData &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
            <div className="flex h-[82vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{previewData.title}</h3>
                  <p className="text-[11px] text-slate-500">{previewData.fileName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closePreview}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto bg-slate-100 p-4">
                {previewData.mimeType.startsWith('image/') ? (
                  <img src={previewData.url} alt={previewData.title} className="mx-auto max-h-full rounded-lg object-contain" />
                ) : previewData.mimeType.startsWith('video/') || previewData.mimeType.startsWith('audio/') ? (
                  <ScormMediaPreview
                    contentItemId={previewData.contentItemId}
                    url={previewData.url}
                    mimeType={previewData.mimeType}
                    title={previewData.title}
                    initialProgress={previewData.initialProgress}
                    onProgressUpdate={handleMaterialProgressSaved}
                  />
                ) : (
                  <iframe src={`${previewData.url}#toolbar=0&navpanes=0`} title={previewData.title} className="h-full w-full rounded-lg border bg-white" />
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

export function StudentAssessmentsPage() {
  const [searchParams] = useSearchParams()
  const notify = useAppStore((s) => s.notify)
  const [tab, setTab] = useState<'ALL' | 'PENDING' | 'COMPLETED'>('ALL')
  const [subjects, setSubjects] = useState<StudentWorkspaceSubject[]>([])
  const [q, setQ] = useState('')
  const [subjectFilter, setSubjectFilter] = useState(() => searchParams.get('subjectId') || '')

  useEffect(() => {
    const sid = searchParams.get('subjectId')
    if (sid) setSubjectFilter(sid)
  }, [searchParams])
  const [sortBy, setSortBy] = useState<'title' | 'dueDate' | 'createdAt'>('createdAt')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [quizzes, setQuizzes] = useState<StudentQuizSummary[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  // Quiz Runner Modal
  const [activeQuiz, setActiveQuiz] = useState<StudentQuizDetail | null>(null)
  const [answers, setAnswers] = useState<Array<number | number[] | string>>([])
  const [submittingQuiz, setSubmittingQuiz] = useState(false)
  const [quizResult, setQuizResult] = useState<{
    attempt: { score: number; totalMarks: number; percentage: number; passed: boolean }
    breakdown: Array<{
      questionId: string
      questionType?: string
      selectedAnswer?: number | number[] | string | null
      selectedIndex: number
      correctIndex: number
      correctIndices?: number[] | null
      expectedAnswer?: string | null
      isCorrect: boolean
      explanation: string | null
    }>
  } | null>(null)

  useEffect(() => {
    fetchStudentWorkspaceApi()
      .then((res) => setSubjects(res.subjects))
      .catch(() => {})
  }, [])

  const loadQuizzes = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchStudentQuizzesApi({
        q: q.trim() || undefined,
        subjectId: subjectFilter || undefined,
        status: tab,
        sortBy,
        sortDir,
        page,
        pageSize,
      })
      setQuizzes(res.items)
      setTotal(res.total)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load quizzes')
    } finally {
      setLoading(false)
    }
  }, [q, subjectFilter, tab, sortBy, sortDir, page, pageSize, notify])

  useEffect(() => {
    void loadQuizzes()
  }, [loadQuizzes])

  const openQuizRunner = async (quizId: string) => {
    try {
      const res = await fetchStudentQuizDetailApi(quizId)
      setActiveQuiz(res.item)
      setAnswers(
        res.item.questions.map((q) =>
          q.questionType === 'MULTI_CHOICE' ? [] : q.questionType === 'TEXT' ? '' : -1,
        ),
      )
      setQuizResult(null)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to open quiz')
    }
  }

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return
    setSubmittingQuiz(true)
    try {
      const res = await submitStudentQuizAttemptApi(activeQuiz.id, answers)
      setQuizResult(res)
      notify(`Quiz submitted: ${res.attempt.score}/${res.attempt.totalMarks} (${res.attempt.percentage}%)`)
      await loadQuizzes()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit quiz')
    } finally {
      setSubmittingQuiz(false)
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="min-w-0 overflow-hidden rounded-2xl border border-[#e5eeec] bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <span className="text-[10px] font-bold tracking-wider text-[#0B7A75] uppercase">STUDENT QUIZZES &amp; ASSESSMENTS</span>
            <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">Assessments &amp; Results ({total})</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(['ALL', 'PENDING', 'COMPLETED'] as const).map((tKey) => (
                <button
                  key={tKey}
                  type="button"
                  onClick={() => {
                    setTab(tKey)
                    setPage(1)
                  }}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                    tab === tKey ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {tKey === 'ALL' ? 'All' : tKey === 'PENDING' ? 'Pending' : 'Completed'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadQuizzes()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-b border-slate-100 bg-slate-50/50 px-4 py-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search size={13} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder="Search quiz title or code…"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75]"
            />
          </div>
          <SelectDropdown
            size="sm"
            value={subjectFilter}
            placeholder="All Enrolled Subjects"
            options={[
              { value: '', label: 'All Enrolled Subjects' },
              ...subjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ]}
            onChange={(v) => {
              setSubjectFilter(v)
              setPage(1)
            }}
          />
        </div>

        <div className="p-4">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading quizzes…</div>
          ) : quizzes.length === 0 ? (
            <EmptyState
              title="No Quizzes Found"
              description="Published quizzes for your enrolled subjects will appear here."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      <th className="px-3 py-2.5">Code</th>
                      <th className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('title')
                            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                          }}
                          className="hover:text-slate-900"
                        >
                          Quiz Title {sortBy === 'title' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Subject</th>
                      <th className="px-3 py-2.5">Questions / Time</th>
                      <th className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('dueDate')
                            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                          }}
                          className="hover:text-slate-900"
                        >
                          Due Date {sortBy === 'dueDate' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Result</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quizzes.map((qz) => (
                      <tr key={qz.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className="rounded bg-[#eef8f6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0B7A75]">
                            {qz.code}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{qz.title}</div>
                          {qz.chapter?.title && <div className="text-[11px] text-slate-500">{qz.chapter.title}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{qz.subject.name}</td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {qz.questionsCount} Qs ({qz.totalMarks} Marks) · {qz.durationMins} min
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-500">
                          {qz.dueDate ? new Date(qz.dueDate).toLocaleDateString() : 'No deadline'}
                        </td>
                        <td className="px-3 py-2.5">
                          {qz.latestAttempt ? (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                qz.latestAttempt.passed
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                  : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                              }`}
                            >
                              {qz.latestAttempt.score}/{qz.latestAttempt.totalMarks} ({qz.latestAttempt.percentage}%)
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                              Not Attempted
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => void openQuizRunner(qz.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#096460]"
                          >
                            {qz.completed ? 'Retake Quiz' : 'Start Quiz'} <ArrowRight size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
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

      {/* Interactive Quiz Runner Modal */}
      {activeQuiz &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2.5 sm:p-4 backdrop-blur-xs">
            <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{activeQuiz.title}</h3>
                  <p className="text-[11px] text-slate-500">
                    {activeQuiz.subject.name} · {activeQuiz.questions.length} Questions · Pass: {activeQuiz.passingPercent}%
                  </p>
                </div>
                <button type="button" onClick={() => setActiveQuiz(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto p-5 text-xs">
                {quizResult && (
                  <div
                    className={`rounded-xl border p-4 ${
                      quizResult.attempt.passed
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    <div className="text-sm font-bold">
                      Score: {quizResult.attempt.score} / {quizResult.attempt.totalMarks} ({quizResult.attempt.percentage}%) —{' '}
                      {quizResult.attempt.passed ? 'Passed' : 'Needs Review'}
                    </div>
                  </div>
                )}

                {activeQuiz.questions.map((qItem, idx) => {
                  const br = quizResult?.breakdown.find((b) => b.questionId === qItem.id)
                  return (
                    <div key={qItem.id} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {idx + 1}. {qItem.prompt}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">{qItem.marks} mark(s)</span>
                      </div>
                      <div className="space-y-1.5">
                        {qItem.questionType === 'TEXT' ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              disabled={Boolean(quizResult)}
                              value={typeof answers[idx] === 'string' ? (answers[idx] as string) : ''}
                              onChange={(e) => setAnswers((prev) => prev.map((a, i) => (i === idx ? e.target.value : a)))}
                              placeholder="Type your answer…"
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#0B7A75]"
                            />
                            {br && br.expectedAnswer && (
                              <div className={`text-[11px] font-semibold ${br.isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                                Expected answer: {br.expectedAnswer}
                              </div>
                            )}
                          </div>
                        ) : qItem.questionType === 'MULTI_CHOICE' ? (
                          qItem.options.map((opt, optIdx) => {
                            const selectedArr = Array.isArray(answers[idx]) ? (answers[idx] as number[]) : []
                            const selected = selectedArr.includes(optIdx)
                            const isCorrectOpt = br?.correctIndices?.includes(optIdx) ?? false
                            const isWrongSelected = br && selected && !isCorrectOpt
                            return (
                              <label
                                key={optIdx}
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 transition ${
                                  isCorrectOpt
                                    ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-900'
                                    : isWrongSelected
                                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                                      : selected
                                        ? 'border-[#0B7A75] bg-[#eef8f6] font-semibold text-[#0B7A75]'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  disabled={Boolean(quizResult)}
                                  checked={selected}
                                  onChange={(e) =>
                                    setAnswers((prev) =>
                                      prev.map((a, i) => {
                                        if (i !== idx) return a
                                        const curr = Array.isArray(a) ? a : []
                                        return e.target.checked
                                          ? [...curr, optIdx]
                                          : curr.filter((x) => x !== optIdx)
                                      }),
                                    )
                                  }
                                />
                                <span>{opt}</span>
                              </label>
                            )
                          })
                        ) : (
                          qItem.options.map((opt, optIdx) => {
                            const selected = answers[idx] === optIdx
                            const isCorrectOpt = br?.correctIndex === optIdx
                            const isWrongSelected = br && selected && !br.isCorrect
                            return (
                              <label
                                key={optIdx}
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 transition ${
                                  isCorrectOpt
                                    ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-900'
                                    : isWrongSelected
                                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                                      : selected
                                        ? 'border-[#0B7A75] bg-[#eef8f6] font-semibold text-[#0B7A75]'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${qItem.id}`}
                                  disabled={Boolean(quizResult)}
                                  checked={selected}
                                  onChange={() => setAnswers((prev) => prev.map((a, i) => (i === idx ? optIdx : a)))}
                                />
                                <span>{opt}</span>
                              </label>
                            )
                          })
                        )}
                      </div>
                      {br?.explanation && <p className="text-[11px] text-slate-600">Explanation: {br.explanation}</p>}
                    </div>
                  )
                })}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setActiveQuiz(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600"
                >
                  Close
                </button>
                {!quizResult && (
                  <button
                    type="button"
                    disabled={submittingQuiz}
                    onClick={() => void handleSubmitQuiz()}
                    className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                  >
                    {submittingQuiz ? 'Submitting…' : 'Submit Quiz'}
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

export function StudentHomeworkPage() {
  const notify = useAppStore((s) => s.notify)
  const setPageHeaderCount = useAppStore((s) => s.setPageHeaderCount)
  const [tab, setTab] = useState<'ALL' | 'PENDING' | 'DRAFT' | 'SUBMITTED' | 'EVALUATED' | 'DUE_EXPIRED'>('ALL')
  const [subjects, setSubjects] = useState<StudentWorkspaceSubject[]>([])
  const [q, setQ] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [sortBy, setSortBy] = useState<'title' | 'dueDate' | 'createdAt'>('createdAt')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [list, setList] = useState<StudentHomeworkItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  // Submit / View Modal
  const [activeHw, setActiveHw] = useState<StudentHomeworkItem | null>(null)
  const [hwMode, setHwMode] = useState<'HANDWRITTEN' | 'SYSTEM'>('HANDWRITTEN')
  const [responseText, setResponseText] = useState('')
  const [hwAnswers, setHwAnswers] = useState<Array<number | number[] | string>>([])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [hwFormError, setHwFormError] = useState('')
  const [hwFieldErrors, setHwFieldErrors] = useState<Record<string, string>>({})
  const [hwFieldCfg, setHwFieldCfg] = useState<Record<string, RegistrationFieldConfig>>({})
  const [submitting, setSubmitting] = useState(false)
  const [viewCheckedOpen, setViewCheckedOpen] = useState(false)
  const [viewPaperOpen, setViewPaperOpen] = useState(false)

  useEffect(() => {
    fetchStudentWorkspaceApi()
      .then((res) => setSubjects(res.subjects))
      .catch(() => {})
    fetchRegistrationConfig('ASSIGNMENT')
      .then((res) => setHwFieldCfg(toFieldConfigMap(res.fields)))
      .catch(() => {})
  }, [])

  const loadAssignments = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchStudentAssignmentsApi({
        q: q.trim() || undefined,
        subjectId: subjectFilter || undefined,
        status: tab,
        sortBy,
        sortDir,
        page,
        pageSize,
      })
      setList(res.items)
      setTotal(res.total)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load homework')
    } finally {
      setLoading(false)
    }
  }, [q, subjectFilter, tab, sortBy, sortDir, page, pageSize, notify])

  useEffect(() => {
    void loadAssignments()
  }, [loadAssignments])

  const openHwModal = (hw: StudentHomeworkItem) => {
    setActiveHw(hw)
    const defaultMode: 'HANDWRITTEN' | 'SYSTEM' =
      hw.submission?.submissionMode ?? (hw.submissionMode === 'SYSTEM' ? 'SYSTEM' : 'HANDWRITTEN')
    setHwMode(defaultMode)
    setResponseText(hw.submission?.responseText ?? '')
    setSelectedFile(null)
    setHwFormError('')
    setHwFieldErrors({})
    const savedAns = Array.isArray(hw.submission?.answers) ? hw.submission!.answers : null
    setHwAnswers(
      hw.questions.map((qn, i) =>
        savedAns?.[i] !== undefined
          ? savedAns[i]
          : qn.questionType === 'MULTI_CHOICE'
            ? []
            : qn.questionType === 'TEXT'
              ? ''
              : -1,
      ),
    )
  }

  const handleFilePick = (file: File | null) => {
    setHwFormError('')
    setHwFieldErrors((prev) => ({ ...prev, file: '' }))
    if (!file) {
      setSelectedFile(null)
      return
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
      const msg = 'Only PDF, JPG, and PNG files are supported.'
      setHwFieldErrors((prev) => ({ ...prev, file: msg }))
      setSelectedFile(null)
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      const msg = 'File size must not exceed 10 MB.'
      setHwFieldErrors((prev) => ({ ...prev, file: msg }))
      setSelectedFile(null)
      return
    }
    setSelectedFile(file)
  }

  const handleSubmitHw = async (action: 'DRAFT' | 'SUBMIT') => {
    if (!activeHw) return
    setHwFormError('')
    setHwFieldErrors({})
    if (activeHw.dueExpired) {
      setHwFormError('Assignment due date has expired. Submissions are closed.')
      return
    }

    const notesCfg: RegistrationFieldConfig = hwFieldCfg.hwStudentNotes ?? {
      key: 'hwStudentNotes',
      step: 2,
      label: 'Student Notes',
      kind: 'text',
      visible: true,
      required: true,
      minLength: 5,
      maxLength: 500,
      errorMessage: 'Notes must be between 5 and 500 characters.',
    }
    const sysCfg: RegistrationFieldConfig = hwFieldCfg.hwSystemResponse ?? {
      key: 'hwSystemResponse',
      step: 2,
      label: 'System-Based Answer',
      kind: 'text',
      visible: true,
      required: true,
      minLength: 3,
      maxLength: 2000,
      errorMessage: 'Answer must be between 3 and 2000 characters.',
    }
    const fileRequired = hwFieldCfg.hwStudentFile?.required !== false
    const errs: Record<string, string> = {}

    if (hwMode === 'HANDWRITTEN') {
      if (action === 'SUBMIT' && fileRequired && !selectedFile && !activeHw.submission?.attachmentName) {
        errs.file = hwFieldCfg.hwStudentFile?.errorMessage || 'Please upload your handwritten assignment file (PDF, JPG, or PNG).'
      }
      if (notesCfg.visible !== false) {
        if (action === 'SUBMIT') {
          const notesErr = validateConfiguredText(responseText, notesCfg)
          if (notesErr) errs.notes = notesErr
        } else if (notesCfg.maxLength && responseText.trim().length > notesCfg.maxLength) {
          errs.notes = `Notes cannot exceed ${notesCfg.maxLength} characters.`
        }
      }
    } else if (hwMode === 'SYSTEM') {
      if (activeHw.questions.length > 0) {
        if (action === 'SUBMIT') {
          activeHw.questions.forEach((qn, qIdx) => {
            const ans = hwAnswers[qIdx]
            const filled = Array.isArray(ans)
              ? ans.length > 0
              : typeof ans === 'number'
                ? ans >= 0
                : typeof ans === 'string' && ans.trim().length > 0
            if (!filled) {
              errs[`q_${qIdx}`] = 'Please provide an answer for this question.'
            } else if (qn.questionType === 'TEXT' && typeof ans === 'string') {
              const textErr = validateConfiguredText(ans, sysCfg)
              if (textErr) errs[`q_${qIdx}`] = textErr
            }
          })
        }
      } else if (action === 'SUBMIT') {
        const sysErr = validateConfiguredText(responseText, sysCfg)
        if (sysErr) errs.systemResponse = sysErr
      } else if (sysCfg.maxLength && responseText.trim().length > sysCfg.maxLength) {
        errs.systemResponse = `Answer cannot exceed ${sysCfg.maxLength} characters.`
      }
    }

    if (Object.keys(errs).length > 0) {
      setHwFieldErrors(errs)
      return
    }
    setSubmitting(true)
    try {
      const res = await submitStudentAssignmentApi(activeHw.id, {
        action,
        submissionMode: hwMode,
        responseText: responseText.trim(),
        answers: hwMode === 'SYSTEM' && activeHw.questions.length > 0 ? hwAnswers : undefined,
        file: hwMode === 'HANDWRITTEN' ? selectedFile : null,
      })
      notify(
        action === 'DRAFT'
          ? `Draft saved for "${activeHw.title}"`
          : `Submitted "${activeHw.title}" on ${new Date(res.submission.submittedAt).toLocaleString()}`,
      )
      setActiveHw(null)
      await loadAssignments()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Submission failed'
      setHwFormError(msg)
      notify(msg)
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    setPageHeaderCount(total)
    return () => setPageHeaderCount(null)
  }, [total, setPageHeaderCount])

  return (
    <div className="min-w-0 space-y-4">
      <div className="min-w-0 overflow-hidden rounded-2xl border border-[#e5eeec] bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(['ALL', 'PENDING', 'DRAFT', 'SUBMITTED', 'EVALUATED', 'DUE_EXPIRED'] as const).map((tKey) => (
                <button
                  key={tKey}
                  type="button"
                  onClick={() => {
                    setTab(tKey)
                    setPage(1)
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    tab === tKey ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {tKey === 'ALL'
                    ? 'All'
                    : tKey === 'PENDING'
                      ? 'Pending'
                      : tKey === 'DRAFT'
                        ? 'Draft'
                        : tKey === 'SUBMITTED'
                          ? 'Submitted'
                          : tKey === 'EVALUATED'
                            ? 'Evaluated'
                            : 'Due Expired'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadAssignments()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 border-b border-slate-100 bg-slate-50/50 px-3.5 py-2 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search size={13} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder="Search homework title or code…"
              className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75]"
            />
          </div>
          <SelectDropdown
            size="sm"
            value={subjectFilter}
            placeholder="All Enrolled Subjects"
            options={[
              { value: '', label: 'All Enrolled Subjects' },
              ...subjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ]}
            onChange={(v) => {
              setSubjectFilter(v)
              setPage(1)
            }}
          />
        </div>

        <div className="p-4">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading homework assignments…</div>
          ) : list.length === 0 ? (
            <EmptyState
              title="No Homework Assignments Found"
              description="Assignments published for your enrolled subjects will appear here."
            />
          ) : (
            <>
              {/* Mobile / Tablet Card View (< lg) */}
              <div className="space-y-3 lg:hidden">
                {list.map((hw) => (
                  <div key={hw.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900">{hw.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#eef8f6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0B7A75]">
                            {hw.code}
                          </span>
                          {hw.chapter?.title && <span className="text-[11px] text-slate-500">{hw.chapter.title}</span>}
                        </div>
                      </div>
                      <div>
                        {hw.submissionStatus === 'EVALUATED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 size={11} /> Evaluated · {hw.submission?.marksAwarded ?? 0}/{hw.maxMarks}
                          </span>
                        ) : hw.submissionStatus === 'SUBMITTED' ? (
                          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
                            Submitted
                          </span>
                        ) : hw.submissionStatus === 'DRAFT' ? (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
                            Draft
                          </span>
                        ) : hw.submissionStatus === 'DUE_EXPIRED' ? (
                          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
                            Due Date Expired
                          </span>
                        ) : hw.submissionStatus === 'REVISION_NEEDED' ? (
                          <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700 ring-1 ring-orange-200">
                            Revision Needed
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            Pending
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-1.5 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-600 sm:grid-cols-2">
                      <div>
                        <span className="font-semibold text-slate-700">Subject: </span>
                        {hw.subject.name} ({hw.subject.code})
                      </div>
                      <div>
                        <span className="font-semibold text-slate-700">Centre: </span>
                        {hw.school ? hw.school.name : 'All Centres (Statewide)'}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-700">Mode: </span>
                        {hw.submissionMode === 'HANDWRITTEN'
                          ? 'Handwritten Upload'
                          : hw.submissionMode === 'SYSTEM'
                            ? 'System-Based'
                            : 'Handwritten / System'} · {hw.maxMarks} Marks
                      </div>
                      <div>
                        <span className="font-semibold text-slate-700">Due: </span>
                        {hw.dueDate ? new Date(hw.dueDate).toLocaleDateString() : 'No deadline'}
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end border-t border-slate-200/70 pt-2.5">
                      <button
                        type="button"
                        onClick={() => openHwModal(hw)}
                        className="rounded-lg bg-[#0B7A75] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#096460]"
                      >
                        {hw.submissionStatus === 'EVALUATED' || hw.submissionStatus === 'SUBMITTED' || hw.dueExpired
                          ? 'View'
                          : hw.submissionStatus === 'DRAFT'
                            ? 'Continue Draft'
                            : 'Submit Work'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Compact Table (>= lg) */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      <th className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('title')
                            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                          }}
                          className="hover:text-slate-900"
                        >
                          Assignment {sortBy === 'title' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Subject &amp; Centre</th>
                      <th className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy('dueDate')
                            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                          }}
                          className="hover:text-slate-900"
                        >
                          Mode &amp; Due {sortBy === 'dueDate' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {list.map((hw) => (
                      <tr key={hw.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{hw.title}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#eef8f6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0B7A75]">
                              {hw.code}
                            </span>
                            {hw.chapter?.title && <span className="text-[11px] text-slate-500">{hw.chapter.title}</span>}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          <div className="font-semibold text-slate-800">
                            {hw.subject.name}{' '}
                            <span className="font-normal text-slate-500">({hw.subject.code})</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {hw.school ? hw.school.name : 'All Centres (Statewide)'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          <div className="font-semibold text-slate-800">
                            {hw.submissionMode === 'HANDWRITTEN'
                              ? 'Handwritten Upload'
                              : hw.submissionMode === 'SYSTEM'
                                ? 'System-Based'
                                : 'Handwritten / System'}{' '}
                            · {hw.maxMarks} Marks
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {hw.dueDate ? `Due ${new Date(hw.dueDate).toLocaleDateString()}` : 'No deadline'}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {hw.submissionStatus === 'EVALUATED' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              <CheckCircle2 size={11} /> Evaluated · {hw.submission?.marksAwarded ?? 0}/{hw.maxMarks}
                            </span>
                          ) : hw.submissionStatus === 'SUBMITTED' ? (
                            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
                              Submitted
                            </span>
                          ) : hw.submissionStatus === 'DRAFT' ? (
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                              Draft
                            </span>
                          ) : hw.submissionStatus === 'DUE_EXPIRED' ? (
                            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
                              Due Date Expired
                            </span>
                          ) : hw.submissionStatus === 'REVISION_NEEDED' ? (
                            <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700 ring-1 ring-orange-200">
                              Revision Needed
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => openHwModal(hw)}
                            className="rounded-lg bg-[#0B7A75] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#096460]"
                          >
                            {hw.submissionStatus === 'PENDING'
                              ? 'Submit Work'
                              : hw.submissionStatus === 'DRAFT'
                                ? 'Continue Draft'
                                : 'View'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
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

      {/* Submit / View Homework Modal */}
      {activeHw &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2.5 sm:p-4 backdrop-blur-xs">
            <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {activeHw.code} · {activeHw.title}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {activeHw.subject.name} · Max Marks: {activeHw.maxMarks} ·{' '}
                    {activeHw.dueDate ? `Due: ${new Date(activeHw.dueDate).toLocaleDateString()}` : 'No deadline'}
                  </p>
                </div>
                <button type="button" onClick={() => setActiveHw(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-3 overflow-y-auto p-5 text-xs">
                {(activeHw.description || activeHw.instructions) && (
                  <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-700">
                    {activeHw.description && (
                      <div>
                        <span className="font-bold text-slate-600">Description: </span>
                        {activeHw.description}
                      </div>
                    )}
                    {activeHw.instructions && (
                      <div>
                        <span className="font-bold text-slate-600">Instructions: </span>
                        {activeHw.instructions}
                      </div>
                    )}
                  </div>
                )}

                {activeHw.dueExpired && activeHw.submissionStatus === 'DUE_EXPIRED' && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 font-semibold text-rose-800">
                    Due Date Expired — This assignment can no longer be submitted or edited.
                  </div>
                )}

                {activeHw.submission?.status === 'SUBMITTED' && (
                  <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sky-900">
                    <div className="font-bold">
                      Submitted on {new Date(activeHw.submission.submittedAt).toLocaleString()}
                    </div>
                    <div className="text-[11px] text-sky-700">Awaiting teacher evaluation.</div>
                  </div>
                )}

                {activeHw.submission?.status === 'EVALUATED' && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                    <div className="font-bold">
                      Evaluated: {activeHw.submission.marksAwarded} / {activeHw.maxMarks} Marks
                    </div>
                    {activeHw.submission.feedback && <div className="mt-1">Feedback: {activeHw.submission.feedback}</div>}
                    {activeHw.submission.evaluatedAt && (
                      <div className="mt-0.5 text-[10px] text-emerald-700">
                        Evaluated on {new Date(activeHw.submission.evaluatedAt).toLocaleString()}
                      </div>
                    )}
                  </div>
                )}

                {activeHw.attachmentName && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b9ddd6] bg-[#eef8f6]/70 px-3.5 py-2.5">
                    <div>
                      <div className="text-[10px] font-bold tracking-wider text-[#0B7A75] uppercase">
                        Assignment Question Paper
                      </div>
                      <div className="text-xs font-semibold text-slate-800">{activeHw.attachmentName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewPaperOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#096460]"
                    >
                      <Eye size={12} /> View Paper
                    </button>
                  </div>
                )}

                {(() => {
                  const isLocked =
                    activeHw.dueExpired ||
                    activeHw.submission?.status === 'SUBMITTED' ||
                    activeHw.submission?.status === 'EVALUATED'
                  return (
                    <>
                      {hwMode === 'HANDWRITTEN' && activeHw.questions.length > 0 && (
                        <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                          <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Questions ({activeHw.questions.length})
                          </div>
                          {activeHw.questions.map((qn, qIdx) => (
                            <div key={qn.id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs">
                              <span className="font-medium text-slate-800">
                                <strong className="text-[#0B7A75]">Q{qIdx + 1}.</strong> {qn.prompt}
                              </span>
                              <span className="shrink-0 text-[10px] font-semibold text-slate-500">{qn.marks} mark(s)</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {activeHw.submissionMode === 'BOTH' && (
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-700">Submission Method:</span>
                          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                setHwMode('HANDWRITTEN')
                                setHwFormError('')
                              }}
                              className={`rounded-md px-3 py-1 transition ${
                                hwMode === 'HANDWRITTEN' ? 'bg-[#0B7A75] text-white' : 'text-slate-600'
                              }`}
                            >
                              Handwritten Upload
                            </button>
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                setHwMode('SYSTEM')
                                setHwFormError('')
                              }}
                              className={`rounded-md px-3 py-1 transition ${
                                hwMode === 'SYSTEM' ? 'bg-[#0B7A75] text-white' : 'text-slate-600'
                              }`}
                            >
                              System-Based (Online)
                            </button>
                          </div>
                        </div>
                      )}

                      {hwMode === 'HANDWRITTEN' ? (
                        isLocked ? (
                          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#b9ddd6] bg-white px-3.5 py-2.5">
                              <div>
                                <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                  Submitted Handwritten Copy
                                </div>
                                <div className="mt-0.5 text-xs font-semibold text-slate-800">
                                  {activeHw.submission?.attachmentName || 'No file uploaded'}
                                </div>
                              </div>
                              {activeHw.submission?.id && activeHw.submission?.attachmentName && (
                                <button
                                  type="button"
                                  onClick={() => setViewCheckedOpen(true)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#096460]"
                                >
                                  <Eye size={12} />
                                  {activeHw.submission.status === 'EVALUATED' || activeHw.submission.status === 'REVISION_NEEDED'
                                    ? 'View Checked Copy'
                                    : 'View Uploaded Copy'}
                                </button>
                              )}
                            </div>
                            {responseText.trim() && (
                              <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                                <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                  {hwFieldCfg.hwStudentNotes?.label || 'Student Notes'}
                                </div>
                                <p className="mt-1 text-xs text-slate-700">{responseText}</p>
                              </div>
                            )}
                          </div>
                        ) : (
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                          <div>
                            <label className="mb-1 block font-semibold text-slate-700">
                              Upload Handwritten Copy (PDF, JPG, PNG · Max 10 MB)
                              {hwFieldCfg.hwStudentFile?.required !== false && <span className="ml-0.5 text-rose-500">*</span>}
                            </label>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                              onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
                              className={`block w-full rounded-lg border bg-white p-2 text-xs ${hwFieldErrors.file ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                            />
                            {(selectedFile || activeHw.submission?.attachmentName) && (
                              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#0B7A75]">
                                <span>
                                  Selected: {selectedFile ? `${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(2)} MB)` : activeHw.submission?.attachmentName}
                                </span>
                                {!selectedFile && activeHw.submission?.id && activeHw.submission?.attachmentName && (
                                  <button
                                    type="button"
                                    onClick={() => setViewCheckedOpen(true)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#0B7A75] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#096460]"
                                  >
                                    <Eye size={12} />
                                    {activeHw.submission.status === 'REVISION_NEEDED'
                                      ? 'View Checked Copy'
                                      : 'View Uploaded Copy'}
                                  </button>
                                )}
                              </div>
                            )}
                            {hwFieldErrors.file && (
                              <p className="mt-1 text-[11px] font-medium text-rose-600">{hwFieldErrors.file}</p>
                            )}
                          </div>
                          {hwFieldCfg.hwStudentNotes?.visible !== false && (() => {
                            const notesReq = hwFieldCfg.hwStudentNotes?.required !== false
                            const notesMax = hwFieldCfg.hwStudentNotes?.maxLength || 500
                            return (
                              <div>
                                <div className="mb-1 flex items-center justify-between">
                                  <label className="font-semibold text-slate-700">
                                    {hwFieldCfg.hwStudentNotes?.label || 'Notes'}
                                    {notesReq ? <span className="ml-0.5 text-rose-500">*</span> : ' (Optional)'}
                                  </label>
                                  <span className="text-[10px] font-medium text-slate-400">
                                    {responseText.length} / {notesMax}
                                  </span>
                                </div>
                                <textarea
                                  rows={2}
                                  maxLength={notesMax}
                                  value={responseText}
                                  onChange={(e) => {
                                    setResponseText(e.target.value)
                                    setHwFieldErrors((prev) => ({ ...prev, notes: '' }))
                                  }}
                                  placeholder="Enter notes or summary for the teacher…"
                                  className={`w-full rounded-lg border bg-white px-3 py-2 outline-none focus:border-[#0B7A75] ${hwFieldErrors.notes ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                                />
                                {hwFieldErrors.notes && (
                                  <p className="mt-1 text-[11px] font-medium text-rose-600">{hwFieldErrors.notes}</p>
                                )}
                              </div>
                            )
                          })()}
                        </div>
                        )
                      ) : (
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                          {activeHw.questions.length > 0 ? (
                            activeHw.questions.map((qn, qIdx) => {
                              const sysMax = hwFieldCfg.hwSystemResponse?.maxLength || 2000
                              const qErr = hwFieldErrors[`q_${qIdx}`]
                              return (
                                <div key={qn.id} className={`space-y-1.5 rounded-lg border bg-white p-3 ${qErr ? 'border-rose-300' : 'border-slate-200'}`}>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-900">
                                      {qIdx + 1}. {qn.prompt}
                                    </span>
                                    <span className="text-[10px] font-semibold text-slate-500">{qn.marks} mark(s)</span>
                                  </div>
                                  {qn.questionType === 'TEXT' ? (
                                    <div>
                                      <textarea
                                        rows={2}
                                        disabled={isLocked}
                                        maxLength={sysMax}
                                        value={typeof hwAnswers[qIdx] === 'string' ? (hwAnswers[qIdx] as string) : ''}
                                        onChange={(e) => {
                                          setHwAnswers((prev) => prev.map((a, i) => (i === qIdx ? e.target.value : a)))
                                          setHwFieldErrors((prev) => ({ ...prev, [`q_${qIdx}`]: '' }))
                                        }}
                                        placeholder="Type your answer…"
                                        className={`w-full rounded-lg border px-3 py-2 outline-none focus:border-[#0B7A75] ${qErr ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                                      />
                                      <div className="mt-0.5 flex items-center justify-between">
                                        {qErr ? <p className="text-[11px] font-medium text-rose-600">{qErr}</p> : <span />}
                                        <span className="text-[10px] text-slate-400">
                                          {(typeof hwAnswers[qIdx] === 'string' ? (hwAnswers[qIdx] as string) : '').length} / {sysMax}
                                        </span>
                                      </div>
                                    </div>
                                  ) : qn.questionType === 'MULTI_CHOICE' ? (
                                    <div className="space-y-1">
                                      {qn.options.map((opt, oIdx) => {
                                        const arr = Array.isArray(hwAnswers[qIdx]) ? (hwAnswers[qIdx] as number[]) : []
                                        const checked = arr.includes(oIdx)
                                        return (
                                          <label key={oIdx} className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-2.5 py-1.5">
                                            <input
                                              type="checkbox"
                                              disabled={isLocked}
                                              checked={checked}
                                              onChange={(e) => {
                                                setHwAnswers((prev) =>
                                                  prev.map((a, i) => {
                                                    if (i !== qIdx) return a
                                                    const curr = Array.isArray(a) ? a : []
                                                    return e.target.checked ? [...curr, oIdx] : curr.filter((x) => x !== oIdx)
                                                  }),
                                                )
                                                setHwFieldErrors((prev) => ({ ...prev, [`q_${qIdx}`]: '' }))
                                              }}
                                            />
                                            <span>{opt}</span>
                                          </label>
                                        )
                                      })}
                                      {qErr && <p className="mt-1 text-[11px] font-medium text-rose-600">{qErr}</p>}
                                    </div>
                                  ) : (
                                    <div className="space-y-1">
                                      {qn.options.map((opt, oIdx) => (
                                        <label key={oIdx} className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-2.5 py-1.5">
                                          <input
                                            type="radio"
                                            name={`hwq-${qn.id}`}
                                            disabled={isLocked}
                                            checked={hwAnswers[qIdx] === oIdx}
                                            onChange={() => {
                                              setHwAnswers((prev) => prev.map((a, i) => (i === qIdx ? oIdx : a)))
                                              setHwFieldErrors((prev) => ({ ...prev, [`q_${qIdx}`]: '' }))
                                            }}
                                          />
                                          <span>{opt}</span>
                                        </label>
                                      ))}
                                      {qErr && <p className="mt-1 text-[11px] font-medium text-rose-600">{qErr}</p>}
                                    </div>
                                  )}
                                </div>
                              )
                            })
                          ) : (() => {
                            const sysMax = hwFieldCfg.hwSystemResponse?.maxLength || 2000
                            return (
                              <div>
                                <div className="mb-1 flex items-center justify-between">
                                  <label className="font-semibold text-slate-700">
                                    {hwFieldCfg.hwSystemResponse?.label || 'Your Answer / Solution'} <span className="text-rose-500">*</span>
                                  </label>
                                  <span className="text-[10px] font-medium text-slate-400">
                                    {responseText.length} / {sysMax}
                                  </span>
                                </div>
                                <textarea
                                  rows={4}
                                  disabled={isLocked}
                                  maxLength={sysMax}
                                  value={responseText}
                                  onChange={(e) => {
                                    setResponseText(e.target.value)
                                    setHwFieldErrors((prev) => ({ ...prev, systemResponse: '' }))
                                  }}
                                  placeholder="Write your assignment solution here…"
                                  className={`w-full rounded-lg border bg-white px-3 py-2 outline-none focus:border-[#0B7A75] ${hwFieldErrors.systemResponse ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                                />
                                {hwFieldErrors.systemResponse && (
                                  <p className="mt-1 text-[11px] font-medium text-rose-600">{hwFieldErrors.systemResponse}</p>
                                )}
                              </div>
                            )
                          })()}
                        </div>
                      )}

                      {hwFormError && <p className="text-[11px] font-semibold text-rose-600">{hwFormError}</p>}

                      {Array.isArray(activeHw.submission?.history) && activeHw.submission!.history!.length > 0 && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Submission &amp; Evaluation History
                          </div>
                          <div className="space-y-1">
                            {activeHw.submission!.history!.map((h) => (
                              <div key={h.id} className="text-[11px] text-slate-600">
                                • {new Date(h.createdAt).toLocaleString()} —{' '}
                                <span className="font-semibold">
                                  {h.action === 'DRAFT_SAVED'
                                    ? 'Draft Saved'
                                    : h.action === 'SUBMITTED'
                                      ? 'Submitted'
                                      : h.action === 'EVALUATED'
                                        ? 'Evaluated'
                                        : h.action === 'REVISION_NEEDED'
                                          ? 'Revision Needed'
                                          : h.action}
                                </span>
                                {h.note
                                  ? ` (${String(h.note).replace(/\(EVALUATED\)/g, '(Evaluated)').replace(/\(REVISION_NEEDED\)/g, '(Revision Needed)')})`
                                  : ''}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )
                })()}
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setActiveHw(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600"
                >
                  Close
                </button>
                {!activeHw.dueExpired &&
                  activeHw.submission?.status !== 'SUBMITTED' &&
                  activeHw.submission?.status !== 'EVALUATED' && (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleSubmitHw('DRAFT')}
                        className="rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-3.5 py-2 text-xs font-semibold text-[#0B7A75] hover:bg-[#dff2ee] disabled:opacity-60"
                      >
                        Save as Draft
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleSubmitHw('SUBMIT')}
                        className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                      >
                        {submitting ? 'Submitting…' : 'Submit Assignment'}
                      </button>
                    </>
                  )}
              </div>
            </div>
          </div>,
          document.body,
        )}
      {viewPaperOpen && activeHw?.attachmentName && (
        <HandwrittenCheckerModal
          open={viewPaperOpen}
          mode="readonly"
          submissionId={activeHw.id}
          fileUrlOverride={`/api/student/assignments/${activeHw.id}/file`}
          hideEvaluationSummary
          fileName={activeHw.attachmentName}
          fileMime={activeHw.attachmentMime}
          assignmentTitle={`${activeHw.code} — ${activeHw.title}`}
          maxMarks={activeHw.maxMarks}
          onClose={() => setViewPaperOpen(false)}
        />
      )}

      {viewCheckedOpen && activeHw?.submission?.id && activeHw.submission.attachmentName && (
        <HandwrittenCheckerModal
          open={viewCheckedOpen}
          mode="readonly"
          submissionId={activeHw.submission.id}
          fileName={activeHw.submission.attachmentName}
          fileMime={activeHw.submission.attachmentMime}
          assignmentTitle={activeHw.title}
          maxMarks={activeHw.maxMarks}
          initialAnnotations={activeHw.submission.annotations as AnnotationsMap | null}
          readOnlyMarks={activeHw.submission.marksAwarded}
          readOnlyStatus={activeHw.submission.status}
          readOnlyFeedback={activeHw.submission.feedback}
          onClose={() => setViewCheckedOpen(false)}
        />
      )}
    </div>
  )
}

export function StudentMyProgressPage() {
  const navigate = useNavigate()
  const notify = useAppStore((s) => s.notify)
  const [tab, setTab] = useState<'Overview' | 'Subjects' | 'Reading' | 'Focus Areas'>('Overview')
  const [progress, setProgress] = useState<StudentProgressResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProgress = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchStudentProgressApi()
      setProgress(res)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load progress')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    void loadProgress()
  }, [loadProgress])

  const summary = progress?.summary
  const subjList = progress?.subjects ?? []
  const focusSubjects = subjList.filter(
    (s) => (s.quizzesTotal > 0 && s.avgQuizPercent < 60) || s.assignmentsSubmitted < s.assignmentsTotal,
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#0B7A75] uppercase">
            MY PROGRESS · LIVE PERFORMANCE
          </span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">Learning Progress &amp; Milestones</h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(['Overview', 'Subjects', 'Reading', 'Focus Areas'] as const).map((tKey) => (
              <button
                key={tKey}
                type="button"
                onClick={() => setTab(tKey)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  tab === tKey ? 'bg-[#0B7A75] text-white' : 'border border-[#e5eeec] bg-[#f8fbfa] text-[#5b7477]'
                }`}
              >
                {tKey}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadProgress()}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          title="Refresh Progress"
        >
          <RefreshCw size={13} />
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#e5eeec] bg-white py-12 text-center text-xs text-slate-500">
          Loading progress metrics…
        </div>
      ) : (
        <>
          {tab === 'Overview' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-[#e5eeec] bg-white p-4">
                <div className="text-[10px] font-bold text-[#758d90] uppercase">Quiz Average</div>
                <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#0B7A75]">
                  {summary?.overallAvgQuiz ?? 0}%
                </div>
                <p className="mt-1 text-xs text-[#6f8689]">
                  {summary?.completedQuizzes ?? 0} of {summary?.totalQuizzes ?? 0} quizzes attempted
                </p>
              </div>
              <div className="rounded-2xl border border-[#e5eeec] bg-white p-4">
                <div className="text-[10px] font-bold text-[#758d90] uppercase">Homework Submitted</div>
                <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#1f8a65]">
                  {summary?.submittedAssignments ?? 0} / {summary?.totalAssignments ?? 0}
                </div>
                <p className="mt-1 text-xs text-[#6f8689]">Across your enrolled subjects</p>
              </div>
              <div className="rounded-2xl border border-[#e5eeec] bg-white p-4">
                <div className="text-[10px] font-bold text-[#758d90] uppercase">Study Materials</div>
                <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#173f4a]">
                  {summary?.totalMaterials ?? 0}
                </div>
                <p className="mt-1 text-xs text-[#6f8689]">Available across {subjList.length} enrolled subject(s)</p>
              </div>
            </div>
          )}

          {tab === 'Subjects' && (
            subjList.length === 0 ? (
              <div className="rounded-2xl border border-[#e5eeec] bg-white p-6">
                <EmptyState
                  title="No Enrolled Subjects Found"
                  description="Subject-wise progress will appear once subjects are mapped to your profile."
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {subjList.map((s) => (
                  <div key={s.subjectId} className="rounded-2xl border border-[#e5eeec] bg-white p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0B7A75]">{s.subjectName}</span>
                      <span className="rounded bg-[#eef8f6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0B7A75]">
                        {s.subjectCode}
                      </span>
                    </div>
                    <div className="font-[Manrope] text-2xl font-extrabold text-[#173f4a]">{s.completionPercent}%</div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#0B7A75]" style={{ width: `${s.completionPercent}%` }} />
                    </div>
                    <div className="text-[11px] text-[#6f8689]">
                      Quizzes: {s.quizzesCompleted}/{s.quizzesTotal} (Avg {s.avgQuizPercent}%) · Homework:{' '}
                      {s.assignmentsSubmitted}/{s.assignmentsTotal} · Materials: {s.materialsCount}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'Reading' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-5">
              <div>
                <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Oral Reading Fluency (ORF)</h3>
                <p className="text-xs text-[#6f8689]">
                  Practice read-aloud passages and measure Words Correct Per Minute (WCPM).
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/app/student/oral-reading-orf')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B7A75] px-3.5 py-2 text-xs font-bold text-white"
              >
                <Mic size={13} /> Practice Read-Aloud
              </button>
            </div>
          )}

          {tab === 'Focus Areas' && (
            <div className="rounded-2xl border border-[#e5eeec] bg-white p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#c25e1a]">
                <Sparkles size={14} /> Recommended Focus Areas
              </div>
              {focusSubjects.length === 0 ? (
                <p className="mt-2 text-xs text-slate-600">
                  Great job! All your enrolled subjects are currently on track.
                </p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs text-[#436467]">
                  {focusSubjects.map((s) => (
                    <li key={s.subjectId}>
                      • <b>{s.subjectName}</b>: {s.assignmentsTotal - s.assignmentsSubmitted} pending homework
                      {s.quizzesTotal > 0 && s.avgQuizPercent < 60 ? ` · Quiz avg ${s.avgQuizPercent}%` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function StudentCommunicationPage() {
  const notify = useAppStore((s) => s.notify)
  const [tab, setTab] = useState<'enrolment' | 'announcements' | 'forums' | 'helpdesk' | 'wellbeing'>('enrolment')
  const [announcements, setAnnouncements] = useState<{ id: string; title: string; audience: string; date: string; body: string }[]>([])
  const [forums, setForums] = useState<{ id: string; title: string; author: string; subject: string; replies: { author: string; text: string }[] }[]>([])
  const [faqs, setFaqs] = useState<{ id: string; category: string; q: string; a: string }[]>([])
  const [replyText, setReplyText] = useState<Record<string, string>>({})
  const [docType, setDocType] = useState('APAAR')
  const [docRef, setDocRef] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [ticketTitle, setTicketTitle] = useState('')
  const [dailyLimitMins, setDailyLimitMins] = useState(90)
  const [dpdpAccepted, setDpdpAccepted] = useState(true)

  useEffect(() => {
    void portalFetch<{ announcements: typeof announcements; forums: typeof forums }>('/communication')
      .then((res) => {
        setAnnouncements(res.announcements)
        setForums(res.forums)
      })
      .catch(() => {})
    void portalFetch<{ faqs: typeof faqs }>('/helpdesk')
      .then((res) => setFaqs(res.faqs))
      .catch(() => {})
  }, [])

  const submitEnrolment = async () => {
    if (!docRef.trim() && !docFile) return
    const formData = new FormData()
    formData.append('applicantName', 'SIOS Learner')
    formData.append('role', 'LEARNER')
    formData.append('centreName', 'SIOS Study Centre Khordha-01')
    formData.append('district', 'Khordha')
    formData.append('documentType', docType)
    if (docRef.trim()) formData.append('documentRef', docRef.trim())
    if (docFile) formData.append('document', docFile)

    const res = await fetch('/api/portal/enrolments', {
      method: 'POST',
      credentials: 'include',
      body: formData,
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      notify(data?.error ?? 'Enrolment upload failed')
      return
    }
    setDocRef('')
    setDocFile(null)
    notify('SIOS Enrolment & document uploaded for Centre USID verification')
  }

  const submitTicket = async () => {
    if (ticketTitle.trim().length < 5) return
    await portalFetch('/helpdesk/tickets', {
      method: 'POST',
      body: JSON.stringify({ title: ticketTitle.trim(), category: 'Software', channel: 'Web' }),
    })
    setTicketTitle('')
    notify('Support ticket logged with SIOS Centralised Helpdesk')
  }

  const postReply = async (threadId: string) => {
    const text = (replyText[threadId] ?? '').trim()
    if (!text) return
    const res = await portalFetch<{ thread: (typeof forums)[number] }>(`/forums/${threadId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ author: 'Student Learner', text }),
    })
    setForums((prev) => prev.map((t) => (t.id === threadId ? res.thread : t)))
    setReplyText((prev) => ({ ...prev, [threadId]: '' }))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">SIOS Learner Services</span>
          <h1 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">
            Enrolment, Communication, Helpdesk & Wellbeing
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['enrolment', 'USID & Enrolment', ShieldCheck],
              ['announcements', 'Announcements', Megaphone],
              ['forums', 'Discussion Forums', MessageSquare],
              ['helpdesk', 'Helpdesk & FAQ', Headphones],
              ['wellbeing', 'Wellbeing & DPDP', Bell],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                tab === id ? 'bg-[#087ea4] text-white' : 'border border-[#dce8e5] bg-[#f8fbfa] text-[#45676a]'
              }`}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'enrolment' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Your SIOS Learner ID</h2>
            <div className="rounded-xl border border-[#d6ede7] bg-[#f2faf8] p-4 text-xs space-y-1">
              <div><b>USID:</b> OD-SIOS-2026-00104 (Verified)</div>
              <div><b>BSE Roll No.:</b> BSE-26-10482</div>
              <div><b>Study Centre:</b> SIOS Study Centre Khordha-01</div>
            </div>
          </div>
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Submit / Update Enrolment Document</h2>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs font-semibold text-[#173f4a]"
            >
              <option value="AADHAAR">Aadhaar Card</option>
              <option value="PAN">PAN Card</option>
              <option value="VOTER_ID">Voter ID</option>
              <option value="DRIVING_LICENSE">Driving License</option>
              <option value="CLASS_4_TC">Last School TC (Class 4 Pass)</option>
              <option value="MLC_UNDERTAKING">Local MLC Undertaking</option>
              <option value="PARENT_REQUEST">Parent Request + Parent Govt ID</option>
              <option value="UDISE">UDISE ID</option>
              <option value="APAAR">APAAR ID</option>
              <option value="STATE_REGISTRY">State Student Registry</option>
            </select>
            <input
              value={docRef}
              onChange={(e) => setDocRef(e.target.value)}
              placeholder="Enter Document / ID Reference No."
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs text-[#173f4a]"
            />
            <label className="block text-[11px] font-semibold text-[#45676a]">
              Upload Document Scan (PDF, PNG, JPG — max 5MB)
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full rounded-xl border border-dashed border-[#b9d6d0] bg-[#f8fbfa] px-3 py-2 text-xs text-[#173f4a]"
              />
            </label>
            <button
              type="button"
              onClick={() => void submitEnrolment()}
              className="rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white"
            >
              Submit for USID Verification
            </button>
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
              <div className="text-xs font-bold text-[#173f4a]">{a.title}</div>
              <div className="text-[11px] text-[#6f8689]">{a.date} · {a.audience}</div>
              <p className="mt-1 text-xs text-[#436467]">{a.body}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'forums' && (
        <div className="space-y-3">
          {forums.map((t) => (
            <div key={t.id} className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#173f4a]">{t.title}</span>
                <span className="rounded-full bg-[#eaf7f2] px-2 py-0.5 text-[10px] font-bold text-[#087ea4]">{t.subject}</span>
              </div>
              <div className="text-[11px] text-[#6f8689]">Posted by {t.author}</div>
              <div className="space-y-1.5 border-l-2 border-[#d6ede7] pl-3">
                {t.replies.map((r, i) => (
                  <div key={i} className="text-xs text-[#31565a]">
                    <b>{r.author}:</b> {r.text}
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  value={replyText[t.id] ?? ''}
                  onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                  placeholder="Write a reply..."
                  className="grow rounded-lg border border-[#dce8e5] bg-[#f8fbfa] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void postReply(t.id)}
                  className="rounded-lg bg-[#087ea4] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'helpdesk' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Raise Helpdesk Ticket</h2>
            <input
              value={ticketTitle}
              onChange={(e) => setTicketTitle(e.target.value)}
              placeholder="Describe your software, login, or content issue..."
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => void submitTicket()}
              className="rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white"
            >
              Submit Ticket
            </button>
          </div>
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#173f4a]">
              <HelpCircle size={14} className="text-[#087ea4]" /> FAQ Knowledge Base
            </div>
            {faqs.map((f) => (
              <div key={f.id} className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
                <div className="text-xs font-bold text-[#173f4a]">{f.q}</div>
                <div className="mt-1 text-[11px] text-[#5c787b]">{f.a}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'wellbeing' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">Learner Wellbeing · Digital Time Limit</h2>
            <p className="text-xs text-[#6f8689]">Today's usage: <b>45 mins</b> / {dailyLimitMins} mins daily limit</p>
            <input
              type="range"
              min={30}
              max={180}
              step={15}
              value={dailyLimitMins}
              onChange={(e) => setDailyLimitMins(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div className="rounded-2xl border border-[#e5eeec] bg-white p-5 shadow-xs space-y-3">
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">DPDP Act 2023 Data Consent</h2>
            <label className="flex items-start gap-2 text-xs text-[#31565a]">
              <input
                type="checkbox"
                checked={dpdpAccepted}
                onChange={(e) => {
                  setDpdpAccepted(e.target.checked)
                  if (e.target.checked) {
                    void portalFetch('/dpdp/consent', { method: 'POST', body: JSON.stringify({ accepted: true, role: 'student' }) })
                    notify('DPDP Act 2023 consent recorded')
                  }
                }}
              />
              I consent to SIOS Odisha processing my academic & attendance records in compliance with DPDP Act 2023.
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
