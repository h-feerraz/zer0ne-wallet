'use client'

import { startTransition, useActionState, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { ActiveCard } from '@/data/cards'
import type { EntryFormState } from '../actions'
import { DeleteForm } from '../delete-form'
import { removeCard, saveCard } from './actions'

function CardForm({ card, onSaved }: { card?: ActiveCard; onSaved: () => void }) {
  const [state, action, pending] = useActionState(async (previous: EntryFormState, form: FormData) => {
    const next = await saveCard(previous, form)
    if (next.saved !== previous.saved) onSaved()
    return next
  }, {})
  return (
    <form className='flex flex-col gap-4' onSubmit={(event) => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      startTransition(() => action(form))
    }}>
      {card && <input type='hidden' name='id' value={card.id} />}
      <label className='flex flex-col gap-1 text-sm'>
        Nome
        <Input name='name' defaultValue={card?.name} maxLength={80} required />
      </label>
      <div className='grid grid-cols-2 gap-3'>
        <label className='flex flex-col gap-1 text-sm'>
          Dia de fechamento
          <Input name='closingDay' type='number' min={1} max={31} defaultValue={card?.closingDay} required />
        </label>
        <label className='flex flex-col gap-1 text-sm'>
          Dia de vencimento
          <Input name='dueDay' type='number' min={1} max={31} defaultValue={card?.dueDay} required />
        </label>
      </div>
      {state.error && <p role='alert' className='text-sm text-red-600 dark:text-red-400'>{state.error}</p>}
      <Button type='submit' disabled={pending}>Salvar cartão</Button>
    </form>
  )
}

export function CardEditor({ card }: { card?: ActiveCard }) {
  const [mode, setMode] = useState<'edit' | 'delete' | null>(null)
  const close = () => setMode(null)
  return (
    <>
      {card ? (
        <span className='flex shrink-0'>
          <Button variant='ghost' size='icon-lg' aria-label={`Editar ${card.name}`} onClick={() => setMode('edit')}><Pencil /></Button>
          <Button variant='ghost' size='icon-lg' aria-label={`Excluir ${card.name}`} onClick={() => setMode('delete')}><Trash2 /></Button>
        </span>
      ) : <Button onClick={() => setMode('edit')}>Novo cartão</Button>}
      <Dialog open={mode !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{mode === 'delete' ? 'Excluir cartão?' : card ? 'Editar cartão' : 'Novo cartão'}</DialogTitle>
            {mode === 'delete' && <DialogDescription>As faturas e as parcelas já registradas permanecem. As compras recorrentes param a partir de amanhã.</DialogDescription>}
            {mode === 'edit' && card && <DialogDescription>Novas datas de fechamento e vencimento valem para os próximos cadastros de compras.</DialogDescription>}
          </DialogHeader>
          {mode === 'edit' && <CardForm card={card} onSaved={close} />}
          {mode === 'delete' && card && <DeleteForm action={removeCard} hidden={{ id: card.id }} label='Excluir cartão' onSaved={close} />}
        </DialogContent>
      </Dialog>
    </>
  )
}
