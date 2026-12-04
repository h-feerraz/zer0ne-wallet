import { describe, expect, it } from 'vitest'
import { todaysBalance } from './todays-balance'

// Seam 1: amounts are integer cents, dates are 'YYYY-MM-DD' in America/Sao_Paulo.
const today = '2026-12-10'

describe('todaysBalance', () => {
  it('is zero when there are no entries', () => {
    expect(todaysBalance([], today)).toBe(0)
  })

  it('adds income and subtracts expenses', () => {
    const entries = [
      { type: 'income', date: '2026-12-01', amountCents: 500_000 },
      { type: 'expense', date: '2026-12-05', amountCents: 120_050 },
    ] as const
    expect(todaysBalance(entries, today)).toBe(379_950)
  })

  it('takes savings out of the balance', () => {
    const entries = [
      { type: 'income', date: '2026-12-01', amountCents: 100_000 },
      { type: 'saving', date: '2026-12-02', amountCents: 30_000 },
    ] as const
    expect(todaysBalance(entries, today)).toBe(70_000)
  })

  it('counts entries dated today and ignores future ones', () => {
    const entries = [
      { type: 'income', date: '2026-12-10', amountCents: 10_000 },
      { type: 'income', date: '2026-12-11', amountCents: 99_999 },
      { type: 'expense', date: '2027-01-01', amountCents: 5_000 },
    ] as const
    expect(todaysBalance(entries, today)).toBe(10_000)
  })

  it('can be negative', () => {
    const entries = [{ type: 'expense', date: '2026-12-01', amountCents: 2_500 }] as const
    expect(todaysBalance(entries, today)).toBe(-2_500)
  })
})
