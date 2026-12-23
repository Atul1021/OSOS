import 'dotenv/config'
import { prisma } from '../src/lib/prisma.js'
import { seedRbac } from '../src/services/rbacSeedService.js'

seedRbac()
  .then((summary) => {
    console.log('SIOS RBAC seeded:', summary)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
