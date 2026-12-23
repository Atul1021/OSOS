export interface EnrolmentItem {
  id: string
  applicantName: string
  role: string
  centreName: string
  district: string
  documentType: string
  documentRef: string
  uploadedFile?: {
    originalName: string
    mimeType: string
    sizeBytes: number
  } | null
  status: string
  usid: string | null
  bseRollNo: string | null
  submittedAt: string
}

export interface EnrolmentStats {
  total: number
  submitted: number
  verified: number
  bseMapped: number
  rejected: number
}

export interface EnrolmentListResponse {
  ok: true
  total: number
  page: number
  pageSize: number
  stats: EnrolmentStats
  items: EnrolmentItem[]
}

async function enrolmentFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const isFormData = options?.body instanceof FormData
  const res = await fetch(`/api/enrolments${path}`, {
    credentials: 'include',
    headers: isFormData ? options?.headers : { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? `Enrolment request failed (${res.status})`)
  }
  return data as T
}

export async function fetchEnrolmentsApi(params?: {
  q?: string
  status?: string
  page?: number
}): Promise<EnrolmentListResponse> {
  const qs = new URLSearchParams()
  if (params?.q) qs.set('q', params.q)
  if (params?.status && params.status !== 'ALL') qs.set('status', params.status)
  if (params?.page) qs.set('page', String(params.page))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return enrolmentFetch<EnrolmentListResponse>(suffix)
}

export async function createEnrolmentApi(formData: FormData): Promise<EnrolmentItem> {
  const res = await enrolmentFetch<{ ok: true; item: EnrolmentItem }>('/', {
    method: 'POST',
    body: formData,
  })
  return res.item
}

export async function verifyEnrolmentApi(
  id: string,
  decision: 'APPROVE' | 'REJECT' | 'REVISION_REQUESTED' = 'APPROVE',
  remarks?: string,
): Promise<EnrolmentItem> {
  const res = await enrolmentFetch<{ ok: true; item: EnrolmentItem }>(`/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
    body: JSON.stringify({ decision, remarks }),
  })
  return res.item
}

export async function mapBseRollApi(id: string, bseRollNo: string): Promise<EnrolmentItem> {
  const res = await enrolmentFetch<{ ok: true; item: EnrolmentItem }>(`/${encodeURIComponent(id)}/bse-roll`, {
    method: 'POST',
    body: JSON.stringify({ bseRollNo }),
  })
  return res.item
}
