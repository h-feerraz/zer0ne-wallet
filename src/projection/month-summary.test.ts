import { expect, it } from 'vitest'
import { monthSummary } from './month-summary'
import { projectBalances, type DailyInput, type ProjectableEntry } from './projected-balance'

const today = '2026-12-20'
const daily: DailyInput = {
  plannedDailyCents: 1000,
  expenses: [
    { id: 'j', date: '2026-11-30', amountCents: 500, description: '' },
    { id: 'p', date: '2026-12-12', amountCents: 1000, description: '' },
    { id: 't', date: today, amountCents: 300, description: '' },
  ],
}

it('calculates month performance with paid expenses, overdue entries counted today, and the projected diary', () => {
  const entries: ProjectableEntry[] = [
    { type: 'income', status: 'confirmed', date: '2026-11-22', amountCents: 50000 },
    { type: 'income', status: 'confirmed', date: '2026-12-02', amountCents: 40000 },
    { type: 'expense', status: 'planned', date: '2026-11-29', amountCents: 5000 },
    { type: 'saving', status: 'planned', date: '2026-12-23', amountCents: 7000 },
    { type: 'expense', status: 'planned', date: '2026-12-29', amountCents: 4000 },
    { type: 'expense', status: 'planned', date: '2027-01-03', amountCents: 20000 },
  ]
  const days = projectBalances(entries, today, { daily })
  expect(monthSummary(today, entries, daily.expenses, days).performanceCents).toBe(11700)
})

it.each([1000, -1000])('uses the first lowest day in the 30-day window (%i cents)', (balance) => {
  const entries: ProjectableEntry[] = [
    { type: 'income', status: 'confirmed', date: today, amountCents: 3000 },
    { type: 'expense', status: 'planned', date: '2027-01-18', amountCents: 3000 - balance },
    { type: 'expense', status: 'planned', date: '2027-01-19', amountCents: 8000 },
  ]
  const days = projectBalances(entries, today)
  expect(monthSummary(today, entries, [], days).lowest).toMatchObject({ date: '2027-01-18', balance })
})
