import { addDays, addMonths, daysBetween, monthsBetween } from '../projection/calendar'

export type RecurrenceUnit = 'day' | 'week' | 'month' | 'year'

export type RecurrenceRule = {
  /** The first occurrence, 'YYYY-MM-DD'. */
  startDate: string
  every: { count: number; unit: RecurrenceUnit }
  /** The last day an occurrence may fall on (inclusive), or null for no end. */
  endDate: string | null
  /**
   * Day of the month that monthly and yearly occurrences aim for, when the start date falls short of
   * it: a rule split at 28 February keeps coming back to the 31st. Null or absent: the start date's day.
   */
  anchorDay?: number | null
}

// The dates of a rule inside the window [from, to). Occurrences are always counted from the start
// date (the k-th one is start + k intervals), so a day that is missing in a short month moves to
// the last day of it, and the original day comes back in the months that have it.
export function occurrences(rule: RecurrenceRule, from: string, to: string): string[] {
  const { count, unit } = rule.every
  if (!Number.isInteger(count) || count < 1) throw new Error('The interval must be a positive whole number.')

  const dateOf =
    unit === 'day' || unit === 'week'
      ? (k: number) => addDays(rule.startDate, k * count * (unit === 'week' ? 7 : 1))
      : (k: number) => addMonths(rule.startDate, k * count * (unit === 'year' ? 12 : 1), rule.anchorDay ?? undefined)

  // Jump close to the window instead of walking from the start date.
  const first =
    unit === 'day' || unit === 'week'
      ? Math.ceil(daysBetween(rule.startDate, from) / (count * (unit === 'week' ? 7 : 1)))
      : Math.floor(monthsBetween(rule.startDate, from) / (count * (unit === 'year' ? 12 : 1))) - 1

  const dates: string[] = []
  for (let k = Math.max(0, first); ; k++) {
    const date = dateOf(k)
    if (date >= to || (rule.endDate !== null && date > rule.endDate)) break
    if (date >= from) dates.push(date)
  }
  return dates
}

/** Most overdue occurrences a new rule may start with; more would flood today's list. */
export const MAX_PAST_OCCURRENCES = 400

// How many occurrences fall before `today`. Each one is overdue until it is checked, and all of
// them count in today's balance, so a rule that starts long ago in short steps is refused.
export const pastOccurrenceCount = (rule: RecurrenceRule, today: string) => occurrences(rule, rule.startDate, today).length
