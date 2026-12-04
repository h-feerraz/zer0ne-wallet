'use client'

import { startTransition, useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { RecurrenceRule } from '@/recurrence/occurrences'
import type { EntryFormState } from '../actions'
import { DeleteForm } from '../delete-form'
import { RepetitionFields } from '../repetition-fields'
import { restoreSkipped, saveRepetition } from './actions'

export function RecurrenceEditor({ rule }: { rule: Pick<RecurrenceRule, 'every' | 'endDate'> & { id: string } }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant='outline' onClick={() => setOpen(true)}>Editar repetição</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar repetição</DialogTitle>
            <DialogDescription>A projeção será recalculada com a nova frequência. Os valores já confirmados continuam no saldo.</DialogDescription>
          </DialogHeader>
          {open && <CadenceForm rule={rule} onSaved={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function CadenceForm({ rule, onSaved }: { rule: Pick<RecurrenceRule, 'every' | 'endDate'> & { id: string }; onSaved: () => void }) {
  const [state, action, pending] = useActionState(async (previous: EntryFormState, form: FormData) => {
    const next = await saveRepetition(previous, form)
    if (next.saved !== previous.saved) onSaved()
    return next
  }, {})

  return (
    <form className='flex flex-col gap-4' onSubmit={(event) => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      startTransition(() => action(form))
    }}>
      <input type='hidden' name='recurrenceId' value={rule.id} />
      <RepetitionFields rule={rule} />
      {state.error && <p role='alert' className='text-sm text-red-600 dark:text-red-400'>{state.error}</p>}
      <Button type='submit' disabled={pending}>Salvar repetição</Button>
    </form>
  )
}

export function RestoreOccurrence({ recurrenceId, occurrenceDate, label }: { recurrenceId: string; occurrenceDate: string; label: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant='outline' onClick={() => setOpen(true)} aria-label={`Restaurar ocorrência de ${label}`}>Restaurar</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restaurar ocorrência?</DialogTitle>
            <DialogDescription>A ocorrência de {label} volta à projeção com o valor atual da regra.</DialogDescription>
          </DialogHeader>
          <DeleteForm action={restoreSkipped} hidden={{ recurrenceId, occurrenceDate }} label='Restaurar ocorrência' onSaved={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  )
}
