// Calendar-day arithmetic on 'YYYY-MM-DD' strings. Days are plain calendar days, so no time zone
// or daylight saving applies: everything runs on UTC midnight.
const DAY_MS = 86_400_000

export const parseDay = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10))
export const formatDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export const addDays = (date: string, days: number) => formatDay(parseDay(date) + days * DAY_MS)
export const daysBetween = (from: string, to: string) => Math.round((parseDay(to) - parseDay(from)) / DAY_MS)
export const monthsBetween = (from: string, to: string) =>
  (+to.slice(0, 4) - +from.slice(0, 4)) * 12 + (+to.slice(5, 7) - +from.slice(5, 7))

// Same day number `months` later; a day that does not exist goes to the last day of that month.
// `day` aims for another day number than the one of `date` (a recurrence anchored on the 31st).
export function addMonths(date: string, months: number, day = +date.slice(8, 10)): string {
  const total = +date.slice(0, 4) * 12 + (+date.slice(5, 7) - 1) + months
  const year = Math.floor(total / 12)
  const month = ((total % 12) + 12) % 12
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return formatDay(Date.UTC(year, month, Math.min(day, lastDay)))
}
