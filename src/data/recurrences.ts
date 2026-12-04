import { Prisma } from '../generated/prisma/client'
import type { PrismaClient } from '../generated/prisma/client'
import { addDays } from '../projection/calendar'
import { occurrences } from '../recurrence/occurrences'
import type { RecurrenceRecord } from '../recurrence/expand'
import { toEntry, type Entry } from './entries'

export type RecurrenceInput = Omit<RecurrenceRecord, 'id'>

export const toRecord = (row: {
  id: string
  type: RecurrenceRecord['type']
  amountCents: number
  description: string
  startDate: Date
  intervalCount: number
  intervalUnit: RecurrenceRecord['every']['unit']
  endDate: Date | null
  anchorDay: number | null
}): RecurrenceRecord => ({
  id: row.id,
  type: row.type,
  amountCents: row.amountCents,
  description: row.description,
  startDate: row.startDate.toISOString().slice(0, 10),
  every: { count: row.intervalCount, unit: row.intervalUnit },
  endDate: row.endDate?.toISOString().slice(0, 10) ?? null,
  anchorDay: row.anchorDay,
})

export const asDate = (day: string) => new Date(`${day}T00:00:00Z`)

// Every function takes the id of the session user and only touches that user's rows.

export function recurrenceData(input: RecurrenceInput) {
  return {
    type: input.type,
    amountCents: input.amountCents,
    description: input.description,
    startDate: asDate(input.startDate),
    intervalCount: input.every.count,
    intervalUnit: input.every.unit,
    endDate: input.endDate ? asDate(input.endDate) : null,
    anchorDay: input.anchorDay,
  }
}

export async function createRecurrence(db: PrismaClient, userId: string, input: RecurrenceInput): Promise<RecurrenceRecord> {
  const row = await db.recurrence.create({ data: { userId, ...recurrenceData(input) } })
  return toRecord(row)
}

export async function listRecurrences(db: PrismaClient, userId: string): Promise<RecurrenceRecord[]> {
  const rows = await db.recurrence.findMany({ where: { userId, cardRule: null }, orderBy: { createdAt: 'asc' } })
  return rows.map(toRecord)
}

// Deletes the rule and, with it, every occurrence not yet acted on. Entries already confirmed stay,
// as plain entries: the money did move.
export async function deleteRecurrence(db: PrismaClient, userId: string, id: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    if (!(await tx.recurrence.findFirst({ where: { id, userId, cardRule: null }, select: { id: true } }))) return false
    // Planned entries of edited occurrences go with the rule; the confirmed ones stay.
    await tx.entry.deleteMany({ where: { recurrenceId: id, status: 'planned' } })
    // The foreign key clears recurrenceId; clear the occurrence date too, so no leftover points at a deleted rule.
    await tx.entry.updateMany({ where: { recurrenceId: id }, data: { occurrenceDate: null } })
    await tx.recurrence.delete({ where: { id } })
    return true
  })
}

// The check on one occurrence: it gets an entry of its own, from the rule, with the real date
// and amount. Returns null when the rule is not the user's, the date is not an occurrence of it,
// or that occurrence already has its entry.
export async function confirmOccurrence(
  db: PrismaClient,
  userId: string,
  input: { recurrenceId: string; occurrenceDate: string; date: string; amountCents: number },
): Promise<Entry | null> {
  try {
    return await db.$transaction(async (tx) => {
      const rule = await tx.recurrence.findFirst({ where: { id: input.recurrenceId, userId, cardRule: null } })
      if (!rule) return null
      const isOccurrence = occurrences(toRecord(rule), input.occurrenceDate, addDays(input.occurrenceDate, 1)).includes(input.occurrenceDate)
      if (!isOccurrence) return null

      const occurrenceDate = asDate(input.occurrenceDate)
      const key = { recurrenceId: rule.id, occurrenceDate }
      if (await tx.recurrenceSkip.findUnique({ where: { recurrenceId_occurrenceDate: key } })) return null

      const row = await tx.entry.create({
        data: {
          ...key,
          userId,
          type: rule.type,
          description: rule.description,
          status: 'confirmed',
          date: asDate(input.date),
          amountCents: input.amountCents,
        },
      })
      return toEntry(row)
    }, { isolationLevel: 'Serializable' })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null
    throw error
  }
}
