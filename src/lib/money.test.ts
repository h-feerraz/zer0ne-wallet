import { describe, expect, it } from 'vitest'
import { centsToReais, formatCents, isValidEntryDate, parseReais, parseReaisToCents, todayInSaoPaulo } from './money'

describe('parseReaisToCents', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12,50', 1250],
    ['0,01', 1],
    ['1.234,56', 123456],
    ['1234,56', 123456],
    [' 12 ', 1200],
    // A dot is always a thousands separator, never a decimal point.
    ['1.234', 123400],
  ])('reads %j as %i cents', (text, cents) => {
    expect(parseReaisToCents(text)).toBe(cents)
  })

  it.each(['', '0', '0,00', '12,345', '12.50', '1.23', '-5', 'R$ 12', 'abc', '1e3'])(
    'refuses %j',
    (text) => {
      expect(parseReaisToCents(text)).toBeNull()
    },
  )

  it('accepts the largest amount the database can store', () => {
    expect(parseReaisToCents('21.474.836,47')).toBe(2_147_483_647)
  })

  it('refuses an amount above what the database can store, saying it is too high', () => {
    expect(parseReaisToCents('21.474.836,48')).toBeNull()
    expect(parseReaisToCents('99999999999')).toBeNull()
    expect(parseReais('99999999999')).toEqual({ error: 'too-high' })
    expect(parseReais('abc')).toEqual({ error: 'invalid' })
    expect(parseReais('12,5')).toEqual({ cents: 1250 })
  })
})

describe('formatCents', () => {
  it('shows cents as reais', () => {
    expect(formatCents(123456).replace(/\s/g, ' ')).toBe('R$ 1.234,56')
  })
})

describe('todayInSaoPaulo', () => {
  it('is still the previous day just before 03:00 UTC (midnight in São Paulo)', () => {
    expect(todayInSaoPaulo(new Date('2026-12-10T02:30:00Z'))).toBe('2026-12-09')
  })

  it('is the new day from 03:00 UTC', () => {
    expect(todayInSaoPaulo(new Date('2026-12-10T03:00:00Z'))).toBe('2026-12-10')
  })

  it('crosses the new year at 03:00 UTC', () => {
    expect(todayInSaoPaulo(new Date('2027-01-01T02:59:00Z'))).toBe('2026-12-31')
    expect(todayInSaoPaulo(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01-01')
  })
})

describe('isValidEntryDate', () => {
  it.each(['2026-12-01', '2024-02-29', '2000-01-01', '2100-12-31'])('accepts %s', (date) => {
    expect(isValidEntryDate(date)).toBe(true)
  })

  it.each([
    '2026-02-31', // the day does not exist
    '2026-02-29', // not a leap year
    '2026-13-01',
    '2026-00-10',
    '1999-12-31', // before the accepted range
    '2101-01-01', // after the accepted range
    '0000-01-01',
    '2026-1-1',
    '10/12/2026',
    '',
  ])('refuses %j', (date) => {
    expect(isValidEntryDate(date)).toBe(false)
  })
})

describe('centsToReais', () => {
  it.each([
    [123456, '1.234,56'],
    [1250, '12,50'],
    [1, '0,01'],
    [2_147_483_647, '21.474.836,47'],
  ])('writes %i cents as %s, in the form the amount field accepts', (cents, text) => {
    expect(centsToReais(cents)).toBe(text)
    expect(parseReaisToCents(text)).toBe(cents)
  })
})
