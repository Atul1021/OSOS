export function tutorRequest(url: string, options?: RequestInit): Promise<Response> {
  if (!import.meta.env.PROD && import.meta.env.VITE_TUTOR_MODE === 'curriculum-demo') {
    return import('./demoTutorClient').then(({ demoTutorRequest }) => demoTutorRequest(url, options))
  }
  return fetch(url, options)
}
