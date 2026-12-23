import { apiDelete, apiGet, apiPatch, apiPost, apiPostFormData } from './apiClient'

export interface SyllabusMetaSession {
  id: string
  code: string
  name: string
  isCurrent: boolean
}

export interface SyllabusMetaGrade {
  id: string
  code: string
  name: string
  displayOrder: number
}

export interface SyllabusMetaSubject {
  id: string
  code: string
  name: string
  categoryName: string | null
  subjectTypeCode: string | null
  subjectTypeName: string | null
  gradeIds: string[]
}

export interface SyllabusMetaLanguage {
  id: string
  code: string
  name: string
}

export interface SyllabusSubtopicItem {
  id: string
  topicId: string
  code: string
  title: string
  description: string | null
  displayOrder: number
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
}

export interface SyllabusTopicItem {
  id: string
  chapterId: string
  code: string
  title: string
  description: string | null
  displayOrder: number
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
  subtopics: SyllabusSubtopicItem[]
  _count?: { contentItems: number; learningOutcomes: number }
}

export interface SyllabusChapterItem {
  id: string
  gradeId: string
  subjectId: string
  code: string
  title: string
  description: string | null
  displayOrder: number
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
  grade: { id: string; code: string; name: string }
  subject: { id: string; code: string; name: string }
  topics: SyllabusTopicItem[]
  _count?: { contentItems: number; learningOutcomes: number }
}

export interface SyllabusOutcomeItem {
  id: string
  gradeId: string
  subjectId: string
  chapterId: string | null
  topicId: string | null
  subtopicId: string | null
  code: string
  description: string
  bloomLevel: string | null
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
  grade: { id: string; code: string; name: string }
  subject: { id: string; code: string; name: string }
  chapter: { id: string; code: string; title: string } | null
  topic: { id: string; code: string; title: string } | null
  subtopic: { id: string; code: string; title: string } | null
  _count?: { contentLinks: number }
}

export interface ContentCategoryItem {
  id: string
  code: string
  name: string
  description: string | null
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
  deletedAt: string | null
  _count?: { contentItems: number }
}

export interface ContentTypeItem {
  id: string
  code: string
  name: string
  allowedExtensions: string[]
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
  deletedAt: string | null
  _count?: { contentItems: number }
}

export interface ContentVersionItem {
  id: string
  contentItemId: string
  versionNumber: number
  versionLabel: string
  fileUrl: string
  fileName: string
  mimeType: string
  fileSize: number
  changeNote: string | null
  uploadedBy: string | null
  createdAt: string
}

export interface ContentLibraryItem {
  id: string
  code: string
  title: string
  description: string | null
  language: string
  tags: string[]
  academicSessionId: string | null
  gradeId: string
  subjectId: string
  chapterId: string | null
  topicId: string | null
  subtopicId: string | null
  categoryId: string | null
  contentTypeId: string | null
  reviewStage: 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
  approvalRemark: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  currentVersion: number
  fileUrl: string
  fileName: string
  mimeType: string
  fileSize: number
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
  deletedAt: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
  academicSession: { id: string; code: string; name: string } | null
  grade: { id: string; code: string; name: string }
  subject: { id: string; code: string; name: string }
  chapter: { id: string; code: string; title: string } | null
  topic: { id: string; code: string; title: string } | null
  subtopic: { id: string; code: string; title: string } | null
  category: { id: string; code: string; name: string } | null
  contentType: { id: string; code: string; name: string } | null
  learningOutcomes: Array<{
    learningOutcome: { id: string; code: string; description: string; bloomLevel: string | null }
  }>
  versions: ContentVersionItem[]
}

export async function fetchSyllabusMeta() {
  return apiGet<{
    ok: true
    sessions: SyllabusMetaSession[]
    grades: SyllabusMetaGrade[]
    subjects: SyllabusMetaSubject[]
    languages: SyllabusMetaLanguage[]
  }>('/api/syllabus/meta')
}

export async function fetchSyllabusTree(params?: { gradeId?: string; subjectId?: string; search?: string }) {
  const qs = new URLSearchParams()
  if (params?.gradeId) qs.set('gradeId', params.gradeId)
  if (params?.subjectId) qs.set('subjectId', params.subjectId)
  if (params?.search) qs.set('search', params.search)
  return apiGet<{ ok: true; items: SyllabusChapterItem[] }>(`/api/syllabus/tree${qs.toString() ? `?${qs}` : ''}`)
}

export const createChapterApi = (body: { gradeId: string; subjectId: string; title: string; description?: string; displayOrder?: number }) =>
  apiPost<{ ok: true; item: SyllabusChapterItem }>('/api/syllabus/chapters', body)

export const updateChapterApi = (id: string, body: { title?: string; description?: string | null; displayOrder?: number; status?: 'ACTIVE' | 'INACTIVE' }) =>
  apiPatch<{ ok: true }>(`/api/syllabus/chapters/${id}`, body)

export const deleteChapterApi = (id: string) => apiDelete<{ ok: true }>(`/api/syllabus/chapters/${id}`)

export const createTopicApi = (body: { chapterId: string; title: string; description?: string; displayOrder?: number }) =>
  apiPost<{ ok: true; item: SyllabusTopicItem }>('/api/syllabus/topics', body)

export const updateTopicApi = (id: string, body: { title?: string; description?: string | null; displayOrder?: number; status?: 'ACTIVE' | 'INACTIVE' }) =>
  apiPatch<{ ok: true }>(`/api/syllabus/topics/${id}`, body)

export const deleteTopicApi = (id: string) => apiDelete<{ ok: true }>(`/api/syllabus/topics/${id}`)

export const createSubtopicApi = (body: { topicId: string; title: string; description?: string; displayOrder?: number }) =>
  apiPost<{ ok: true; item: SyllabusSubtopicItem }>('/api/syllabus/subtopics', body)

export const updateSubtopicApi = (id: string, body: { title?: string; description?: string | null; displayOrder?: number; status?: 'ACTIVE' | 'INACTIVE' }) =>
  apiPatch<{ ok: true }>(`/api/syllabus/subtopics/${id}`, body)

export const deleteSubtopicApi = (id: string) => apiDelete<{ ok: true }>(`/api/syllabus/subtopics/${id}`)

export async function fetchOutcomesApi(params?: { gradeId?: string; subjectId?: string; chapterId?: string; search?: string }) {
  const qs = new URLSearchParams()
  if (params?.gradeId) qs.set('gradeId', params.gradeId)
  if (params?.subjectId) qs.set('subjectId', params.subjectId)
  if (params?.chapterId) qs.set('chapterId', params.chapterId)
  if (params?.search) qs.set('search', params.search)
  return apiGet<{ ok: true; items: SyllabusOutcomeItem[] }>(`/api/syllabus/outcomes${qs.toString() ? `?${qs}` : ''}`)
}

export const createOutcomeApi = (body: {
  gradeId: string
  subjectId: string
  chapterId?: string | null
  topicId?: string | null
  subtopicId?: string | null
  description: string
  bloomLevel?: string | null
}) => apiPost<{ ok: true; item: SyllabusOutcomeItem }>('/api/syllabus/outcomes', body)

export const updateOutcomeApi = (
  id: string,
  body: {
    chapterId?: string | null
    topicId?: string | null
    subtopicId?: string | null
    description?: string
    bloomLevel?: string | null
    status?: 'ACTIVE' | 'INACTIVE'
  },
) => apiPatch<{ ok: true }>(`/api/syllabus/outcomes/${id}`, body)

export const deleteOutcomeApi = (id: string) => apiDelete<{ ok: true }>(`/api/syllabus/outcomes/${id}`)

/* Content Library */
export const fetchContentCategoriesApi = (includeDeleted = false) =>
  apiGet<{ ok: true; items: ContentCategoryItem[] }>(`/api/content-library/categories${includeDeleted ? '?includeDeleted=true' : ''}`)

export const createContentCategoryApi = (body: { name: string; description?: string }) =>
  apiPost<{ ok: true; item: ContentCategoryItem }>('/api/content-library/categories', body)

export const updateContentCategoryApi = (id: string, body: { name?: string; description?: string | null; status?: 'ACTIVE' | 'INACTIVE' }) =>
  apiPatch<{ ok: true }>(`/api/content-library/categories/${id}`, body)

export const deleteContentCategoryApi = (id: string) => apiDelete<{ ok: true }>(`/api/content-library/categories/${id}`)
export const restoreContentCategoryApi = (id: string) => apiPost<{ ok: true }>(`/api/content-library/categories/${id}/restore`)

export const fetchContentTypesApi = (includeDeleted = false) =>
  apiGet<{ ok: true; items: ContentTypeItem[] }>(`/api/content-library/types${includeDeleted ? '?includeDeleted=true' : ''}`)

export const createContentTypeApi = (body: { name: string; allowedExtensions: string[] }) =>
  apiPost<{ ok: true; item: ContentTypeItem }>('/api/content-library/types', body)

export const updateContentTypeApi = (id: string, body: { name?: string; allowedExtensions?: string[]; status?: 'ACTIVE' | 'INACTIVE' }) =>
  apiPatch<{ ok: true }>(`/api/content-library/types/${id}`, body)

export const deleteContentTypeApi = (id: string) => apiDelete<{ ok: true }>(`/api/content-library/types/${id}`)
export const restoreContentTypeApi = (id: string) => apiPost<{ ok: true }>(`/api/content-library/types/${id}/restore`)

export async function fetchContentItemsApi(params?: Record<string, string | undefined>) {
  const qs = new URLSearchParams()
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v) qs.set(k, v)
    }
  }
  return apiGet<{ ok: true; items: ContentLibraryItem[] }>(`/api/content-library/items${qs.toString() ? `?${qs}` : ''}`)
}

export const uploadContentItemApi = (formData: FormData) =>
  apiPostFormData<{ ok: true; item: ContentLibraryItem }>('/api/content-library/items', formData)

export const uploadContentVersionApi = (id: string, formData: FormData) =>
  apiPostFormData<{ ok: true; item: ContentLibraryItem }>(`/api/content-library/items/${id}/versions`, formData)

export const updateContentItemApi = (id: string, body: Record<string, unknown>) =>
  apiPatch<{ ok: true }>(`/api/content-library/items/${id}`, body)

export const reviewContentItemApi = (id: string, body: { decision: 'APPROVED' | 'REJECTED' | 'PENDING_REVIEW'; remark?: string }) =>
  apiPost<{ ok: true }>(`/api/content-library/items/${id}/review`, body)

export const deleteContentItemApi = (id: string) => apiDelete<{ ok: true }>(`/api/content-library/items/${id}`)
export const restoreContentItemApi = (id: string) => apiPost<{ ok: true }>(`/api/content-library/items/${id}/restore`)
