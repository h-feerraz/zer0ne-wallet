import { Suspense } from 'react'
import { connection } from 'next/server'
import { requireUser } from '@/auth/require-user'
import { listEntries } from '@/data/entries'
import { db } from '@/lib/db'
import { formatCents, todayInSaoPaulo } from '@/lib/money'
import { projectBalances } from '@/projection/projected-balance'
import { todaysBalance } from '@/projection/todays-balance'
import { NewEntryButton } from './new-entry-button'
import { PastEntries, ProjectedList } from './projected-list'

async function Entries({ today }: { today: string }) {
  const entries = await listEntries(db, await requireUser())
  const balance = todaysBalance(entries, today)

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
      <ProjectedList days={projectBalances(entries, today)} today={today} />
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
