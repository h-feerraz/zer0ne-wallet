import type { PrismaClient } from '../generated/prisma/client'

// Provisional (#3): proves the path app → database.
export async function readGreeting(db: PrismaClient): Promise<string | null> {
  const greeting = await db.greeting.findFirst({ orderBy: { id: 'asc' } })
  return greeting?.message ?? null
}
