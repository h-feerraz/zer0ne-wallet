import { describe, expect, it } from 'vitest'
import { impactMessage } from './impact-message'

// Normalizes the non-breaking space the currency formatter puts after "R$".
const text = (count: number, balanceChangeCents: number) => impactMessage({ count, balanceChangeCents }).replace(/ /g, ' ')

describe('warning before editing all occurrences', () => {
  it('names the count and says the balance drops', () => {
    expect(text(3, -50_000)).toBe('Isso altera 3 lançamentos já confirmados e diminui o saldo projetado em R$ 500,00.')
  })

  it('says the balance grows', () => {
    expect(text(2, 220_000)).toBe('Isso altera 2 lançamentos já confirmados e aumenta o saldo projetado em R$ 2.200,00.')
  })

  it('uses the singular and says when the balance does not change', () => {
    expect(text(1, 0)).toBe('Isso altera 1 lançamento já confirmado e não muda o saldo projetado.')
  })
})
