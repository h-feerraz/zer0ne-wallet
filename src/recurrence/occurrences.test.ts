import { describe, expect, it } from 'vitest'
import { MAX_PAST_OCCURRENCES, occurrences, pastOccurrenceCount, type RecurrenceRule } from './occurrences'

// Seam 1: dates are 'YYYY-MM-DD'; the window is [from, to), and the end date is inclusive.
const rule = (r: Partial<RecurrenceRule> & Pick<RecurrenceRule, 'startDate' | 'every'>): RecurrenceRule => ({
  endDate: null,
  ...r,
})

describe('occurrences', () => {
  describe('intervals', () => {
    it('repeats every N days, starting on the start date', () => {
      const r = rule({ startDate: '2026-12-01', every: { count: 3, unit: 'day' } })

      expect(occurrences(r, '2026-12-01', '2026-12-14')).toEqual(['2026-12-01', '2026-12-04', '2026-12-07', '2026-12-10', '2026-12-13'])
    })

    it('repeats every N weeks, on the same weekday', () => {
      const r = rule({ startDate: '2026-12-02', every: { count: 2, unit: 'week' } })

      expect(occurrences(r, '2026-12-01', '2027-01-20')).toEqual(['2026-12-02', '2026-12-16', '2026-12-30', '2027-01-13'])
    })

    it('repeats every N months, on the same day number', () => {
      const r = rule({ startDate: '2026-12-15', every: { count: 1, unit: 'month' } })

      expect(occurrences(r, '2026-12-01', '2027-04-01')).toEqual(['2026-12-15', '2027-01-15', '2027-02-15', '2027-03-15'])
      expect(occurrences({ ...r, every: { count: 3, unit: 'month' } }, '2026-12-01', '2027-12-01')).toEqual([
        '2026-12-15',
        '2027-03-15',
        '2027-06-15',
        '2027-09-15',
      ])
    })

    it('repeats every N years, on the same date', () => {
      const r = rule({ startDate: '2026-03-10', every: { count: 2, unit: 'year' } })

      expect(occurrences(r, '2026-01-01', '2033-01-01')).toEqual(['2026-03-10', '2028-03-10', '2030-03-10', '2032-03-10'])
    })
  })

  describe('end date', () => {
    const r = rule({ startDate: '2026-12-01', every: { count: 1, unit: 'week' }, endDate: '2026-12-15' })

    it('includes an occurrence that falls on the end date and stops after it', () => {
      expect(occurrences(r, '2026-12-01', '2027-12-01')).toEqual(['2026-12-01', '2026-12-08', '2026-12-15'])
    })

    it('stops at the end date even when it falls between occurrences', () => {
      expect(occurrences({ ...r, endDate: '2026-12-14' }, '2026-12-01', '2027-12-01')).toEqual(['2026-12-01', '2026-12-08'])
    })

    it('gives nothing when the end date is before the start date', () => {
      expect(occurrences({ ...r, endDate: '2026-11-30' }, '2026-12-01', '2027-12-01')).toEqual([])
    })
  })

  describe('days that do not exist in every month', () => {
    it('falls on the last day of a short month and goes back to the 31st', () => {
      const r = rule({ startDate: '2026-01-31', every: { count: 1, unit: 'month' } })

      expect(occurrences(r, '2026-01-01', '2026-07-01')).toEqual([
        '2026-01-31',
        '2026-02-28',
        '2026-03-31',
        '2026-04-30',
        '2026-05-31',
        '2026-06-30',
      ])
    })

    it('uses the 29th of February in a leap year', () => {
      const r = rule({ startDate: '2027-12-31', every: { count: 1, unit: 'month' } })

      expect(occurrences(r, '2028-01-01', '2028-04-01')).toEqual(['2028-01-31', '2028-02-29', '2028-03-31'])
    })

    it('keeps the original day after a clamped month, with a longer interval too', () => {
      const r = rule({ startDate: '2026-12-31', every: { count: 2, unit: 'month' } })

      expect(occurrences(r, '2026-12-01', '2027-09-01')).toEqual(['2026-12-31', '2027-02-28', '2027-04-30', '2027-06-30', '2027-08-31'])
    })

    it('moves a 29th of February to the 28th in years that are not leap years, and back in leap years', () => {
      const r = rule({ startDate: '2024-02-29', every: { count: 1, unit: 'year' } })

      expect(occurrences(r, '2024-01-01', '2029-01-01')).toEqual(['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29'])
    })
  })

  describe('window', () => {
    it('lists only occurrences inside the window, counting from the start date', () => {
      const r = rule({ startDate: '2020-01-31', every: { count: 1, unit: 'month' } })

      expect(occurrences(r, '2026-12-01', '2027-03-01')).toEqual(['2026-12-31', '2027-01-31', '2027-02-28'])
    })

    it('counts from the start date for days and weeks too', () => {
      expect(occurrences(rule({ startDate: '2026-01-01', every: { count: 10, unit: 'day' } }), '2026-12-01', '2026-12-25')).toEqual([
        '2026-12-07',
        '2026-12-17',
      ])
    })

    it('leaves out the first day after the window and includes the first day of it', () => {
      const r = rule({ startDate: '2026-12-01', every: { count: 1, unit: 'day' } })

      expect(occurrences(r, '2026-12-03', '2026-12-05')).toEqual(['2026-12-03', '2026-12-04'])
    })

    it('gives nothing when the rule starts after the window', () => {
      const r = rule({ startDate: '2027-01-01', every: { count: 1, unit: 'day' } })

      expect(occurrences(r, '2026-12-01', '2026-12-31')).toEqual([])
    })
  })

  it('refuses an interval that is not a positive whole number', () => {
    for (const count of [0, -1, 1.5]) {
      expect(() => occurrences(rule({ startDate: '2026-12-01', every: { count, unit: 'day' } }), '2026-12-01', '2026-12-31')).toThrow()
    }
  })
})

describe('pastOccurrenceCount', () => {
  const daily = (startDate: string): RecurrenceRule => rule({ startDate, every: { count: 1, unit: 'day' } })
  const today = '2026-12-10'

  it('counts the occurrences before today, not today itself', () => {
    expect(pastOccurrenceCount(daily('2026-12-07'), today)).toBe(3) // 7, 8 and 9
    expect(pastOccurrenceCount(daily('2026-12-10'), today)).toBe(0)
    expect(pastOccurrenceCount(daily('2027-01-01'), today)).toBe(0)
  })

  it('respects the end date and the interval', () => {
    expect(pastOccurrenceCount(rule({ startDate: '2026-01-31', every: { count: 1, unit: 'month' } }), today)).toBe(11)
    expect(pastOccurrenceCount({ ...daily('2026-12-01'), endDate: '2026-12-03' }, today)).toBe(3)
  })

  it('tells a rule that would pile up overdue entries from one that would not', () => {
    // 400 days before today gives exactly the limit; 401 goes over.
    expect(pastOccurrenceCount(daily('2025-11-05'), today)).toBe(400)
    expect(MAX_PAST_OCCURRENCES).toBe(400)
    expect(pastOccurrenceCount(daily('2025-11-04'), today)).toBeGreaterThan(MAX_PAST_OCCURRENCES)
    expect(pastOccurrenceCount(daily('2021-12-10'), today)).toBeGreaterThan(MAX_PAST_OCCURRENCES) // five years of days
    expect(pastOccurrenceCount(rule({ startDate: '2020-01-31', every: { count: 1, unit: 'month' } }), today)).toBeLessThanOrEqual(MAX_PAST_OCCURRENCES)
  })
})

