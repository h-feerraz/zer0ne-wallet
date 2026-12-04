import { Suspense } from 'react'
import { requireUser } from '@/auth/require-user'
import { listCards } from '@/data/cards'
import { db } from '@/lib/db'
import { CardEditor } from './card-editor'

async function Cards() {
  const cards = await listCards(db, await requireUser())
  return (
    <>
      <div className='flex items-center justify-between gap-3'>
        <h1 className='text-2xl font-semibold'>Cartões</h1>
        <CardEditor />
      </div>
      {cards.length === 0 && <p className='py-4 text-sm text-muted-foreground'>Nenhum cartão cadastrado.</p>}
      <ul className='mt-4 divide-y'>
        {cards.map((card) => (
          <li key={card.id} className='flex items-center justify-between gap-3 py-3'>
            <div className='min-w-0'>
              <p className='break-words font-medium'>{card.name}</p>
              <p className='text-sm text-muted-foreground'>Fecha dia {card.closingDay} · Vence dia {card.dueDay}</p>
            </div>
            <CardEditor card={card} />
          </li>
        ))}
      </ul>
    </>
  )
}

export default function CardsPage() {
  return (
    <main className='mx-auto w-full max-w-xl px-4 py-6 sm:px-6'>
      <Suspense fallback={<p className='text-sm text-muted-foreground'>Carregando…</p>}>
        <Cards />
      </Suspense>
    </main>
  )
}
