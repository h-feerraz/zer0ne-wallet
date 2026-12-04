import { describe, expect, it } from 'vitest'
import { projectBalances } from '../projection/projected-balance'
import { expandRecurrences, isOccurrence, type RecurrenceRecord } from './expand'

// Seam 1: a rule becomes planned entries, which go through the same projection as any entry.
const today = '2026-12-10'
const end = '2027-12-10' // projectBalances' window ends the day before this

const rent: RecurrenceRecord = {
  id: 'r1',
  type: 'expense',
  amountCents: 150_000,
  description: 'Aluguel',
  startDate: '2026-12-05',
  every: { count: 1, unit: 'month' },
  endDate: null,
}

describe('expandRecurrences', () => {
  it('turns every date of the rule, from its start date, into a planned entry', () => {
    const entries = expandRecurrences([{ ...rent, endDate: '2027-02-05' }], [], end)

    expect(entries.map((e) => e.date)).toEqual(['2026-12-05', '2027-01-05', '2027-02-05'])
    expect(entries[0]).toEqual({
      id: 'occ:r1:2026-12-05',
      recurrenceId: 'r1',
      occurrenceDate: '2026-12-05',
      type: 'expense',
      status: 'planned',
      date: '2026-12-05',
      amountCents: 150_000,
      description: 'Aluguel',
    })
    expect(entries.every(isOccurrence)).toBe(true)
  })

  it('leaves out an occurrence that already has an entry of its own', () => {
    const entries = expandRecurrences([rent], [{ recurrenceId: 'r1', occurrenceDate: '2027-01-05' }], '2027-03-01')

    expect(entries.map((e) => e.date)).toEqual(['2026-12-05', '2027-02-05'])
  })

  it('only skips the entry of the same rule', () => {
    const entries = expandRecurrences([rent], [{ recurrenceId: 'other', occurrenceDate: '2026-12-05' }], '2027-01-01')

    expect(entries.map((e) => e.date)).toEqual(['2026-12-05'])
  })

  it('shows up in the projection of the next 12 months', () => {
    const days = projectBalances(expandRecurrences([rent], [], end), today)

    const withEntries = days.filter((day) => day.entries.length > 0).map((day) => day.date)
    expect(withEntries).toEqual(['2026-12-10', '2027-01-05', '2027-02-05', '2027-03-05', '2027-04-05', '2027-05-05', '2027-06-05', '2027-07-05', '2027-08-05', '2027-09-05', '2027-10-05', '2027-11-05', '2027-12-05'])
    expect(days.at(-1)?.balance).toBe(-13 * 150_000)
  })

  it("counts a past planned occurrence as overdue in today's balance, like any entry", () => {
    const days = projectBalances(expandRecurrences([rent], [], end), today)

    // 2026-12-05 is before today: overdue, so it is listed on today and counted in today's balance.
    expect(days[0].entries.map((e) => e.date)).toEqual(['2026-12-05'])
    expect(days[0].balance).toBe(-150_000)
  })

  it('stops after the end date', () => {
    const days = projectBalances(expandRecurrences([{ ...rent, endDate: '2027-01-31' }], [], end), today)

    expect(days.at(-1)?.balance).toBe(-2 * 150_000)
  })

  it('combines with entries of the person and with a confirmed occurrence', () => {
    const salary = { id: 's1', type: 'income', status: 'confirmed', date: '2026-12-01', amountCents: 400_000, description: '', recurrenceId: null, occurrenceDate: null } as const
    const confirmedRent = { id: 'c1', type: 'expense', status: 'confirmed', date: '2026-12-04', amountCents: 149_000, description: 'Aluguel', recurrenceId: 'r1', occurrenceDate: '2026-12-05' } as const
    const occurrencesLeft = expandRecurrences([rent], [confirmedRent], end)
    const days = projectBalances([salary, confirmedRent, ...occurrencesLeft], today)

    expect(days[0].balance).toBe(400_000 - 149_000) // the December occurrence is the confirmed one, once
    expect(days.find((d) => d.date === '2027-01-05')?.balance).toBe(400_000 - 149_000 - 150_000)
  })
})
