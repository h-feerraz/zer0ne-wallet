import type { PrismaClient } from '../generated/prisma/client'
import { purchaseInstallments } from '../card/statements'
import { addDays } from '../projection/calendar'
import { MAX_PAST_OCCURRENCES, occurrences, pastOccurrenceCount, type RecurrenceRule } from '../recurrence/occurrences'
import { retainSettledPurchases } from './card-recurrence'
import { asDate, toRecord } from './recurrences'

type Repetition = Pick<RecurrenceRule, 'every' | 'endDate'>
type OccurrenceKey = { recurrenceId: string; occurrenceDate: string }

function produces(rule: RecurrenceRule, date: Date): boolean {
  const day = date.toISOString().slice(0, 10)
  return occurrences(rule, day, addDays(day, 1)).length > 0
}

export async function restoreOccurrence(db: PrismaClient, userId: string, key: OccurrenceKey): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const rule = await tx.cardRecurrence.findFirst({
      where: { recurrenceId: key.recurrenceId, recurrence: { userId }, card: { userId } },
      include: { recurrence: true, card: { include: { payments: true } } },
    })
    if (rule) {
      const paid = new Set(rule.card.payments.map((payment) => payment.dueDate.toISOString().slice(0, 10)))
      const purchase = { id: '', date: key.occurrenceDate, description: '', amountCents: rule.recurrence.amountCents,
        installments: rule.installments, closingDay: rule.closingDay, dueDay: rule.dueDay }
      if (purchaseInstallments(purchase).some((item) => paid.has(item.dueDate))) return false
    }
    const { count } = await tx.recurrenceSkip.deleteMany({
      where: { recurrenceId: key.recurrenceId, occurrenceDate: asDate(key.occurrenceDate), recurrence: { userId } },
    })
    return count > 0
  }, { isolationLevel: 'Serializable' })
}

export async function updateRepetition(
  db: PrismaClient, userId: string, id: string, repetition: Repetition, today: string,
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const row = await tx.recurrence.findFirst({
      where: { id, userId },
      include: { cardRule: { include: { card: true } }, skips: true, entries: true },
    })
    if (!row || row.cardRule?.card.archivedOn) return false
    const original = toRecord(row)
    const next = { ...original, ...repetition }
    if (next.endDate && next.endDate < next.startDate) return false
    const overdue = pastOccurrenceCount(next, today)
    if (overdue > MAX_PAST_OCCURRENCES && overdue > pastOccurrenceCount(original, today)) return false

    if (row.cardRule) {
      const paid = new Set((await tx.statementPayment.findMany({ where: { cardId: row.cardRule.cardId } }))
        .map((payment) => payment.dueDate.toISOString().slice(0, 10)))
      const lastPaid = [...paid].sort().at(-1)
      if (lastPaid) {
        const originalDates = new Set(occurrences(original, original.startDate, addDays(lastPaid, 1)))
        const newDates = occurrences(next, next.startDate, addDays(lastPaid, 1))
        const added = newDates.filter((date) => !originalDates.has(date))
        if (added.some((date) => purchaseInstallments({
          id: '', date, description: '', amountCents: row.amountCents, installments: row.cardRule!.installments,
          closingDay: row.cardRule!.closingDay, dueDay: row.cardRule!.dueDay,
        }).some((item) => paid.has(item.dueDate)))) return false
      }
    }
    const removedEntries = row.entries.filter((entry) => entry.occurrenceDate && !produces(next, entry.occurrenceDate))
    const removedSkips = row.skips.filter((skip) => !produces(next, skip.occurrenceDate))
    if (removedEntries.length > 0) {
      const where = { userId, recurrenceId: id, id: { in: removedEntries.map((entry) => entry.id) } }
      await tx.entry.deleteMany({ where: { ...where, status: 'planned' } })
      await tx.entry.updateMany({ where: { ...where, status: 'confirmed' }, data: { recurrenceId: null, occurrenceDate: null } })
    }
    if (removedSkips.length > 0) {
      await tx.recurrenceSkip.deleteMany({ where: { recurrenceId: id, id: { in: removedSkips.map((skip) => skip.id) } } })
    }
    if (row.cardRule) {
      const held = await retainSettledPurchases(tx, userId, id)
      const overrides = await tx.cardPurchase.findMany({ where: { recurrenceId: id }, select: { id: true, occurrenceDate: true } })
      const removed = overrides.filter((item) => item.occurrenceDate && !produces(next, item.occurrenceDate))
      const removedIds = removed.map((purchase) => purchase.id)
      await tx.cardPurchase.deleteMany({ where: { recurrenceId: id, id: { in: removedIds, notIn: held } } })
      await tx.cardPurchase.updateMany({
        where: { recurrenceId: id, id: { in: removedIds.filter((purchaseId) => held.includes(purchaseId)) } },
        data: { recurrenceId: null, occurrenceDate: null },
      })
    }
    await tx.recurrence.update({
      where: { id, userId },
      data: {
        intervalCount: repetition.every.count,
        intervalUnit: repetition.every.unit,
        endDate: repetition.endDate ? asDate(repetition.endDate) : null,
      },
    })
    return true
  }, { isolationLevel: 'Serializable' })
}

export async function listManagedRecurrences(db: PrismaClient, userId: string) {
  const rows = await db.recurrence.findMany({
    where: { userId },
    include: { skips: { orderBy: { occurrenceDate: 'asc' } }, cardRule: { include: { card: true } } },
    orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
  })
  return rows.map((row) => ({
    ...toRecord(row),
    cardName: row.cardRule?.card.name,
    archivedCard: !!row.cardRule?.card.archivedOn,
    skippedDates: row.skips.map((skip) => skip.occurrenceDate.toISOString().slice(0, 10)),
  }))
}
