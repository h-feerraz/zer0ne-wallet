import { Suspense } from 'react'
import { connection } from 'next/server'
import { Button } from '@/components/ui/button'
import { readGreeting } from '@/data/greeting'
import { db } from '@/lib/db'

// Provisional (#3): proves the path browser → app → database in production.
async function Greeting() {
  await connection()
  const message = await readGreeting(db)
  return (
    <p className='text-sm text-zinc-500' data-testid='greeting'>
      {message ?? 'Nenhuma saudação no banco.'}
    </p>
  )
}

export default function Home() {
  return (
    <main className='flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center'>
      <h1 className='text-3xl font-semibold tracking-tight'>01 Wallet</h1>
      <p className='max-w-md text-lg text-zinc-600 dark:text-zinc-400'>
        Veja o saldo projetado de cada dia dos próximos 12 meses e decida hoje
        sem faltar dinheiro amanhã.
      </p>
      <Button>Ver Saldo</Button>
      <Suspense fallback={<p className='text-sm text-zinc-500'>Carregando…</p>}>
        <Greeting />
      </Suspense>
    </main>
  )
}
