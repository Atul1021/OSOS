import { createHash } from 'node:crypto'

export interface ClientSessionMeta {
  ipAddress: string | null
  forwardedFor: string | null
  userAgent: string | null
  deviceType: string
  osName: string
  osVersion: string | null
  browserName: string
  browserVersion: string | null
  deviceFingerprint: string
}

function normalizeIp(raw: string | undefined | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('::ffff:')) return trimmed.slice(7)
  if (trimmed === '::1') return '127.0.0.1'
  return trimmed.slice(0, 64)
}

export function extractClientSessionMeta(req: {
  headers: Record<string, unknown>
  ip?: string
}): ClientSessionMeta {
  const rawForwarded = typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'] : null
  const firstForwarded = rawForwarded ? rawForwarded.split(',')[0]?.trim() : null
  const ipAddress = normalizeIp(firstForwarded || req.ip)
  const forwardedFor = rawForwarded ? rawForwarded.slice(0, 255) : null

  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 255) : ''
  const secPlatform =
    typeof req.headers['sec-ch-ua-platform'] === 'string'
      ? req.headers['sec-ch-ua-platform'].replace(/"/g, '').trim()
      : ''
  const secMobile = req.headers['sec-ch-ua-mobile'] === '?1'

  let deviceType = 'Desktop'
  if (secMobile || /Mobile|iPhone|Android.*Mobile/i.test(ua)) {
    deviceType = 'Mobile'
  } else if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) {
    deviceType = 'Tablet'
  } else if (/curl|Postman|Insomnia|node|axios|undici/i.test(ua)) {
    deviceType = 'API Client'
  }

  let osName = secPlatform || 'Unknown OS'
  let osVersion: string | null = null
  if (/Windows NT 10\.0/i.test(ua)) {
    osName = 'Windows'
    osVersion = '10/11'
  } else if (/Windows NT 6\.3/i.test(ua)) {
    osName = 'Windows'
    osVersion = '8.1'
  } else if (/Android\s+([\d.]+)/i.test(ua)) {
    osName = 'Android'
    osVersion = ua.match(/Android\s+([\d.]+)/i)?.[1] ?? null
  } else if (/iPhone OS\s+([\d_]+)/i.test(ua) || /CPU OS\s+([\d_]+)/i.test(ua)) {
    osName = 'iOS'
    osVersion = (ua.match(/(?:iPhone|CPU) OS\s+([\d_]+)/i)?.[1] ?? '').replace(/_/g, '.') || null
  } else if (/Mac OS X\s+([\d_]+)/i.test(ua)) {
    osName = 'macOS'
    osVersion = (ua.match(/Mac OS X\s+([\d_]+)/i)?.[1] ?? '').replace(/_/g, '.') || null
  } else if (/Linux/i.test(ua)) {
    osName = 'Linux'
  }

  let browserName = 'Unknown Browser'
  let browserVersion: string | null = null
  if (/Edg\/([\d.]+)/i.test(ua)) {
    browserName = 'Edge'
    browserVersion = ua.match(/Edg\/([\d.]+)/i)?.[1] ?? null
  } else if (/OPR\/([\d.]+)/i.test(ua)) {
    browserName = 'Opera'
    browserVersion = ua.match(/OPR\/([\d.]+)/i)?.[1] ?? null
  } else if (/Chrome\/([\d.]+)/i.test(ua) && !/Chromium/i.test(ua)) {
    browserName = 'Chrome'
    browserVersion = ua.match(/Chrome\/([\d.]+)/i)?.[1] ?? null
  } else if (/Firefox\/([\d.]+)/i.test(ua)) {
    browserName = 'Firefox'
    browserVersion = ua.match(/Firefox\/([\d.]+)/i)?.[1] ?? null
  } else if (/Version\/([\d.]+).*Safari/i.test(ua)) {
    browserName = 'Safari'
    browserVersion = ua.match(/Version\/([\d.]+)/i)?.[1] ?? null
  } else if (deviceType === 'API Client') {
    browserName = ua.split('/')[0] || 'HTTP Client'
  }

  const deviceFingerprint = createHash('sha256')
    .update(`${deviceType}|${osName}|${browserName}|${ua}`)
    .digest('hex')
    .slice(0, 16)

  return {
    ipAddress,
    forwardedFor,
    userAgent: ua || null,
    deviceType,
    osName,
    osVersion,
    browserName,
    browserVersion,
    deviceFingerprint,
  }
}
