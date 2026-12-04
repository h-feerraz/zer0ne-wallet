import { describe, expect, it } from 'vitest'
import { availableToday } from './available-today'

const expenses = [
  { date: '2026-04-01', amountCents: 1000 },
  { date: '2026-04-02', amountCents: 10000 },
  { date: '2026-04-03', amountCents: 0 },
]

describe('Disponível hoje', () => {
  it.each([
    ['2026-04-01', 4300, 1000, 3300],
    ['2026-04-02', 4414, 10000, 0],
    ['2026-04-03', 4214, 0, 4214],
    ['2026-04-04', 4370, 0, 4370],
    ['2026-05-01', 4300, 0, 4300],
    ['2026-02-15', 8600, 0, 8600],
  ])('for %s follows the monthly budget', (today, dayCents, spentCents, remainingCents) => {
    expect(availableToday(today, 4300, expenses)).toEqual({ dayCents, spentCents, remainingCents })
  })
})
