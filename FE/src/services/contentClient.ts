export interface ContentPackItem {
  id: string
  subject: string
  lessonCount: number
  languages: string[]
  sampleTitle: string
  learningOutcome: string
  durationMins: number
  formats: string[]
  hasIslInterpreter: boolean
  hasCaptions: boolean
  reviewStage: 'STORYBOARD' | 'SCRIPTING' | 'CONTENT_DRAFT' | 'FINAL_APPROVED'
  slaDays: number
  sortOrder: number
  mediaUrl?: string | null
  mediaMimeType?: string | null
}

export interface ContentCatalogStats {
  totalSubjects: number
  totalLessons: number
  approvedPacks: number
  inReviewPacks: number
}

export interface LessonProgressState {
  lastPositionSec: number
  progressPct: number
  completed: boolean
  scormVersion: 'NATIVE' | 'SCORM_1_2' | 'SCORM_2004'
  lessonLocation: string
  suspendData: string
  lessonStatus: 'not attempted' | 'incomplete' | 'completed' | 'passed' | 'failed'
  scoreRaw?: number | null
}

async function contentFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const isFormData = options?.body instanceof FormData
  const res = await fetch(`/api/content${path}`, {
    credentials: 'include',
    headers: isFormData ? options?.headers : { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? `Content API failed (${res.status})`)
  }
  return data as T
}

export async function fetchContentCatalogApi(params?: { stage?: string; q?: string }): Promise<{
  stats: ContentCatalogStats
  items: ContentPackItem[]
}> {
  const qs = new URLSearchParams()
  if (params?.stage && params.stage !== 'ALL') qs.set('stage', params.stage)
  if (params?.q) qs.set('q', params.q)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return contentFetch<{ ok: true; stats: ContentCatalogStats; items: ContentPackItem[] }>(`/catalog${suffix}`)
}

export async function createContentPackApi(payload: {
  subject: string
  lessonCount: number
  sampleTitle: string
  learningOutcome: string
  durationMins: number
  languages: string[]
  formats: string[]
  hasIslInterpreter: boolean
  hasCaptions: boolean
}): Promise<ContentPackItem> {
  const res = await contentFetch<{ ok: true; item: ContentPackItem }>('/packs', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.item
}

export async function reviewContentPackApi(
  id: string,
  payload: { decision: 'APPROVE' | 'REQUEST_CHANGES'; writtenApprovalRef?: string; feedbackNotes?: string },
): Promise<ContentPackItem> {
  const res = await contentFetch<{ ok: true; item: ContentPackItem }>(`/packs/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.item
}

export async function uploadContentAssetApi(id: string, file: File): Promise<ContentPackItem> {
  const fd = new FormData()
  fd.append('asset', file)
  const res = await contentFetch<{ ok: true; item: ContentPackItem }>(`/packs/${encodeURIComponent(id)}/upload`, {
    method: 'POST',
    body: fd,
  })
  return res.item
}

export async function fetchLessonProgressApi(packId: string): Promise<LessonProgressState> {
  const res = await contentFetch<{ ok: true; progress: LessonProgressState }>(`/progress/${encodeURIComponent(packId)}`)
  return res.progress
}

export async function saveLessonProgressApi(
  packId: string,
  state: LessonProgressState,
): Promise<LessonProgressState> {
  const res = await contentFetch<{ ok: true; progress: LessonProgressState }>(`/progress/${encodeURIComponent(packId)}`, {
    method: 'POST',
    body: JSON.stringify(state),
  })
  return res.progress
}
