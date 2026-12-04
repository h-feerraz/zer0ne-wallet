'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ENTRY_TYPES, ENTRY_TYPE_LABELS, type EntryType } from '@/entries/entry-types'
import type { EntryFormState } from './actions'

export type EntryFormDefaults = {
  id?: string
  type: EntryType
  date: string
  /** The amount as typed in the field, e.g. '1.234,56'. */
  amount: string
  description: string
}

type Props = {
  action: (previous: EntryFormState, form: FormData) => Promise<EntryFormState>
  defaults: EntryFormDefaults
  /** 'all' also asks for type and description; 'check' asks only for the real date and amount. */
  fields?: 'all' | 'check'
  submitLabel: string
  onSaved: () => void
}

// Lives inside a dialog, so closing the dialog discards its state, error included.
export function EntryForm({ action, defaults, fields = 'all', submitLabel, onSaved }: Props) {
  const [state, formAction, pending] = useActionState(
    async (previous: EntryFormState, form: FormData) => {
      const next = await action(previous, form)
      if (next.saved !== previous.saved) onSaved()
      return next
    },
    {},
  )

  return (
    <form action={formAction} className='flex flex-col gap-4'>
      {defaults.id && <input type='hidden' name='id' value={defaults.id} />}
      {fields === 'all' && (
        <fieldset className='flex gap-4 text-sm'>
          <legend className='sr-only'>Tipo</legend>
          {ENTRY_TYPES.map((type) => (
            <label key={type} className='flex items-center gap-1.5'>
              <input type='radio' name='type' value={type} defaultChecked={type === defaults.type} />
              {ENTRY_TYPE_LABELS[type]}
            </label>
          ))}
        </fieldset>
      )}
      <Input name='date' type='date' defaultValue={defaults.date} required aria-label='Data' />
      <Input name='amount' inputMode='decimal' defaultValue={defaults.amount} placeholder='Valor (R$)' required aria-label='Valor' />
      {fields === 'all' && (
        <Input name='description' defaultValue={defaults.description} placeholder='Descrição' aria-label='Descrição' />
      )}
      {state.error && (
        <p role='alert' className='text-sm text-red-600'>
          {state.error}
        </p>
      )}
      <Button type='submit' disabled={pending}>
        {submitLabel}
      </Button>
    </form>
  )
}
