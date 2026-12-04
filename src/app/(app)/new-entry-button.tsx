'use client'

import { useActionState, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ENTRY_TYPES, ENTRY_TYPE_LABELS } from '@/entries/entry-types'
import { createEntryAction, type CreateEntryState } from './actions'

// The form lives inside the dialog, so closing it discards its state, error included.
function NewEntryForm({ today, onSaved }: { today: string; onSaved: () => void }) {
  const [state, action, pending] = useActionState(
    async (previous: CreateEntryState, form: FormData) => {
      const next = await createEntryAction(previous, form)
      if (next.saved !== previous.saved) onSaved()
      return next
    },
    {},
  )

  return (
    <form action={action} className='flex flex-col gap-4'>
      <fieldset className='flex gap-4 text-sm'>
        <legend className='sr-only'>Tipo</legend>
        {ENTRY_TYPES.map((type, index) => (
          <label key={type} className='flex items-center gap-1.5'>
            <input type='radio' name='type' value={type} defaultChecked={index === 0} />
            {ENTRY_TYPE_LABELS[type]}
          </label>
        ))}
      </fieldset>
      <Input name='date' type='date' defaultValue={today} required aria-label='Data' />
      <Input name='amount' inputMode='decimal' placeholder='Valor (R$)' required aria-label='Valor' />
      <Input name='description' placeholder='Descrição' aria-label='Descrição' />
      {state.error && (
        <p role='alert' className='text-sm text-red-600'>
          {state.error}
        </p>
      )}
      <Button type='submit' disabled={pending}>
        Registrar
      </Button>
    </form>
  )
}

export function NewEntryButton({ today }: { today: string }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size='icon-lg' aria-label='Novo lançamento' className='fixed right-6 bottom-6 size-14 rounded-full shadow-lg' />
        }
      >
        <Plus />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo lançamento</DialogTitle>
        </DialogHeader>
        <NewEntryForm today={today} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
