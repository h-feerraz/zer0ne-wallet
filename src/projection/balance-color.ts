export type BalanceColor = 'red' | 'yellow' | 'green'

// Cores: red below zero; yellow from zero up to and including the attention threshold; green above it.
export function balanceColor(balanceCents: number, thresholdCents: number): BalanceColor {
  if (balanceCents < 0) return 'red'
  return balanceCents <= thresholdCents ? 'yellow' : 'green'
}

export type ThresholdSettings = { attentionThresholdCents: number | null; plannedDailySpendingCents: number | null }

// Limite de atenção: the value the person set, else 7 times the planned daily spending.
export function attentionThreshold(settings: ThresholdSettings): number {
  return settings.attentionThresholdCents ?? 7 * (settings.plannedDailySpendingCents ?? 0)
}
