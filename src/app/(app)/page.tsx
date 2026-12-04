import { Suspense } from 'react'
import { connection } from 'next/server'
import { requireUser } from '@/auth/require-user'
import { listDailyExpenses } from '@/data/daily-expenses'
import { listEntries, type Entry } from '@/data/entries'
import { listSkips } from '@/data/recurrence-scopes'
import { listRecurrences } from '@/data/recurrences'
import { getSettings } from '@/data/settings'
import { db } from '@/lib/db'
import { formatCents, todayInSaoPaulo } from '@/lib/money'
import { attentionThreshold } from '@/projection/balance-color'
import { projectBalances, projectionEnd } from '@/projection/projected-balance'
import { expandRecurrences } from '@/recurrence/expand'
import { BalanceAmount } from './balance-amount'
import { NewEntryButton } from './new-entry-button'
import { PastEntries, ProjectedList } from './projected-list'

async function Entries({ today }: { today: string }) {
  const userId = await requireUser()
  const [saved, rules, skips, settings, dailyExpenses] = await Promise.all([
    listEntries(db, userId),
    listRecurrences(db, userId),
    listSkips(db, userId),
    getSettings(db, userId),
    listDailyExpenses(db, userId),
  ])
  // Occurrences are calculated here (ADR 0002) and projected like any other entry, so the balance
  // at the top and the List come from one calculation.
  const entries: Entry[] = [
    ...saved,
    ...expandRecurrences(
      rules,
      // A skipped occurrence is taken like one with an entry: calculated no more.
      [
        ...saved.filter((entry): entry is Entry & { recurrenceId: string; occurrenceDate: string } => entry.recurrenceId !== null && entry.occurrenceDate !== null),
        ...skips,
      ],
      projectionEnd(today),
    ),
  ]
  const days = projectBalances(entries, today, {
    attentionThresholdCents: attentionThreshold(settings),
    daily: { plannedDailyCents: settings.plannedDailySpendingCents ?? 0, expenses: dailyExpenses },
  })

  return (
    <>
      <section className='flex flex-col items-center gap-1 py-8'>
        <p className='text-sm text-zinc-500'>Saldo hoje</p>
        <p data-testid='todays-balance' className='text-4xl font-semibold tracking-tight'>
          <BalanceAmount cents={days[0].balance} color={days[0].color} />
        </p>
        {days[0].daily.cents > 0 && (
          <p data-testid='todays-daily' className='text-xs text-zinc-500'>
            Já descontado: {days[0].daily.source === 'spent' ? 'gastos do diário de hoje' : 'diário previsto'} de {formatCents(days[0].daily.cents)}
          </p>
        )}
      </section>
      {entries.length === 0 && dailyExpenses.length === 0 && (
        <p className='px-6 pb-4 text-center text-sm text-zinc-500'>
          Nenhum lançamento ainda. Registre o dinheiro que você tem hoje como uma entrada.
        </p>
      )}
      <PastEntries
        entries={entries.filter((entry) => entry.date < today && entry.status === 'confirmed')}
        dailyExpenses={dailyExpenses.filter((expense) => expense.date < today)}
        today={today}
      />
      <ProjectedList days={days} today={today} />
      <NewEntryButton today={today} />
    </>
  )
}

export default function Home() {
  return (
    <main className='flex flex-1 flex-col'>
      <Suspense fallback={<p className='py-8 text-center text-sm text-zinc-500'>Carregando…</p>}>
        <EntriesWithToday />
      </Suspense>
    </main>
  )
}

// "Today" depends on the clock, so it is read at request time, not at build time.
async function EntriesWithToday() {
  await connection()
  return <Entries today={todayInSaoPaulo()} />
}
