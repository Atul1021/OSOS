import { readFileSync } from 'node:fs'
import express from 'express'
import request from 'supertest'
import { afterAll, expect, test } from 'vitest'
import { openPilotDatabase } from '../src/sios/pilotDb.js'
import { createPilotRouter } from '../src/sios/pilotRouter.js'

const databaseUrl = process.env.SIOS_TEST_DATABASE_URL
const credentialsPath = process.env.SIOS_TEST_CREDENTIALS_PATH
const ready = !!databaseUrl && !!credentialsPath
if (ready && !new URL(databaseUrl).pathname.endsWith('/SIOS_test')) {
  throw new Error('Use a fresh restored copy named SIOS_test.')
}
const db = ready ? openPilotDatabase(databaseUrl) : undefined
afterAll(async () => db?.$disconnect())

test.skipIf(!ready)('enrols a learner, enforces centre isolation, publishes and grades the unit, and reports a resolved ticket', async () => {
  const app = express()
  app.use(express.json())
  app.use('/api/sios', createPilotRouter(db!))
  const api = '/api/sios'
  const passwords = new Map(readFileSync(credentialsPath!, 'utf8').trim().split('\n').map((line) => {
    const [email, password] = line.trim().split(/\s+/)
    return [email, password]
  }))

  async function login(email: string) {
    const agent = request.agent(app)
    await agent.post(`${api}/login`).send({ email, password: passwords.get(email) }).expect(200)
    return agent
  }

  await request(app).get(`${api}/workspace`).expect(401)
  const learner = await login('learner@sios.example')
  const centre = await login('centre@sios.example')
  const other = await login('other-centre@sios.example')
  const teacher = await login('teacher@sios.example')
  const state = await login('reviewer@sios.example')
  const { body: application } = await learner.post(`${api}/applications`).send({ evidenceType: 'TRANSFER_CERTIFICATE' }).expect(201)
  await learner.get(`${api}/unit/offline`).expect(403)
  await other.get(`${api}/applications/${application.id}`).expect(404)
  await other.post(`${api}/applications/${application.id}/verify`).send({ evidenceReviewed: true }).expect(404)
  await teacher.post(`${api}/applications/${application.id}/verify`).send({ evidenceReviewed: true }).expect(403)
  await centre.post(`${api}/applications/${application.id}/verify`).send({ evidenceReviewed: true }).expect(200)
  await centre.post(`${api}/applications/${application.id}/verify`).send({ evidenceReviewed: true }).expect(200)
  await centre.post(`${api}/applications/${application.id}/bse-roll`).send({ roll: 'DEMO-1001' }).expect(200)
  await state.post(`${api}/unit/release`).send({ action: 'publish' }).expect(409)
  await teacher.post(`${api}/unit/release`).send({ action: 'submit' }).expect(200)
  await teacher.post(`${api}/unit/release`).send({ action: 'approve' }).expect(403)
  await state.post(`${api}/unit/release`).send({ action: 'approve' }).expect(200)
  await state.post(`${api}/unit/release`).send({ action: 'publish' }).expect(200)
  await learner.post(`${api}/unit/assessment`).send({ answers: [1, 2] }).expect(409)

  const offline = await learner.get(`${api}/unit/offline`).expect('Content-Type', /html/).expect(200)
  expect(offline.text).toContain('lang="or"')
  expect(offline.text).toContain('ଉଭୟ ପାର୍ଶ୍ୱରୁ')
  expect(offline.text).not.toMatch(/https?:\/\/|<script|<link/)
  const [attendance, repeatedAttendance] = await Promise.all([
    learner.post(`${api}/unit/attendance`).send({}).expect(200),
    learner.post(`${api}/unit/attendance`).send({}).expect(200),
  ])
  expect(repeatedAttendance.body.markedAt).toBe(attendance.body.markedAt)
  const assessment = await learner.get(`${api}/unit/assessment`).expect(200)
  expect(assessment.body[0]).not.toHaveProperty('correct')
  const assessmentResult = await learner.post(`${api}/unit/assessment`).send({ answers: [1, 2] }).expect(200)
  expect(assessmentResult.body.score).toBe(100)
  const retry = await learner.post(`${api}/unit/assessment`).send({ answers: [0, 0] }).expect(200)
  expect(retry.body.score).toBe(100)

  for (const [locale, text] of [
    ['en', 'Subtract 5 from both sides.'],
    ['hi', 'दोनों पक्षों से 5 घटाएँ।'],
    ['or', 'ଉଭୟ ପାର୍ଶ୍ୱରୁ ୫ ବିୟୋଗ କରିବା।'],
  ] as const) {
    const translated = await learner.get(`${api}/workspace?lang=${locale}`).expect('Content-Language', locale).expect(200)
    expect(translated.body.unit.steps[1].caption).toBe(text)
    const download = await learner.get(`${api}/unit/offline?lang=${locale}`).expect(200)
    expect(download.text).toContain(text)
    expect(download.text).toContain(`lang="${locale}"`)
    const quiz = await learner.get(`${api}/unit/assessment?lang=${locale}`).expect(200)
    expect(quiz.body.map((question: { id: string }) => question.id)).toEqual(['q1', 'q2'])
    const result = await learner.get(`${api}/unit/assessment/result?lang=${locale}`).expect(200)
    expect(result.body.score).toBe(100)
    expect(result.body.feedback.every((item: { correct: boolean }) => item.correct)).toBe(true)
  }

  const audiences = await Promise.all([learner, teacher, centre, state].map((agent) =>
    agent.get(`${api}/workspace`).expect(200)))
  for (const { body } of audiences) {
    expect(body.applications[0]).toMatchObject({
      usid: expect.stringMatching(/^DEMO-OD-/), bseRoll: 'DEMO-1001', score: 100, attendedAt: attendance.body.markedAt,
    })
  }
  const otherWorkspace = await other.get(`${api}/workspace`).expect(200)
  expect(otherWorkspace.body.applications).toEqual([])

  const ticket = await centre.post(`${api}/tickets`).send({ title: 'Synthetic offline download issue' }).expect(201)
  await other.post(`${api}/tickets/${ticket.body.id}/resolve`).send({ note: 'Issue closed' }).expect(403)
  await state.post(`${api}/tickets/${ticket.body.id}/resolve`).send({ note: 'Verified download on the pilot device' }).expect(200)
  const report = await state.get(`${api}/workspace`).expect(200)
  expect(report.body.tickets[0]).toMatchObject({ status: 'RESOLVED', ticketNo: ticket.body.ticketNo })
  expect(Date.parse(report.body.tickets[0].resolvedAt)).toBeLessThan(Date.parse(report.body.tickets[0].slaDueAt))

  await learner.post(`${api}/logout`).send({}).expect(200)
  await learner.get(`${api}/workspace`).expect(401)
})
