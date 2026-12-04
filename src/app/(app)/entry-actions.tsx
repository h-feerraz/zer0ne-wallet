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
  updateEntryAction,
  type EntryFormState,
} from './actions'
import { EntryForm } from './entry-form'

type Mode = 'check' | 'edit' | 'delete'

export function DeleteForm({
  action: deleteAction,
  hidden,
  onSaved,
}: {
  action: (previous: EntryFormState, form: FormData) => Promise<EntryFormState>
  hidden: Record<string, string>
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
        Excluir
      </Button>
    </form>
  )
}

// Check, edit and delete for one entry. Each opens a dialog; closing it discards what was typed.
// An occurrence calculated from a recurrence can be checked, or deleted together with the whole
// recurrence; editing one occurrence or a range of them comes with #10. An entry that stands in
// for a checked occurrence can be edited but not deleted yet, since deleting it would bring the
// calculated occurrence back.
export function EntryActions({ entry }: { entry: Entry }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const close = () => setMode(null)
  // Names the entry for screen readers even without a description, e.g. "saída de 07/12".
  const label = `${entry.description || ENTRY_TYPE_LABELS[entry.type].toLowerCase()} de ${entry.date.slice(8, 10)}/${entry.date.slice(5, 7)}`
  const occurrence = isOccurrence(entry)
  const linked = !occurrence && entry.recurrenceId !== null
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
        {!occurrence && (
          <Button variant='ghost' size='icon-lg' aria-label={`Editar ${label}`} onClick={() => setMode('edit')}>
            <Pencil />
          </Button>
        )}
        {!linked && (
          <Button
            variant='ghost'
            size='icon-lg'
            aria-label={`${occurrence ? 'Excluir recorrência de' : 'Excluir'} ${label}`}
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
              <EntryForm action={updateEntryAction} defaults={defaults} submitLabel='Salvar' onSaved={close} />
            </>
          )}
          {mode === 'delete' && (
            <>
              <DialogHeader>
                <DialogTitle>{occurrence ? 'Excluir a recorrência inteira?' : 'Excluir lançamento?'}</DialogTitle>
                <DialogDescription>
                  {occurrence
                    ? 'Todas as ocorrências previstas serão excluídas, as passadas também. As já confirmadas continuam como lançamentos. Excluir só esta ocorrência chega em breve. Isso muda o saldo projetado.'
                    : 'Isso não pode ser desfeito e muda o saldo projetado.'}
                </DialogDescription>
              </DialogHeader>
              <DeleteForm
                action={occurrence ? deleteRecurrenceAction : deleteEntryAction}
                hidden={occurrence ? { recurrenceId: entry.recurrenceId ?? '' } : { id: entry.id }}
                onSaved={close}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
