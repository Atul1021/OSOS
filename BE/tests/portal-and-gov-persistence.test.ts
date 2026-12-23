import 'dotenv/config'
import express from 'express'
import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma.js'
import { govRouter } from '../src/routes/govRoutes.js'
import { portalRouter } from '../src/routes/portalRoutes.js'

const app = express()
app.use(express.json())
app.use('/api/portal', portalRouter)
app.use('/api/gov', govRouter)

const createdTicketIds: string[] = []
const testUdise = `UDISE-TEST-${Date.now()}`

afterAll(async () => {
  if (createdTicketIds.length > 0) {
    await prisma.portalHelpdeskTicket.deleteMany({ where: { id: { in: createdTicketIds } } }).catch(() => null)
  }
  await prisma.school.deleteMany({ where: { udiseCode: testUdise } }).catch(() => null)
  await prisma.$disconnect()
})

describe('Task 2: PostgreSQL persistence for portal and gov routes', () => {
  it('reads seeded curriculum and persists new helpdesk ticket in PostgreSQL', async () => {
    const cur = await request(app).get('/api/portal/curriculum')
    expect(cur.status).toBe(200)
    expect(cur.body.ok).toBe(true)
    expect(cur.body.totalLessons).toBe(300)

    const createTkt = await request(app).post('/api/portal/helpdesk/tickets').send({
      title: 'Test PostgreSQL persisted helpdesk ticket',
      category: 'Software',
      channel: 'Web',
    })
    expect(createTkt.status).toBe(201)
    createdTicketIds.push(createTkt.body.ticket.id)

    const list = await request(app).get('/api/portal/helpdesk')
    expect(list.status).toBe(200)
    expect(list.body.tickets.some((t: { id: string }) => t.id === createTkt.body.ticket.id)).toBe(true)
  })

  it('persists bulk CSV school imports and BulkImportJob in PostgreSQL', async () => {
    const imp = await request(app).post('/api/gov/bulk-import').send({
      fileName: 'odisha-test.csv',
      uploadedBy: 'MIS Test',
      rows: [
        {
          udiseCode: testUdise,
          name: 'SIOS Test High School',
          districtId: 'KHORDHA',
          blockId: 'BHUBANESWAR',
          principalName: 'Test Principal',
        },
      ],
    })
    expect(imp.status).toBe(201)
    expect(imp.body.ok).toBe(true)
    expect(imp.body.importedCount).toBe(1)

    const schools = await request(app).get('/api/gov/schools')
    expect(schools.status).toBe(200)
    expect(schools.body.items.some((s: { udiseCode: string }) => s.udiseCode === testUdise)).toBe(true)

    const jobs = await request(app).get('/api/gov/import-jobs')
    expect(jobs.status).toBe(200)
    expect(jobs.body.items.some((j: { fileName: string }) => j.fileName === 'odisha-test.csv')).toBe(true)
  })
})
