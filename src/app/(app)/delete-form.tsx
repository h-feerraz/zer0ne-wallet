'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import type { EntryFormState } from './actions'

// The confirm step of a delete dialog: sends the hidden ids and closes the dialog on success.
export function DeleteForm({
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
        <p role='alert' className='text-sm text-red-600 dark:text-red-400'>
          {state.error}
        </p>
      )}
      <Button type='submit' variant='destructive' disabled={pending}>
        {label}
      </Button>
    </form>
  )
}
