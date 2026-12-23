import jwt from 'jsonwebtoken'

const JWT_ISSUER = 'sios-odisha'
const JWT_AUDIENCE = 'sios-odisha-portal'

export interface AccessTokenPayload {
  sub: string
  email: string
  orgId: string
  role: string
  type: 'access'
}

function getAccessSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET?.trim()
  if (secret && secret.length >= 32) return secret
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_ACCESS_SECRET must be configured with at least 32 characters in production')
  }
  return 'sios-odisha-dev-access-secret-min-32-chars-key'
}

function getAccessExpiresIn(): jwt.SignOptions['expiresIn'] {
  return (process.env.JWT_ACCESS_EXPIRES_IN?.trim() || '15m') as jwt.SignOptions['expiresIn']
}

/**
 * Signs a short-lived HS256 JWT access token for SIOS Odisha portal/mobile clients.
 */
export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign(
    { ...payload, type: 'access' },
    getAccessSecret(),
    {
      algorithm: 'HS256',
      expiresIn: getAccessExpiresIn(),
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    },
  )
}

/**
 * Verifies a Bearer JWT access token and returns its typed payload, or null if invalid/expired.
 */
export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getAccessSecret(), {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    })
    if (
      typeof decoded === 'object' &&
      decoded !== null &&
      decoded.type === 'access' &&
      typeof decoded.sub === 'string' &&
      typeof decoded.email === 'string'
    ) {
      return decoded as AccessTokenPayload
    }
    return null
  } catch {
    return null
  }
}
