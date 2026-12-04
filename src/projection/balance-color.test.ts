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
    expect(attentionThreshold({ attentionThresholdCents: 50_000 })).toBe(50_000)
  })

  it('defaults to zero while there is no planned daily spending (#11)', () => {
    expect(attentionThreshold({ attentionThresholdCents: null })).toBe(0)
  })
})
