import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, FileCheck2, Play, Plus, RefreshCw, RotateCcw, Search, UploadCloud } from 'lucide-react'
import { PermissionGate } from '../../components/auth/PermissionGate'
import { ScormResumePlayer } from '../../components/lms/ScormResumePlayer'
import { UiCard } from '../../components/ui/primitives'
import { DEMO_CONTENT_PACKS } from '../../data/siosDemoFallback'
import { t } from '../../i18n/translations'
import {
  createContentPackApi,
  fetchContentCatalogApi,
  reviewContentPackApi,
  uploadContentAssetApi,
  type ContentCatalogStats,
  type ContentPackItem,
} from '../../services/contentClient'
import { useAppStore } from '../../store/useAppStore'

export function ContentRepositoryPage() {
  const authUser = useAppStore((s) => s.authUser)
  const language = useAppStore((s) => s.language)
  const notify = useAppStore((s) => s.notify)

  const [tab, setTab] = useState<'catalog' | 'review' | 'create'>('catalog')
  const [items, setItems] = useState<ContentPackItem[]>([])
  const [stats, setStats] = useState<ContentCatalogStats>({ totalSubjects: 0, totalLessons: 0, approvedPacks: 0, inReviewPacks: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [stageFilter, setStageFilter] = useState('ALL')

  const [activePlayerPack, setActivePlayerPack] = useState<ContentPackItem | null>(null)
  const [approvalRefs, setApprovalRefs] = useState<Record<string, string>>({})

  // Create form state
  const [subject, setSubject] = useState('Math')
  const [sampleTitle, setSampleTitle] = useState('')
  const [learningOutcome, setLearningOutcome] = useState('')
  const [durationMins, setDurationMins] = useState(15)
  const [lessonCount, setLessonCount] = useState(1)
  const [creating, setCreating] = useState(false)

  const loadCatalog = useCallback(async () => {
    if (!authUser) {
      const q = query.trim().toLowerCase()
      setItems(
        DEMO_CONTENT_PACKS.items.filter((item) => {
          const matchesStage = stageFilter === 'ALL' || item.reviewStage === stageFilter
          const matchesQuery =
            !q ||
            item.subject.toLowerCase().includes(q) ||
            item.sampleTitle.toLowerCase().includes(q)
          return matchesStage && matchesQuery
        }),
      )
      setStats(DEMO_CONTENT_PACKS.stats)
      setLoading(false)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetchContentCatalogApi({ stage: stageFilter, q: query.trim() || undefined })
      setItems(res.items)
      setStats(res.stats)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load e-content catalog.')
    } finally {
      setLoading(false)
    }
  }, [authUser, stageFilter, query])

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  const handleCreatePack = async (e: FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      const created = await createContentPackApi({
        subject: subject.trim(),
        lessonCount,
        sampleTitle: sampleTitle.trim(),
        learningOutcome: learningOutcome.trim(),
        durationMins,
        languages: ['or', 'en'],
        formats: ['MP4 HD', 'ePUB', 'SCORM 1.2'],
        hasIslInterpreter: true,
        hasCaptions: true,
      })
      setSampleTitle('')
      setLearningOutcome('')
      notify(`Created e-content pack "${created.sampleTitle}" in STORYBOARD stage`)
      setTab('review')
      await loadCatalog()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create e-content pack')
    } finally {
      setCreating(false)
    }
  }

  const handleReview = async (pack: ContentPackItem, decision: 'APPROVE' | 'REQUEST_CHANGES') => {
    try {
      const updated = await reviewContentPackApi(pack.id, {
        decision,
        writtenApprovalRef: approvalRefs[pack.id]?.trim() || undefined,
      })
      notify(`${updated.subject}: moved to ${updated.reviewStage}`)
      await loadCatalog()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Review action failed')
    }
  }

  const handleUploadAsset = async (packId: string, file?: File | null) => {
    if (!file) return
    try {
      await uploadContentAssetApi(packId, file)
      notify(`Uploaded ${file.name} to content repository`)
      await loadCatalog()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Asset upload failed')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-600">{t(language, 'sios014.subtitle')}</p>
        <button
          type="button"
          onClick={() => void loadCatalog()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Subjects / Packs', value: stats.totalSubjects },
          { label: 'Total Grade 10 Lessons', value: stats.totalLessons },
          { label: 'Final Approved (Live)', value: stats.approvedPacks },
          { label: 'In 4-Stage Review', value: stats.inReviewPacks },
        ].map((k) => (
          <UiCard key={k.label}>
            <div className="text-[11px] font-semibold uppercase text-slate-500">{k.label}</div>
            <div className="mt-1 text-2xl font-bold text-[#00575a]">{k.value}</div>
          </UiCard>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            tab === 'catalog' ? 'bg-[#006d71] text-white' : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          <Play className="h-4 w-4" />
          {t(language, 'sios014.catalogTab')} ({items.length})
        </button>
        <PermissionGate permission="content:approve">
          <button
            type="button"
            onClick={() => setTab('review')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === 'review' ? 'bg-[#006d71] text-white' : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            <FileCheck2 className="h-4 w-4" />
            {t(language, 'sios014.reviewTab')}
          </button>
        </PermissionGate>
        <PermissionGate permission="content:create">
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === 'create' ? 'bg-[#006d71] text-white' : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            <Plus className="h-4 w-4" />
            {t(language, 'sios014.createTab')}
          </button>
        </PermissionGate>
      </div>

      {tab === 'create' ? (
        <UiCard>
          <h3 className="mb-3 text-base font-bold text-slate-900">{t(language, 'sios014.createTab')}</h3>
          <form onSubmit={handleCreatePack} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Subject *
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Chunk Duration (5 / 10 / 15 / 20 mins) *
              <select
                value={durationMins}
                onChange={(e) => setDurationMins(Number(e.target.value))}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {[5, 10, 15, 20].map((m) => (
                  <option key={m} value={m}>{m} minutes</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Lesson / Module Title *
              <input
                required
                value={sampleTitle}
                onChange={(e) => setSampleTitle(e.target.value)}
                placeholder="e.g. Quadratic Equations (2D Animation + SCORM)"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Lesson Count
              <input
                type="number"
                min={1}
                max={50}
                value={lessonCount}
                onChange={(e) => setLessonCount(Number(e.target.value))}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700 md:col-span-2">
              Learning Outcome (LO Tag) *
              <input
                required
                value={learningOutcome}
                onChange={(e) => setLearningOutcome(e.target.value)}
                placeholder="e.g. LO-MA-10.5: Solve quadratic equations using factorisation"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={creating}
                className="min-h-[44px] w-full rounded-lg bg-[#006d71] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto"
              >
                {creating ? 'Creating...' : 'Create in Storyboard Stage'}
              </button>
            </div>
          </form>
        </UiCard>
      ) : (
        <UiCard>
          <div className="mb-4 flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search subject, lesson title, or LO tag..."
                className="min-h-[44px] w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">All 4 Stages</option>
              <option value="STORYBOARD">1. Storyboard</option>
              <option value="SCRIPTING">2. Scripting</option>
              <option value="CONTENT_DRAFT">3. Content Draft</option>
              <option value="FINAL_APPROVED">4. Final Approved</option>
            </select>
          </div>

          {loading ? (
            <div className="py-8 text-center text-sm text-slate-500">Loading Grade 10 e-content catalog...</div>
          ) : (
            <div className="space-y-3">
              {items.map((pack) => (
                <div key={pack.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {pack.subject} · {pack.sampleTitle}
                      </div>
                      <div className="text-xs text-slate-500">
                        {pack.learningOutcome} · {pack.lessonCount} lessons · {pack.durationMins}m chunk · Languages: {pack.languages.join(', ').toUpperCase()}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        pack.reviewStage === 'FINAL_APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {pack.reviewStage}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {pack.formats.map((f) => (
                      <span key={f} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {f}
                      </span>
                    ))}
                    {pack.hasIslInterpreter && (
                      <span className="rounded bg-[#eef7f6] px-2 py-0.5 text-[11px] font-semibold text-[#00575a]">ISL Interpreter</span>
                    )}
                    {pack.hasCaptions && (
                      <span className="rounded bg-[#eef7f6] px-2 py-0.5 text-[11px] font-semibold text-[#00575a]">Captions</span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActivePlayerPack(pack)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#006d71] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {t(language, 'sios014.launchPlayer')}
                    </button>

                    <PermissionGate permission="content:create">
                      <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        <UploadCloud className="h-3.5 w-3.5" />
                        Upload Asset / SCORM .zip
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => void handleUploadAsset(pack.id, e.target.files?.[0])}
                        />
                      </label>
                    </PermissionGate>

                    {tab === 'review' && pack.reviewStage !== 'FINAL_APPROVED' && (
                      <PermissionGate permission="content:approve">
                        <div className="flex flex-wrap items-center gap-2">
                          {pack.reviewStage === 'CONTENT_DRAFT' && (
                            <input
                              value={approvalRefs[pack.id] ?? ''}
                              onChange={(e) => setApprovalRefs((prev) => ({ ...prev, [pack.id]: e.target.value }))}
                              placeholder="BSE Approval Ref (e.g. BSE-CERT-2026-09)"
                              className="min-h-[38px] rounded-lg border border-slate-300 px-3 py-1 text-xs"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => void handleReview(pack, 'APPROVE')}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t(language, 'sios014.approveStage')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReview(pack, 'REQUEST_CHANGES')}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {t(language, 'sios014.requestChanges')}
                          </button>
                        </div>
                      </PermissionGate>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </UiCard>
      )}

      {activePlayerPack && (
        <ScormResumePlayer pack={activePlayerPack} onClose={() => setActivePlayerPack(null)} />
      )}
    </div>
  )
}
