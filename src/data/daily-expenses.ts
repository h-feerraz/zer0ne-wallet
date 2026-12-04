import type { PrismaClient } from '../generated/prisma/client'

export type DailyExpenseInput = {
  /** Calendar day as 'YYYY-MM-DD'. */
  date: string
  /** Integer cents, positive. */
  amountCents: number
  description: string
}

const toDailyExpense = (row: { id: string; date: Date; amountCents: number; description: string }) => ({
  id: row.id,
  date: row.date.toISOString().slice(0, 10),
  amountCents: row.amountCents,
  description: row.description,
})

export type DailyExpense = ReturnType<typeof toDailyExpense>

// Every function takes the id of the session user and only touches that user's rows (seam 2).

export async function createDailyExpense(db: PrismaClient, userId: string, input: DailyExpenseInput): Promise<DailyExpense> {
  const row = await db.dailyExpense.create({ data: { ...input, date: new Date(`${input.date}T00:00:00Z`), userId } })
  return toDailyExpense(row)
}

/** Oldest first, in the order they were registered within a day. */
export async function listDailyExpenses(db: PrismaClient, userId: string): Promise<DailyExpense[]> {
  const rows = await db.dailyExpense.findMany({ where: { userId }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] })
  return rows.map(toDailyExpense)
}

export async function deleteDailyExpense(db: PrismaClient, userId: string, id: string): Promise<boolean> {
  const { count } = await db.dailyExpense.deleteMany({ where: { id, userId } })
  return count > 0
}
