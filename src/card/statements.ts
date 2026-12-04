import { addMonths } from '../projection/calendar'

export type CardSchedule = { closingDay: number; dueDay: number }

export function firstStatementDueDate(purchaseDate: string, { closingDay, dueDay }: CardSchedule): string {
  const thisClosing = addMonths(purchaseDate, 0, closingDay)
  const closing = purchaseDate <= thisClosing ? thisClosing : addMonths(purchaseDate, 1, closingDay)
  const sameMonthDue = addMonths(closing, 0, dueDay)
  return sameMonthDue > closing ? sameMonthDue : addMonths(closing, 1, dueDay)
}

export type CardPurchase = CardSchedule & {
  id: string
  date: string
  description: string
  amountCents: number
  installments: number
  recurrence?: { id: string; date: string; amountCents: number }
}

export function purchaseInstallments(purchase: CardPurchase) {
  const firstDue = firstStatementDueDate(purchase.date, purchase)
  const baseCents = Math.floor(purchase.amountCents / purchase.installments)
  const extraCents = purchase.amountCents % purchase.installments
  return Array.from({ length: purchase.installments }, (_, index) => ({
    purchaseId: purchase.id,
    purchaseDate: purchase.date,
    recurrence: purchase.recurrence,
    description: purchase.description,
    dueDate: addMonths(firstDue, index, purchase.dueDay),
    amountCents: baseCents + (index < extraCents ? 1 : 0),
    number: index + 1,
    count: purchase.installments,
  }))
}

type Installment = ReturnType<typeof purchaseInstallments>[number]

export type StatementPayment = {
  dueDate: string
  date: string
  amountCents: number
  purchaseTotalCents: number
}

export type CardStatement = {
  id: string
  cardId: string
  description: string
  type: 'expense'
  status: 'planned' | 'confirmed'
  dueDate: string
  date: string
  amountCents: number
  purchaseTotalCents: number
  differenceCents: number | null
  installments: Installment[]
}

export function buildCardStatements(
  card: { id: string; name: string },
  purchases: readonly CardPurchase[],
  payments: readonly StatementPayment[],
  end: string,
): CardStatement[] {
  const byDueDate = new Map<string, Installment[]>()
  for (const purchase of purchases) {
    for (const item of purchaseInstallments(purchase)) {
      const items = byDueDate.get(item.dueDate)
      if (items) items.push(item)
      else byDueDate.set(item.dueDate, [item])
    }
  }
  const paidByDueDate = new Map(payments.map((payment) => [payment.dueDate, payment]))
  const dueDates = [...new Set([...byDueDate.keys(), ...paidByDueDate.keys()])].sort()
  const statements: CardStatement[] = []
  for (const dueDate of dueDates) {
    const payment = paidByDueDate.get(dueDate)
    const date = payment?.date ?? dueDate
    if (date >= end) continue
    const installments = byDueDate.get(dueDate) ?? []
    const purchaseTotalCents = payment?.purchaseTotalCents ?? installments.reduce((total, item) => total + item.amountCents, 0)
    statements.push({
      id: `statement:${card.id}:${dueDate}`,
      cardId: card.id,
      description: `Fatura · ${card.name}`,
      type: 'expense',
      status: payment ? 'confirmed' : 'planned',
      dueDate,
      date,
      amountCents: payment?.amountCents ?? purchaseTotalCents,
      purchaseTotalCents,
      differenceCents: payment ? payment.amountCents - purchaseTotalCents : null,
      installments,
    })
  }
  return statements
}
