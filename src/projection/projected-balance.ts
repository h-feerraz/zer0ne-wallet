import { entryStatus } from '../entries/entry-status'
import type { EntryStatus } from '../entries/entry-types'
import { type BalanceColor, balanceColor } from './balance-color'
import { addDays, addMonths, daysBetween } from './calendar'
import { type BalanceEntry, signedAmount as signed } from './todays-balance'

export type ProjectableEntry = BalanceEntry & { status: EntryStatus }

export type ProjectedDay<E extends ProjectableEntry = ProjectableEntry> = {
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
}

/** The first day after the window: the same date 12 months after today. */
export const projectionEnd = (today: string) => addMonths(today, 12)

// Saldo projetado of each day from today up to, not including, the same date 12 months later.
// One pass over the entries: no work per day beyond adding that day's entries.
// An overdue entry counts as of today. Only entries count here; planned daily spending, recurrences and cards come in later tickets.
export function projectBalances<E extends ProjectableEntry>(
  entries: readonly E[],
  today: string,
  attentionThresholdCents = 0,
): ProjectedDay<E>[] {
  const end = projectionEnd(today)
  let balance = 0
  const byDay = new Map<string, E[]>()
  for (const entry of entries) {
    const date = entryStatus(entry, today) === 'overdue' ? today : entry.date
    if (date < today) balance += signed(entry)
    else if (date < end) byDay.set(date, [...(byDay.get(date) ?? []), entry])
  }

  // Within today, overdue entries come first, oldest first; the others keep their order.
  const ofToday = byDay.get(today)
  if (ofToday) byDay.set(today, [...ofToday.filter((e) => e.date < today).sort((a, b) => a.date.localeCompare(b.date)), ...ofToday.filter((e) => e.date >= today)])

  const days: ProjectedDay<E>[] = []
  for (let i = 0, n = daysBetween(today, end); i < n; i++) {
    const date = addDays(today, i)
    const ofDay = byDay.get(date) ?? []
    balance += ofDay.reduce((sum, entry) => sum + signed(entry), 0)
    days.push({ date, balance, color: balanceColor(balance, attentionThresholdCents), entries: ofDay })
  }
  return days
}
