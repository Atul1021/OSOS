export async function portalFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api/portal${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? `Portal request failed (${res.status})`)
  }
  return data as T
}
