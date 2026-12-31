import { randomUUID } from 'node:crypto'

export type VcProvider = 'GOOGLE_MEET' | 'ZOOM' | 'MS_TEAMS'

export interface ProviderStatusMap {
  GOOGLE_MEET: { configured: boolean; label: string; supportsAttendanceSync: boolean }
  ZOOM: { configured: boolean; label: string; supportsAttendanceSync: boolean }
  MS_TEAMS: { configured: boolean; label: string; supportsAttendanceSync: boolean }
}

export interface GeneratedMeetingResult {
  meetingUrl: string
  hostStartUrl?: string | null
  externalMeetingId?: string | null
  passcode?: string | null
  generationMode: 'AUTO_API' | 'MANUAL_LINK'
}

export interface SyncedParticipant {
  email?: string
  name?: string
  joinedAt: Date
  leftAt?: Date | null
  durationMinutes?: number | null
  syncSource: 'ZOOM_API' | 'TEAMS_API'
}

export function getProviderStatus(): ProviderStatusMap {
  return {
    GOOGLE_MEET: {
      configured: Boolean(
        process.env.GOOGLE_CLIENT_ID &&
          process.env.GOOGLE_CLIENT_SECRET &&
          process.env.GOOGLE_REFRESH_TOKEN,
      ),
      label: 'Google Meet',
      supportsAttendanceSync: false,
    },
    ZOOM: {
      configured: Boolean(
        process.env.ZOOM_ACCOUNT_ID &&
          process.env.ZOOM_CLIENT_ID &&
          process.env.ZOOM_CLIENT_SECRET,
      ),
      label: 'Zoom',
      supportsAttendanceSync: true,
    },
    MS_TEAMS: {
      configured: Boolean(
        process.env.MS_TENANT_ID &&
          process.env.MS_CLIENT_ID &&
          process.env.MS_CLIENT_SECRET &&
          process.env.MS_ORGANIZER_USER_ID,
      ),
      label: 'Microsoft Teams',
      supportsAttendanceSync: true,
    },
  }
}

export function validateMeetingUrl(provider: VcProvider, rawUrl: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    return 'Meeting Link must be a valid URL starting with https://'
  }

  if (parsed.protocol !== 'https:') {
    return 'Meeting Link must use https://'
  }

  const host = parsed.hostname.toLowerCase()
  if (provider === 'GOOGLE_MEET' && host !== 'meet.google.com') {
    return 'Google Meet link must be on meet.google.com'
  }
  if (provider === 'ZOOM' && host !== 'zoom.us' && !host.endsWith('.zoom.us')) {
    return 'Zoom link must be on zoom.us'
  }
  if (
    provider === 'MS_TEAMS' &&
    host !== 'teams.microsoft.com' &&
    host !== 'teams.live.com'
  ) {
    return 'Microsoft Teams link must be on teams.microsoft.com or teams.live.com'
  }
  return null
}

function toIstDateTime(sessionDate: Date, hhmm: string): string {
  const yyyy = sessionDate.getUTCFullYear()
  const mm = String(sessionDate.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(sessionDate.getUTCDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}T${hhmm}:00+05:30`
}

function computeDurationMinutes(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map(Number)
  const [eh, em] = endTime.split(':').map(Number)
  return Math.max(15, eh * 60 + em - (sh * 60 + sm))
}

async function getZoomAccessToken(): Promise<string> {
  const accountId = process.env.ZOOM_ACCOUNT_ID!
  const clientId = process.env.ZOOM_CLIENT_ID!
  const clientSecret = process.env.ZOOM_CLIENT_SECRET!
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')

  const res = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(accountId)}`,
    {
      method: 'POST',
      headers: { Authorization: `Basic ${basic}` },
    },
  )
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; reason?: string }
  if (!res.ok || !data.access_token) {
    throw new Error(data.reason || 'Failed to authenticate with Zoom OAuth')
  }
  return data.access_token
}

async function getGoogleAccessToken(): Promise<string> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type: 'refresh_token',
    }),
  })
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; error_description?: string }
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Failed to authenticate with Google OAuth')
  }
  return data.access_token
}

async function getMsGraphAccessToken(): Promise<string> {
  const tenantId = process.env.MS_TENANT_ID!
  const res = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.MS_CLIENT_ID!,
      client_secret: process.env.MS_CLIENT_SECRET!,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
  })
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; error_description?: string }
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Failed to authenticate with Microsoft Graph')
  }
  return data.access_token
}

export async function createProviderMeeting(params: {
  provider: VcProvider
  title: string
  sessionDate: Date
  startTime: string
  endTime: string
  generationMode: 'AUTO_API' | 'MANUAL_LINK'
  manualMeetingUrl?: string
}): Promise<GeneratedMeetingResult> {
  if (params.generationMode === 'MANUAL_LINK') {
    const url = (params.manualMeetingUrl ?? '').trim()
    const err = validateMeetingUrl(params.provider, url)
    if (err) throw new Error(err)
    return { meetingUrl: url, generationMode: 'MANUAL_LINK' }
  }

  const status = getProviderStatus()
  if (!status[params.provider].configured) {
    if (params.manualMeetingUrl?.trim()) {
      const err = validateMeetingUrl(params.provider, params.manualMeetingUrl.trim())
      if (err) throw new Error(err)
      return { meetingUrl: params.manualMeetingUrl.trim(), generationMode: 'MANUAL_LINK' }
    }
    throw new Error(
      `${status[params.provider].label} API credentials are not configured in BE/.env. Either add the provider keys or switch to Manual Link.`,
    )
  }

  const startIso = toIstDateTime(params.sessionDate, params.startTime)
  const endIso = toIstDateTime(params.sessionDate, params.endTime)
  const duration = computeDurationMinutes(params.startTime, params.endTime)

  if (params.provider === 'ZOOM') {
    const token = await getZoomAccessToken()
    const hostUser = process.env.ZOOM_HOST_EMAIL || 'me'
    const res = await fetch(`https://api.zoom.us/v2/users/${encodeURIComponent(hostUser)}/meetings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        topic: params.title,
        type: 2,
        start_time: startIso,
        duration,
        timezone: 'Asia/Kolkata',
        settings: {
          join_before_host: false,
          waiting_room: true,
        },
      }),
    })
    const data = (await res.json().catch(() => ({}))) as {
      id?: number | string
      join_url?: string
      start_url?: string
      password?: string
      message?: string
    }
    if (!res.ok || !data.join_url) {
      throw new Error(data.message || 'Zoom meeting creation failed')
    }
    return {
      meetingUrl: data.join_url,
      hostStartUrl: data.start_url ?? null,
      externalMeetingId: data.id ? String(data.id) : null,
      passcode: data.password ?? null,
      generationMode: 'AUTO_API',
    }
  }

  if (params.provider === 'GOOGLE_MEET') {
    const token = await getGoogleAccessToken()
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?conferenceDataVersion=1`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: params.title,
          start: { dateTime: startIso, timeZone: 'Asia/Kolkata' },
          end: { dateTime: endIso, timeZone: 'Asia/Kolkata' },
          conferenceData: {
            createRequest: {
              requestId: randomUUID(),
              conferenceSolutionKey: { type: 'hangoutsMeet' },
            },
          },
        }),
      },
    )
    const data = (await res.json().catch(() => ({}))) as {
      id?: string
      hangoutLink?: string
      error?: { message?: string }
    }
    if (!res.ok || !data.hangoutLink) {
      throw new Error(data.error?.message || 'Google Meet creation failed')
    }
    return {
      meetingUrl: data.hangoutLink,
      externalMeetingId: data.id ?? null,
      generationMode: 'AUTO_API',
    }
  }

  // MS_TEAMS
  const token = await getMsGraphAccessToken()
  const organizerId = process.env.MS_ORGANIZER_USER_ID!
  const res = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(organizerId)}/onlineMeetings`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        subject: params.title,
        startDateTime: startIso,
        endDateTime: endIso,
      }),
    },
  )
  const data = (await res.json().catch(() => ({}))) as {
    id?: string
    joinWebUrl?: string
    error?: { message?: string }
  }
  if (!res.ok || !data.joinWebUrl) {
    throw new Error(data.error?.message || 'Microsoft Teams meeting creation failed')
  }
  return {
    meetingUrl: data.joinWebUrl,
    externalMeetingId: data.id ?? null,
    generationMode: 'AUTO_API',
  }
}

export async function updateProviderMeeting(params: {
  provider: VcProvider
  externalMeetingId: string | null
  title: string
  sessionDate: Date
  startTime: string
  endTime: string
}): Promise<void> {
  if (!params.externalMeetingId) return
  const status = getProviderStatus()
  if (!status[params.provider].configured) return

  const startIso = toIstDateTime(params.sessionDate, params.startTime)
  const endIso = toIstDateTime(params.sessionDate, params.endTime)
  const duration = computeDurationMinutes(params.startTime, params.endTime)

  try {
    if (params.provider === 'ZOOM') {
      const token = await getZoomAccessToken()
      await fetch(`https://api.zoom.us/v2/meetings/${encodeURIComponent(params.externalMeetingId)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: params.title, start_time: startIso, duration, timezone: 'Asia/Kolkata' }),
      })
    } else if (params.provider === 'GOOGLE_MEET') {
      const token = await getGoogleAccessToken()
      const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
      await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(params.externalMeetingId)}`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            summary: params.title,
            start: { dateTime: startIso, timeZone: 'Asia/Kolkata' },
            end: { dateTime: endIso, timeZone: 'Asia/Kolkata' },
          }),
        },
      )
    } else if (params.provider === 'MS_TEAMS') {
      const token = await getMsGraphAccessToken()
      const organizerId = process.env.MS_ORGANIZER_USER_ID!
      await fetch(
        `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(organizerId)}/onlineMeetings/${encodeURIComponent(params.externalMeetingId)}`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ subject: params.title, startDateTime: startIso, endDateTime: endIso }),
        },
      )
    }
  } catch {
    // Non-fatal: local VC record still updates cleanly
  }
}

export async function cancelProviderMeeting(
  provider: VcProvider,
  externalMeetingId: string | null,
): Promise<void> {
  if (!externalMeetingId) return
  const status = getProviderStatus()
  if (!status[provider].configured) return

  try {
    if (provider === 'ZOOM') {
      const token = await getZoomAccessToken()
      await fetch(`https://api.zoom.us/v2/meetings/${encodeURIComponent(externalMeetingId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
    } else if (provider === 'GOOGLE_MEET') {
      const token = await getGoogleAccessToken()
      const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
      await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(externalMeetingId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      )
    } else if (provider === 'MS_TEAMS') {
      const token = await getMsGraphAccessToken()
      const organizerId = process.env.MS_ORGANIZER_USER_ID!
      await fetch(
        `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(organizerId)}/onlineMeetings/${encodeURIComponent(externalMeetingId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      )
    }
  } catch {
    // Non-fatal
  }
}

export async function syncProviderAttendance(
  provider: VcProvider,
  externalMeetingId: string | null,
): Promise<{ synced: boolean; reason?: string; participants: SyncedParticipant[] }> {
  if (!externalMeetingId) {
    return {
      synced: false,
      reason: 'This session was created with a manual link (no external meeting ID). Portal join attendance is active.',
      participants: [],
    }
  }

  const status = getProviderStatus()
  if (!status[provider].configured) {
    return {
      synced: false,
      reason: `${status[provider].label} API credentials are not configured in BE/.env. Showing portal join attendance.`,
      participants: [],
    }
  }

  if (provider === 'GOOGLE_MEET') {
    return {
      synced: false,
      reason: 'Google Meet Calendar API does not expose participant reports; showing portal join attendance.',
      participants: [],
    }
  }

  if (provider === 'ZOOM') {
    const token = await getZoomAccessToken()
    const res = await fetch(
      `https://api.zoom.us/v2/past_meetings/${encodeURIComponent(externalMeetingId)}/participants?page_size=300`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
    const data = (await res.json().catch(() => ({}))) as {
      participants?: Array<{
        user_email?: string
        name?: string
        join_time?: string
        leave_time?: string
        duration?: number
      }>
      message?: string
    }
    if (!res.ok) {
      return { synced: false, reason: data.message || 'Zoom attendance report unavailable yet.', participants: [] }
    }
    const participants: SyncedParticipant[] = (data.participants ?? []).map((p) => ({
      email: p.user_email || undefined,
      name: p.name || undefined,
      joinedAt: p.join_time ? new Date(p.join_time) : new Date(),
      leftAt: p.leave_time ? new Date(p.leave_time) : null,
      durationMinutes: typeof p.duration === 'number' ? Math.max(1, Math.round(p.duration / 60)) : null,
      syncSource: 'ZOOM_API',
    }))
    return { synced: true, participants }
  }

  // MS_TEAMS
  const token = await getMsGraphAccessToken()
  const organizerId = process.env.MS_ORGANIZER_USER_ID!
  const reportsRes = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(organizerId)}/onlineMeetings/${encodeURIComponent(externalMeetingId)}/attendanceReports`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  const reportsData = (await reportsRes.json().catch(() => ({}))) as {
    value?: Array<{ id: string }>
    error?: { message?: string }
  }
  const latestReportId = reportsData.value?.[0]?.id
  if (!reportsRes.ok || !latestReportId) {
    return {
      synced: false,
      reason: reportsData.error?.message || 'No Teams attendance report available yet.',
      participants: [],
    }
  }

  const recordsRes = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(organizerId)}/onlineMeetings/${encodeURIComponent(externalMeetingId)}/attendanceReports/${encodeURIComponent(latestReportId)}/attendanceRecords`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  const recordsData = (await recordsRes.json().catch(() => ({}))) as {
    value?: Array<{
      emailAddress?: string
      identity?: { displayName?: string }
      totalAttendanceInSeconds?: number
      attendanceIntervals?: Array<{ joinDateTime?: string; leaveDateTime?: string }>
    }>
  }
  const participants: SyncedParticipant[] = (recordsData.value ?? []).map((r) => {
    const firstInterval = r.attendanceIntervals?.[0]
    return {
      email: r.emailAddress || undefined,
      name: r.identity?.displayName || undefined,
      joinedAt: firstInterval?.joinDateTime ? new Date(firstInterval.joinDateTime) : new Date(),
      leftAt: firstInterval?.leaveDateTime ? new Date(firstInterval.leaveDateTime) : null,
      durationMinutes:
        typeof r.totalAttendanceInSeconds === 'number'
          ? Math.max(1, Math.round(r.totalAttendanceInSeconds / 60))
          : null,
      syncSource: 'TEAMS_API',
    }
  })
  return { synced: true, participants }
}
