import 'dotenv/config'
import cookieParser from 'cookie-parser'
import express from 'express'
import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'
import { decryptPii, encryptPii, maskPii } from '../src/lib/piiCrypto.js'
import { prisma } from '../src/lib/prisma.js'
import { authRouter } from '../src/routes/authRoutes.js'
import { portalRouter } from '../src/routes/portalRoutes.js'

const app = express()
app.use(cookieParser('test-secret'))
app.use(express.json())
app.use('/api/auth', authRouter)
app.use('/api/portal', portalRouter)

const testEmail = `test-auth-${Date.now()}@sios.odisha.gov.in`
const pw1 = 'Sios@2026!Pass'
const pw2 = 'Sios@2026!Next'

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: testEmail } }).catch(() => null)
  await prisma.$disconnect()
})

describe('Task 1: PII encryption, DB auth policies, and multer upload', () => {
  it('encrypts and decrypts PII with AES-256-GCM', () => {
    const encrypted = encryptPii('9876543210')
    expect(encrypted.startsWith('v1:')).toBe(true)
    expect(encrypted).not.toContain('9876543210')
    expect(decryptPii(encrypted)).toBe('9876543210')
    expect(maskPii('9876543210')).toBe('******3210')
  })

  it('registers, enforces password history, and locks out after 5 failed attempts', async () => {
    const agent = request.agent(app)

    const reg = await agent.post('/api/auth/register').send({
      email: testEmail,
      password: pw1,
      firstName: 'Asha',
      lastName: 'Patel',
      phone: '9876543210',
      roleId: 'teacher',
    })
    expect(reg.status).toBe(201)
    expect(reg.body.ok).toBe(true)
    expect(reg.body.user.roleId).toBe('teacher')
    expect(reg.body.user.phoneMasked).toBe('******3210')

    const me = await agent.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.user.email).toBe(testEmail)

    const reuse = await agent.post('/api/auth/change-password').send({
      currentPassword: pw1,
      newPassword: pw1,
    })
    expect(reuse.status).toBe(400)

    const changed = await agent.post('/api/auth/change-password').send({
      currentPassword: pw1,
      newPassword: pw2,
    })
    expect(changed.status).toBe(200)

    for (let i = 0; i < 4; i++) {
      const bad = await request(app).post('/api/auth/login').send({ email: testEmail, password: 'WrongPassword1!' })
      expect(bad.status).toBe(401)
    }
    const locked = await request(app).post('/api/auth/login').send({ email: testEmail, password: 'WrongPassword1!' })
    expect(locked.status).toBe(423)
  })

  it('accepts multipart document upload via multer on POST /api/portal/enrolments', async () => {
    const res = await request(app)
      .post('/api/portal/enrolments')
      .field('applicantName', 'Ramesh Jena')
      .field('role', 'LEARNER')
      .field('centreName', 'SIOS Study Centre Khordha-01')
      .field('district', 'Khordha')
      .field('documentType', 'AADHAAR')
      .field('documentRef', '1234-5678-9012')
      .attach('document', Buffer.from('%PDF-1.4 synthetic test pdf'), {
        filename: 'aadhaar-scan.pdf',
        contentType: 'application/pdf',
      })

    expect(res.status).toBe(201)
    expect(res.body.ok).toBe(true)
    expect(res.body.item.uploadedFile.originalName).toBe('aadhaar-scan.pdf')
    expect(res.body.item.documentRef).toBe('**********9012')
    expect(res.body.item.documentRefEncrypted.startsWith('v1:')).toBe(true)
  })
})
