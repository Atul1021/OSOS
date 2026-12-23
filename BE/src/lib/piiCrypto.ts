import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import type { PrismaClient } from '@prisma/client'

const ALGO = 'aes-256-gcm'

function getKey(): Buffer {
  const raw = process.env.PII_ENCRYPTION_KEY?.trim()
  if (raw && /^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex')
  }
  const seed = raw || process.env.JWT_ACCESS_SECRET || 'sios-odisha-dev-pii-fallback-key'
  return createHash('sha256').update(seed).digest()
}

export function encryptPii(plaintext: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGO, getKey(), iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`
}

export function decryptPii(ciphertext: string): string {
  if (!ciphertext.startsWith('v1:')) return ciphertext
  const [, ivB64, tagB64, dataB64] = ciphertext.split(':')
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Malformed encrypted PII payload')
  }
  const decipher = createDecipheriv(ALGO, getKey(), Buffer.from(ivB64, 'base64url'))
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'))
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64url')),
    decipher.final(),
  ])
  return decrypted.toString('utf8')
}

/**
 * Produces a deterministic keyed HMAC-SHA256 hash for duplicate/lookup checks without storing plaintext PII.
 */
export function hashPii(value: string): string {
  return createHmac('sha256', getKey()).update(value.trim().toUpperCase()).digest('hex')
}

export function maskPii(value: string, visibleEnd = 4): string {
  const trimmed = value.trim()
  if (trimmed.length <= visibleEnd) return '*'.repeat(trimmed.length)
  return `${'*'.repeat(trimmed.length - visibleEnd)}${trimmed.slice(-visibleEnd)}`
}

/**
 * Decrypts PII and writes an immutable DPDP Act 2023 DataAccessLog entry.
 */
export async function decryptPiiWithAudit(
  db: PrismaClient,
  params: {
    ciphertext: string
    actorUserId: string
    targetStudentId?: string
    purpose: string
    dataCategory: string
  },
): Promise<string> {
  const plaintext = decryptPii(params.ciphertext)
  await db.dataAccessLog.create({
    data: {
      userId: params.actorUserId,
      resourceType: params.dataCategory,
      resourceId: params.targetStudentId ?? 'unknown',
      purpose: params.purpose,
    },
  })
  return plaintext
}
