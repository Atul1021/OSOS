import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { __siosPrisma?: PrismaClient }

export const prisma =
  globalForPrisma.__siosPrisma ??
  new PrismaClient({
    datasourceUrl: process.env.DATABASE_URL || process.env.SIOS_DATABASE_URL,
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__siosPrisma = prisma
}
