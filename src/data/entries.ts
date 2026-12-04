import type { PrismaClient } from '../generated/prisma/client'
import type { EntryType } from '../projection/todays-balance'

export type EntryInput = {
  type: EntryType
  /** Calendar day as 'YYYY-MM-DD'. */
  date: string
  /** Integer cents, positive. */
  amountCents: number
  description: string
}

const toEntry = (row: {
  id: string
  type: EntryType
  status: 'planned' | 'confirmed'
  date: Date
  amountCents: number
  description: string
}) => ({
  id: row.id,
  type: row.type,
  status: row.status,
  date: row.date.toISOString().slice(0, 10),
  amountCents: row.amountCents,
  description: row.description,
})

export type Entry = ReturnType<typeof toEntry>

// Every function takes the id of the session user and only touches that user's rows.

export async function createEntry(db: PrismaClient, userId: string, input: EntryInput): Promise<Entry> {
  const row = await db.entry.create({
    data: { ...input, date: new Date(`${input.date}T00:00:00Z`), userId },
  })
  return toEntry(row)
}

export async function listEntries(db: PrismaClient, userId: string): Promise<Entry[]> {
  const rows = await db.entry.findMany({ where: { userId }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] })
  return rows.map(toEntry)
}

export async function updateEntry(
  db: PrismaClient,
  userId: string,
  id: string,
  changes: Partial<EntryInput>,
): Promise<boolean> {
  const { date, ...rest } = changes
  const { count } = await db.entry.updateMany({
    where: { id, userId },
    data: { ...rest, ...(date && { date: new Date(`${date}T00:00:00Z`) }) },
  })
  return count > 0
}

export async function deleteEntry(db: PrismaClient, userId: string, id: string): Promise<boolean> {
  const { count } = await db.entry.deleteMany({ where: { id, userId } })
  return count > 0
}
