import { PrismaClient } from '../generated/client/client'
export const database = new PrismaClient()

export type { Prisma } from '../generated/client/client'
