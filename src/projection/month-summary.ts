import type { DailyExpense, ProjectableEntry, ProjectedDay } from './projected-balance'
import { signedAmount } from './todays-balance'

export function monthSummary(
  today: string,
  entries: readonly ProjectableEntry[],
  expenses: readonly DailyExpense[],
  days: readonly ProjectedDay[],
) {
  const month = today.slice(0, 7)
  // Only actual amounts from earlier days. Overdue entries already appear exactly once, on today.
  let performanceCents = 0
  for (const entry of entries) {
    if (entry.status === 'confirmed' && entry.date < today && entry.date.startsWith(month)) {
      performanceCents += signedAmount(entry)
    }
  }
  for (const expense of expenses) {
    if (expense.date < today && expense.date.startsWith(month)) performanceCents -= expense.amountCents
  }

  let lowest: ProjectedDay | undefined
  for (const [index, day] of days.entries()) {
    if (day.date.startsWith(month)) {
      for (const entry of day.entries) performanceCents += signedAmount(entry)
      performanceCents -= day.daily.cents
    }
    if (index < 30 && (!lowest || day.balance < lowest.balance)) lowest = day
  }
  return { performanceCents, lowest }
}
