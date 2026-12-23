import 'dotenv/config'
import express from 'express'
import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma.js'
import { portalRouter } from '../src/routes/portalRoutes.js'
import { soapRouter } from '../src/routes/soapRoutes.js'

const app = express()
app.use(express.json())
app.use('/api/portal', portalRouter)
app.use('/api/soap', soapRouter)

afterAll(async () => {
  await prisma.$disconnect()
})

describe('Tasks 3 & 4: SOP PDFs, lesson media/audio, email, PKCS, and SOAP', () => {
  it('serves downloadable Odia and English Teacher SOP PDFs', async () => {
    const odia = await request(app).get('/api/portal/sop/teacher?lang=or')
    expect(odia.status).toBe(200)
    expect(odia.headers['content-type']).toContain('application/pdf')
    expect(Buffer.from(odia.body).toString('utf8', 0, 8)).toBe('%PDF-1.4')

    const en = await request(app).get('/api/portal/sop/teacher?lang=en')
    expect(en.status).toBe(200)
    expect(en.headers['content-disposition']).toContain('SIOS-Teacher-SOP-English.pdf')
  })

  it('serves lesson PDF, offline HTML pack, and WAV audiobook audio', async () => {
    const pdf = await request(app).get('/api/portal/lessons/sios-math/media?format=pdf')
    expect(pdf.status).toBe(200)
    expect(pdf.headers['content-type']).toContain('application/pdf')

    const offline = await request(app).get('/api/portal/lessons/sios-math/media?format=offline')
    expect(offline.status).toBe(200)
    expect(offline.text).toContain('SIOS ODISHA')

    const wav = await request(app).get('/api/portal/lessons/sios-math/audio')
    expect(wav.status).toBe(200)
    expect(wav.headers['content-type']).toContain('audio/wav')
    expect(Buffer.from(wav.body).toString('utf8', 0, 4)).toBe('RIFF')
  })

  it('dispatches email notifications and signs/verifies + encrypts/decrypts PKCS documents', async () => {
    const email = await request(app).post('/api/portal/notifications/email').send({
      to: 'teacher@sios.odisha.gov.in',
      subject: 'SIOS Term-1 SOP Published',
      body: 'Please review the updated blended learning SOP.',
      template: 'GENERAL_NOTICE',
    })
    expect(email.status).toBe(200)
    expect(email.body.ok).toBe(true)

    const signed = await request(app).post('/api/portal/documents/sign').send({
      content: 'USID:OD-SIOS-2026-00104|STATUS:VERIFIED',
    })
    expect(signed.status).toBe(200)
    expect(signed.body.signed.algorithm).toBe('RSA-SHA256')

    const verified = await request(app).post('/api/portal/documents/verify').send(signed.body.signed)
    expect(verified.status).toBe(200)
    expect(verified.body.valid).toBe(true)

    const enc = await request(app).post('/api/portal/documents/encrypt').send({
      plaintext: 'Confidential SIOS Learner Record',
    })
    expect(enc.status).toBe(200)
    expect(enc.body.envelope.algorithm).toBe('RSA-OAEP+AES-256-GCM')

    const dec = await request(app).post('/api/portal/documents/decrypt').send(enc.body.envelope)
    expect(dec.status).toBe(200)
    expect(dec.body.plaintext).toBe('Confidential SIOS Learner Record')
  })

  it('serves WSDL and handles SOAP VerifyUsid and GetCentreStatus requests', async () => {
    const wsdl = await request(app).get('/api/soap/wsdl')
    expect(wsdl.status).toBe(200)
    expect(wsdl.text).toContain('SiosOdishaService')

    const verifyRes = await request(app)
      .post('/api/soap/sios')
      .set('Content-Type', 'text/xml')
      .send(`<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><VerifyUsid><usid>OD-SIOS-2026-00104</usid></VerifyUsid></soap:Body></soap:Envelope>`)
    expect(verifyRes.status).toBe(200)
    expect(verifyRes.text).toContain('<sios:found>true</sios:found>')
    expect(verifyRes.text).toContain('<sios:status>VERIFIED</sios:status>')

    const statusRes = await request(app)
      .post('/api/soap/sios')
      .set('Content-Type', 'text/xml')
      .send(`<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><GetCentreStatus/></soap:Body></soap:Envelope>`)
    expect(statusRes.status).toBe(200)
    expect(statusRes.text).toContain('<sios:state>Odisha</sios:state>')
  })
})
