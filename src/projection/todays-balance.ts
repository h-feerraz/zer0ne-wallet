import type { EntryType } from '../entries/entry-types'

export type BalanceEntry = {
  type: EntryType
  /** Calendar day as 'YYYY-MM-DD' (America/Sao_Paulo). */
  date: string
  /** Integer cents, always positive; the type gives the sign. */
  amountCents: number
}

// Saldo de hoje: every entry up to today. Income adds; expense and saving subtract,
// because saved money is no longer available to spend. A planned entry whose date
// has passed (overdue) still counts, so planned and confirmed are treated alike.
export function todaysBalance(entries: readonly BalanceEntry[], today: string): number {
  return entries
    .filter((entry) => entry.date <= today)
    .reduce((balance, { type, amountCents }) => balance + (type === 'income' ? amountCents : -amountCents), 0)
}
