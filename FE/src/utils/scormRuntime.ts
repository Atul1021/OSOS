import { getAccessToken } from '../services/apiClient'
import type { MaterialScormProgress } from '../services/studentClient'

export interface Scorm12API extends Record<string, (...args: string[]) => string> {
  LMSInitialize: (param: string) => 'true' | 'false'
  LMSFinish: (param: string) => 'true' | 'false'
  LMSGetValue: (element: string) => string
  LMSSetValue: (element: string, value: string) => 'true' | 'false'
  LMSCommit: (param: string) => 'true' | 'false'
  LMSGetLastError: () => string
  LMSGetErrorString: (errorCode: string) => string
  LMSGetDiagnostic: (errorCode: string) => string
}

export function formatTimeMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0))
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatScormTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  return `${String(hrs).padStart(4, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function parseScormTimeToSec(value: string): number {
  const parts = value.split(':').map((p) => Number(p))
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n) && n >= 0)) {
    return Math.floor(parts[0] * 3600 + parts[1] * 60 + parts[2])
  }
  return 0
}

export interface ScormMediaAdapter {
  api: Scorm12API
  getSnapshot: () => MaterialScormProgress
  commitNow: (keepalive?: boolean) => Promise<MaterialScormProgress | null>
  mount: () => void
  unmount: (keepalive?: boolean) => void
}

export function createScormMediaAdapter(
  contentItemId: string,
  initial: MaterialScormProgress | null | undefined,
  onSaved?: (progress: MaterialScormProgress) => void,
): ScormMediaAdapter {
  let initialized = false
  let lastError = '0'
  let sessionStartMs = Date.now()
  let lastCommittedSessionSec = 0

  const state: Record<string, string> = {
    'cmi.core.lesson_location': initial?.lessonLocation ?? '',
    'cmi.core.lesson_status': initial?.lessonStatus ?? 'not attempted',
    'cmi.core.exit': initial?.exitReason ?? 'suspend',
    'cmi.core.session_time': '0000:00:00',
    'cmi.core.total_time': formatScormTime(initial?.totalTimeSec ?? 0),
    'cmi.core.score.raw': initial?.scoreRaw != null ? String(initial.scoreRaw) : '',
    'cmi.suspend_data': initial?.suspendData ?? '',
  }

  let lastPositionSec = initial?.lastPositionSec ?? 0
  let maxPositionSec = initial?.maxPositionSec ?? 0
  let durationSec = initial?.durationSec ?? 0
  let progressPct = initial?.progressPct ?? 0
  let totalTimeSec = initial?.totalTimeSec ?? 0
  let completedAt = initial?.completedAt ?? null
  let lastAccessedAt = initial?.lastAccessedAt ?? null

  const getSnapshot = (): MaterialScormProgress => ({
    contentItemId,
    scormVersion: 'SCORM_1_2',
    lessonLocation: state['cmi.core.lesson_location'] ?? '',
    lessonStatus: (state['cmi.core.lesson_status'] || 'not attempted') as MaterialScormProgress['lessonStatus'],
    suspendData: state['cmi.suspend_data'] ?? '',
    scoreRaw: state['cmi.core.score.raw'] !== '' ? Number(state['cmi.core.score.raw']) : null,
    lastPositionSec,
    maxPositionSec,
    durationSec,
    progressPct,
    totalTimeSec,
    exitReason: state['cmi.core.exit'] ?? 'suspend',
    completedAt,
    lastAccessedAt,
  })

  const buildPayload = () => {
    const elapsedSec = Math.max(
      0,
      Math.floor((Date.now() - sessionStartMs) / 1000),
      parseScormTimeToSec(state['cmi.core.session_time'] ?? '0000:00:00'),
    )
    const addSessionTimeSec = Math.max(0, elapsedSec - lastCommittedSessionSec)
    lastCommittedSessionSec = elapsedSec

    const locNum = Number(state['cmi.core.lesson_location'])
    if (Number.isFinite(locNum) && locNum >= 0) {
      lastPositionSec = locNum
      maxPositionSec = Math.max(maxPositionSec, locNum)
    }

    try {
      const parsed = JSON.parse(state['cmi.suspend_data'] || '{}') as {
        durationSec?: number
        progressPct?: number
        lastPositionSec?: number
      }
      if (typeof parsed.durationSec === 'number' && parsed.durationSec > 0) {
        durationSec = parsed.durationSec
      }
      if (typeof parsed.lastPositionSec === 'number' && parsed.lastPositionSec >= 0) {
        lastPositionSec = parsed.lastPositionSec
        maxPositionSec = Math.max(maxPositionSec, parsed.lastPositionSec)
      }
      if (typeof parsed.progressPct === 'number' && parsed.progressPct >= 0) {
        progressPct = Math.max(progressPct, Math.min(100, Math.round(parsed.progressPct)))
      }
    } catch {
      // ignore non-JSON suspend_data
    }

    return {
      scormVersion: 'SCORM_1_2' as const,
      lessonLocation: state['cmi.core.lesson_location'] ?? '',
      lessonStatus: (state['cmi.core.lesson_status'] || 'incomplete') as MaterialScormProgress['lessonStatus'],
      suspendData: state['cmi.suspend_data'] ?? '',
      scoreRaw: state['cmi.core.score.raw'] !== '' ? Number(state['cmi.core.score.raw']) : null,
      lastPositionSec,
      durationSec,
      progressPct,
      addSessionTimeSec,
      exitReason: (state['cmi.core.exit'] || 'suspend') as 'suspend' | 'logout' | '',
    }
  }

  const commitNow = async (keepalive = false): Promise<MaterialScormProgress | null> => {
    const token = getAccessToken()
    const payload = buildPayload()
    try {
      const res = await fetch(`/api/student/materials/${encodeURIComponent(contentItemId)}/progress`, {
        method: 'POST',
        credentials: 'include',
        keepalive,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        lastError = '101'
        return null
      }
      const data = (await res.json()) as { ok: boolean; progress?: MaterialScormProgress }
      if (data.ok && data.progress) {
        state['cmi.core.lesson_status'] = data.progress.lessonStatus
        state['cmi.core.total_time'] = formatScormTime(data.progress.totalTimeSec)
        lastPositionSec = data.progress.lastPositionSec
        maxPositionSec = data.progress.maxPositionSec
        durationSec = data.progress.durationSec
        progressPct = data.progress.progressPct
        totalTimeSec = data.progress.totalTimeSec
        completedAt = data.progress.completedAt
        lastAccessedAt = data.progress.lastAccessedAt
        lastError = '0'
        onSaved?.(data.progress)
        return data.progress
      }
    } catch {
      lastError = '101'
    }
    return null
  }

  const api: Scorm12API = {
    LMSInitialize: () => {
      initialized = true
      sessionStartMs = Date.now()
      lastCommittedSessionSec = 0
      lastError = '0'
      return 'true'
    },
    LMSFinish: () => {
      if (!initialized) {
        lastError = '301'
        return 'false'
      }
      void commitNow(true)
      initialized = false
      lastError = '0'
      return 'true'
    },
    LMSGetValue: (element: string) => {
      lastError = '0'
      return state[element] ?? ''
    },
    LMSSetValue: (element: string, value: string) => {
      state[element] = String(value)
      lastError = '0'
      return 'true'
    },
    LMSCommit: () => {
      void commitNow(false)
      return 'true'
    },
    LMSGetLastError: () => lastError,
    LMSGetErrorString: (errorCode: string) => {
      const map: Record<string, string> = {
        '0': 'No error',
        '101': 'General exception',
        '301': 'Not initialized',
      }
      return map[errorCode] ?? 'Unknown error'
    },
    LMSGetDiagnostic: (errorCode: string) => api.LMSGetErrorString(errorCode),
  }

  return {
    api,
    getSnapshot,
    commitNow,
    mount: () => {
      window.API = api
      api.LMSInitialize('')
    },
    unmount: (keepalive = true) => {
      if (initialized) {
        void commitNow(keepalive)
        initialized = false
      }
      if (window.API === api) {
        delete window.API
      }
    },
  }
}
