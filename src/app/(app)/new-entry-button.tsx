'use client'

import { useActionState, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { createEntryAction } from './actions'

const TYPES = [
  { value: 'income', label: 'Entrada' },
  { value: 'expense', label: 'Saída' },
  { value: 'saving', label: 'Economia' },
] as const

export function NewEntryButton({ today }: { today: string }) {
  const [state, action, pending] = useActionState(createEntryAction, {})
  // Remember how many entries were saved when the dialog opened; a new save closes it.
  const [openedAt, setOpenedAt] = useState<number | null>(null)
  const open = openedAt !== null && openedAt === (state.saved ?? 0)

  return (
    <Dialog open={open} onOpenChange={(next) => setOpenedAt(next ? (state.saved ?? 0) : null)}>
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
        <form action={action} className='flex flex-col gap-4'>
          <fieldset className='flex gap-4 text-sm'>
            <legend className='sr-only'>Tipo</legend>
            {TYPES.map((type, index) => (
              <label key={type.value} className='flex items-center gap-1.5'>
                <input type='radio' name='type' value={type.value} defaultChecked={index === 0} />
                {type.label}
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
      </DialogContent>
    </Dialog>
  )
}
