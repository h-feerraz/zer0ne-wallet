import { Suspense } from 'react'
import { headers } from 'next/headers'
import { connection } from 'next/server'
import { auth } from '@/auth/auth'
import { listEntries } from '@/data/entries'
import { db } from '@/lib/db'
import { formatCents, todayInSaoPaulo } from '@/lib/money'
import { todaysBalance } from '@/projection/todays-balance'
import { NewEntryButton } from './new-entry-button'

const TYPE_LABEL = { income: 'Entrada', expense: 'Saída', saving: 'Economia' } as const

async function Entries({ today }: { today: string }) {
  const session = await auth.api.getSession({ headers: await headers() })
  const entries = session ? await listEntries(db, session.user.id) : []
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
      <ul className='mx-auto flex w-full max-w-md flex-col divide-y px-6 pb-24'>
        {entries.length === 0 && (
          <li className='py-4 text-center text-sm text-zinc-500'>
            Nenhum lançamento ainda. Registre o dinheiro que você tem hoje como uma entrada.
          </li>
        )}
        {entries.map((entry) => (
          <li key={entry.id} className='flex items-center justify-between gap-4 py-3 text-sm'>
            <div className='flex flex-col'>
              <span>{entry.description || TYPE_LABEL[entry.type]}</span>
              <span className='text-xs text-zinc-500'>
                {TYPE_LABEL[entry.type]} · {entry.date.split('-').reverse().join('/')}
                {entry.date > today && ' · futuro'}
              </span>
            </div>
            <span className={entry.type === 'income' ? 'text-green-700' : ''}>
              {entry.type === 'income' ? '+' : '−'} {formatCents(entry.amountCents)}
            </span>
          </li>
        ))}
      </ul>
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
