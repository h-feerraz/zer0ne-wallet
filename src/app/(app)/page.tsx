import { Suspense } from 'react'
import { connection } from 'next/server'
import { requireUser } from '@/auth/require-user'
import { listEntries, type Entry } from '@/data/entries'
import { listRecurrences } from '@/data/recurrences'
import { db } from '@/lib/db'
import { formatCents, todayInSaoPaulo } from '@/lib/money'
import { projectBalances, projectionEnd } from '@/projection/projected-balance'
import { expandRecurrences } from '@/recurrence/expand'
import { NewEntryButton } from './new-entry-button'
import { PastEntries, ProjectedList } from './projected-list'

async function Entries({ today }: { today: string }) {
  const userId = await requireUser()
  const [saved, rules] = await Promise.all([listEntries(db, userId), listRecurrences(db, userId)])
  // Occurrences are calculated here (ADR 0002) and projected like any other entry, so the balance
  // at the top and the List come from one calculation.
  const entries: Entry[] = [
    ...saved,
    ...expandRecurrences(
      rules,
      saved.filter((entry): entry is Entry & { recurrenceId: string; occurrenceDate: string } => entry.recurrenceId !== null && entry.occurrenceDate !== null),
      projectionEnd(today),
    ),
  ]
  const days = projectBalances(entries, today)
  const balance = days[0].balance

  return (
    <>
      <section className='flex flex-col items-center gap-1 py-8'>
        <p className='text-sm text-zinc-500'>Saldo hoje</p>
        <p
          data-testid='todays-balance'
          className={`text-4xl font-semibold tracking-tight ${balance < 0 ? 'text-red-600' : ''}`}
        >
          {formatCents(balance)}
        </p>
      </section>
      {entries.length === 0 && (
        <p className='px-6 pb-4 text-center text-sm text-zinc-500'>
          Nenhum lançamento ainda. Registre o dinheiro que você tem hoje como uma entrada.
        </p>
      )}
      <PastEntries entries={entries.filter((entry) => entry.date < today && entry.status === 'confirmed')} today={today} />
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
