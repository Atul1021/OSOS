import { createHash, createHmac } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

export interface StoredObjectResult {
  key: string
  driver: 's3-ocac' | 'local-disk'
  bucket: string
  sizeBytes: number
  sha256: string
}

function signS3Request(
  method: string,
  endpoint: string,
  bucket: string,
  key: string,
  payloadHash: string,
  accessKey: string,
  secretKey: string,
): { url: string; headers: Record<string, string> } {
  const parsed = new URL(endpoint)
  const region = process.env.S3_REGION ?? 'ap-south-1'
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const canonicalUri = `/${bucket}/${key.replace(/^\/+/, '')}`
  const canonicalHeaders = `host:${parsed.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date'
  const canonicalRequest = [method, canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n')
  const scope = `${dateStamp}/${region}/s3/aws4_request`
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n')

  const kDate = createHmac('sha256', `AWS4${secretKey}`).update(dateStamp).digest()
  const kRegion = createHmac('sha256', kDate).update(region).digest()
  const kService = createHmac('sha256', kRegion).update('s3').digest()
  const kSigning = createHmac('sha256', kService).update('aws4_request').digest()
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  return {
    url: `${parsed.origin}${canonicalUri}`,
    headers: {
      'x-amz-date': amzDate,
      'x-amz-content-sha256': payloadHash,
      Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  }
}

/**
 * Stores an uploaded document or media asset in OCAC/S3 object storage when configured,
 * falling back to local disk storage in development.
 */
export async function putObject(
  key: string,
  body: Buffer,
  contentType = 'application/octet-stream',
): Promise<StoredObjectResult> {
  const safeKey = key.replace(/\.\./g, '_').replace(/^\/+/, '')
  const sha256 = createHash('sha256').update(body).digest('hex')
  const endpoint = process.env.S3_ENDPOINT?.trim()
  const bucket = process.env.S3_BUCKET?.trim()
  const accessKey = process.env.S3_ACCESS_KEY?.trim()
  const secretKey = process.env.S3_SECRET_KEY?.trim()

  if (endpoint && bucket && accessKey && secretKey) {
    const signed = signS3Request('PUT', endpoint, bucket, safeKey, sha256, accessKey, secretKey)
    const res = await fetch(signed.url, {
      method: 'PUT',
      headers: { ...signed.headers, 'Content-Type': contentType },
      body: new Uint8Array(body),
    })
    if (!res.ok) {
      throw new Error(`Object storage PUT failed (${res.status})`)
    }
    return { key: safeKey, driver: 's3-ocac', bucket, sizeBytes: body.length, sha256 }
  }

  const localPath = path.resolve('data', 'uploads', safeKey)
  await mkdir(path.dirname(localPath), { recursive: true })
  await writeFile(localPath, body)
  return { key: safeKey, driver: 'local-disk', bucket: 'local-uploads', sizeBytes: body.length, sha256 }
}

/**
 * Reads an object from OCAC/S3 object storage when configured, or local disk otherwise.
 */
export async function getObject(key: string): Promise<Buffer> {
  const safeKey = key.replace(/\.\./g, '_').replace(/^\/+/, '')
  const endpoint = process.env.S3_ENDPOINT?.trim()
  const bucket = process.env.S3_BUCKET?.trim()
  const accessKey = process.env.S3_ACCESS_KEY?.trim()
  const secretKey = process.env.S3_SECRET_KEY?.trim()

  if (endpoint && bucket && accessKey && secretKey) {
    const emptyHash = createHash('sha256').update('').digest('hex')
    const signed = signS3Request('GET', endpoint, bucket, safeKey, emptyHash, accessKey, secretKey)
    const res = await fetch(signed.url, { headers: signed.headers })
    if (!res.ok) {
      throw new Error(`Object storage GET failed (${res.status})`)
    }
    return Buffer.from(await res.arrayBuffer())
  }

  return readFile(path.resolve('data', 'uploads', safeKey))
}
