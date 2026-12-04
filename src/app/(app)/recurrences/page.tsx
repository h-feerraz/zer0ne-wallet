import { Suspense } from 'react'
import { requireUser } from '@/auth/require-user'
import { listManagedRecurrences } from '@/data/recurrence-management'
import { ENTRY_TYPE_LABELS } from '@/entries/entry-types'
import { db } from '@/lib/db'
import { formatCents } from '@/lib/money'
import { repeatUnits } from '../repetition-fields'
import { RecurrenceEditor, RestoreOccurrence } from './recurrence-editor'

const formatDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' })
const dateLabel = (day: string) => formatDate.format(new Date(day + 'T00:00:00Z'))

async function Recurrences() {
  const rules = await listManagedRecurrences(db, await requireUser())
  if (rules.length === 0) return <p className='text-sm text-muted-foreground'>Nenhuma recorrência cadastrada.</p>
  return (
    <ul className='divide-y'>
      {rules.map((rule) => (
        <li key={rule.id} className='space-y-2 py-4'>
          <div className='flex flex-wrap items-start justify-between gap-2'>
            <div className='min-w-0'>
              <p className='break-words font-medium'>{rule.description || (rule.cardName ? 'Compra recorrente' : ENTRY_TYPE_LABELS[rule.type])}</p>
              <p className='text-sm text-muted-foreground'>{rule.cardName && `${rule.cardName} · `}{formatCents(rule.amountCents)}</p>
              <p className='text-sm text-muted-foreground'>
                A cada {rule.every.count} {repeatUnits[rule.every.unit]} · Desde {dateLabel(rule.startDate)}
                {rule.endDate && ` · Até ${dateLabel(rule.endDate)}`}
              </p>
            </div>
            {rule.archivedCard ? <p className='text-sm text-muted-foreground'>Cartão excluído</p> : <RecurrenceEditor rule={rule} />}
          </div>
          {rule.skippedDates.length > 0 && (
            <details>
              <summary className='cursor-pointer py-1 text-sm'>Ocorrências excluídas ({rule.skippedDates.length})</summary>
              <ul className='space-y-1'>
                {rule.skippedDates.map((date) => (
                  <li key={date} className='flex items-center justify-between gap-2 text-sm'>
                    {dateLabel(date)}
                    <RestoreOccurrence recurrenceId={rule.id} occurrenceDate={date} label={dateLabel(date)} />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </li>
      ))}
    </ul>
  )
}

export default function RecurrencesPage() {
  return (
    <main className='mx-auto w-full max-w-xl space-y-4 px-4 py-6 sm:px-6'>
      <h1 className='text-2xl font-semibold'>Recorrências</h1>
      <Suspense fallback={<p className='text-sm text-muted-foreground'>Carregando…</p>}>
        <Recurrences />
      </Suspense>
    </main>
  )
}
