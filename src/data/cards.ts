import { purchaseInstallments, buildCardStatements, type CardPurchase, type CardSchedule, type CardStatement } from '../card/statements'
import { Prisma, type PrismaClient } from '../generated/prisma/client'
import { addDays } from '../projection/calendar'
import { occurrences } from '../recurrence/occurrences'
import { asDate, recurrenceData, toRecord, type RecurrenceInput } from './recurrences'

type CardInput = CardSchedule & { name: string }
type PurchaseInput = Pick<CardPurchase, 'date' | 'description' | 'amountCents' | 'installments'>
type Repetition = Pick<RecurrenceInput, 'every' | 'endDate'>
type StatementDb = Pick<PrismaClient, 'card'>

const day = (date: Date) => date.toISOString().slice(0, 10)
const cardFields = { id: true, name: true, closingDay: true, dueDay: true } as const
export type ActiveCard = Prisma.CardGetPayload<{ select: typeof cardFields }>

export function listCards(db: PrismaClient, userId: string): Promise<ActiveCard[]> {
  return db.card.findMany({ where: { userId, archivedOn: null }, select: cardFields, orderBy: [{ name: 'asc' }, { id: 'asc' }] })
}

export function createCard(db: PrismaClient, userId: string, input: CardInput): Promise<ActiveCard> {
  return db.card.create({ data: { ...input, userId }, select: cardFields })
}

export async function updateCard(db: PrismaClient, userId: string, id: string, input: CardInput): Promise<boolean> {
  const { count } = await db.card.updateMany({ where: { id, userId, archivedOn: null }, data: input })
  return count > 0
}

// A removed card stops producing future recurring purchases. Already incurred charges and payments stay.
export async function archiveCard(db: PrismaClient, userId: string, id: string, today: string): Promise<boolean> {
  const { count } = await db.card.updateMany({ where: { id, userId, archivedOn: null }, data: { archivedOn: asDate(today) } })
  return count > 0
}

export async function createCardPurchase(
  db: PrismaClient,
  userId: string,
  cardId: string,
  purchase: PurchaseInput,
  repeat?: Repetition,
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const card = await tx.card.findFirst({ where: { id: cardId, userId, archivedOn: null }, select: cardFields })
    if (!card) return false
    const { date, description, amountCents, installments } = purchase
    const payments = await tx.statementPayment.findMany({ where: { cardId }, select: { dueDate: true } })
    const paid = new Set(payments.map((payment) => day(payment.dueDate)))
    const lastPaid = [...paid].sort().at(-1)
    if (lastPaid) {
      const dates = repeat
        ? occurrences({ startDate: date, ...repeat }, date, addDays(lastPaid, 1))
        : [date]
      if (dates.some((purchaseDate) => purchaseInstallments({ ...purchase, ...card, id: '', date: purchaseDate })
        .some((item) => paid.has(item.dueDate)))) return false
    }
    const schedule = { closingDay: card.closingDay, dueDay: card.dueDay, installments }
    if (repeat) {
      await tx.recurrence.create({
        data: {
          ...recurrenceData({ type: 'expense', startDate: date, description, amountCents, ...repeat }),
          userId,
          cardRule: { create: { ...schedule, cardId } },
        },
      })
    } else {
      await tx.cardPurchase.create({ data: { ...schedule, cardId, date: asDate(date), description, amountCents } })
    }
    return true
  }, { isolationLevel: 'Serializable' })
}

async function readStatements(db: StatementDb, userId: string, end: string, cardId?: string): Promise<CardStatement[]> {
  const cards = await db.card.findMany({
    where: { userId, id: cardId },
    include: {
      purchases: { where: { date: { lt: asDate(end) } }, orderBy: [{ date: 'asc' }, { id: 'asc' }] },
      payments: { where: { date: { lt: asDate(end) } } },
      rules: {
        where: { recurrence: { userId, startDate: { lt: asDate(end) } } },
        include: { recurrence: { include: { skips: true } }, purchases: { select: { occurrenceDate: true } } },
      },
    },
  })

  return cards.flatMap((card) => {
    const ruleEnd = card.archivedOn ? addDays(day(card.archivedOn), 1) : end
    const until = ruleEnd < end ? ruleEnd : end
    const purchases: CardPurchase[] = card.purchases.map((purchase) => ({
      ...purchase,
      date: day(purchase.date),
      recurrence: !card.archivedOn && purchase.recurrenceId && purchase.occurrenceDate
        ? { id: purchase.recurrenceId, date: day(purchase.occurrenceDate), amountCents: purchase.amountCents }
        : undefined,
    }))
    for (const { recurrence, purchases: overrides, closingDay, dueDay, installments } of card.rules) {
      const rule = toRecord(recurrence)
      const excluded = new Set(
        [...recurrence.skips, ...overrides].flatMap((row) => row.occurrenceDate ? [day(row.occurrenceDate)] : []),
      )
      for (const date of occurrences(rule, rule.startDate, until)) {
        if (excluded.has(date)) continue
        purchases.push({
          id: `card-occ:${rule.id}:${date}`, date, closingDay, dueDay, installments,
          amountCents: rule.amountCents, description: rule.description,
          recurrence: card.archivedOn ? undefined : { id: rule.id, date, amountCents: rule.amountCents },
        })
      }
    }
    const payments = card.payments.map((payment) => ({
      ...payment,
      dueDate: day(payment.dueDate),
      date: day(payment.date),
      purchaseTotalCents: Number(payment.purchaseTotalCents),
    }))
    return buildCardStatements(card, purchases, payments, end)
  })
}

export function listStatements(db: PrismaClient, userId: string, end: string): Promise<CardStatement[]> {
  return readStatements(db, userId, end)
}

export async function confirmStatement(
  db: PrismaClient,
  userId: string,
  cardId: string,
  dueDate: string,
  actual: { date: string; amountCents: number },
): Promise<boolean> {
  try {
    return await db.$transaction(async (tx) => {
      const statements = await readStatements(tx, userId, addDays(dueDate, 1), cardId)
      const statement = statements.find((item) => item.dueDate === dueDate)
      if (!statement || statement.status === 'confirmed') return false
      await tx.statementPayment.create({
        data: {
          cardId,
          dueDate: asDate(dueDate),
          date: asDate(actual.date),
          amountCents: actual.amountCents,
          purchaseTotalCents: BigInt(statement.purchaseTotalCents),
        },
      })
      return true
    }, { isolationLevel: 'Serializable' })
  } catch (error) {
    // Another confirmation may have won the unique (card, due date) key.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false
    throw error
  }
}

export async function undoStatementCheck(db: PrismaClient, userId: string, cardId: string, dueDate: string): Promise<boolean> {
  const { count } = await db.statementPayment.deleteMany({ where: { cardId, dueDate: asDate(dueDate), card: { userId } } })
  return count > 0
}
