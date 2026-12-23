import 'dotenv/config'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { hash } from 'argon2'
import cookieParser from 'cookie-parser'
import express from 'express'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../src/lib/prisma.js'
import { portalRouter } from '../src/routes/portalRoutes.js'
import { siosMobileRouter } from '../src/routes/siosMobileRoutes.js'
import { sendTransactionalSms } from '../src/services/smsService.js'

vi.mock('../src/services/smsService.js', () => ({ sendTransactionalSms: vi.fn() }))

const app = express()
app.use(cookieParser(), express.json())
app.use('/mobile', siosMobileRouter)
app.use('/portal', portalRouter)

const sms = vi.mocked(sendTransactionalSms)
const userIds: string[] = []
const requestIds: string[] = []
const studentNumber = '6000000142'
const uploadNumber = '6000000143'

beforeEach(() => {
  vi.stubEnv('SMS_GATEWAY_URL', 'https://sms.example.invalid')
  vi.stubEnv('SMS_GATEWAY_KEY', 'test-gateway-only')
  vi.stubEnv('SIOS_MOBILE_SECRET', 'test-only-stable-mobile-secret')
  sms.mockReset()
  sms.mockResolvedValue({
    ok: true, provider: 'gateway-rest', template: 'OTP', messageId: 'mock', mobileMasked: '******0142',
    dndBypass: true, dispatchedAt: new Date().toISOString(),
  })
})

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  await prisma.siosMobileOtp.deleteMany({ where: { requestId: { in: requestIds } } })
  await prisma.$disconnect()
  vi.unstubAllEnvs()
})

async function otp(mobile: string, purpose: 'enrollment' | 'sign-in') {
  const requested = await request(app).post('/mobile/otp/request').send({ mobile, purpose })
  expect(requested.status).toBe(200)
  const requestId = requested.body.requestId as string
  requestIds.push(requestId)
  expect(requested.body).not.toHaveProperty('code')
  const code = sms.mock.lastCall?.[2].otp
  expect(code).toMatch(/^\d{6}$/)
  return { mobile, purpose, requestId, code: code! }
}

async function account(code: 'SIOS_LEARNER' | 'SIOS_STATE') {
  const org = await prisma.organization.upsert({
    where: { code: 'SIOS-ODISHA' },
    update: {},
    create: { code: 'SIOS-ODISHA', name: 'SIOS Odisha', orgType: 'STATE_DEPT', stateCode: 'OD' },
  })
  const role = await prisma.role.upsert({
    where: { code },
    update: {},
    create: { code, name: code, category: 'SIOS', organizationId: org.id },
  })
  const password = randomBytes(24).toString('base64url')
  const user = await prisma.user.create({
    data: {
      email: `mobile-test-${randomUUID()}@example.invalid`,
      status: 'ACTIVE',
      passwordHash: await hash(password),
      roleAssignments: { create: { roleId: role.id, organizationId: role.organizationId ?? org.id } },
    },
  })
  userIds.push(user.id)
  const cookie = randomBytes(32).toString('base64url')
  await prisma.refreshSession.create({
    data: { userId: user.id, familyId: randomUUID(), tokenHash: createHash('sha256').update(cookie).digest('hex'), expiresAt: new Date(Date.now() + 600_000) },
  })
  return { user, password, cookie: `sios_session=${cookie}` }
}

function enrollment(token: string, mobile: string, type: string) {
  return request(app).post('/mobile/enrollments').auth(token, { type: 'bearer' })
    .field('name', 'Student Test')
    .field('mobile', mobile)
    .field('dob', '2011-04-02')
    .field('district', 'Khordha')
    .field('centre', 'Test Centre')
    .field('documentType', type)
    .field('consent', 'true')
}

async function rememberApplicant(mobile: string, applicationId: string) {
  const row = await prisma.portalEnrolment.findUniqueOrThrow({ where: { id: applicationId } })
  userIds.push(row.mobileUserId!)
  expect(row.role).toBe('LEARNER')
  expect(row.mobileDobEncrypted).not.toContain('2011-04-02')
  expect(row.applicantName).toBe('Student Test')
  expect(row.centreName).toBe('Test Centre')
  expect(row.status).toBe('SUBMITTED')
  expect(row.usid).toBeNull()
  expect(mobile).toMatch(/^6\d{9}$/)
  return row
}

describe('SIOS student mobile access', () => {
  it('fails closed when SMS is unavailable and when a staff account tries password sign-in', async () => {
    vi.stubEnv('SMS_GATEWAY_KEY', '')
    const unavailable = await request(app).post('/mobile/otp/request').send({ mobile: studentNumber, purpose: 'enrollment' })
    expect(unavailable.status).toBe(503)
    expect(sms).not.toHaveBeenCalled()

    const staff = await account('SIOS_STATE')
    const denied = await request(app).post('/mobile/password').send({ email: staff.user.email, password: staff.password })
    expect(denied.status).toBe(403)
    expect(denied.body.code).toBe('STUDENT_ACCOUNT_REQUIRED')
    expect(denied.body).not.toHaveProperty('token')

    const student = await account('SIOS_LEARNER')
    const accepted = await request(app).post('/mobile/password').send({ email: student.user.email, password: student.password })
    expect(accepted.status).toBe(200)
    expect(accepted.body.token).toMatch(/^[\w-]{43}$/)
  })

  it('verifies OTP once, saves a pending application, and retrieves only a server-issued USID', async () => {
    const proof = await otp(studentNumber, 'enrollment')
    const wrongCode = proof.code === '000000' ? '000001' : '000000'
    expect((await request(app).post('/mobile/otp/verify').send({ ...proof, code: wrongCode })).status).toBe(401)
    const verified = await request(app).post('/mobile/otp/verify').send(proof)
    expect(verified.status).toBe(200)
    expect((await request(app).post('/mobile/otp/verify').send(proof)).status).toBe(401)

    const token = verified.body.verificationToken as string
    expect((await enrollment(token, studentNumber, 'APAAR').field('documentRef', '123')).status).toBe(400)
    const enrolled = await enrollment(token, studentNumber, 'APAAR').field('documentRef', '123456789012')
    expect(enrolled.status).toBe(201)
    expect(enrolled.body.student).toMatchObject({ applicationStatus: 'SUBMITTED', usid: null })
    const id = enrolled.body.student.applicationId as string
    const row = await rememberApplicant(studentNumber, id)
    expect(row.documentRef).toBe('********9012')
    expect((await enrollment(token, studentNumber, 'APAAR').field('documentRef', '123456789012')).status).toBe(401)

    const reviewer = await account('SIOS_STATE')
    vi.stubEnv('SIOS_MOBILE_REVIEWER_IDS', '')
    expect((await request(app).post(`/portal/enrolments/${id}/verify`).set('Cookie', reviewer.cookie)).status).toBe(403)
    vi.stubEnv('SIOS_MOBILE_REVIEWER_IDS', reviewer.user.id)
    const evidence = await request(app).get(`/portal/enrolments/${id}/evidence`).set('Cookie', reviewer.cookie)
    expect(evidence.status).toBe(200)
    expect(evidence.text).toBe('123456789012')
    const accepted = await request(app).post(`/portal/enrolments/${id}/verify`).set('Cookie', reviewer.cookie)
    expect(accepted.body.item.usid).toMatch(/^OD-SIOS-/)

    await prisma.siosMobileOtp.update({
      where: { requestId: proof.requestId }, data: { lastSentAt: new Date(Date.now() - 61_000) },
    })
    const signInProof = await otp(studentNumber, 'sign-in')
    const signedIn = await request(app).post('/mobile/otp/verify').send(signInProof)
    expect(signedIn.status).toBe(200)
    expect(signedIn.body.student).toMatchObject({ applicationStatus: 'VERIFIED', usid: accepted.body.item.usid })
    await request(app).post('/mobile/logout').auth(signedIn.body.token, { type: 'bearer' }).expect(200)
    await request(app).get('/mobile/session').auth(signedIn.body.token, { type: 'bearer' }).expect(401)
  })

  it('stores eligible uploaded documents in encrypted form', async () => {
    const verified = await request(app).post('/mobile/otp/verify').send(await otp(uploadNumber, 'enrollment'))
    const token = verified.body.verificationToken as string
    const payload = Buffer.from('%PDF-1.4\n%%EOF')
    expect((await enrollment(token, uploadNumber, 'CLASS_4_TC').attach('document', Buffer.from('invalid'), {filename: 'test.pdf', contentType: 'application/pdf'})).status).toBe(400)
    const result = await enrollment(token, uploadNumber, 'CLASS_4_TC')
      .attach('document', payload, { filename: 'test.pdf', contentType: 'application/pdf' })
    expect(result.status).toBe(201)
    const row = await rememberApplicant(uploadNumber, result.body.student.applicationId)
    expect(row.mobileDocumentEncrypted).toMatch(/^v1:/)
    expect(row.mobileDocumentEncrypted).not.toContain(payload.toString('base64'))
    await request(app).get(`/portal/enrolments/${row.id}/evidence`).expect(403)
  })
})
