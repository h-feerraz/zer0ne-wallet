import { describe, expect, it } from 'vitest'
import { attentionThreshold, balanceColor } from './balance-color'

// Seam 1: red below zero, yellow from zero up to the attention threshold, green above it.
describe('balanceColor', () => {
  const threshold = 70_000

  it('is red below zero', () => {
    expect(balanceColor(-1, threshold)).toBe('red')
  })

  it('is yellow at exactly zero', () => {
    expect(balanceColor(0, threshold)).toBe('yellow')
  })

  it('is yellow at exactly the threshold', () => {
    expect(balanceColor(threshold, threshold)).toBe('yellow')
  })

  it('is green above the threshold', () => {
    expect(balanceColor(threshold + 1, threshold)).toBe('green')
  })

  it('with a zero threshold, zero is yellow and anything above is green', () => {
    expect(balanceColor(0, 0)).toBe('yellow')
    expect(balanceColor(1, 0)).toBe('green')
  })
})

describe('attentionThreshold', () => {
  it('uses the threshold the person set', () => {
    expect(attentionThreshold({ attentionThresholdCents: 50_000, plannedDailySpendingCents: 5_000 })).toBe(50_000)
  })

  it('keeps a threshold of zero the person set', () => {
    expect(attentionThreshold({ attentionThresholdCents: 0, plannedDailySpendingCents: 5_000 })).toBe(0)
  })

  it('defaults to 7 times the planned daily spending', () => {
    expect(attentionThreshold({ attentionThresholdCents: null, plannedDailySpendingCents: 5_000 })).toBe(35_000)
  })

  it('defaults to zero while there is no planned daily spending', () => {
    expect(attentionThreshold({ attentionThresholdCents: null, plannedDailySpendingCents: null })).toBe(0)
  })
})
