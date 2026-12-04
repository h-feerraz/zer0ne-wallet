import { entryStatus } from '../entries/entry-status'
import type { EntryStatus } from '../entries/entry-types'
import { type BalanceEntry, signedAmount as signed } from './todays-balance'

export type ProjectableEntry = BalanceEntry & { status: EntryStatus }

export type ProjectedDay<E extends ProjectableEntry = ProjectableEntry> = {
  /** Calendar day as 'YYYY-MM-DD' (America/Sao_Paulo). */
  date: string
  /** Saldo projetado: everything up to and including this day, in integer cents. */
  balance: number
  /**
   * The entries of this day. An overdue entry (planned, dated before today) belongs to today.
   * Confirmed entries from before today only feed the balance.
   */
  entries: E[]
}

const DAY_MS = 86_400_000
const parse = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10))
const format = (ms: number) => new Date(ms).toISOString().slice(0, 10)

// Same day number a year later; a day that does not exist goes to the last day of that month.
function addMonths(date: string, months: number): string {
  const total = +date.slice(0, 4) * 12 + (+date.slice(5, 7) - 1) + months
  const year = Math.floor(total / 12)
  const month = total % 12
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return format(Date.UTC(year, month, Math.min(+date.slice(8, 10), lastDay)))
}

// Saldo projetado of each day from today up to, not including, the same date 12 months later.
// One pass over the entries: no work per day beyond adding that day's entries.
// An overdue entry counts as of today. Only entries count here; planned daily spending, recurrences and cards come in later tickets.
export function projectBalances<E extends ProjectableEntry>(entries: readonly E[], today: string): ProjectedDay<E>[] {
  const end = addMonths(today, 12)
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
  for (let ms = parse(today); ms < parse(end); ms += DAY_MS) {
    const date = format(ms)
    const ofDay = byDay.get(date) ?? []
    balance += ofDay.reduce((sum, entry) => sum + signed(entry), 0)
    days.push({ date, balance, entries: ofDay })
  }
  return days
}
