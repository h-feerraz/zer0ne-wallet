import { describe, expect, it } from 'vitest'
import { projectBalances } from './projected-balance'
import { todaysBalance } from './todays-balance'

// Seam 1: amounts are integer cents, dates are 'YYYY-MM-DD' in America/Sao_Paulo.
// The window is 12 months starting today, and ends the day before the same date a year later.
const today = '2026-12-10'

const balanceOn = (days: ReturnType<typeof projectBalances>, date: string) =>
  days.find((day) => day.date === date)?.balance

describe('projectBalances', () => {
  it('lists one day per day of the next 12 months, starting today', () => {
    const days = projectBalances([], today)

    expect(days).toHaveLength(365)
    expect(days[0]).toEqual({ date: '2026-12-10', balance: 0, color: 'yellow', entries: [], daily: { cents: 0, source: 'planned', expenses: [] } })
    expect(days.at(-1)?.date).toBe('2027-12-09')
  })

  it('carries the balance forward day by day, with future entries', () => {
    const entries = [
      { type: 'income', date: '2026-12-01', amountCents: 100_000, status: 'confirmed' },
      { type: 'expense', date: '2026-12-12', amountCents: 30_000, status: 'planned' },
      { type: 'saving', date: '2026-12-14', amountCents: 10_000, status: 'planned' },
      { type: 'income', date: '2027-01-05', amountCents: 250_000, status: 'planned' },
    ] as const
    const days = projectBalances(entries, today)

    expect(days.slice(0, 6).map((day) => day.balance)).toEqual([
      100_000, // 10th: starts from what already happened
      100_000, // 11th
      70_000, // 12th: expense
      70_000, // 13th
      60_000, // 14th: saving leaves the balance
      60_000, // 15th
    ])
    expect(balanceOn(days, '2027-01-04')).toBe(60_000)
    expect(balanceOn(days, '2027-01-05')).toBe(310_000)
    expect(days.at(-1)?.balance).toBe(310_000)
  })

  it("matches today's balance shown on the home screen", () => {
    const entries = [
      { type: 'income', date: '2026-11-20', amountCents: 80_000, status: 'confirmed' },
      { type: 'expense', date: '2026-12-10', amountCents: 5_000, status: 'planned' },
      { type: 'income', date: '2026-12-11', amountCents: 999, status: 'planned' },
    ] as const

    expect(projectBalances(entries, today)[0].balance).toBe(75_000)
    expect(projectBalances(entries, today)[0].balance).toBe(todaysBalance(entries, today))
  })

  it('includes the last day of the window and leaves out the first day after it', () => {
    const entries = [
      { type: 'income', date: '2027-12-09', amountCents: 1_000, status: 'planned' },
      { type: 'income', date: '2027-12-10', amountCents: 50_000, status: 'planned' },
    ] as const
    const days = projectBalances(entries, today)

    expect(days.at(-1)).toMatchObject({ date: '2027-12-09', balance: 1_000 })
    expect(days.at(-1)?.entries).toHaveLength(1)
    expect(days.some((day) => day.date === '2027-12-10')).toBe(false)
  })

  it('ignores entries beyond the window', () => {
    const entries = [{ type: 'expense', date: '2030-01-01', amountCents: 9_999, status: 'planned' }] as const

    expect(projectBalances(entries, today).every((day) => day.balance === 0)).toBe(true)
  })

  it('lists the entries of each day, and only the entries of that day', () => {
    const lunch = { type: 'expense', date: '2026-12-11', amountCents: 2_000, status: 'planned' } as const
    const rent = { type: 'expense', date: '2026-12-11', amountCents: 90_000, status: 'planned' } as const
    const old = { type: 'income', date: '2026-12-01', amountCents: 5_000, status: 'confirmed' } as const
    const days = projectBalances([old, lunch, rent], today)

    expect(days[0].entries).toEqual([]) // an entry before today counts in the balance, but is not a day's entry
    expect(days[1].entries).toEqual([lunch, rent])
    expect(days[1].balance).toBe(5_000 - 2_000 - 90_000)
  })

  it('crosses the end of a month and of a year without skipping or repeating a day', () => {
    const dates = projectBalances([], today).map((day) => day.date)

    expect(dates.slice(20, 23)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
    expect(dates.indexOf('2027-02-28') + 1).toBe(dates.indexOf('2027-03-01'))
    expect(new Set(dates).size).toBe(dates.length)
  })

  it('knows leap days, and a window that starts on one ends on the last day of the month a year later', () => {
    const fromFebruary27 = projectBalances([], '2028-02-27').map((day) => day.date)
    expect(fromFebruary27.slice(0, 4)).toEqual(['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01'])

    const fromLeapDay = projectBalances([], '2028-02-29')
    expect(fromLeapDay.at(-1)?.date).toBe('2029-02-27')
  })

  it('does not depend on the order of the entries', () => {
    const entries = [
      { type: 'expense', date: '2026-12-20', amountCents: 5_000, status: 'planned' },
      { type: 'income', date: '2026-12-01', amountCents: 20_000, status: 'confirmed' },
      { type: 'income', date: '2026-12-15', amountCents: 1_000, status: 'planned' },
    ] as const

    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
    expect(projectBalances(entries, today).map((day) => day.balance)).toEqual(
      projectBalances(sorted, today).map((day) => day.balance),
    )
  })

  it('keeps a flat balance when every entry is confirmed and in the past', () => {
    const entries = [
      { type: 'income', date: '2026-11-01', amountCents: 50_000, status: 'confirmed' },
      { type: 'expense', date: '2026-12-09', amountCents: 20_000, status: 'confirmed' },
    ] as const

    const days = projectBalances(entries, today)
    expect(new Set(days.map((day) => day.balance))).toEqual(new Set([30_000]))
    expect(days.every((day) => day.entries.length === 0)).toBe(true)
  })

  describe('overdue entries (planned, dated before today)', () => {
    const overdueRent = { type: 'expense', date: '2026-12-05', amountCents: 40_000, status: 'planned' } as const
    const salary = { type: 'income', date: '2026-12-01', amountCents: 100_000, status: 'confirmed' } as const

    it('counts in the balance of today', () => {
      const days = projectBalances([salary, overdueRent], today)

      expect(days[0].balance).toBe(60_000)
      expect(days[0].balance).toBe(todaysBalance([salary, overdueRent], today))
    })

    it("appears on today's day, and not on the day it was planned for", () => {
      const days = projectBalances([salary, overdueRent], today)

      expect(days[0].entries).toEqual([overdueRent])
      expect(days.flatMap((day) => day.entries).filter((entry) => entry === overdueRent)).toHaveLength(1)
    })

    it('keeps a confirmed past entry out of the days, since it already happened', () => {
      expect(projectBalances([salary], today)[0].entries).toEqual([])
    })

    it('lists overdue entries first in today, oldest first', () => {
      const olderOverdue = { type: 'expense', date: '2026-12-01', amountCents: 1_000, status: 'planned' } as const
      const ofToday = { type: 'income', date: today, amountCents: 5_000, status: 'planned' } as const

      const days = projectBalances([ofToday, overdueRent, olderOverdue], today)

      expect(days[0].entries).toEqual([olderOverdue, overdueRent, ofToday])
    })

    it('carries the overdue amount into every later day', () => {
      const days = projectBalances([salary, overdueRent], today)

      expect(days.every((day) => day.balance === 60_000)).toBe(true)
    })
  })

  describe('confirming an entry with its real date and amount', () => {
    const planned = { type: 'expense', date: '2026-12-20', amountCents: 30_000, status: 'planned' } as const

    it('moves the effect to the real date', () => {
      const confirmedEarlier = { ...planned, status: 'confirmed', date: '2026-12-12' } as const
      const days = projectBalances([confirmedEarlier], today)

      expect(balanceOn(days, '2026-12-11')).toBe(0)
      expect(balanceOn(days, '2026-12-12')).toBe(-30_000)
      expect(days.find((day) => day.date === '2026-12-12')?.entries).toEqual([confirmedEarlier])
      expect(days.find((day) => day.date === '2026-12-20')?.entries).toEqual([])
    })

    it('changes the balance by the real amount, not the planned one', () => {
      const confirmedForLess = { ...planned, status: 'confirmed', amountCents: 27_550 } as const

      expect(balanceOn(projectBalances([planned], today), '2026-12-31')).toBe(-30_000)
      expect(balanceOn(projectBalances([confirmedForLess], today), '2026-12-31')).toBe(-27_550)
    })

    it('turns an overdue entry into a past one when confirmed with a past date', () => {
      const overdue = { ...planned, date: '2026-12-05' } as const
      const confirmed = { ...overdue, status: 'confirmed', date: '2026-12-08', amountCents: 31_000 } as const

      expect(projectBalances([overdue], today)[0].entries).toEqual([overdue])
      const after = projectBalances([confirmed], today)
      expect(after[0].entries).toEqual([])
      expect(after[0].balance).toBe(-31_000)
    })
  })
})

describe('projectBalances colors', () => {
  it('colors each day from its balance and the attention threshold', () => {
    const entries = [
      { type: 'income', date: today, amountCents: 1_000, status: 'confirmed' },
      { type: 'expense', date: '2026-12-11', amountCents: 600, status: 'planned' },
      { type: 'expense', date: '2026-12-12', amountCents: 500, status: 'planned' },
    ] as const

    const days = projectBalances(entries, today, { attentionThresholdCents: 400 })

    expect(days.slice(0, 3).map((day) => [day.balance, day.color])).toEqual([
      [1_000, 'green'],
      [400, 'yellow'],
      [-100, 'red'],
    ])
  })

  it('uses a zero threshold by default', () => {
    expect(projectBalances([], today)[0].color).toBe('yellow')
  })
})

// Diário: past days count only what was spent (zero without expenses), today counts what was spent
// once there is anything and the planned daily spending until then, future days count the planned value.
describe('projectBalances daily spending', () => {
  const salary = { type: 'income', date: '2026-12-01', amountCents: 100_000, status: 'confirmed' } as const
  const plannedDailyCents = 5_000

  it('today without expenses uses the planned daily spending, and so does every future day', () => {
    const days = projectBalances([salary], today, { daily: { plannedDailyCents, expenses: [] } })

    expect(days[0].balance).toBe(95_000)
    expect(days[0].daily).toEqual({ cents: 5_000, source: 'planned', expenses: [] })
    expect(days[1].balance).toBe(90_000)
    expect(days[2].daily).toEqual({ cents: 5_000, source: 'planned', expenses: [] })
    expect(days.at(-1)?.balance).toBe(100_000 - 365 * 5_000)
  })

  it('today with expenses uses what was spent, even above the planned value', () => {
    const lunch = { id: 'a', date: today, amountCents: 3_500, description: 'Almoço' }
    const coffee = { id: 'b', date: today, amountCents: 4_000, description: '' }
    const days = projectBalances([salary], today, { daily: { plannedDailyCents, expenses: [lunch, coffee] } })

    expect(days[0].daily).toEqual({ cents: 7_500, source: 'spent', expenses: [lunch, coffee] })
    expect(days[0].balance).toBe(92_500)
    expect(days[1].balance).toBe(87_500) // tomorrow is back to the planned value
  })

  it('a past day without expenses counts as R$ 0, and a past day with expenses counts what was spent', () => {
    const market = { id: 'c', date: '2026-12-08', amountCents: 2_000, description: 'Feira' }
    const days = projectBalances([salary], today, { daily: { plannedDailyCents, expenses: [market] } })

    // From the 1st to the 9th only the market counts; today still uses the planned value.
    expect(days[0].balance).toBe(100_000 - 2_000 - 5_000)
  })

  it('colors the day after the daily spending', () => {
    const days = projectBalances([salary], today, { attentionThresholdCents: 90_000, daily: { plannedDailyCents, expenses: [] } })

    expect(days[0].color).toBe('green') // 95.000
    expect(days[2].color).toBe('yellow') // 85.000
  })

  it('without planned daily spending, a day without expenses counts zero', () => {
    const days = projectBalances([salary], today)

    expect(days[0].balance).toBe(100_000)
    expect(days[0].daily).toEqual({ cents: 0, source: 'planned', expenses: [] })
  })
})
