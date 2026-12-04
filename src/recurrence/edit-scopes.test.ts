import { describe, expect, it } from 'vitest'
import { projectBalances } from '../projection/projected-balance'
import { allEditImpact, editAll, onlyThis, splitFrom } from './edit-scopes'
import { expandRecurrences, type RecurrenceRecord } from './expand'
import { occurrences } from './occurrences'

// Seam 1: the three ways to edit an occurrence, seen through the projection.
// Amounts are integer cents; dates are 'YYYY-MM-DD'.
const today = '2026-12-10'
const end = '2027-06-01'

const rent: RecurrenceRecord = {
  id: 'r1',
  type: 'expense',
  amountCents: 100_000,
  description: 'Aluguel',
  startDate: '2027-01-05', // 5 Jan, 5 Feb, 5 Mar, 5 Apr, 5 May
  every: { count: 1, unit: 'month' },
  endDate: null,
}
const changes = { type: 'expense', amountCents: 120_000, description: 'Aluguel novo' } as const

const balances = (entries: Parameters<typeof projectBalances>[0]) => {
  const days = projectBalances(entries, today)
  return (date: string) => days.find((day) => day.date === date)?.balance
}

describe('only this occurrence', () => {
  it('replaces just that occurrence, with its own date and amount', () => {
    const edited = onlyThis(rent, '2027-02-05', { ...changes, date: '2027-02-07' })
    const entry = { id: 'e1', ...edited }
    const at = balances([entry, ...expandRecurrences([rent], [entry], end)])

    expect(edited).toMatchObject({ recurrenceId: 'r1', occurrenceDate: '2027-02-05', status: 'planned', date: '2027-02-07', amountCents: 120_000 })
    expect(at('2027-01-05')).toBe(-100_000)
    expect(at('2027-02-06')).toBe(-100_000) // the 5 Feb occurrence is gone from its day
    expect(at('2027-02-07')).toBe(-220_000) // and sits on 7 Feb with its own amount
    expect(at('2027-03-05')).toBe(-320_000) // March keeps the rule's amount
  })
})

describe('this one and the following', () => {
  it('ends the rule the day before and starts a new one from this occurrence, with the new values', () => {
    const { ended, next } = splitFrom(rent, '2027-03-05', changes)

    expect(ended).toEqual({ ...rent, endDate: '2027-03-04' })
    expect(next).toEqual({ ...changes, startDate: '2027-03-05', every: rent.every, endDate: null, anchorDay: 5 })
  })

  it('keeps the earlier occurrences as they were and changes this one and the later ones', () => {
    const { ended, next } = splitFrom(rent, '2027-03-05', changes)
    const rules = [ended!, { id: 'r2', ...next }]
    const at = balances(expandRecurrences(rules, [], end))

    expect(at('2027-02-05')).toBe(-200_000) // Jan and Feb, 1.000 each
    expect(at('2027-03-05')).toBe(-320_000) // March at 1.200
    expect(at('2027-05-05')).toBe(-560_000) // April and May at 1.200
  })

  it('keeps the end date of the original rule on the new one', () => {
    const { ended, next } = splitFrom({ ...rent, endDate: '2027-04-30' }, '2027-03-05', changes)

    expect(ended?.endDate).toBe('2027-03-04')
    expect(next.endDate).toBe('2027-04-30')
  })

  it('replaces the whole rule when it starts at the first occurrence, since nothing earlier is left', () => {
    const { ended, next } = splitFrom(rent, '2027-01-05', changes)

    expect(ended).toBeNull()
    expect(next.startDate).toBe('2027-01-05')
  })
})

describe('this one and the following, at a month that cuts the day short', () => {
  it('keeps the day of the month: a rule on the 31st split in February comes back to the 31st', () => {
    const on31: RecurrenceRecord = { ...rent, startDate: '2027-01-31' }
    const { next } = splitFrom(on31, '2027-02-28', changes)

    expect(occurrences(next, '2027-02-01', '2027-06-01')).toEqual(['2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31'])
  })

  it('keeps 29 February for a yearly rule split in a common year', () => {
    const leap: RecurrenceRecord = { ...rent, startDate: '2028-02-29', every: { count: 1, unit: 'year' } }
    const { next } = splitFrom(leap, '2029-02-28', changes)

    expect(occurrences(next, '2029-01-01', '2033-01-01')).toEqual(['2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29'])
  })

  it('carries the day on through a second split', () => {
    const on31: RecurrenceRecord = { ...rent, startDate: '2027-01-31' }
    const first = { ...splitFrom(on31, '2027-02-28', changes).next, id: 'r2' }
    const { next } = splitFrom(first, '2027-04-30', changes)

    expect(occurrences(next, '2027-04-01', '2027-07-01')).toEqual(['2027-04-30', '2027-05-31', '2027-06-30'])
  })
})

describe('all occurrences', () => {
  it('changes every occurrence, the past ones too', () => {
    const at = balances(expandRecurrences([editAll(rent, changes)], [], end))

    expect(editAll(rent, changes)).toEqual({ ...rent, ...changes })
    expect(at('2027-01-05')).toBe(-120_000)
    expect(at('2027-03-05')).toBe(-360_000)
  })

  describe('impact on the confirmed ones', () => {
    const confirmed = (amountCents: number, type = 'expense' as const, description = 'Aluguel') => ({ type, amountCents, description })

    it('counts the confirmed entries that change and sums how much the balance moves', () => {
      const impact = allEditImpact([confirmed(100_000), confirmed(100_000), confirmed(110_000)], changes)

      // each expense goes up to 1.200: -200, -200 and -100 reais
      expect(impact).toEqual({ count: 3, balanceChangeCents: -(20_000 + 20_000 + 10_000) })
    })

    it('does not count a confirmed entry that already has the new values', () => {
      expect(allEditImpact([confirmed(120_000, 'expense', 'Aluguel novo'), confirmed(100_000)], changes)).toEqual({
        count: 1,
        balanceChangeCents: -20_000,
      })
    })

    it('counts a change of description alone, with no effect on the balance', () => {
      expect(allEditImpact([confirmed(120_000)], changes)).toEqual({ count: 1, balanceChangeCents: 0 })
    })

    it('turns the sign when the type changes', () => {
      // an expense of 1.000 becomes an income of 1.200: the balance moves by 2.200
      expect(allEditImpact([confirmed(100_000)], { type: 'income', amountCents: 120_000, description: 'Aluguel' })).toEqual({
        count: 1,
        balanceChangeCents: 220_000,
      })
      // savings leave the balance like expenses do: the entry changes, the balance does not
      expect(allEditImpact([confirmed(100_000, 'saving' as never)], { type: 'expense', amountCents: 100_000, description: 'Aluguel' })).toEqual({
        count: 1,
        balanceChangeCents: 0,
      })
    })

    it('is empty when nothing was confirmed', () => {
      expect(allEditImpact([], changes)).toEqual({ count: 0, balanceChangeCents: 0 })
    })
  })
})
