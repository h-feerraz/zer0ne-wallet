import { addMonths, daysBetween } from './calendar'
import type { DailyExpense } from './projected-balance'

export function availableToday(
  today: string,
  plannedDailyCents: number,
  expenses: readonly Pick<DailyExpense, 'date' | 'amountCents'>[],
) {
  const monthStart = today.slice(0, 7) + '-01'
  const nextMonth = addMonths(monthStart, 1)
  let spentBeforeToday = 0
  let spentCents = 0
  for (const expense of expenses) {
    if (expense.date >= monthStart && expense.date < today) spentBeforeToday += expense.amountCents
    if (expense.date === today) spentCents += expense.amountCents
  }
  const budget = plannedDailyCents * daysBetween(monthStart, nextMonth)
  const dayCents = Math.max(0, Math.round((budget - spentBeforeToday) / daysBetween(today, nextMonth)))
  return { dayCents, spentCents, remainingCents: Math.max(0, dayCents - spentCents) }
}
