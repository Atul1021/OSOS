let inMemoryAccessToken: string | null = null
let refreshPromise: Promise<string | null> | null = null

export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>

  constructor(message: string, status = 400, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export function setAccessToken(token: string | null | undefined): void {
  inMemoryAccessToken = token ?? null
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise
  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok || !data?.accessToken) {
        inMemoryAccessToken = null
        return null
      }
      inMemoryAccessToken = data.accessToken as string
      return inMemoryAccessToken
    } catch {
      inMemoryAccessToken = null
      return null
    } finally {
      refreshPromise = null
    }
  })()
  return refreshPromise
}

async function request<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, body?: unknown, retried = false): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`
  }

  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers,
    ...((method === 'POST' || method === 'PATCH') && body !== undefined ? { body: JSON.stringify(body) } : {}),
  })

  if (
    res.status === 401 &&
    !retried &&
    !url.startsWith('/api/auth/login') &&
    !url.startsWith('/api/auth/register') &&
    !url.startsWith('/api/auth/refresh')
  ) {
    const refreshed = await tryRefreshAccessToken()
    if (refreshed) {
      return request<T>(method, url, body, true)
    }
  }

  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new ApiError(
      data?.error ?? `Request failed (${res.status})`,
      res.status,
      (data?.fieldErrors as Record<string, string>) ?? {},
    )
  }

  if (typeof data?.accessToken === 'string') {
    inMemoryAccessToken = data.accessToken
  }
  return data as T
}

export function apiGet<T>(url: string): Promise<T> {
  return request<T>('GET', url)
}

export function apiPost<T>(url: string, body?: unknown): Promise<T> {
  return request<T>('POST', url, body)
}

export function apiPatch<T>(url: string, body?: unknown): Promise<T> {
  return request<T>('PATCH', url, body)
}

export function apiDelete<T>(url: string): Promise<T> {
  return request<T>('DELETE', url)
}

export async function apiPostFormData<T>(url: string, formData: FormData): Promise<T> {
  const headers: Record<string, string> = {}
  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`
  }

  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: formData,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new ApiError(
      data?.error ?? `Upload failed (${res.status})`,
      res.status,
      (data?.fieldErrors as Record<string, string>) ?? {},
    )
  }
  return data as T
}
