import { getAccessToken } from './apiClient'

export function tutorRequest(url: string, options?: RequestInit): Promise<Response> {
  if (!import.meta.env.PROD && import.meta.env.VITE_TUTOR_MODE === 'curriculum-demo') {
    return import('./demoTutorClient').then(({ demoTutorRequest }) => demoTutorRequest(url, options))
  }
  const token = getAccessToken()
  const headers = new Headers(options?.headers)
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  return fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  })
}
