import 'dotenv/config'
import { hash } from 'argon2'
import { prisma } from '../src/lib/prisma.js'

const databaseUrl = process.env.DATABASE_URL || process.env.SIOS_DATABASE_URL
const database = databaseUrl ? new URL(databaseUrl) : null
if (
  process.env.NODE_ENV === 'production'
  || !database
  || !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname)
  || !/^\/SIOS(?:_(?:test|demo))?$/.test(database.pathname)
) {
  throw new Error('Seed this public demo account only in a local SIOS pilot database.')
}

const id = 'sios-local-mobile-demo-student'
const email = 'demo.student@sios.example'
const passwordHash = await hash('SiosDemo2026!')

try {
  const role = await prisma.role.findUniqueOrThrow({ where: { code: 'SIOS_LEARNER' } })
  if (!role.organizationId || role.category !== 'SIOS' || role.status !== 'ACTIVE') {
    throw new Error('Seed the local SIOS pilot learner role first.')
  }
  await prisma.user.upsert({
    where: { id },
    create: {
      id,
      email,
      passwordHash,
      status: 'ACTIVE',
      profile: {
        create: { firstName: 'Demo', lastName: 'Student', displayName: 'Demo Student' },
      },
      roleAssignments: {
        create: { roleId: role.id, organizationId: role.organizationId },
      },
    },
    update: { passwordHash, passwordChangedAt: new Date() },
  })
  console.log('Local mobile demo student is ready.')
} finally {
  await prisma.$disconnect()
}
