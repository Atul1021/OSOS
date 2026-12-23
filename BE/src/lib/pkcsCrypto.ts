import {
  createCipheriv,
  createDecipheriv,
  createSign,
  createVerify,
  generateKeyPairSync,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
} from 'node:crypto'

const keyPair = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
})

export interface PkcsSignedDocument {
  algorithm: 'RSA-SHA256'
  format: 'PKCS8/SPKI-DETACHED'
  payloadBase64: string
  signatureBase64: string
  publicKeyPem: string
  signedAt: string
}

export interface PkcsEncryptedEnvelope {
  algorithm: 'RSA-OAEP+AES-256-GCM'
  encryptedKeyBase64: string
  ivBase64: string
  authTagBase64: string
  ciphertextBase64: string
}

export function signDocumentPkcs(content: string | Buffer): PkcsSignedDocument {
  const buf = typeof content === 'string' ? Buffer.from(content, 'utf8') : content
  const signer = createSign('RSA-SHA256')
  signer.update(buf)
  signer.end()
  const signature = signer.sign(keyPair.privateKey)
  return {
    algorithm: 'RSA-SHA256',
    format: 'PKCS8/SPKI-DETACHED',
    payloadBase64: buf.toString('base64'),
    signatureBase64: signature.toString('base64'),
    publicKeyPem: keyPair.publicKey,
    signedAt: new Date().toISOString(),
  }
}

export function verifyDocumentPkcs(doc: {
  payloadBase64: string
  signatureBase64: string
  publicKeyPem?: string
}): boolean {
  const verifier = createVerify('RSA-SHA256')
  verifier.update(Buffer.from(doc.payloadBase64, 'base64'))
  verifier.end()
  return verifier.verify(doc.publicKeyPem || keyPair.publicKey, Buffer.from(doc.signatureBase64, 'base64'))
}

export function encryptEnvelopePkcs(plaintext: string | Buffer): PkcsEncryptedEnvelope {
  const buf = typeof plaintext === 'string' ? Buffer.from(plaintext, 'utf8') : plaintext
  const dek = randomBytes(32)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', dek, iv)
  const ciphertext = Buffer.concat([cipher.update(buf), cipher.final()])
  const authTag = cipher.getAuthTag()
  const encryptedKey = publicEncrypt(keyPair.publicKey, dek)

  return {
    algorithm: 'RSA-OAEP+AES-256-GCM',
    encryptedKeyBase64: encryptedKey.toString('base64'),
    ivBase64: iv.toString('base64'),
    authTagBase64: authTag.toString('base64'),
    ciphertextBase64: ciphertext.toString('base64'),
  }
}

export function decryptEnvelopePkcs(envelope: PkcsEncryptedEnvelope): string {
  const dek = privateDecrypt(keyPair.privateKey, Buffer.from(envelope.encryptedKeyBase64, 'base64'))
  const decipher = createDecipheriv(
    'aes-256-gcm',
    dek,
    Buffer.from(envelope.ivBase64, 'base64'),
  )
  decipher.setAuthTag(Buffer.from(envelope.authTagBase64, 'base64'))
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertextBase64, 'base64')),
    decipher.final(),
  ])
  return decrypted.toString('utf8')
}
