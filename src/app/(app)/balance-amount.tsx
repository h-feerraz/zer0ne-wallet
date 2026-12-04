import { OctagonAlert, TriangleAlert } from 'lucide-react'
import { formatCents } from '@/lib/money'
import type { BalanceColor } from '@/projection/balance-color'

// Color alone does not carry the meaning: yellow and red also get an icon and a spoken label.
const STYLE: Record<BalanceColor, { text: string; label?: string; Icon?: typeof TriangleAlert }> = {
  red: { text: 'text-red-600 dark:text-red-400', label: 'Saldo negativo', Icon: OctagonAlert },
  yellow: { text: 'text-amber-700 dark:text-amber-400', label: 'Atenção', Icon: TriangleAlert },
  green: { text: 'text-green-700 dark:text-green-500' },
}

export function BalanceAmount({ cents, color, className = '' }: { cents: number; color: BalanceColor; className?: string }) {
  const { text, label, Icon } = STYLE[color]
  return (
    <span className={`inline-flex items-center gap-1 ${text} ${className}`} data-color={color}>
      {Icon && <Icon aria-hidden className='size-[0.9em] shrink-0' />}
      {label && <span className='sr-only'>{label}: </span>}
      {formatCents(cents)}
    </span>
  )
}
