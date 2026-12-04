import { formatCents } from '../lib/money'
import type { EditImpact } from './edit-scopes'

/** The warning shown before "all occurrences" rewrites confirmed entries. */
export function impactMessage({ count, balanceChangeCents }: EditImpact): string {
  const what = count === 1 ? '1 lançamento já confirmado' : `${count} lançamentos já confirmados`
  const effect =
    balanceChangeCents === 0
      ? 'não muda o saldo projetado'
      : `${balanceChangeCents < 0 ? 'diminui' : 'aumenta'} o saldo projetado em ${formatCents(Math.abs(balanceChangeCents))}`
  return `Isso altera ${what} e ${effect}.`
}
