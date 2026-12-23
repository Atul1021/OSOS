import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  Eye,
  FileText,
  Film,
  History,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Music,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { usePermissionCheck } from '../../components/auth/PermissionGate'
import { ModuleLogDrawer } from '../../components/overlays/ModuleLogDrawer'
import { EmptyState } from '../../components/ui/EmptyState'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { getAccessToken } from '../../services/apiClient'
import { fetchRegistrationConfig, type RegistrationFieldConfig } from '../../services/authClient'
import { toFieldConfigMap, validateConfiguredSelect, validateConfiguredText } from '../../utils/formConfigRules'
import {
  deleteContentItemApi,
  fetchContentCategoriesApi,
  fetchContentItemsApi,
  fetchContentTypesApi,
  fetchOutcomesApi,
  fetchSyllabusMeta,
  fetchSyllabusTree,
  updateContentItemApi,
  uploadContentItemApi,
  uploadContentVersionApi,
  type ContentCategoryItem,
  type ContentLibraryItem,
  type ContentTypeItem,
  type SyllabusChapterItem,
  type SyllabusMetaGrade,
  type SyllabusMetaLanguage,
  type SyllabusMetaSession,
  type SyllabusMetaSubject,
  type SyllabusOutcomeItem,
} from '../../services/syllabusClient'
import { useAppStore } from '../../store/useAppStore'

const BLOCKED_EXECUTABLE_EXTS = ['.exe', '.bat', '.cmd', '.msi', '.sh', '.dll', '.scr', '.vbs', '.ps1', '.com', '.pif', '.app', '.jar']

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function fileIcon(mime: string, name: string) {
  const lower = `${mime} ${name}`.toLowerCase()
  if (lower.includes('video') || lower.endsWith('.mp4') || lower.endsWith('.webm')) return <Film className="h-4 w-4 text-violet-600" />
  if (lower.includes('audio') || lower.endsWith('.mp3') || lower.endsWith('.wav')) return <Music className="h-4 w-4 text-amber-600" />
  if (lower.includes('image') || /\.(png|jpg|jpeg|webp|svg)$/.test(lower)) return <ImageIcon className="h-4 w-4 text-emerald-600" />
  return <FileText className="h-4 w-4 text-[#0B7A75]" />
}

export function ContentLibraryPage() {
  const notify = useAppStore((s) => s.notify)
  const { hasPermission } = usePermissionCheck()
  const canManage = hasPermission('content:create')

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table')
  const [stageChip, setStageChip] = useState<string>('')
  const [dragActive, setDragActive] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [sessions, setSessions] = useState<SyllabusMetaSession[]>([])
  const [grades, setGrades] = useState<SyllabusMetaGrade[]>([])
  const [subjects, setSubjects] = useState<SyllabusMetaSubject[]>([])
  const [languages, setLanguages] = useState<SyllabusMetaLanguage[]>([])
  const [chapters, setChapters] = useState<SyllabusChapterItem[]>([])
  const [outcomes, setOutcomes] = useState<SyllabusOutcomeItem[]>([])
  const [categories, setCategories] = useState<ContentCategoryItem[]>([])
  const [types, setTypes] = useState<ContentTypeItem[]>([])
  const [items, setItems] = useState<ContentLibraryItem[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [q, setQ] = useState('')
  const [sessionFilter, setSessionFilter] = useState('')
  const [gradeFilter, setGradeFilter] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  // Drawers & Modals
  const [logsOpen, setLogsOpen] = useState(false)

  // Upload / Edit modal
  const [uploadOpen, setUploadOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ContentLibraryItem | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [language, setLanguage] = useState('en')
  const [tagsText, setTagsText] = useState('')
  const [formSessionId, setFormSessionId] = useState('')
  const [formGradeId, setFormGradeId] = useState('')
  const [formSubjectId, setFormSubjectId] = useState('')
  const [formChapterId, setFormChapterId] = useState('')
  const [formTopicId, setFormTopicId] = useState('')
  const [formSubtopicId, setFormSubtopicId] = useState('')
  const [formCategoryId, setFormCategoryId] = useState('')
  const [formTypeId, setFormTypeId] = useState('')
  const [formLoIds, setFormLoIds] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [contentFieldCfg, setContentFieldCfg] = useState<Record<string, RegistrationFieldConfig>>({})

  // Preview Modal
  const [previewData, setPreviewData] = useState<{
    title: string
    fileName: string
    mimeType: string
    url: string
    isObjectUrl?: boolean
    metaSummary?: string
    isPreSubmit?: boolean
  } | null>(null)

  // Version History Modal
  const [versionModalItem, setVersionModalItem] = useState<ContentLibraryItem | null>(null)
  const [versionFile, setVersionFile] = useState<File | null>(null)
  const [versionNote, setVersionNote] = useState('')
  const [uploadingVersion, setUploadingVersion] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [metaRes, treeRes, loRes, catRes, typeRes, itemsRes] = await Promise.all([
        fetchSyllabusMeta(),
        fetchSyllabusTree(),
        fetchOutcomesApi(),
        fetchContentCategoriesApi(false),
        fetchContentTypesApi(false),
        fetchContentItemsApi({
          q: q.trim() || undefined,
          sessionId: sessionFilter || undefined,
          gradeId: gradeFilter || undefined,
          subjectId: subjectFilter || undefined,
          categoryId: categoryFilter || undefined,
          contentTypeId: typeFilter || undefined,
          reviewStage: stageChip || undefined,
        }),
      ])
      setSessions(metaRes.sessions)
      setGrades(metaRes.grades)
      setSubjects(metaRes.subjects)
      setLanguages(metaRes.languages)
      setChapters(treeRes.items)
      setOutcomes(loRes.items)
      setCategories(catRes.items)
      setTypes(typeRes.items)
      setItems(itemsRes.items)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load Content Library')
    } finally {
      setLoading(false)
    }
  }, [q, sessionFilter, gradeFilter, subjectFilter, categoryFilter, typeFilter, stageChip, notify])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  useEffect(() => {
    fetchRegistrationConfig('CONTENT')
      .then((res) => setContentFieldCfg(toFieldConfigMap(res.fields)))
      .catch(() => {})
  }, [])

  const validateFileSelection = (picked: File | null): boolean => {
    if (!picked) {
      setFile(null)
      setFileError('')
      return false
    }
    const lower = picked.name.toLowerCase()
    const blocked = BLOCKED_EXECUTABLE_EXTS.find((ext) => lower.endsWith(ext))
    if (blocked) {
      setFile(null)
      setFileError(`Executable files (${blocked}) are not allowed. Upload PDF, DOC, PPT, Image, Video, Audio, or E-Book files.`)
      return false
    }
    const maxMb = contentFieldCfg.file?.maxSizeMb ?? 100
    if (picked.size > maxMb * 1024 * 1024) {
      setFile(null)
      setFileError(`File exceeds the configured maximum size of ${maxMb} MB.`)
      return false
    }
    setFile(picked)
    setFileError('')

    // Auto-fill Title from filename if empty
    if (!title.trim()) {
      const base = picked.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim()
      if (base) setTitle(base)
    }
    // Auto-detect Content Type from file extension
    const ext = `.${lower.split('.').pop() ?? ''}`
    const matchedType = types.find((t) =>
      t.allowedExtensions.some((allowed) => allowed.toLowerCase() === ext),
    )
    if (matchedType) {
      setFormTypeId(matchedType.id)
    }
    return true
  }

  const openCreateModal = () => {
    setEditingItem(null)
    setFile(null)
    setFileError('')
    setTitle('')
    setDescription('')
    setLanguage(languages[0]?.code ?? 'en')
    setTagsText('')
    setFormSessionId(sessions.find((s) => s.isCurrent)?.id ?? sessions[0]?.id ?? '')
    const defaultGrade = gradeFilter || grades[1]?.id || grades[0]?.id || ''
    setFormGradeId(defaultGrade)
    setFormSubjectId(subjectFilter || subjects.find((s) => s.gradeIds.includes(defaultGrade))?.id || '')
    setFormChapterId('')
    setFormTopicId('')
    setFormSubtopicId('')
    setFormCategoryId(categories[0]?.id ?? '')
    setFormTypeId(types[0]?.id ?? '')
    setFormLoIds([])
    setUploadOpen(true)
  }

  const openEditModal = (item: ContentLibraryItem) => {
    setEditingItem(item)
    setFile(null)
    setFileError('')
    setTitle(item.title)
    setDescription(item.description ?? '')
    setLanguage(item.language)
    setTagsText(item.tags.join(', '))
    setFormSessionId(item.academicSessionId ?? '')
    setFormGradeId(item.gradeId)
    setFormSubjectId(item.subjectId)
    setFormChapterId(item.chapterId ?? '')
    setFormTopicId(item.topicId ?? '')
    setFormSubtopicId(item.subtopicId ?? '')
    setFormCategoryId(item.categoryId ?? '')
    setFormTypeId(item.contentTypeId ?? '')
    setFormLoIds(item.learningOutcomes.map((l) => l.learningOutcome.id))
    setUploadOpen(true)
  }

  const openRemotePreview = async (fileUrl: string, fileName: string, mimeType: string, itemTitle: string) => {
    try {
      const token = getAccessToken()
      const res = await fetch(fileUrl, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error('Unable to load file preview')
      const blob = await res.blob()
      const objUrl = URL.createObjectURL(blob)
      setPreviewData({ title: itemTitle, fileName, mimeType: mimeType || blob.type, url: objUrl, isObjectUrl: true })
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Preview failed')
    }
  }

  const closePreview = () => {
    if (previewData?.isObjectUrl && previewData.url) {
      URL.revokeObjectURL(previewData.url)
    }
    setPreviewData(null)
  }

  const handlePreSubmitPreview = () => {
    if (!file) {
      setFileError('Select a file first to preview before submission.')
      return
    }
    const objUrl = URL.createObjectURL(file)
    const gradeLabel = grades.find((g) => g.id === formGradeId)?.name ?? ''
    const subLabel = subjects.find((s) => s.id === formSubjectId)?.name ?? ''
    setPreviewData({
      title: title || file.name,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      url: objUrl,
      isObjectUrl: true,
      isPreSubmit: true,
      metaSummary: `${gradeLabel} · ${subLabel} · ${formLoIds.length} LO(s) mapped`,
    })
  }

  const handleSubmitContent = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingItem && !file) {
      setFileError(contentFieldCfg.file?.errorMessage ?? 'Please select a file to upload.')
      return
    }
    const checks = [
      validateConfiguredSelect(formSessionId, contentFieldCfg.academicSessionId),
      validateConfiguredSelect(formGradeId, contentFieldCfg.gradeId),
      validateConfiguredSelect(formSubjectId, contentFieldCfg.subjectId),
      validateConfiguredSelect(formChapterId, contentFieldCfg.chapterId),
      validateConfiguredSelect(formTopicId, contentFieldCfg.topicId),
      validateConfiguredSelect(formSubtopicId, contentFieldCfg.subtopicId),
      validateConfiguredSelect(formLoIds, contentFieldCfg.learningOutcomeIds),
      validateConfiguredText(title, contentFieldCfg.title),
      validateConfiguredSelect(formTypeId, contentFieldCfg.contentTypeId),
      validateConfiguredSelect(language, contentFieldCfg.language),
      validateConfiguredText(tagsText, contentFieldCfg.tags),
      validateConfiguredText(description, contentFieldCfg.description),
    ]
    const firstErr = checks.find(Boolean)
    if (firstErr) {
      notify(firstErr)
      return
    }
    setSubmitting(true)
    try {
      if (editingItem) {
        await updateContentItemApi(editingItem.id, {
          title: title.trim(),
          description: description.trim() || null,
          language,
          tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean),
          academicSessionId: formSessionId || null,
          gradeId: formGradeId,
          subjectId: formSubjectId,
          chapterId: formChapterId || null,
          topicId: formTopicId || null,
          subtopicId: formSubtopicId || null,
          categoryId: formCategoryId || null,
          contentTypeId: formTypeId || null,
          learningOutcomeIds: formLoIds,
        })
        notify('Content details updated')
      } else if (file) {
        const fd = new FormData()
        fd.append('file', file)
        fd.append('title', title.trim())
        if (description.trim()) fd.append('description', description.trim())
        fd.append('language', language)
        if (tagsText.trim()) fd.append('tags', tagsText.trim())
        if (formSessionId) fd.append('academicSessionId', formSessionId)
        fd.append('gradeId', formGradeId)
        fd.append('subjectId', formSubjectId)
        if (formChapterId) fd.append('chapterId', formChapterId)
        if (formTopicId) fd.append('topicId', formTopicId)
        if (formSubtopicId) fd.append('subtopicId', formSubtopicId)
        if (formCategoryId) fd.append('categoryId', formCategoryId)
        if (formTypeId) fd.append('contentTypeId', formTypeId)
        fd.append('learningOutcomeIds', JSON.stringify(formLoIds))
        await uploadContentItemApi(fd)
        notify('Content uploaded and submitted for review')
      }
      setUploadOpen(false)
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save content')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUploadVersion = async (e: FormEvent) => {
    e.preventDefault()
    if (!versionModalItem || !versionFile) return
    setUploadingVersion(true)
    try {
      const fd = new FormData()
      fd.append('file', versionFile)
      fd.append('changeNote', versionNote.trim() || 'Updated version')
      await uploadContentVersionApi(versionModalItem.id, fd)
      notify(`Uploaded new version for "${versionModalItem.title}"`)
      setVersionModalItem(null)
      setVersionFile(null)
      setVersionNote('')
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to upload new version')
    } finally {
      setUploadingVersion(false)
    }
  }

  const formSubjects = useMemo(
    () => subjects.filter((s) => !formGradeId || s.gradeIds.includes(formGradeId)),
    [subjects, formGradeId],
  )
  const formChapters = useMemo(
    () => chapters.filter((c) => (!formGradeId || c.gradeId === formGradeId) && (!formSubjectId || c.subjectId === formSubjectId)),
    [chapters, formGradeId, formSubjectId],
  )
  const formTopics = useMemo(
    () => formChapters.find((c) => c.id === formChapterId)?.topics ?? [],
    [formChapters, formChapterId],
  )
  const formSubtopics = useMemo(
    () => formTopics.find((t) => t.id === formTopicId)?.subtopics ?? [],
    [formTopics, formTopicId],
  )
  const formOutcomes = useMemo(
    () =>
      outcomes.filter(
        (lo) =>
          (!formGradeId || lo.gradeId === formGradeId) &&
          (!formSubjectId || lo.subjectId === formSubjectId) &&
          (!formChapterId || !lo.chapterId || lo.chapterId === formChapterId),
      ),
    [outcomes, formGradeId, formSubjectId, formChapterId],
  )

  const pagedItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize],
  )

  return (
    <div className="space-y-3">
      {/* Main Card */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Row 1: Search + View Switcher + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 px-4 py-2.5">
          <div className="relative min-w-[220px] max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder="Search title, code, tags, LO…"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Card Grid View"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                  viewMode === 'grid' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Table View"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                  viewMode === 'table' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <List className="h-3.5 w-3.5" /> Table
              </button>
            </div>
            <button
              type="button"
              onClick={() => setLogsOpen(true)}
              title="Content Activity Log"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <History className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096460]"
              >
                <UploadCloud className="h-3.5 w-3.5" /> Upload Content
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Inline Filter Dropdowns (Session, Grade, Subject, Type) */}
        <div className="grid grid-cols-2 gap-2 border-b border-slate-100 bg-slate-50/50 px-4 py-2 sm:grid-cols-4">
          <SelectDropdown
            size="sm"
            value={sessionFilter}
            placeholder="All Sessions"
            options={[{ value: '', label: 'All Sessions' }, ...sessions.map((s) => ({ value: s.id, label: s.name }))]}
            onChange={(v) => {
              setSessionFilter(v)
              setPage(1)
            }}
          />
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
          <div className="flex items-center gap-1.5">
            <div className="flex-1">
              <SelectDropdown
                size="sm"
                value={typeFilter}
                placeholder="All Types"
                options={[{ value: '', label: 'All Types' }, ...types.map((t) => ({ value: t.id, label: t.name }))]}
                onChange={(v) => {
                  setTypeFilter(v)
                  setPage(1)
                }}
              />
            </div>
            {(q || sessionFilter || gradeFilter || subjectFilter || typeFilter) && (
              <button
                type="button"
                onClick={() => {
                  setQ('')
                  setSessionFilter('')
                  setGradeFilter('')
                  setSubjectFilter('')
                  setCategoryFilter('')
                  setTypeFilter('')
                  setStageChip('')
                  setPage(1)
                }}
                title="Clear all filters"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="overflow-x-auto p-4">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading…</div>
          ) : (
            items.length === 0 ? (
              <EmptyState
                title="No Learning Materials Yet"
                description="Upload PDFs, Word docs, PPT slides, Images, Videos, Audio lessons, or E-Books and map them to your Course / Grade, Subject, Chapter, Topic & Learning Outcomes."
              />
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {pagedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#0B7A75]/40 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef8f6]">
                            {fileIcon(item.mimeType, item.fileName)}
                          </div>
                          <div>
                            <div className="line-clamp-1 text-sm font-bold text-slate-900">{item.title}</div>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                              <span className="font-mono font-semibold text-[#0B7A75]">{item.code}</span>
                              <span>· {formatBytes(item.fileSize)}</span>
                              <span className="uppercase">· {item.language}</span>
                            </div>
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${item.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}`}>
                          {item.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      {item.description && (
                        <p className="mt-2.5 line-clamp-2 text-xs text-slate-600">{item.description}</p>
                      )}

                      <div className="mt-3 rounded-xl bg-slate-50 p-2.5 text-[11px]">
                        <div className="font-semibold text-slate-800">
                          {item.grade.name} · {item.subject.name}
                        </div>
                        <div className="mt-0.5 truncate text-slate-500">
                          {[item.academicSession?.name, item.chapter?.title, item.topic?.title, item.subtopic?.title]
                            .filter(Boolean)
                            .join(' › ') || 'General'}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {item.category?.name && (
                            <span className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 ring-1 ring-slate-200">
                              {item.category.name}
                            </span>
                          )}
                          {item.contentType?.name && (
                            <span className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 ring-1 ring-slate-200">
                              {item.contentType.name}
                            </span>
                          )}
                          {item.learningOutcomes.slice(0, 2).map((lo) => (
                            <span key={lo.learningOutcome.id} className="rounded bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-700">
                              {lo.learningOutcome.code}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setVersionModalItem(item)}
                        className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        v{item.currentVersion}.0 ({item.versions.length})
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openRemotePreview(item.fileUrl, item.fileName, item.mimeType, item.title)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#eef8f6] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                        >
                          <Eye className="h-3.5 w-3.5" /> Preview
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteContentItemApi(item.id)
                                notify('Content moved to archive')
                                await loadAll()
                              }}
                              className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-3 py-2.5">Code &amp; Title</th>
                  <th className="px-3 py-2.5">Syllabus Mapping</th>
                  <th className="px-3 py-2.5">Content Type</th>
                  <th className="px-3 py-2.5">LOs &amp; Tags</th>
                  <th className="px-3 py-2.5">Version</th>
                  {canManage && <th className="px-3 py-2.5">Status</th>}
                  <th className="px-3 py-2.5 text-right">Actions</th>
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
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                              <span className="rounded bg-[#eef8f6] px-1.5 py-0.5 font-mono font-semibold text-[#0B7A75]">
                                {item.code}
                              </span>
                              <span>{item.fileName}</span>
                              <span>· {formatBytes(item.fileSize)}</span>
                              <span className="uppercase">· {item.language}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-800">
                          {item.grade.name} · {item.subject.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {[item.academicSession?.name, item.chapter?.title, item.topic?.title, item.subtopic?.title]
                            .filter(Boolean)
                            .join(' › ') || 'General'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-800">{item.contentType?.name ?? '—'}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {item.learningOutcomes.slice(0, 2).map((lo) => (
                            <span key={lo.learningOutcome.id} className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-700">
                              {lo.learningOutcome.code}
                            </span>
                          ))}
                          {item.learningOutcomes.length > 2 && (
                            <span className="text-[10px] text-slate-500">+{item.learningOutcomes.length - 2}</span>
                          )}
                          {item.tags.slice(0, 2).map((t) => (
                            <span key={t} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                              #{t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => setVersionModalItem(item)}
                          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          v{item.currentVersion}.0 ({item.versions.length})
                        </button>
                      </td>
                      {canManage && (
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={async () => {
                              const next = item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
                              await updateContentItemApi(item.id, { status: next })
                              notify(`Marked ${next.toLowerCase()}`)
                              await loadAll()
                            }}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
                              item.status === 'ACTIVE' ? 'bg-[#0B7A75]' : 'bg-slate-300'
                            }`}
                            title={item.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                                item.status === 'ACTIVE' ? 'translate-x-4.5' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openRemotePreview(item.fileUrl, item.fileName, item.mimeType, item.title)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-2 py-1 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                          >
                            <Eye className="h-3 w-3" /> Preview
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteContentItemApi(item.id)
                                  notify('Content moved to archive')
                                  await loadAll()
                                }}
                                className="rounded-lg border border-rose-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            )
          )}
          {!loading && items.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Pagination
                page={page}
                pageSize={pageSize}
                total={items.length}
                pageSizeOptions={[9, 18, 36]}
                onPageChange={setPage}
                onPageSizeChange={(n) => {
                  setPageSize(n)
                  setPage(1)
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Upload / Edit Content Modal */}
      {uploadOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <form
              noValidate
              onSubmit={handleSubmitContent}
              className="flex max-h-[70vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingItem ? 'Edit Learning Material' : 'Upload Learning Material'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    PDF, DOC, PPT, Images, Videos, Audio, E-Books allowed (.exe blocked)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 overflow-y-auto p-5 text-xs lg:grid-cols-12">
                {/* Left Column: 1. Systematic Academic & Syllabus Mapping */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-6">
                  <div className="text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                    1. Academic &amp; Syllabus Mapping
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {contentFieldCfg.academicSessionId?.visible !== false && (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-semibold text-slate-700">
                          {contentFieldCfg.academicSessionId?.label ?? 'Academic Session'}
                          {contentFieldCfg.academicSessionId?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          value={formSessionId}
                          placeholder="All Sessions"
                          options={[{ value: '', label: 'All Sessions' }, ...sessions.map((s) => ({ value: s.id, label: s.name }))]}
                          onChange={setFormSessionId}
                        />
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {contentFieldCfg.gradeId?.label ?? 'Course / Grade'}
                        {contentFieldCfg.gradeId?.required !== false ? ' *' : ''}
                      </label>
                      <SelectDropdown
                        size="sm"
                        value={formGradeId}
                        placeholder="Select Grade"
                        options={grades.map((g) => ({ value: g.id, label: `${g.name} (${g.code})` }))}
                        onChange={(v) => {
                          setFormGradeId(v)
                          setFormSubjectId('')
                          setFormChapterId('')
                          setFormTopicId('')
                          setFormSubtopicId('')
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {contentFieldCfg.subjectId?.label ?? 'Subject'}
                        {contentFieldCfg.subjectId?.required !== false ? ' *' : ''}
                      </label>
                      <SelectDropdown
                        size="sm"
                        searchable
                        value={formSubjectId}
                        placeholder="Select Subject"
                        options={formSubjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
                        onChange={(v) => {
                          setFormSubjectId(v)
                          setFormChapterId('')
                          setFormTopicId('')
                          setFormSubtopicId('')
                        }}
                      />
                    </div>
                    {contentFieldCfg.chapterId?.visible !== false && (
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          {contentFieldCfg.chapterId?.label ?? 'Chapter'}
                          {contentFieldCfg.chapterId?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          value={formChapterId}
                          placeholder="Select Chapter"
                          options={formChapters.map((c) => ({ value: c.id, label: c.title }))}
                          onChange={(v) => {
                            setFormChapterId(v)
                            setFormTopicId('')
                            setFormSubtopicId('')
                          }}
                        />
                      </div>
                    )}
                    {contentFieldCfg.topicId?.visible !== false && (
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          {contentFieldCfg.topicId?.label ?? 'Topic'}
                          {contentFieldCfg.topicId?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          disabled={!formChapterId}
                          value={formTopicId}
                          placeholder="Select Topic"
                          options={formTopics.map((t) => ({ value: t.id, label: t.title }))}
                          onChange={(v) => {
                            setFormTopicId(v)
                            setFormSubtopicId('')
                          }}
                        />
                      </div>
                    )}
                    {contentFieldCfg.subtopicId?.visible !== false && (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-semibold text-slate-700">
                          {contentFieldCfg.subtopicId?.label ?? 'Subtopic'}
                          {contentFieldCfg.subtopicId?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          disabled={!formTopicId}
                          value={formSubtopicId}
                          placeholder="Select Subtopic"
                          options={formSubtopics.map((s) => ({ value: s.id, label: s.title }))}
                          onChange={setFormSubtopicId}
                        />
                      </div>
                    )}
                  </div>

                  {contentFieldCfg.learningOutcomeIds?.visible !== false && formOutcomes.length > 0 && (
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {contentFieldCfg.learningOutcomeIds?.label ?? 'Applicable Learning Outcomes (LOs)'}
                        {contentFieldCfg.learningOutcomeIds?.required ? ' *' : ''}
                      </label>
                      <div className="max-h-24 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
                        {formOutcomes.map((lo) => {
                          const checked = formLoIds.includes(lo.id)
                          return (
                            <label key={lo.id} className="flex cursor-pointer items-start gap-2 rounded p-1 hover:bg-slate-50">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setFormLoIds((prev) => (checked ? prev.filter((x) => x !== lo.id) : [...prev, lo.id]))
                                }
                              />
                              <span>
                                <strong className="font-mono text-[#0B7A75]">{lo.code}</strong> — {lo.description}
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: 2. File & Content Details */}
                <div className="space-y-3 lg:col-span-6">
                  <div className="text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                    2. File &amp; Content Details
                  </div>
                  {!editingItem && (
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {contentFieldCfg.file?.label ?? 'Learning Material File'} * (max {contentFieldCfg.file?.maxSizeMb ?? 100} MB)
                      </label>
                      <label
                        onDragOver={(e) => {
                          e.preventDefault()
                          setDragActive(true)
                        }}
                        onDragLeave={() => setDragActive(false)}
                        onDrop={(e) => {
                          e.preventDefault()
                          setDragActive(false)
                          validateFileSelection(e.dataTransfer.files?.[0] ?? null)
                        }}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center transition ${
                          dragActive
                            ? 'border-[#0B7A75] bg-[#eef8f6]'
                            : 'border-slate-300 bg-slate-50/70 hover:border-[#0B7A75]/60'
                        }`}
                      >
                        <UploadCloud className="mb-1.5 h-6 w-6 text-[#0B7A75]" />
                        <span className="text-xs font-semibold text-slate-800">
                          {file ? file.name : 'Drag & drop a file here, or click to browse'}
                        </span>
                        <span className="mt-0.5 text-[11px] text-slate-500">
                          {file
                            ? `${formatBytes(file.size)} · Ready to preview or submit`
                            : 'PDF, DOC, PPT, Image, Video, Audio, E-Book (.exe blocked)'}
                        </span>
                        <input
                          type="file"
                          onChange={(e) => validateFileSelection(e.target.files?.[0] ?? null)}
                          className="hidden"
                        />
                      </label>
                      {fileError && <p className="mt-1 text-[11px] font-medium text-rose-600">{fileError}</p>}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      {contentFieldCfg.title?.label ?? 'Title'}
                      {contentFieldCfg.title?.required !== false ? ' *' : ''}
                    </label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Quadratic Equations Lecture & Notes"
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 outline-none focus:border-[#0B7A75]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {contentFieldCfg.contentTypeId?.visible !== false && (
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          {contentFieldCfg.contentTypeId?.label ?? 'Content Type'}
                          {contentFieldCfg.contentTypeId?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          value={formTypeId}
                          placeholder="Select Type"
                          options={types
                            .filter((t) => t.status === 'ACTIVE')
                            .map((t) => ({ value: t.id, label: t.name }))}
                          onChange={setFormTypeId}
                        />
                      </div>
                    )}
                    {contentFieldCfg.language?.visible !== false && (
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          {contentFieldCfg.language?.label ?? 'Language'}
                          {contentFieldCfg.language?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          value={language}
                          placeholder="Select Language"
                          options={
                            languages.length > 0
                              ? languages.map((l) => ({ value: l.code, label: l.name }))
                              : [
                                  { value: 'en', label: 'English' },
                                  { value: 'or', label: 'Odia' },
                                  { value: 'hi', label: 'Hindi' },
                                ]
                          }
                          onChange={setLanguage}
                        />
                      </div>
                    )}
                  </div>

                  {contentFieldCfg.tags?.visible !== false && (
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {contentFieldCfg.tags?.label ?? 'Tags'} (comma-separated)
                        {contentFieldCfg.tags?.required ? ' *' : ''}
                      </label>
                      <input
                        value={tagsText}
                        onChange={(e) => setTagsText(e.target.value)}
                        placeholder="e.g., algebra, revision"
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 outline-none focus:border-[#0B7A75]"
                      />
                    </div>
                  )}

                  {contentFieldCfg.description?.visible !== false && (
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {contentFieldCfg.description?.label ?? 'Description'}
                        {contentFieldCfg.description?.required ? ' *' : ''}
                      </label>
                      <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Brief overview of the learning material…"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#0B7A75]"
                    />
                  </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3">
                <div>
                  {!editingItem && file && (
                    <button
                      type="button"
                      onClick={handlePreSubmitPreview}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-3.5 py-2 text-xs font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                    >
                      <Eye className="h-3.5 w-3.5" /> Preview Before Submit
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setUploadOpen(false)}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                  >
                    {submitting ? 'Saving…' : editingItem ? 'Save Changes' : 'Submit Content'}
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Preview Modal */}
      {previewData &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="flex max-h-[70vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {previewData.isPreSubmit ? 'Pre-Submission Preview: ' : ''}
                    {previewData.title}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {previewData.fileName} {previewData.metaSummary ? `· ${previewData.metaSummary}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={previewData.url}
                    download={previewData.fileName}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Download
                  </a>
                  <button
                    type="button"
                    onClick={closePreview}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto bg-slate-100 p-4">
                {previewData.mimeType.startsWith('image/') || /\.(png|jpg|jpeg|webp|svg)$/i.test(previewData.fileName) ? (
                  <img src={previewData.url} alt={previewData.title} className="mx-auto max-h-[52vh] rounded-lg object-contain shadow" />
                ) : previewData.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(previewData.fileName) ? (
                  <video src={previewData.url} controls className="mx-auto max-h-[52vh] w-full rounded-lg bg-black shadow" />
                ) : previewData.mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(previewData.fileName) ? (
                  <div className="mx-auto max-w-md rounded-xl bg-white p-6 text-center shadow">
                    <Music className="mx-auto mb-3 h-10 w-10 text-[#0B7A75]" />
                    <audio src={previewData.url} controls className="w-full" />
                  </div>
                ) : previewData.mimeType === 'application/pdf' || previewData.fileName.toLowerCase().endsWith('.pdf') ? (
                  <iframe src={previewData.url} title={previewData.title} className="h-[52vh] w-full rounded-lg border bg-white" />
                ) : (
                  <div className="mx-auto max-w-md rounded-xl bg-white p-6 text-center shadow">
                    <FileText className="mx-auto mb-2 h-10 w-10 text-[#0B7A75]" />
                    <div className="text-sm font-bold text-slate-900">{previewData.fileName}</div>
                    <p className="mt-1 text-xs text-slate-500">
                      Browser inline preview is unavailable for this document format. You can download and open it locally.
                    </p>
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
              <div className="flex shrink-0 items-center justify-end border-t border-slate-200 bg-slate-50/70 px-5 py-2.5">
                <button
                  type="button"
                  onClick={closePreview}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Version History Modal */}
      {versionModalItem &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Version History — {versionModalItem.title}</h3>
                <p className="text-[11px] text-slate-500">Current: v{versionModalItem.currentVersion}.0</p>
              </div>
              <button type="button" onClick={() => setVersionModalItem(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto px-5">
              {versionModalItem.versions.map((v) => (
                <div key={v.id} className="flex items-center justify-between py-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#eef8f6] px-2 py-0.5 font-mono font-bold text-[#0B7A75]">{v.versionLabel}</span>
                      <span className="font-semibold text-slate-900">{v.fileName}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {v.changeNote || '—'} · {v.uploadedBy || 'system'} · {new Date(v.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openRemotePreview(v.fileUrl, v.fileName, v.mimeType, `${versionModalItem.title} (${v.versionLabel})`)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Preview
                  </button>
                </div>
              ))}
            </div>
            {canManage && (
              <form onSubmit={handleUploadVersion} className="space-y-3 border-t border-slate-200 bg-slate-50 p-5 text-xs">
                <div className="font-bold text-slate-800">Upload New Version (v{versionModalItem.currentVersion + 1}.0)</div>
                <input
                  type="file"
                  required
                  onChange={(e) => {
                    const picked = e.target.files?.[0] ?? null
                    if (picked && BLOCKED_EXECUTABLE_EXTS.some((ext) => picked.name.toLowerCase().endsWith(ext))) {
                      notify('Executable files are blocked')
                      setVersionFile(null)
                      return
                    }
                    setVersionFile(picked)
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2"
                />
                <input
                  value={versionNote}
                  onChange={(e) => setVersionNote(e.target.value)}
                  placeholder="What changed in this version?"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-[#0B7A75]"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setVersionModalItem(null)} className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-semibold text-slate-600">
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={!versionFile || uploadingVersion}
                    className="rounded-lg bg-[#0B7A75] px-4 py-2 font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                  >
                    {uploadingVersion ? 'Uploading…' : 'Upload Version'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body,
      )}

      <ModuleLogDrawer open={logsOpen} onClose={() => setLogsOpen(false)} />
    </div>
  )
}
