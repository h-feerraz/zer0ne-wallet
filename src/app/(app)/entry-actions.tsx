'use client'

import { useActionState, useState } from 'react'
import { Check, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Entry } from '@/data/entries'
import { ENTRY_TYPE_LABELS } from '@/entries/entry-types'
import { centsToReais } from '@/lib/money'
import { confirmEntryAction, deleteEntryAction, updateEntryAction, type EntryFormState } from './actions'
import { EntryForm } from './entry-form'

type Mode = 'check' | 'edit' | 'delete'

function DeleteForm({ id, onSaved }: { id: string; onSaved: () => void }) {
  const [state, action, pending] = useActionState(async (previous: EntryFormState, form: FormData) => {
    const next = await deleteEntryAction(previous, form)
    if (next.saved !== previous.saved) onSaved()
    return next
  }, {})
  return (
    <form action={action} className='flex flex-col gap-3'>
      <input type='hidden' name='id' value={id} />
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
export function EntryActions({ entry }: { entry: Entry }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const close = () => setMode(null)
  // Names the entry for screen readers even without a description, e.g. "saída de 07/12".
  const label = `${entry.description || ENTRY_TYPE_LABELS[entry.type].toLowerCase()} de ${entry.date.slice(8, 10)}/${entry.date.slice(5, 7)}`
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
        <Button variant='ghost' size='icon-lg' aria-label={`Excluir ${label}`} onClick={() => setMode('delete')}>
          <Trash2 />
        </Button>
      </span>
      <Dialog open={mode !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          {mode === 'check' && (
            <>
              <DialogHeader>
                <DialogTitle>Confirmar lançamento</DialogTitle>
                <DialogDescription>Informe a data e o valor reais. Eles substituem os previstos.</DialogDescription>
              </DialogHeader>
              <EntryForm action={confirmEntryAction} fields='check' defaults={defaults} submitLabel='Confirmar' onSaved={close} />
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
                <DialogTitle>Excluir lançamento?</DialogTitle>
                <DialogDescription>Isso não pode ser desfeito e muda o saldo projetado.</DialogDescription>
              </DialogHeader>
              <DeleteForm id={entry.id} onSaved={close} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
