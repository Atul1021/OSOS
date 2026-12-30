import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Edit3,
  History,
  Layers3,
  Plus,
  RefreshCw,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react'
import { usePermissionCheck } from '../../components/auth/PermissionGate'
import { ModuleLogDrawer } from '../../components/overlays/ModuleLogDrawer'
import { EmptyState } from '../../components/ui/EmptyState'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import {
  createChapterApi,
  createOutcomeApi,
  createSubtopicApi,
  createTopicApi,
  deleteChapterApi,
  deleteOutcomeApi,
  deleteSubtopicApi,
  deleteTopicApi,
  fetchOutcomesApi,
  fetchSyllabusMeta,
  fetchSyllabusTree,
  updateChapterApi,
  updateOutcomeApi,
  updateSubtopicApi,
  updateTopicApi,
  type SyllabusChapterItem,
  type SyllabusMetaGrade,
  type SyllabusMetaSubject,
  type SyllabusOutcomeItem,
} from '../../services/syllabusClient'
import { fetchRegistrationConfig, type RegistrationFieldConfig } from '../../services/authClient'
import { toFieldConfigMap, validateConfiguredSelect, validateConfiguredText } from '../../utils/formConfigRules'
import { useAppStore } from '../../store/useAppStore'

const BLOOM_LEVEL_OPTIONS = [
  { value: 'Remember', label: 'Remember — Recall facts & definitions' },
  { value: 'Understand', label: 'Understand — Explain ideas or concepts' },
  { value: 'Apply', label: 'Apply — Solve problems using rules/formulas' },
  { value: 'Analyze', label: 'Analyze — Compare & break down parts' },
  { value: 'Evaluate', label: 'Evaluate — Judge, verify & justify' },
  { value: 'Create', label: 'Create — Design or formulate something new' },
]

export function SyllabusHierarchyPage() {
  const notify = useAppStore((s) => s.notify)
  const { hasPermission } = usePermissionCheck()
  const canCreate = hasPermission('syllabus:create')
  const canEdit = hasPermission('syllabus:edit')
  const canDelete = hasPermission('syllabus:delete')

  const [tab, setTab] = useState<'hierarchy' | 'outcomes'>('hierarchy')
  const [grades, setGrades] = useState<SyllabusMetaGrade[]>([])
  const [subjects, setSubjects] = useState<SyllabusMetaSubject[]>([])
  const [gradeFilter, setGradeFilter] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [search, setSearch] = useState('')

  const [chapters, setChapters] = useState<SyllabusChapterItem[]>([])
  const [outcomes, setOutcomes] = useState<SyllabusOutcomeItem[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({})
  const [expandedLoSubjects, setExpandedLoSubjects] = useState<Record<string, boolean>>({})
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({})
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({})
  const [logsOpen, setLogsOpen] = useState(false)

  // Node modal (Chapter / Topic / Subtopic)
  const [nodeModal, setNodeModal] = useState<{
    open: boolean
    kind: 'chapter' | 'topic' | 'subtopic'
    mode: 'create' | 'edit'
    id?: string
    parentId?: string
    gradeId: string
    subjectId: string
    title: string
    description: string
    displayOrder: number
  } | null>(null)
  const [savingNode, setSavingNode] = useState(false)

  // Learning Outcome modal
  const [loModal, setLoModal] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    id?: string
    gradeId: string
    subjectId: string
    chapterId: string
    topicId: string
    subtopicId: string
    description: string
    bloomLevel: string
  } | null>(null)
  const [savingLo, setSavingLo] = useState(false)
  const [syllabusFieldCfg, setSyllabusFieldCfg] = useState<Record<string, RegistrationFieldConfig>>({})

  const filteredSubjects = useMemo(
    () => (gradeFilter ? subjects.filter((s) => s.gradeIds.includes(gradeFilter)) : subjects),
    [subjects, gradeFilter],
  )

  const loadMeta = useCallback(async () => {
    try {
      const res = await fetchSyllabusMeta()
      setGrades(res.grades)
      setSubjects(res.subjects)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load syllabus metadata')
    }
  }, [notify])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [treeRes, loRes] = await Promise.all([
        fetchSyllabusTree({ gradeId: gradeFilter || undefined, subjectId: subjectFilter || undefined, search: search.trim() || undefined }),
        fetchOutcomesApi({ gradeId: gradeFilter || undefined, subjectId: subjectFilter || undefined, search: search.trim() || undefined }),
      ])
      setChapters(treeRes.items)
      setOutcomes(loRes.items)
      if (treeRes.items.length > 0) {
        const autoExpandSubject = Boolean(search.trim() || subjectFilter)
        setExpandedSubjects((prev) => {
          const next = { ...prev }
          for (const ch of treeRes.items) {
            const key = `${ch.gradeId}::${ch.subjectId}`
            if (next[key] === undefined) next[key] = autoExpandSubject
            else if (autoExpandSubject) next[key] = true
          }
          return next
        })
        setExpandedChapters((prev) => {
          const next = { ...prev }
          for (const ch of treeRes.items) {
            if (next[ch.id] === undefined) next[ch.id] = true
          }
          return next
        })
      }
      if (loRes.items.length > 0) {
        const autoExpandLoSubject = Boolean(search.trim() || subjectFilter)
        setExpandedLoSubjects((prev) => {
          const next = { ...prev }
          for (const lo of loRes.items) {
            const key = `${lo.gradeId}::${lo.subjectId}`
            if (next[key] === undefined) next[key] = autoExpandLoSubject
            else if (autoExpandLoSubject) next[key] = true
          }
          return next
        })
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load syllabus data')
    } finally {
      setLoading(false)
    }
  }, [gradeFilter, subjectFilter, search, notify])

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    fetchRegistrationConfig('SYLLABUS')
      .then((res) => setSyllabusFieldCfg(toFieldConfigMap(res.fields)))
      .catch(() => {})
  }, [])

  const handleSaveNode = async (e: FormEvent) => {
    e.preventDefault()
    if (!nodeModal) return
    const nodeErr = [
      validateConfiguredSelect(nodeModal.gradeId, syllabusFieldCfg.nodeGradeId),
      validateConfiguredSelect(nodeModal.subjectId, syllabusFieldCfg.nodeSubjectId),
      validateConfiguredText(nodeModal.title, syllabusFieldCfg.nodeTitle),
      validateConfiguredText(nodeModal.description, syllabusFieldCfg.nodeDescription),
    ].find(Boolean)
    if (nodeErr) {
      notify(nodeErr)
      return
    }
    setSavingNode(true)
    try {
      if (nodeModal.kind === 'chapter') {
        if (nodeModal.mode === 'create') {
          const subjectChapterCount = chapters.filter(
            (c) => c.gradeId === nodeModal.gradeId && c.subjectId === nodeModal.subjectId,
          ).length
          await createChapterApi({
            gradeId: nodeModal.gradeId,
            subjectId: nodeModal.subjectId,
            title: nodeModal.title,
            description: nodeModal.description || undefined,
            displayOrder: subjectChapterCount + 1,
          })
          notify('Chapter created successfully')
        } else if (nodeModal.id) {
          await updateChapterApi(nodeModal.id, {
            title: nodeModal.title,
            description: nodeModal.description || null,
            displayOrder: nodeModal.displayOrder,
          })
          notify('Chapter updated')
        }
      } else if (nodeModal.kind === 'topic') {
        if (nodeModal.mode === 'create' && nodeModal.parentId) {
          await createTopicApi({
            chapterId: nodeModal.parentId,
            title: nodeModal.title,
            description: nodeModal.description || undefined,
            displayOrder: nodeModal.displayOrder,
          })
          notify('Topic created successfully')
        } else if (nodeModal.id) {
          await updateTopicApi(nodeModal.id, {
            title: nodeModal.title,
            description: nodeModal.description || null,
            displayOrder: nodeModal.displayOrder,
          })
          notify('Topic updated')
        }
      } else if (nodeModal.kind === 'subtopic') {
        if (nodeModal.mode === 'create' && nodeModal.parentId) {
          await createSubtopicApi({
            topicId: nodeModal.parentId,
            title: nodeModal.title,
            description: nodeModal.description || undefined,
            displayOrder: nodeModal.displayOrder,
          })
          notify('Subtopic created successfully')
        } else if (nodeModal.id) {
          await updateSubtopicApi(nodeModal.id, {
            title: nodeModal.title,
            description: nodeModal.description || null,
            displayOrder: nodeModal.displayOrder,
          })
          notify('Subtopic updated')
        }
      }
      setNodeModal(null)
      await loadData()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save item')
    } finally {
      setSavingNode(false)
    }
  }

  const handleSaveLo = async (e: FormEvent) => {
    e.preventDefault()
    if (!loModal) return
    const loErr = [
      validateConfiguredSelect(loModal.chapterId, syllabusFieldCfg.loChapterId),
      validateConfiguredSelect(loModal.topicId, syllabusFieldCfg.loTopicId),
      validateConfiguredSelect(loModal.subtopicId, syllabusFieldCfg.loSubtopicId),
      validateConfiguredSelect(loModal.bloomLevel, syllabusFieldCfg.loBloomLevel),
      validateConfiguredText(loModal.description, syllabusFieldCfg.loDescription),
    ].find(Boolean)
    if (loErr) {
      notify(loErr)
      return
    }
    setSavingLo(true)
    try {
      if (loModal.mode === 'create') {
        await createOutcomeApi({
          gradeId: loModal.gradeId,
          subjectId: loModal.subjectId,
          chapterId: loModal.chapterId || null,
          topicId: loModal.topicId || null,
          subtopicId: loModal.subtopicId || null,
          description: loModal.description,
          bloomLevel: loModal.bloomLevel || null,
        })
        notify('Learning Outcome created')
      } else if (loModal.id) {
        await updateOutcomeApi(loModal.id, {
          chapterId: loModal.chapterId || null,
          topicId: loModal.topicId || null,
          subtopicId: loModal.subtopicId || null,
          description: loModal.description,
          bloomLevel: loModal.bloomLevel || null,
        })
        notify('Learning Outcome updated')
      }
      setLoModal(null)
      await loadData()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save Learning Outcome')
    } finally {
      setSavingLo(false)
    }
  }

  const totalTopics = chapters.reduce((acc, ch) => acc + ch.topics.length, 0)
  const totalSubtopics = chapters.reduce(
    (acc, ch) => acc + ch.topics.reduce((tAcc, t) => tAcc + t.subtopics.length, 0),
    0,
  )

  const subjectGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string
        grade: SyllabusChapterItem['grade']
        subject: SyllabusChapterItem['subject']
        chapters: SyllabusChapterItem[]
        totalMaterials: number
      }
    >()
    for (const ch of chapters) {
      const key = `${ch.gradeId}::${ch.subjectId}`
      const existing = map.get(key)
      if (existing) {
        existing.chapters.push(ch)
        existing.totalMaterials += ch._count?.contentItems ?? 0
      } else {
        map.set(key, {
          key,
          grade: ch.grade,
          subject: ch.subject,
          chapters: [ch],
          totalMaterials: ch._count?.contentItems ?? 0,
        })
      }
    }
    return Array.from(map.values())
  }, [chapters])

  const loSubjectGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string
        grade: SyllabusOutcomeItem['grade']
        subject: SyllabusOutcomeItem['subject']
        outcomes: SyllabusOutcomeItem[]
      }
    >()
    for (const lo of outcomes) {
      const key = `${lo.gradeId}::${lo.subjectId}`
      const existing = map.get(key)
      if (existing) {
        existing.outcomes.push(lo)
      } else {
        map.set(key, {
          key,
          grade: lo.grade,
          subject: lo.subject,
          outcomes: [lo],
        })
      }
    }
    return Array.from(map.values())
  }, [outcomes])

  const loModalChapters = useMemo(() => {
    if (!loModal) return []
    return chapters.filter((c) => (!loModal.gradeId || c.gradeId === loModal.gradeId) && (!loModal.subjectId || c.subjectId === loModal.subjectId))
  }, [chapters, loModal])

  const loModalTopics = useMemo(() => {
    if (!loModal?.chapterId) return []
    return loModalChapters.find((c) => c.id === loModal.chapterId)?.topics ?? []
  }, [loModalChapters, loModal?.chapterId])

  const loModalSubtopics = useMemo(() => {
    if (!loModal?.topicId) return []
    return loModalTopics.find((t) => t.id === loModal.topicId)?.subtopics ?? []
  }, [loModalTopics, loModal?.topicId])

  return (
    <div className="space-y-3">
      {/* Main Card */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Row 1: Tabs + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('hierarchy')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'hierarchy' ? 'bg-[#0B7A75] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Layers3 className="h-3.5 w-3.5" />
              Hierarchy ({chapters.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('outcomes')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'outcomes' ? 'bg-[#0B7A75] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              Learning Outcomes ({outcomes.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-[11px] text-slate-500 md:inline">
              {subjectGroups.length} Subjects · {chapters.length} Ch · {totalTopics} Topics · {totalSubtopics} Subtopics
            </span>
            <button
              type="button"
              onClick={() => setLogsOpen(true)}
              title="Syllabus Activity Log"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <History className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            {tab === 'hierarchy' ? (
              canCreate && (
                <button
                  type="button"
                  onClick={() =>
                    setNodeModal({
                      open: true,
                      kind: 'chapter',
                      mode: 'create',
                      gradeId: gradeFilter || grades[1]?.id || grades[0]?.id || '',
                      subjectId: subjectFilter || filteredSubjects[0]?.id || '',
                      title: '',
                      description: '',
                      displayOrder: chapters.length + 1,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096460]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Chapter
                </button>
              )
            ) : (
              canCreate && (
                <button
                  type="button"
                  onClick={() =>
                    setLoModal({
                      open: true,
                      mode: 'create',
                      gradeId: gradeFilter || grades[1]?.id || grades[0]?.id || '',
                      subjectId: subjectFilter || filteredSubjects[0]?.id || '',
                      chapterId: '',
                      topicId: '',
                      subtopicId: '',
                      description: '',
                      bloomLevel: 'Understand',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096460]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Learning Outcome
                </button>
              )
            )}
          </div>
        </div>

        {/* Row 2: Search & Inline Dropdowns */}
        <div className="grid grid-cols-1 gap-2 border-b border-slate-100 bg-slate-50/50 px-4 py-2 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'hierarchy' ? 'Search chapters, topics, or subtopics…' : 'Search LO code, description, or Bloom level…'}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75]"
            />
          </div>
          <SelectDropdown
            size="sm"
            value={gradeFilter}
            placeholder="All Course / Grades"
            options={[{ value: '', label: 'All Course / Grades' }, ...grades.map((g) => ({ value: g.id, label: `${g.name} (${g.code})` }))]}
            onChange={(v) => {
              setGradeFilter(v)
              setSubjectFilter('')
            }}
          />
          <div className="flex items-center gap-1.5">
            <div className="flex-1">
              <SelectDropdown
                size="sm"
                searchable
                value={subjectFilter}
                placeholder="All Subjects"
                options={[
                  { value: '', label: 'All Subjects' },
                  ...filteredSubjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
                ]}
                onChange={(v) => setSubjectFilter(v)}
              />
            </div>
            {(search || gradeFilter || subjectFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setGradeFilter('')
                  setSubjectFilter('')
                }}
                title="Clear filters"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-4">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading syllabus structure…</div>
          ) : tab === 'hierarchy' ? (
            chapters.length === 0 ? (
              <EmptyState
                title="No Syllabus Chapters Yet"
                description="Use + Add Chapter above to build the Course / Grade → Subject → Chapter → Topic → Subtopic tree."
              />
            ) : (
              <div className="space-y-3">
                {subjectGroups.map((group) => {
                  const subOpen = Boolean(expandedSubjects[group.key])
                  return (
                    <div key={group.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setExpandedSubjects((p) => ({ ...p, [group.key]: !subOpen }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setExpandedSubjects((p) => ({ ...p, [group.key]: !subOpen }))
                          }
                        }}
                        className="flex cursor-pointer flex-wrap items-center justify-between gap-2 bg-slate-50/90 px-4 py-3 transition hover:bg-slate-100/80"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="rounded p-1 text-slate-500">
                            {subOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </span>
                          <span className="rounded bg-[#eef8f6] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B7A75]">
                            {group.subject.code}
                          </span>
                          <span className="text-sm font-bold text-slate-900">{group.subject.name}</span>
                          <span className="rounded-full bg-slate-200/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                            {group.grade.name}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            {group.chapters.length} {group.chapters.length === 1 ? 'Chapter' : 'Chapters'}
                          </span>
                          <span className="rounded-full bg-[#eef8f6] px-2 py-0.5 text-[10px] font-semibold text-[#0B7A75]">
                            {group.totalMaterials} Materials
                          </span>
                        </div>

                        {canCreate && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setNodeModal({
                                open: true,
                                kind: 'chapter',
                                mode: 'create',
                                gradeId: group.grade.id,
                                subjectId: group.subject.id,
                                title: '',
                                description: '',
                                displayOrder: group.chapters.length + 1,
                              })
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-2.5 py-1 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                          >
                            <Plus className="h-3 w-3" /> Add Chapter
                          </button>
                        )}
                      </div>

                      {subOpen && (
                        <div className="space-y-2.5 border-t border-slate-200 bg-slate-50/40 p-3">
                          {group.chapters.map((ch) => {
                            const isOpen = Boolean(expandedChapters[ch.id])
                            return (
                              <div key={ch.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-4 py-3">
                                  <div className="flex items-center gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() => setExpandedChapters((p) => ({ ...p, [ch.id]: !isOpen }))}
                                      className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
                                    >
                                      {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                    </button>
                                    <span className="rounded bg-[#eef8f6] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B7A75]">
                                      Ch {ch.displayOrder}
                                    </span>
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-sm font-bold text-slate-900">{ch.title}</span>
                                        <span className="rounded-full bg-[#eef8f6] px-2 py-0.5 text-[10px] font-semibold text-[#0B7A75]">
                                          {ch._count?.contentItems ?? 0} Materials
                                        </span>
                                      </div>
                                      {ch.description && <p className="mt-0.5 text-[11px] text-slate-500">{ch.description}</p>}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    {canCreate && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setNodeModal({
                                            open: true,
                                            kind: 'topic',
                                            mode: 'create',
                                            parentId: ch.id,
                                            gradeId: ch.gradeId,
                                            subjectId: ch.subjectId,
                                            title: '',
                                            description: '',
                                            displayOrder: ch.topics.length + 1,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-2.5 py-1 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                                      >
                                        <Plus className="h-3 w-3" /> Add Topic
                                      </button>
                                    )}
                                    {canEdit && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setNodeModal({
                                            open: true,
                                            kind: 'chapter',
                                            mode: 'edit',
                                            id: ch.id,
                                            gradeId: ch.gradeId,
                                            subjectId: ch.subjectId,
                                            title: ch.title,
                                            description: ch.description ?? '',
                                            displayOrder: ch.displayOrder,
                                          })
                                        }
                                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                                        title="Edit Chapter"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    {canDelete && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await deleteChapterApi(ch.id)
                                          notify('Chapter deleted')
                                          await loadData()
                                        }}
                                        className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                                        title="Delete Chapter"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {isOpen && (
                                  <div className="divide-y divide-slate-100 border-t border-slate-200 bg-white">
                                    {ch.topics.length === 0 ? (
                                      <div className="px-10 py-3 text-xs text-slate-400">
                                        {canCreate ? 'No topics yet. Click + Add Topic above.' : 'No topics added yet.'}
                                      </div>
                                    ) : (
                                      ch.topics.map((topic) => {
                                        const tOpen = expandedTopics[topic.id] ?? true
                                        return (
                                          <div key={topic.id} className="px-6 py-2.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                              <div className="flex items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={() => setExpandedTopics((p) => ({ ...p, [topic.id]: !tOpen }))}
                                                  className="rounded p-0.5 text-slate-400 hover:bg-slate-100"
                                                >
                                                  {tOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                                                </button>
                                                <BookOpen className="h-3.5 w-3.5 text-[#0B7A75]" />
                                                <span className="text-xs font-semibold text-slate-800">
                                                  {topic.displayOrder}. {topic.title}
                                                </span>
                                                <span className="font-mono text-[10px] text-slate-400">{topic.code}</span>
                                              </div>
                                              <div className="flex items-center gap-1.5">
                                                {canCreate && (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setNodeModal({
                                                        open: true,
                                                        kind: 'subtopic',
                                                        mode: 'create',
                                                        parentId: topic.id,
                                                        gradeId: ch.gradeId,
                                                        subjectId: ch.subjectId,
                                                        title: '',
                                                        description: '',
                                                        displayOrder: topic.subtopics.length + 1,
                                                      })
                                                    }
                                                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                                  >
                                                    <Plus className="h-3 w-3" /> Subtopic
                                                  </button>
                                                )}
                                                {canEdit && (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setNodeModal({
                                                        open: true,
                                                        kind: 'topic',
                                                        mode: 'edit',
                                                        id: topic.id,
                                                        gradeId: ch.gradeId,
                                                        subjectId: ch.subjectId,
                                                        title: topic.title,
                                                        description: topic.description ?? '',
                                                        displayOrder: topic.displayOrder,
                                                      })
                                                    }
                                                    className="rounded p-1 text-slate-500 hover:bg-slate-100"
                                                  >
                                                    <Edit3 className="h-3.5 w-3.5" />
                                                  </button>
                                                )}
                                                {canDelete && (
                                                  <button
                                                    type="button"
                                                    onClick={async () => {
                                                      await deleteTopicApi(topic.id)
                                                      notify('Topic deleted')
                                                      await loadData()
                                                    }}
                                                    className="rounded p-1 text-rose-500 hover:bg-rose-50"
                                                  >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                  </button>
                                                )}
                                              </div>
                                            </div>

                                            {tOpen && topic.subtopics.length > 0 && (
                                              <div className="mt-2 ml-8 space-y-1.5 border-l-2 border-slate-200 pl-3">
                                                {topic.subtopics.map((sub) => (
                                                  <div key={sub.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                                                    <div>
                                                      <span className="font-medium text-slate-700">
                                                        {topic.displayOrder}.{sub.displayOrder} {sub.title}
                                                      </span>
                                                      <span className="ml-2 font-mono text-[10px] text-slate-400">{sub.code}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1">
                                                      {canEdit && (
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            setNodeModal({
                                                              open: true,
                                                              kind: 'subtopic',
                                                              mode: 'edit',
                                                              id: sub.id,
                                                              gradeId: ch.gradeId,
                                                              subjectId: ch.subjectId,
                                                              title: sub.title,
                                                              description: sub.description ?? '',
                                                              displayOrder: sub.displayOrder,
                                                            })
                                                          }
                                                          className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
                                                        >
                                                          <Edit3 className="h-3 w-3" />
                                                        </button>
                                                      )}
                                                      {canDelete && (
                                                        <button
                                                          type="button"
                                                          onClick={async () => {
                                                            await deleteSubtopicApi(sub.id)
                                                            notify('Subtopic deleted')
                                                            await loadData()
                                                          }}
                                                          className="rounded p-1 text-rose-500 hover:bg-rose-50"
                                                        >
                                                          <Trash2 className="h-3 w-3" />
                                                        </button>
                                                      )}
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        )
                                      })
                                    )}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          ) : outcomes.length === 0 ? (
            <EmptyState
              title="No Learning Outcomes Yet"
              description={
                canCreate
                  ? 'Click + Add Learning Outcome above to define what students should learn from each subject, chapter, or topic.'
                  : 'No learning outcomes have been added for your subjects yet.'
              }
            />
          ) : (
            <div className="space-y-3">
              {loSubjectGroups.map((group) => {
                const subOpen = Boolean(expandedLoSubjects[group.key])
                return (
                  <div key={group.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setExpandedLoSubjects((p) => ({ ...p, [group.key]: !subOpen }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setExpandedLoSubjects((p) => ({ ...p, [group.key]: !subOpen }))
                        }
                      }}
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-2 bg-slate-50/90 px-4 py-3 transition hover:bg-slate-100/80"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded p-1 text-slate-500">
                          {subOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </span>
                        <span className="rounded bg-[#eef8f6] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B7A75]">
                          {group.subject.code}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{group.subject.name}</span>
                        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                          {group.grade.name}
                        </span>
                        <span className="rounded-full bg-[#eef8f6] px-2 py-0.5 text-[10px] font-semibold text-[#0B7A75]">
                          {group.outcomes.length} {group.outcomes.length === 1 ? 'Learning Outcome' : 'Learning Outcomes'}
                        </span>
                      </div>

                      {canCreate && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setLoModal({
                              open: true,
                              mode: 'create',
                              gradeId: group.grade.id,
                              subjectId: group.subject.id,
                              chapterId: '',
                              topicId: '',
                              subtopicId: '',
                              description: '',
                              bloomLevel: 'Understand',
                            })
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-2.5 py-1 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                        >
                          <Plus className="h-3 w-3" /> Add LO
                        </button>
                      )}
                    </div>

                    {subOpen && (
                      <div className="overflow-x-auto border-t border-slate-200 bg-white">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                              <th className="px-4 py-2.5">LO Code</th>
                              <th className="px-4 py-2.5">Hierarchy Mapping</th>
                              <th className="px-4 py-2.5">Learning Outcome Description</th>
                              <th className="px-4 py-2.5">Bloom Level</th>
                              {(canEdit || canDelete) && <th className="px-4 py-2.5 text-right">Actions</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {group.outcomes.map((lo) => (
                              <tr key={lo.id} className="hover:bg-slate-50/70">
                                <td className="whitespace-nowrap px-4 py-2.5">
                                  <span className="inline-block whitespace-nowrap rounded bg-[#eef8f6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0B7A75]">
                                    {lo.code}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-slate-600">
                                  {[lo.chapter?.title, lo.topic?.title, lo.subtopic?.title].filter(Boolean).join(' › ') || 'Subject-wide'}
                                </td>
                                <td className="max-w-md px-4 py-2.5 text-slate-800">{lo.description}</td>
                                <td className="px-4 py-2.5">
                                  {lo.bloomLevel ? (
                                    <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">
                                      {lo.bloomLevel}
                                    </span>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                {(canEdit || canDelete) && (
                                  <td className="px-4 py-2.5 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      {canEdit && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setLoModal({
                                              open: true,
                                              mode: 'edit',
                                              id: lo.id,
                                              gradeId: lo.gradeId,
                                              subjectId: lo.subjectId,
                                              chapterId: lo.chapterId ?? '',
                                              topicId: lo.topicId ?? '',
                                              subtopicId: lo.subtopicId ?? '',
                                              description: lo.description,
                                              bloomLevel: lo.bloomLevel ?? 'Understand',
                                            })
                                          }
                                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                          Edit
                                        </button>
                                      )}
                                      {canDelete && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await deleteOutcomeApi(lo.id)
                                            notify('Learning Outcome deleted')
                                            await loadData()
                                          }}
                                          className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Chapter/Topic/Subtopic Modal */}
      {nodeModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2.5 sm:p-4 backdrop-blur-xs">
            <form noValidate onSubmit={handleSaveNode} className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900 capitalize">
                  {nodeModal.mode === 'create' ? 'Add' : 'Edit'} {nodeModal.kind}
                </h3>
                <button type="button" onClick={() => setNodeModal(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
                {nodeModal.kind === 'chapter' && nodeModal.mode === 'create' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {syllabusFieldCfg.nodeGradeId?.label ?? 'Course / Grade'}
                        {syllabusFieldCfg.nodeGradeId?.required !== false ? ' *' : ''}
                      </label>
                      <SelectDropdown
                        size="sm"
                        value={nodeModal.gradeId}
                        placeholder="Select Grade"
                        options={grades.map((g) => ({ value: g.id, label: `${g.name} (${g.code})` }))}
                        onChange={(v) => setNodeModal({ ...nodeModal, gradeId: v, subjectId: '' })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {syllabusFieldCfg.nodeSubjectId?.label ?? 'Subject'}
                        {syllabusFieldCfg.nodeSubjectId?.required !== false ? ' *' : ''}
                      </label>
                      <SelectDropdown
                        size="sm"
                        searchable
                        value={nodeModal.subjectId}
                        placeholder="Select Subject"
                        options={subjects
                          .filter((s) => !nodeModal.gradeId || s.gradeIds.includes(nodeModal.gradeId))
                          .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
                        onChange={(v) => setNodeModal({ ...nodeModal, subjectId: v })}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    {syllabusFieldCfg.nodeTitle?.label ?? 'Title'}
                    {syllabusFieldCfg.nodeTitle?.required !== false ? ' *' : ''}
                  </label>
                  <input
                    value={nodeModal.title}
                    onChange={(e) => setNodeModal({ ...nodeModal, title: e.target.value })}
                    placeholder={`Enter ${nodeModal.kind} title`}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 outline-none focus:border-[#0B7A75]"
                  />
                </div>

                {syllabusFieldCfg.nodeDescription?.visible !== false && (
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      {syllabusFieldCfg.nodeDescription?.label ?? 'Description'}
                      {syllabusFieldCfg.nodeDescription?.required ? ' *' : ''}
                    </label>
                    <textarea
                      rows={2}
                      value={nodeModal.description}
                      onChange={(e) => setNodeModal({ ...nodeModal, description: e.target.value })}
                      placeholder="Optional short summary"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#0B7A75]"
                    />
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button type="button" onClick={() => setNodeModal(null)} className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNode}
                  className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                >
                  {savingNode ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Add/Edit Learning Outcome Modal */}
      {loModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2.5 sm:p-4 backdrop-blur-xs">
            <form noValidate onSubmit={handleSaveLo} className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex shrink-0 items-start justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {loModal.mode === 'create' ? 'Add Learning Outcome' : 'Edit Learning Outcome'}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Define what a student will be able to do after studying this chapter or topic.
                  </p>
                </div>
                <button type="button" onClick={() => setLoModal(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
                {/* Step 1: Syllabus Mapping */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold tracking-wide text-[#0B7A75] uppercase">
                      1. Where Does This Apply?
                    </span>
                    <span className="text-[10px] text-slate-500">Chapter / Topic / Subtopic are optional</span>
                  </div>

                  {loModal.mode === 'create' ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Course / Grade *</label>
                        <SelectDropdown
                          size="sm"
                          value={loModal.gradeId}
                          placeholder="Select Grade"
                          options={grades.map((g) => ({ value: g.id, label: `${g.name} (${g.code})` }))}
                          onChange={(v) => setLoModal({ ...loModal, gradeId: v, subjectId: '', chapterId: '', topicId: '', subtopicId: '' })}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Subject *</label>
                        <SelectDropdown
                          size="sm"
                          searchable
                          value={loModal.subjectId}
                          placeholder="Select Subject"
                          options={subjects
                            .filter((s) => !loModal.gradeId || s.gradeIds.includes(loModal.gradeId))
                            .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
                          onChange={(v) => setLoModal({ ...loModal, subjectId: v, chapterId: '', topicId: '', subtopicId: '' })}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-full bg-white px-2.5 py-1 font-semibold text-slate-700 ring-1 ring-slate-200">
                        {grades.find((g) => g.id === loModal.gradeId)?.name ?? 'Grade'}
                      </span>
                      <span className="rounded-full bg-[#eef8f6] px-2.5 py-1 font-semibold text-[#0B7A75] ring-1 ring-[#b9ddd6]">
                        {subjects.find((s) => s.id === loModal.subjectId)?.name ?? 'Subject'}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {syllabusFieldCfg.loChapterId?.visible !== false && (
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          {syllabusFieldCfg.loChapterId?.label ?? 'Chapter'}
                          {syllabusFieldCfg.loChapterId?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          value={loModal.chapterId}
                          placeholder="Whole Subject"
                          options={loModalChapters.map((c) => ({ value: c.id, label: c.title }))}
                          onChange={(v) => setLoModal({ ...loModal, chapterId: v, topicId: '', subtopicId: '' })}
                        />
                      </div>
                    )}
                    {syllabusFieldCfg.loTopicId?.visible !== false && (
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          {syllabusFieldCfg.loTopicId?.label ?? 'Topic'}
                          {syllabusFieldCfg.loTopicId?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          disabled={!loModal.chapterId}
                          value={loModal.topicId}
                          placeholder="Whole Chapter"
                          options={loModalTopics.map((t) => ({ value: t.id, label: t.title }))}
                          onChange={(v) => setLoModal({ ...loModal, topicId: v, subtopicId: '' })}
                        />
                      </div>
                    )}
                    {syllabusFieldCfg.loSubtopicId?.visible !== false && (
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          {syllabusFieldCfg.loSubtopicId?.label ?? 'Subtopic'}
                          {syllabusFieldCfg.loSubtopicId?.required ? ' *' : ''}
                        </label>
                        <SelectDropdown
                          size="sm"
                          disabled={!loModal.topicId}
                          value={loModal.subtopicId}
                          placeholder="Whole Topic"
                          options={loModalSubtopics.map((s) => ({ value: s.id, label: s.title }))}
                          onChange={(v) => setLoModal({ ...loModal, subtopicId: v })}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Step 2: Learning Goal & Skill Level */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                  <span className="block text-[11px] font-bold tracking-wide text-[#0B7A75] uppercase">
                    2. Learning Goal &amp; Skill Level
                  </span>

                  {syllabusFieldCfg.loBloomLevel?.visible !== false && (
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        {syllabusFieldCfg.loBloomLevel?.label ?? "Skill Level (Bloom's Taxonomy)"}
                        {syllabusFieldCfg.loBloomLevel?.required ? ' *' : ''}
                      </label>
                      <SelectDropdown
                        size="sm"
                        value={loModal.bloomLevel}
                        placeholder="Select how deeply the student should know this"
                        options={BLOOM_LEVEL_OPTIONS}
                        onChange={(v) => setLoModal({ ...loModal, bloomLevel: v })}
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      {syllabusFieldCfg.loDescription?.label ?? 'What will the student be able to do?'}
                      {syllabusFieldCfg.loDescription?.required !== false ? ' *' : ''}
                    </label>
                    <textarea
                      rows={3}
                      value={loModal.description}
                      onChange={(e) => setLoModal({ ...loModal, description: e.target.value })}
                      placeholder="e.g., Solve quadratic equations in one variable using factorization and verify roots."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#0B7A75]"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Tip: Start with an action verb such as <span className="font-semibold text-slate-700">Explain</span>,{' '}
                      <span className="font-semibold text-slate-700">Solve</span>,{' '}
                      <span className="font-semibold text-slate-700">Identify</span>, or{' '}
                      <span className="font-semibold text-slate-700">Compare</span>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button type="button" onClick={() => setLoModal(null)} className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLo}
                  className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                >
                  {savingLo ? 'Saving…' : 'Save Learning Outcome'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      <ModuleLogDrawer open={logsOpen} onClose={() => setLogsOpen(false)} />
    </div>
  )
}
