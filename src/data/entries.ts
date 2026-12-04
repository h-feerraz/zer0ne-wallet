import type { PrismaClient } from '../generated/prisma/client'
import type { EntryStatus, EntryType } from '../entries/entry-types'

export type EntryInput = {
  type: EntryType
  /** Calendar day as 'YYYY-MM-DD'. */
  date: string
  /** Integer cents, positive. */
  amountCents: number
  description: string
}

export const toEntry = (row: {
  id: string
  type: EntryType
  status: EntryStatus
  date: Date
  amountCents: number
  description: string
  recurrenceId: string | null
  occurrenceDate: Date | null
}) => ({
  id: row.id,
  type: row.type,
  status: row.status,
  date: row.date.toISOString().slice(0, 10),
  amountCents: row.amountCents,
  description: row.description,
  recurrenceId: row.recurrenceId,
  occurrenceDate: row.occurrenceDate?.toISOString().slice(0, 10) ?? null,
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
  const { count } = await db.entry.updateMany({
    where: { id, userId },
    data: {
      type: changes.type,
      amountCents: changes.amountCents,
      description: changes.description,
      date: changes.date ? new Date(`${changes.date}T00:00:00Z`) : undefined,
    },
  })
  return count > 0
}

// An entry that stands in for a checked occurrence cannot be deleted alone: the calculated
// occurrence would come back as overdue. Delete the recurrence instead (ADR 0002).
export async function deleteEntry(db: PrismaClient, userId: string, id: string): Promise<boolean> {
  const { count } = await db.entry.deleteMany({ where: { id, userId, recurrenceId: null } })
  return count > 0
}

// The check: the money really moved, on this date and for this amount.
export async function confirmEntry(
  db: PrismaClient,
  userId: string,
  id: string,
  actual: { date: string; amountCents: number },
): Promise<boolean> {
  const { count } = await db.entry.updateMany({
    where: { id, userId },
    data: { status: 'confirmed', date: new Date(`${actual.date}T00:00:00Z`), amountCents: actual.amountCents },
  })
  return count > 0
}

// Undo the check while keeping the last dates and values the owner entered.
export async function undoEntryCheck(db: PrismaClient, userId: string, id: string): Promise<boolean> {
  const { count } = await db.entry.updateMany({ where: { id, userId, status: 'confirmed' }, data: { status: 'planned' } })
  return count > 0
}
