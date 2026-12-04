import { entryStatus } from '../entries/entry-status'
import type { EntryStatus } from '../entries/entry-types'
import { type BalanceColor, balanceColor } from './balance-color'
import { addDays, addMonths, daysBetween } from './calendar'
import { type BalanceEntry, signedAmount as signed } from './todays-balance'

export type ProjectableEntry = BalanceEntry & { status: EntryStatus }

/** Gasto do diário: one variable expense, on the day it happened. */
export type DailyExpense = { id: string; date: string; amountCents: number; description: string }

export type DailyInput<D extends DailyExpense = DailyExpense> = {
  /** Diário previsto, in integer cents. */
  plannedDailyCents: number
  expenses: readonly D[]
}

/** The daily spending counted on a day: what was spent, or the planned value. */
export type DailyOfDay<D extends DailyExpense = DailyExpense> = { cents: number; source: 'planned' | 'spent'; expenses: D[] }

export type ProjectedDay<E extends ProjectableEntry = ProjectableEntry, D extends DailyExpense = DailyExpense> = {
  /** Calendar day as 'YYYY-MM-DD' (America/Sao_Paulo). */
  date: string
  /** Saldo projetado: everything up to and including this day, in integer cents. */
  balance: number
  /** Cor do dia, from the balance and the attention threshold. */
  color: BalanceColor
  /**
   * The entries of this day. An overdue entry (planned, dated before today) belongs to today.
   * Confirmed entries from before today only feed the balance.
   */
  entries: E[]
  /** Diário of this day, already part of the balance. */
  daily: DailyOfDay<D>
}

export type ProjectionOptions<D extends DailyExpense = DailyExpense> = {
  attentionThresholdCents?: number
  daily?: DailyInput<D>
}

/** The first day after the window: the same date 12 months after today. */
export const projectionEnd = (today: string) => addMonths(today, 12)

// Saldo projetado of each day from today up to, not including, the same date 12 months later.
// One pass over the entries: no work per day beyond adding that day's entries.
// An overdue entry counts as of today. Recurrences come in already expanded into entries.
// Diário: a past day counts what was spent (zero without expenses); today counts what was spent once
// there is anything, else the planned value; a future day counts the planned value.
export function projectBalances<E extends ProjectableEntry, D extends DailyExpense = DailyExpense>(
  entries: readonly E[],
  today: string,
  { attentionThresholdCents = 0, daily = { plannedDailyCents: 0, expenses: [] } }: ProjectionOptions<D> = {},
): ProjectedDay<E, D>[] {
  const end = projectionEnd(today)
  let balance = 0
  const spentToday: D[] = []
  for (const expense of daily.expenses) {
    if (expense.date < today) balance -= expense.amountCents
    else if (expense.date === today) spentToday.push(expense)
    // Expenses are registered on the day they happen, so none is dated after today.
  }
  const byDay = new Map<string, E[]>()
  for (const entry of entries) {
    const date = entryStatus(entry, today) === 'overdue' ? today : entry.date
    if (date < today) balance += signed(entry)
    else if (date < end) {
      const group = byDay.get(date)
      if (group) group.push(entry)
      else byDay.set(date, [entry])
    }
  }

  // Within today, overdue entries come first, oldest first; the others keep their order.
  const ofToday = byDay.get(today)
  if (ofToday) byDay.set(today, [...ofToday.filter((e) => e.date < today).sort((a, b) => a.date.localeCompare(b.date)), ...ofToday.filter((e) => e.date >= today)])

  const planned: DailyOfDay<D> = { cents: daily.plannedDailyCents, source: 'planned', expenses: [] }
  const days: ProjectedDay<E, D>[] = []
  for (let i = 0, n = daysBetween(today, end); i < n; i++) {
    const date = addDays(today, i)
    const ofDay = byDay.get(date) ?? []
    const dailyOfDay: DailyOfDay<D> =
      i === 0 && spentToday.length > 0
        ? { cents: spentToday.reduce((sum, expense) => sum + expense.amountCents, 0), source: 'spent', expenses: spentToday }
        : { ...planned, expenses: [] }
    balance += ofDay.reduce((sum, entry) => sum + signed(entry), 0) - dailyOfDay.cents
    days.push({ date, balance, color: balanceColor(balance, attentionThresholdCents), entries: ofDay, daily: dailyOfDay })
  }
  return days
}
