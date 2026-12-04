'use client'

import { useActionState, useState } from 'react'
import { Check, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Entry } from '@/data/entries'
import { ENTRY_TYPE_LABELS } from '@/entries/entry-types'
import { centsToReais } from '@/lib/money'
import { isOccurrence } from '@/recurrence/expand'
import {
  confirmEntryAction,
  confirmOccurrenceAction,
  deleteEntryAction,
  deleteRecurrenceAction,
  editRecurrenceAction,
  skipOccurrenceAction,
  updateEntryAction,
  type EntryFormState,
} from './actions'
import { EntryForm } from './entry-form'

type Mode = 'check' | 'edit' | 'delete'

function DeleteForm({
  action: deleteAction,
  hidden,
  label = 'Excluir',
  onSaved,
}: {
  action: (previous: EntryFormState, form: FormData) => Promise<EntryFormState>
  hidden: Record<string, string>
  label?: string
  onSaved: () => void
}) {
  const [state, action, pending] = useActionState(async (previous: EntryFormState, form: FormData) => {
    const next = await deleteAction(previous, form)
    if (next.saved !== previous.saved) onSaved()
    return next
  }, {})
  return (
    <form action={action} className='flex flex-col gap-3'>
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type='hidden' name={name} value={value} />
      ))}
      {state.error && (
        <p role='alert' className='text-sm text-red-600'>
          {state.error}
        </p>
      )}
      <Button type='submit' variant='destructive' disabled={pending}>
        {label}
      </Button>
    </form>
  )
}

// Check, edit and delete for one entry. Each opens a dialog; closing it discards what was typed.
// An occurrence of a recurrence, or the entry that stands in for one, is edited in a scope (only this,
// this and the following, all) and deleted alone or with the whole recurrence. A confirmed entry that
// stands in for an occurrence cannot be deleted: the money moved.
export function EntryActions({ entry }: { entry: Entry }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const close = () => setMode(null)
  // Names the entry for screen readers even without a description, e.g. "saída de 07/12".
  const label = `${entry.description || ENTRY_TYPE_LABELS[entry.type].toLowerCase()} de ${entry.date.slice(8, 10)}/${entry.date.slice(5, 7)}`
  const occurrence = isOccurrence(entry)
  const inRecurrence = entry.recurrenceId !== null && entry.occurrenceDate !== null
  const recurrence = inRecurrence ? { recurrenceId: entry.recurrenceId ?? '', occurrenceDate: entry.occurrenceDate ?? '' } : undefined
  const cannotDelete = !occurrence && entry.recurrenceId !== null && entry.status === 'confirmed'
  const defaults = {
    id: entry.id,
    type: entry.type,
    date: entry.date,
    amount: centsToReais(entry.amountCents),
    description: entry.description,
  }

  return (
    <>
      <span className='flex shrink-0 items-center gap-1'>
        {entry.status !== 'confirmed' && (
          <Button variant='ghost' size='icon-lg' aria-label={`Confirmar ${label}`} onClick={() => setMode('check')}>
            <Check />
          </Button>
        )}
        <Button variant='ghost' size='icon-lg' aria-label={`Editar ${label}`} onClick={() => setMode('edit')}>
          <Pencil />
        </Button>
        {!cannotDelete && (
          <Button
            variant='ghost'
            size='icon-lg'
            aria-label={`${recurrence ? 'Excluir (só esta ou recorrência) de' : 'Excluir'} ${label}`}
            onClick={() => setMode('delete')}
          >
            <Trash2 />
          </Button>
        )}
      </span>
      <Dialog open={mode !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          {mode === 'check' && (
            <>
              <DialogHeader>
                <DialogTitle>Confirmar lançamento</DialogTitle>
                <DialogDescription>Informe a data e o valor reais. Eles substituem os previstos.</DialogDescription>
              </DialogHeader>
              <EntryForm
                action={occurrence ? confirmOccurrenceAction : confirmEntryAction}
                fields='check'
                defaults={defaults}
                hidden={occurrence ? { recurrenceId: entry.recurrenceId ?? '', occurrenceDate: entry.occurrenceDate ?? '' } : undefined}
                submitLabel='Confirmar'
                onSaved={close}
              />
            </>
          )}
          {mode === 'edit' && (
            <>
              <DialogHeader>
                <DialogTitle>Editar lançamento</DialogTitle>
              </DialogHeader>
              <EntryForm
                action={recurrence ? editRecurrenceAction : updateEntryAction}
                defaults={defaults}
                hidden={recurrence}
                withScope={recurrence !== undefined}
                submitLabel='Salvar'
                onSaved={close}
              />
            </>
          )}
          {mode === 'delete' && (
            <>
              <DialogHeader>
                <DialogTitle>{recurrence ? 'Excluir da recorrência' : 'Excluir lançamento?'}</DialogTitle>
                <DialogDescription>
                  {recurrence
                    ? 'Excluir só esta tira apenas esta ocorrência. Excluir a recorrência inteira apaga todas as previstas, as passadas também; as já confirmadas continuam como lançamentos. Isso muda o saldo projetado.'
                    : 'Isso não pode ser desfeito e muda o saldo projetado.'}
                </DialogDescription>
              </DialogHeader>
              {recurrence && (
                <DeleteForm action={skipOccurrenceAction} hidden={recurrence} label='Excluir só esta' onSaved={close} />
              )}
              <DeleteForm
                action={recurrence ? deleteRecurrenceAction : deleteEntryAction}
                hidden={recurrence ? { recurrenceId: recurrence.recurrenceId } : { id: entry.id }}
                label={recurrence ? 'Excluir a recorrência inteira' : 'Excluir'}
                onSaved={close}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
