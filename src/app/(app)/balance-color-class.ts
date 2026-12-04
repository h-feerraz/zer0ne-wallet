import type { BalanceColor } from '@/projection/balance-color'

// Text colors for a balance; the words beside it (the day, the amount) keep it readable without color.
export const BALANCE_COLOR_CLASS: Record<BalanceColor, string> = {
  red: 'text-red-600',
  yellow: 'text-amber-600',
  green: 'text-green-700',
}
