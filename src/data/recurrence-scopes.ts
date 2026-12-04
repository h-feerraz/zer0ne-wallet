import type { PrismaClient } from '../generated/prisma/client'
import { addDays } from '../projection/calendar'
import { allEditImpact, editAll as editAllRule, onlyThis, splitFrom, type EditImpact, type RecurrenceChanges } from '../recurrence/edit-scopes'
import type { RecurrenceRecord } from '../recurrence/expand'
import { occurrences } from '../recurrence/occurrences'
import { toEntry, type Entry } from './entries'
import { asDate, toRecord } from './recurrences'

// The three scopes of editing one occurrence of a recurrence (ADR 0002), plus deleting only one.
// Every function takes the id of the session user and only touches that user's rows.

type Db = Pick<PrismaClient, 'recurrence' | 'entry' | 'recurrenceSkip'>

const day = (date: Date) => date.toISOString().slice(0, 10)

// The user's rule, when `occurrenceDate` (if given) is one of its real occurrences.
async function findRule(db: Db, userId: string, recurrenceId: string, occurrenceDate?: string): Promise<RecurrenceRecord | null> {
  const row = await db.recurrence.findFirst({ where: { id: recurrenceId, userId, cardRule: null } })
  if (!row) return null
  const rule = toRecord(row)
  if (occurrenceDate !== undefined && !occurrences(rule, occurrenceDate, addDays(occurrenceDate, 1)).includes(occurrenceDate)) return null
  return rule
}

type Key = { recurrenceId: string; occurrenceDate: string }

// Only this occurrence: it gets an entry of its own (or, if it already has one, that entry is edited).
// Returns null for a rule that is not the user's, a date the rule does not produce, or a skipped one.
export async function editOnlyThis(db: PrismaClient, userId: string, input: Key & RecurrenceChanges & { date: string }): Promise<Entry | null> {
  return db.$transaction(async (tx) => {
    const rule = await findRule(tx, userId, input.recurrenceId, input.occurrenceDate)
    if (!rule) return null
    const where = { recurrenceId_occurrenceDate: { recurrenceId: rule.id, occurrenceDate: asDate(input.occurrenceDate) } }
    if (await tx.recurrenceSkip.findUnique({ where })) return null
    const { recurrenceId, occurrenceDate, status, date, ...values } = onlyThis(rule, input.occurrenceDate, input)
    void recurrenceId
    void occurrenceDate
    const data = { ...values, date: asDate(date) }
    const existing = await tx.entry.findUnique({ where })
    if (existing) return toEntry(await tx.entry.update({ where: { id: existing.id }, data }))
    return toEntry(
      await tx.entry.create({ data: { ...data, userId, status, recurrenceId: rule.id, occurrenceDate: asDate(input.occurrenceDate) } }),
    )
  })
}

// Delete only this occurrence: the rule keeps going, but this date is skipped. A planned entry that
// stood in for it goes away; a confirmed one stays (the money moved), so it cannot be skipped.
// Returns false when the occurrence is not the user's, is not real, or was already skipped.
export async function skipOccurrence(db: PrismaClient, userId: string, input: Key): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const rule = await findRule(tx, userId, input.recurrenceId, input.occurrenceDate)
    if (!rule) return false
    const where = { recurrenceId_occurrenceDate: { recurrenceId: rule.id, occurrenceDate: asDate(input.occurrenceDate) } }
    if (await tx.recurrenceSkip.findUnique({ where })) return false
    const linked = await tx.entry.findUnique({ where })
    if (linked?.status === 'confirmed') return false
    if (linked) await tx.entry.delete({ where: { id: linked.id } })
    await tx.recurrenceSkip.create({ data: { recurrenceId: rule.id, occurrenceDate: asDate(input.occurrenceDate) } })
    return true
  }, { isolationLevel: 'Serializable' })
}

export async function listSkips(db: PrismaClient, userId: string): Promise<Key[]> {
  const rows = await db.recurrenceSkip.findMany({ where: { recurrence: { userId } }, orderBy: [{ occurrenceDate: 'asc' }] })
  return rows.map((row) => ({ recurrenceId: row.recurrenceId, occurrenceDate: day(row.occurrenceDate) }))
}

// This one and the following: the rule ends the day before and a new one starts here. Links and skips
// from this occurrence on move to the new rule; confirmed entries keep their values. Returns the rule
// that now holds this occurrence, or null when the rule is not the user's or the date is not real.
export async function editFollowing(db: PrismaClient, userId: string, input: Key & RecurrenceChanges): Promise<RecurrenceRecord | null> {
  return db.$transaction(async (tx) => {
    const rule = await findRule(tx, userId, input.recurrenceId, input.occurrenceDate)
    if (!rule) return null
    const { ended, next } = splitFrom(rule, input.occurrenceDate, input)
    const { type, amountCents, description } = next
    if (!ended) {
      // Nothing earlier is left: the rule itself takes the new values, and so do its planned entries.
      await tx.entry.updateMany({ where: { userId, recurrenceId: rule.id, status: 'planned' }, data: { type, amountCents, description } })
      return toRecord(await tx.recurrence.update({ where: { id: rule.id }, data: { type, amountCents, description } }))
    }
    await tx.recurrence.update({ where: { id: rule.id }, data: { endDate: asDate(ended.endDate!) } })
    const created = await tx.recurrence.create({
      data: {
        userId,
        type: next.type,
        amountCents: next.amountCents,
        description: next.description,
        startDate: asDate(next.startDate),
        intervalCount: next.every.count,
        intervalUnit: next.every.unit,
        endDate: next.endDate ? asDate(next.endDate) : null,
        anchorDay: next.anchorDay,
      },
    })
    const from = { gte: asDate(input.occurrenceDate) }
    await tx.entry.updateMany({ where: { recurrenceId: rule.id, occurrenceDate: from }, data: { recurrenceId: created.id } })
    await tx.recurrenceSkip.updateMany({ where: { recurrenceId: rule.id, occurrenceDate: from }, data: { recurrenceId: created.id } })
    // "This one and the following" overrides earlier "only this" edits from here on, keeping their dates.
    // Confirmed entries keep the values that really happened.
    await tx.entry.updateMany({ where: { userId, recurrenceId: created.id, status: 'planned' }, data: { type, amountCents, description } })
    return toRecord(created)
  })
}

// All occurrences: the rule and every linked entry take the new values, the confirmed ones too.
// Dates stay as they are. Returns null when the rule is not the user's.
export async function editAll(db: PrismaClient, userId: string, input: { recurrenceId: string } & RecurrenceChanges): Promise<RecurrenceRecord | null> {
  return db.$transaction(async (tx) => {
    const rule = await findRule(tx, userId, input.recurrenceId)
    if (!rule) return null
    const { type, amountCents, description } = editAllRule(rule, input)
    const row = await tx.recurrence.update({ where: { id: rule.id }, data: { type, amountCents, description } })
    await tx.entry.updateMany({ where: { userId, recurrenceId: rule.id }, data: { type, amountCents, description } })
    return toRecord(row)
  })
}

// What "all" would do to the confirmed entries, for the warning shown before it. Null when the rule is not the user's.
export async function previewEditAll(db: PrismaClient, userId: string, input: { recurrenceId: string } & RecurrenceChanges): Promise<EditImpact | null> {
  const rule = await findRule(db, userId, input.recurrenceId)
  if (!rule) return null
  const confirmed = await db.entry.findMany({ where: { userId, recurrenceId: rule.id, status: 'confirmed' } })
  return allEditImpact(confirmed.map(toEntry), input)
}
