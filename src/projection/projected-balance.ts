import { type BalanceEntry } from './todays-balance'

export type ProjectedDay<E extends BalanceEntry = BalanceEntry> = {
  /** Calendar day as 'YYYY-MM-DD' (America/Sao_Paulo). */
  date: string
  /** Saldo projetado: everything up to and including this day, in integer cents. */
  balance: number
  /** The entries dated on this day (not the earlier ones that only feed the balance). */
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

const signed = ({ type, amountCents }: BalanceEntry) => (type === 'income' ? amountCents : -amountCents)

// Saldo projetado of each day from today up to, not including, the same date 12 months later.
// One pass over the entries: no work per day beyond adding that day's entries.
// Only entries count here; planned daily spending, recurrences and cards come in later tickets.
export function projectBalances<E extends BalanceEntry>(entries: readonly E[], today: string): ProjectedDay<E>[] {
  const end = addMonths(today, 12)
  let balance = 0
  const byDay = new Map<string, E[]>()
  for (const entry of entries) {
    if (entry.date < today) balance += signed(entry)
    else if (entry.date < end) byDay.set(entry.date, [...(byDay.get(entry.date) ?? []), entry])
  }

  const days: ProjectedDay<E>[] = []
  for (let ms = parse(today); ms < parse(end); ms += DAY_MS) {
    const date = format(ms)
    const ofDay = byDay.get(date) ?? []
    balance += ofDay.reduce((sum, entry) => sum + signed(entry), 0)
    days.push({ date, balance, entries: ofDay })
  }
  return days
}
