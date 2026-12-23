import express, { Router } from 'express'
import { prisma } from '../lib/prisma.js'

export const soapRouter = Router()

soapRouter.use(express.text({ type: ['text/xml', 'application/soap+xml', 'application/xml', 'text/plain'] }))

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function extractTag(xml: string, tagName: string): string | null {
  const match = xml.match(new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${tagName}[^>]*>([^<]+)</(?:[a-zA-Z0-9_-]+:)?${tagName}>`, 'i'))
  return match?.[1]?.trim() ?? null
}

function soapEnvelope(innerXml: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:sios="http://sios.odisha.gov.in/soap">
  <soap:Body>
    ${innerXml}
  </soap:Body>
</soap:Envelope>`
}

soapRouter.get('/wsdl', (_req, res) => {
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<definitions name="SiosOdishaService" targetNamespace="http://sios.odisha.gov.in/soap"
  xmlns="http://schemas.xmlsoap.org/wsdl/"
  xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"
  xmlns:tns="http://sios.odisha.gov.in/soap"
  xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <portType name="SiosOdishaPortType">
    <operation name="VerifyUsid"/>
    <operation name="GetCentreStatus"/>
  </portType>
</definitions>`)
})

soapRouter.post('/sios', async (req, res) => {
  const body = typeof req.body === 'string' ? req.body : ''

  if (/VerifyUsid/i.test(body)) {
    const usid = extractTag(body, 'usid')
    if (!usid) {
      res.status(400).type('application/xml').send(
        soapEnvelope(`<soap:Fault><faultcode>soap:Client</faultcode><faultstring>Missing usid element</faultstring></soap:Fault>`),
      )
      return
    }
    const enrolment = await prisma.portalEnrolment.findFirst({ where: { usid } })
    res.type('application/xml').send(
      soapEnvelope(`<sios:VerifyUsidResponse>
      <sios:found>${Boolean(enrolment)}</sios:found>
      <sios:usid>${xmlEscape(usid)}</sios:usid>
      <sios:status>${xmlEscape(enrolment?.status ?? 'NOT_FOUND')}</sios:status>
      <sios:applicantName>${xmlEscape(enrolment?.applicantName ?? '')}</sios:applicantName>
      <sios:centreName>${xmlEscape(enrolment?.centreName ?? '')}</sios:centreName>
    </sios:VerifyUsidResponse>`),
    )
    return
  }

  if (/GetCentreStatus/i.test(body)) {
    const totalCentres = await prisma.school.count()
    const totalEnrolments = await prisma.portalEnrolment.count()
    res.type('application/xml').send(
      soapEnvelope(`<sios:GetCentreStatusResponse>
      <sios:state>Odisha</sios:state>
      <sios:centresCount>${totalCentres}</sios:centresCount>
      <sios:enrolmentsCount>${totalEnrolments}</sios:enrolmentsCount>
      <sios:timestamp>${new Date().toISOString()}</sios:timestamp>
    </sios:GetCentreStatusResponse>`),
    )
    return
  }

  res.status(400).type('application/xml').send(
    soapEnvelope(`<soap:Fault><faultcode>soap:Client</faultcode><faultstring>Unsupported SOAP operation</faultstring></soap:Fault>`),
  )
})
