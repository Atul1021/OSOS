import { apiDelete, apiGet, apiPost } from './apiClient'

export interface StudentWorkspaceProfile {
  fullName: string
  studentCode: string | null
  gradeId: string | null
  gradeName: string | null
  schoolId: string | null
  schoolName: string | null
  schoolCode: string | null
}

export interface StudentWorkspaceMaterial {
  id: string
  code: string
  title: string
  description: string | null
  language: string
  subjectId: string
  chapterId: string | null
  topicId: string | null
  fileName: string
  mimeType: string
  fileSize: number
  createdAt: string
  contentType: { id: string; name: string } | null
}

export interface StudentWorkspaceChapter {
  id: string
  code: string
  title: string
  description: string | null
  displayOrder: number
  topics: Array<{
    id: string
    code: string
    title: string
    displayOrder: number
    subtopics: Array<{ id: string; code: string; title: string; displayOrder: number }>
  }>
}

export interface StudentWorkspaceSubject {
  id: string
  code: string
  name: string
  category: string
  isCompulsory: boolean
  chapters: StudentWorkspaceChapter[]
  learningOutcomes: Array<{
    id: string
    code: string
    chapterId: string | null
    description: string
    bloomLevel: string | null
  }>
  materials: StudentWorkspaceMaterial[]
}

export interface StudentQuizSummary {
  id: string
  code: string
  title: string
  description: string | null
  grade: { id: string; name: string }
  subject: { id: string; code: string; name: string }
  chapter: { id: string; title: string } | null
  durationMins: number
  passingPercent: number
  dueDate: string | null
  questionsCount: number
  totalMarks: number
  completed: boolean
  latestAttempt: {
    id: string
    score: number
    totalMarks: number
    percentage: number
    passed: boolean
    submittedAt: string
  } | null
}

export interface StudentQuizDetail extends StudentQuizSummary {
  questions: Array<{
    id: string
    displayOrder: number
    prompt: string
    options: string[]
    marks: number
  }>
}

export interface StudentHomeworkItem {
  id: string
  code: string
  title: string
  instructions: string | null
  grade: { id: string; name: string }
  subject: { id: string; code: string; name: string }
  chapter: { id: string; title: string } | null
  maxMarks: number
  dueDate: string | null
  submissionStatus: 'PENDING' | 'SUBMITTED' | 'EVALUATED' | 'REVISION_NEEDED'
  submission: {
    id: string
    responseText: string
    attachmentName: string | null
    status: string
    marksAwarded: number | null
    feedback: string | null
    submittedAt: string
  } | null
}

export interface StudentProgressResponse {
  summary: {
    totalQuizzes: number
    completedQuizzes: number
    overallAvgQuiz: number
    totalAssignments: number
    submittedAssignments: number
    totalMaterials: number
  }
  subjects: Array<{
    subjectId: string
    subjectCode: string
    subjectName: string
    quizzesTotal: number
    quizzesCompleted: number
    avgQuizPercent: number
    assignmentsTotal: number
    assignmentsSubmitted: number
    assignmentsEvaluated: number
    materialsCount: number
    completionPercent: number
  }>
}

export async function fetchStudentWorkspaceApi(): Promise<{
  profile: StudentWorkspaceProfile
  subjects: StudentWorkspaceSubject[]
}> {
  return apiGet('/api/student/workspace')
}

export async function fetchStudentQuizzesApi(params?: {
  q?: string
  subjectId?: string
  status?: 'ALL' | 'PENDING' | 'COMPLETED'
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}): Promise<{ items: StudentQuizSummary[]; total: number; page: number; pageSize: number }> {
  const qs = new URLSearchParams()
  if (params?.q) qs.set('q', params.q)
  if (params?.subjectId) qs.set('subjectId', params.subjectId)
  if (params?.status) qs.set('status', params.status)
  if (params?.sortBy) qs.set('sortBy', params.sortBy)
  if (params?.sortDir) qs.set('sortDir', params.sortDir)
  if (params?.page) qs.set('page', String(params.page))
  if (params?.pageSize) qs.set('pageSize', String(params.pageSize))
  return apiGet(`/api/student/quizzes?${qs.toString()}`)
}

export async function fetchStudentQuizDetailApi(id: string): Promise<{ item: StudentQuizDetail }> {
  return apiGet(`/api/student/quizzes/${id}`)
}

export async function submitStudentQuizAttemptApi(
  id: string,
  answers: number[],
): Promise<{
  attempt: { id: string; score: number; totalMarks: number; percentage: number; passed: boolean }
  breakdown: Array<{ questionId: string; selectedIndex: number; correctIndex: number; isCorrect: boolean; explanation: string | null }>
}> {
  return apiPost(`/api/student/quizzes/${id}/attempt`, { answers })
}

export async function fetchStudentAssignmentsApi(params?: {
  q?: string
  subjectId?: string
  status?: 'ALL' | 'PENDING' | 'SUBMITTED' | 'EVALUATED' | 'REVISION_NEEDED'
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}): Promise<{ items: StudentHomeworkItem[]; total: number; page: number; pageSize: number }> {
  const qs = new URLSearchParams()
  if (params?.q) qs.set('q', params.q)
  if (params?.subjectId) qs.set('subjectId', params.subjectId)
  if (params?.status) qs.set('status', params.status)
  if (params?.sortBy) qs.set('sortBy', params.sortBy)
  if (params?.sortDir) qs.set('sortDir', params.sortDir)
  if (params?.page) qs.set('page', String(params.page))
  if (params?.pageSize) qs.set('pageSize', String(params.pageSize))
  return apiGet(`/api/student/assignments?${qs.toString()}`)
}

export async function submitStudentAssignmentApi(
  id: string,
  payload: { responseText: string; attachmentName?: string },
): Promise<{ ok: true }> {
  return apiPost(`/api/student/assignments/${id}/submit`, payload)
}

export async function fetchStudentProgressApi(): Promise<StudentProgressResponse> {
  return apiGet('/api/student/progress')
}

// Admin / Study Centre Management APIs
export async function fetchManageQuizzesApi(params?: {
  q?: string
  gradeId?: string
  subjectId?: string
  status?: string
  page?: number
  pageSize?: number
}): Promise<{ items: any[]; total: number; page: number; pageSize: number }> {
  const qs = new URLSearchParams()
  if (params?.q) qs.set('q', params.q)
  if (params?.gradeId) qs.set('gradeId', params.gradeId)
  if (params?.subjectId) qs.set('subjectId', params.subjectId)
  if (params?.status) qs.set('status', params.status)
  if (params?.page) qs.set('page', String(params.page))
  if (params?.pageSize) qs.set('pageSize', String(params.pageSize))
  return apiGet(`/api/student/manage/quizzes?${qs.toString()}`)
}

export async function createManageQuizApi(payload: {
  title: string
  description?: string
  gradeId: string
  subjectId: string
  chapterId?: string | null
  durationMins: number
  passingPercent: number
  dueDate?: string | null
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  questions: Array<{ prompt: string; options: string[]; correctIndex: number; marks: number; explanation?: string }>
}): Promise<{ item: any }> {
  return apiPost('/api/student/manage/quizzes', payload)
}

export async function deleteManageQuizApi(id: string): Promise<{ ok: true }> {
  return apiDelete(`/api/student/manage/quizzes/${id}`)
}

export async function fetchManageAssignmentsApi(params?: {
  q?: string
  gradeId?: string
  subjectId?: string
  status?: string
  page?: number
  pageSize?: number
}): Promise<{ items: any[]; total: number; page: number; pageSize: number }> {
  const qs = new URLSearchParams()
  if (params?.q) qs.set('q', params.q)
  if (params?.gradeId) qs.set('gradeId', params.gradeId)
  if (params?.subjectId) qs.set('subjectId', params.subjectId)
  if (params?.status) qs.set('status', params.status)
  if (params?.page) qs.set('page', String(params.page))
  if (params?.pageSize) qs.set('pageSize', String(params.pageSize))
  return apiGet(`/api/student/manage/assignments?${qs.toString()}`)
}

export async function createManageAssignmentApi(payload: {
  title: string
  instructions?: string
  gradeId: string
  subjectId: string
  chapterId?: string | null
  maxMarks: number
  dueDate?: string | null
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
}): Promise<{ item: any }> {
  return apiPost('/api/student/manage/assignments', payload)
}

export async function deleteManageAssignmentApi(id: string): Promise<{ ok: true }> {
  return apiDelete(`/api/student/manage/assignments/${id}`)
}

export async function fetchAssignmentSubmissionsApi(homeworkId: string): Promise<{ items: any[] }> {
  return apiGet(`/api/student/manage/assignments/${homeworkId}/submissions`)
}

export async function evaluateSubmissionApi(
  submissionId: string,
  payload: { marksAwarded: number; feedback?: string; status: 'EVALUATED' | 'REVISION_NEEDED' },
): Promise<{ item: any }> {
  return apiPost(`/api/student/manage/submissions/${submissionId}/evaluate`, payload)
}
