import { Suspense } from 'react'
import { connection } from 'next/server'
import { requireUser } from '@/auth/require-user'
import { listCards, listStatements } from '@/data/cards'
import { listDailyExpenses } from '@/data/daily-expenses'
import { listEntries, type Entry } from '@/data/entries'
import { listSkips } from '@/data/recurrence-scopes'
import { listRecurrences } from '@/data/recurrences'
import { getSettings } from '@/data/settings'
import { db } from '@/lib/db'
import { formatCents, todayInSaoPaulo } from '@/lib/money'
import { availableToday } from '@/projection/available-today'
import { attentionThreshold } from '@/projection/balance-color'
import { monthSummary } from '@/projection/month-summary'
import { projectBalances, projectionEnd } from '@/projection/projected-balance'
import { expandRecurrences } from '@/recurrence/expand'
import { BalanceAmount } from './balance-amount'
import { NewEntryButton } from './new-entry-button'
import { PastEntries, type WalletEntry } from './projected-list'
import { ProjectionViews } from './projection-views'

type Search = { view?: string | string[]; day?: string | string[] }
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })

async function Entries({ today, search }: { today: string; search: Search }) {
  const userId = await requireUser()
  const [saved, rules, skips, settings, dailyExpenses, cards, statements] = await Promise.all([
    listEntries(db, userId),
    listRecurrences(db, userId),
    listSkips(db, userId),
    getSettings(db, userId),
    listDailyExpenses(db, userId),
    listCards(db, userId),
    listStatements(db, userId, projectionEnd(today)),
  ])
  // Occurrences are calculated here (ADR 0002) and projected like any other entry, so the balance
  // at the top and the List come from one calculation.
  const entries: WalletEntry[] = [
    ...saved,
    ...statements,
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
  const plannedDailyCents = settings.plannedDailySpendingCents ?? 0
  const available = availableToday(today, plannedDailyCents, dailyExpenses)
  const days = projectBalances(entries, today, {
    attentionThresholdCents: attentionThreshold(settings),
    daily: { plannedDailyCents, expenses: dailyExpenses },
  })
  const { performanceCents, lowest } = monthSummary(today, entries, dailyExpenses, days)

  return (
    <>
      <section className='mx-4 mt-6 flex flex-col items-center gap-2 wallet-hero rounded-3xl px-6 py-9 text-center shadow-sm sm:mx-auto sm:w-full sm:max-w-md'>
        <h1 className='text-sm font-medium text-white/80'>Ainda pode gastar hoje</h1>
        <p className='text-4xl font-semibold tracking-tight sm:text-5xl'>{formatCents(available.remainingCents)}</p>
        <p className='text-sm text-white/80'>
          Gastou {formatCents(available.spentCents)} de {formatCents(available.dayCents)} · Diário previsto {formatCents(plannedDailyCents)}
        </p>
      </section>
      <section className='mx-auto grid w-full max-w-md grid-cols-2 gap-4 px-4 py-6 text-center'>
        <div>
          <p className='text-sm text-muted-foreground'>Saldo hoje</p>
          <p data-testid='todays-balance' className='text-xl font-semibold tracking-tight sm:text-2xl'>
            <BalanceAmount cents={days[0].balance} color={days[0].color} />
          </p>
          {days[0].daily.cents > 0 && (
            <p data-testid='todays-daily' className='text-xs text-muted-foreground'>
              Já descontado: {days[0].daily.source === 'spent' ? 'gastos do diário de hoje' : 'diário previsto'} de {formatCents(days[0].daily.cents)}
            </p>
          )}
        </div>
        <div>
          <p className='text-sm text-muted-foreground'>Performance do mês</p>
          <p className='text-xl font-semibold tracking-tight sm:text-2xl'>{formatCents(performanceCents)}</p>
        </div>
      </section>
      {lowest && (
        <p className={`mx-auto mb-2 w-[calc(100%-2rem)] max-w-md rounded-lg border p-3 text-center text-sm ${lowest.balance < 0 ? 'border-red-300 bg-red-50 font-medium text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200' : 'bg-muted'}`}>
          {lowest.balance < 0 ? `Vai faltar ${formatCents(-lowest.balance)}` : `Menor saldo dos próximos 30 dias: ${formatCents(lowest.balance)}`}
          {lowest.date === today ? ' hoje' : ` em ${shortDate.format(new Date(lowest.date + 'T00:00:00Z'))}`}
        </p>
      )}
      {entries.length === 0 && dailyExpenses.length === 0 && (
        <p className='px-6 pb-4 text-center text-sm text-muted-foreground'>
          Nenhum lançamento ainda. Registre o dinheiro que você tem hoje como uma entrada.
        </p>
      )}
      <ProjectionViews
        days={days} today={today} view={search.view} date={search.day}
        history={
          <PastEntries
            entries={entries.filter((entry) => entry.date < today && entry.status === 'confirmed')}
            dailyExpenses={dailyExpenses.filter((expense) => expense.date < today)}
            today={today}
          />
        }
      />
      <NewEntryButton today={today} cards={cards} />
    </>
  )
}

export default function Home({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <main className='flex flex-1 flex-col'>
      <Suspense fallback={<p className='py-8 text-center text-sm text-muted-foreground'>Carregando…</p>}>
        <EntriesWithToday searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

// "Today" depends on the clock, so it is read at request time, not at build time.
async function EntriesWithToday({ searchParams }: { searchParams: Promise<Search> }) {
  await connection()
  return <Entries today={todayInSaoPaulo()} search={await searchParams} />
}
