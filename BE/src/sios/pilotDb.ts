import { PrismaClient } from '@prisma/client'

export function openPilotDatabase(url: string) {
  return new PrismaClient({ datasourceUrl: url })
}
