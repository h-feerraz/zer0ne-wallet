import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'
import { appDatabaseUrl } from './database-url'

export function createDbClient(connectionString = appDatabaseUrl()) {
  // Serverless functions each hold their own pool; keep it small so Supabase's pooler is not exhausted.
  const max = process.env.VERCEL ? 1 : 10
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max }) })
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

// Reuse one client across hot reloads in development.
export const db = globalForPrisma.prisma ?? createDbClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
