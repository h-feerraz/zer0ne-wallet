export type BalanceColor = 'red' | 'yellow' | 'green'

// Cores: red below zero; yellow from zero up to and including the attention threshold; green above it.
export function balanceColor(balanceCents: number, thresholdCents: number): BalanceColor {
  if (balanceCents < 0) return 'red'
  return balanceCents <= thresholdCents ? 'yellow' : 'green'
}

export type ThresholdSettings = { attentionThresholdCents: number | null }

// Limite de atenção: the value the person set, else 7 times the planned daily spending.
// Planned daily spending arrives with #11; until then the default is zero.
export function attentionThreshold(settings: ThresholdSettings): number {
  return settings.attentionThresholdCents ?? 0
}
