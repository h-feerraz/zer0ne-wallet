import { purchaseInstallments, type CardPurchase } from '../card/statements'
import type { Prisma, PrismaClient } from '../generated/prisma/client'
import { addDays } from '../projection/calendar'
import { splitFrom } from '../recurrence/edit-scopes'
import { occurrences } from '../recurrence/occurrences'
import { asDate, recurrenceData, toRecord } from './recurrences'

type Key = { recurrenceId: string; occurrenceDate: string }
type Changes = { amountCents: number; description: string; date: string }
type Scope = 'this' | 'following' | 'all'
const day = (date: Date) => date.toISOString().slice(0, 10)

function findRule(tx: Prisma.TransactionClient, userId: string, recurrenceId: string) {
  return tx.cardRecurrence.findFirst({
    where: { recurrenceId, recurrence: { userId }, card: { userId, archivedOn: null } },
    include: {
      card: { include: { payments: { select: { dueDate: true } } } },
      recurrence: { include: { skips: true } },
      purchases: true,
    },
  })
}

type CardRule = NonNullable<Awaited<ReturnType<typeof findRule>>>

function purchaseData(source: CardRule, date: string) {
  return {
    cardId: source.cardId,
    amountCents: source.recurrence.amountCents,
    description: source.recurrence.description,
    installments: source.installments,
    closingDay: source.closingDay,
    dueDay: source.dueDay,
    date: asDate(date),
    occurrenceDate: asDate(date),
    recurrenceId: source.recurrenceId,
  }
}

function settledDates(source: CardRule): Set<string> {
  return new Set(source.card.payments.map((payment) => day(payment.dueDate)))
}

function hasPaidInstallment(purchase: Omit<CardPurchase, 'id' | 'date'> & { date: Date }, paid: Set<string>): boolean {
  return paid.size > 0 && purchaseInstallments({ ...purchase, id: '', date: day(purchase.date) }).some((item) => paid.has(item.dueDate))
}

function linkedPurchase(source: CardRule, date: string) {
  return source.purchases.find((purchase) => purchase.occurrenceDate && day(purchase.occurrenceDate) === date)
}

function canChange(source: CardRule, date: string) {
  return occurrences(toRecord(source.recurrence), date, addDays(date, 1)).length > 0 &&
    !source.recurrence.skips.some((skip) => day(skip.occurrenceDate) === date)
}

// Keep the old values of purchases with paid installments when editing the rule itself.
export async function retainSettledPurchases(tx: Prisma.TransactionClient, userId: string, recurrenceId: string, from?: string) {
  const source = await findRule(tx, userId, recurrenceId)
  if (!source) return []
  const paid = settledDates(source)
  const lastDue = [...paid].sort().at(-1)
  if (!lastDue) return []
  const rule = toRecord(source.recurrence)
  const held = source.purchases
    .filter((purchase) => hasPaidInstallment(purchase, paid))
    .map((purchase) => purchase.id)
  const known = new Set([
    ...source.recurrence.skips.map((skip) => day(skip.occurrenceDate)),
    ...source.purchases.flatMap((purchase) => purchase.occurrenceDate ? [day(purchase.occurrenceDate)] : []),
  ])
  const calculated = occurrences(rule, from ?? rule.startDate, addDays(lastDue, 1))
    .filter((date) => !known.has(date))
    .map((date) => purchaseData(source, date))
    .filter((purchase) => hasPaidInstallment(purchase, paid))
  if (calculated.length > 0) {
    const created = await tx.cardPurchase.createManyAndReturn({ data: calculated, select: { id: true } })
    held.push(...created.map((purchase) => purchase.id))
  }
  return held
}

export async function editCardOccurrence(db: PrismaClient, userId: string, scope: Scope, input: Key & Changes): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const source = await findRule(tx, userId, input.recurrenceId)
    if (!source || input.amountCents < source.installments || !canChange(source, input.occurrenceDate)) return false
    const rule = toRecord(source.recurrence)
    const changes = { amountCents: input.amountCents, description: input.description }
    if (scope === 'this') {
      const occurrenceDate = asDate(input.occurrenceDate)
      const defaults = purchaseData(source, input.occurrenceDate)
      const existing = linkedPurchase(source, input.occurrenceDate)
      const paid = settledDates(source)
      if (hasPaidInstallment(existing ?? defaults, paid)) return false
      const data = { ...changes, date: asDate(input.date) }
      if (hasPaidInstallment({ ...defaults, ...data }, paid)) return false
      await tx.cardPurchase.upsert({
        where: { recurrenceId_occurrenceDate: { recurrenceId: rule.id, occurrenceDate } },
        create: { ...defaults, ...data },
        update: data,
      })
      return true
    }

    const held = await retainSettledPurchases(tx, userId, rule.id, scope === 'following' ? input.occurrenceDate : undefined)
    const split = scope === 'following'
      ? splitFrom(rule, input.occurrenceDate, { type: 'expense', ...changes })
      : null
    let target = rule.id
    if (split?.ended && split.ended.endDate) {
      await tx.recurrence.update({ where: { id: rule.id }, data: { endDate: asDate(split.ended.endDate) } })
      const created = await tx.recurrence.create({
        data: {
          ...recurrenceData(split.next),
          userId,
          cardRule: {
            create: { cardId: source.cardId, closingDay: source.closingDay, dueDay: source.dueDay, installments: source.installments },
          },
        },
      })
      const from = { gte: asDate(input.occurrenceDate) }
      await tx.cardPurchase.updateMany({ where: { recurrenceId: rule.id, occurrenceDate: from }, data: { recurrenceId: created.id } })
      await tx.recurrenceSkip.updateMany({ where: { recurrenceId: rule.id, occurrenceDate: from }, data: { recurrenceId: created.id } })
      target = created.id
    } else {
      await tx.recurrence.update({ where: { id: target }, data: changes })
    }
    await tx.cardPurchase.updateMany({ where: { recurrenceId: target, id: { notIn: held } }, data: changes })
    return true
  }, { isolationLevel: 'Serializable' })
}

export async function skipCardOccurrence(db: PrismaClient, userId: string, key: Key): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const source = await findRule(tx, userId, key.recurrenceId)
    if (!source || !canChange(source, key.occurrenceDate)) return false
    const existing = linkedPurchase(source, key.occurrenceDate)
    if (hasPaidInstallment(existing ?? purchaseData(source, key.occurrenceDate), settledDates(source))) return false

    const occurrenceDate = asDate(key.occurrenceDate)
    if (existing) await tx.cardPurchase.delete({ where: { id: existing.id } })
    await tx.recurrenceSkip.create({ data: { recurrenceId: key.recurrenceId, occurrenceDate } })
    return true
  }, { isolationLevel: 'Serializable' })
}
