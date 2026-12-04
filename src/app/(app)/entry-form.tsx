'use client'

import Link from 'next/link'
import { startTransition, useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { ENTRY_TYPES, ENTRY_TYPE_LABELS, type EntryType } from '@/entries/entry-types'
import { impactMessage } from '@/recurrence/impact-message'
import type { EntryFormState } from './actions'
import { RepetitionFields } from './repetition-fields'

/** 'daily' is a gasto do diário, offered only when registering something new. */
export type FormEntryType = EntryType | 'daily' | 'card'

export type EntryFormDefaults = {
  id?: string
  type: FormEntryType
  date: string
  /** The amount as typed in the field, e.g. '1.234,56'. */
  amount: string
  description: string
}

type Props = {
  action: (previous: EntryFormState, form: FormData) => Promise<EntryFormState>
  defaults: EntryFormDefaults
  /** 'all' also asks for type and description; 'check' asks only for the real date and amount. */
  fields?: 'all' | 'check' | 'purchase'
  /** Extra values sent with the form, such as the occurrence being checked. */
  hidden?: Record<string, string>
  /** Shows "repeat every N ..." with an optional end date (creating only). */
  withRecurrence?: boolean
  /** Asks what to change when editing an occurrence: only this, this and the following, or all. */
  withScope?: boolean
  /** Offers "Gasto do diário" as the first type (creating only). */
  withDaily?: boolean
  cards?: readonly { id: string; name: string }[]
  latestDate?: string
  dateLabel?: string
  amountLabel?: string
  submitLabel: string
  onSaved: () => void
}

const SCOPES = [
  { value: 'this', label: 'Só esta' },
  { value: 'following', label: 'Esta e as seguintes' },
  { value: 'all', label: 'Todas' },
] as const

// Lives inside a dialog, so closing the dialog discards its state, error included.
export function EntryForm({ action, defaults, fields = 'all', hidden, withRecurrence = false, withScope = false, withDaily = false, cards, latestDate, dateLabel = 'Data', amountLabel = 'Valor', submitLabel, onSaved }: Props) {
  const [type, setType] = useState<FormEntryType>(defaults.type)
  const [scope, setScope] = useState('this')
  const types: { value: FormEntryType; label: string }[] = [
    ...(withDaily ? [{ value: 'daily' as const, label: 'Gasto do diário' }] : []),
    ...ENTRY_TYPES.map((value) => ({ value, label: ENTRY_TYPE_LABELS[value] })),
    ...(cards ? [{ value: 'card' as const, label: 'Compra no cartão' }] : []),
  ]
  const [state, formAction, pending] = useActionState(
    async (previous: EntryFormState, form: FormData) => {
      const next = await action(previous, form)
      if (next.saved !== previous.saved) onSaved()
      return next
    },
    {},
  )

  return (
    // Submitting through onSubmit, not the form's action prop, keeps what was typed after an error:
    // React 19 clears a form submitted through its action prop.
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        startTransition(() => formAction(form))
      }}
      className='flex flex-col gap-4'
    >
      {defaults.id && <input type='hidden' name='id' value={defaults.id} />}
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type='hidden' name={name} value={value} />
      ))}
      {withScope && (
        <fieldset className='flex flex-col gap-1.5 text-sm'>
          <legend className='mb-1 text-muted-foreground'>O que alterar</legend>
          {SCOPES.map(({ value, label }) => (
            <label key={value} className='flex items-center gap-1.5'>
              <input type='radio' name='scope' value={value} checked={scope === value} onChange={() => setScope(value)} />
              {label}
            </label>
          ))}
          <p className='text-xs text-muted-foreground'>A data só muda em “Só esta”.</p>
        </fieldset>
      )}
      {fields === 'all' && (
        <fieldset className='flex flex-wrap gap-x-4 gap-y-2 text-sm'>
          <legend className='sr-only'>Tipo</legend>
          {types.map(({ value, label }) => (
            <label key={value} className='flex items-center gap-1.5'>
              <input type='radio' name='type' value={value} checked={type === value} onChange={() => setType(value)} />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      {/* With withDaily the form registers something new and its default date is today: a gasto do diário cannot be after it. */}
      {withScope && scope !== 'this' ? (
        // Other scopes keep each occurrence's date: the field shows it but cannot change it.
        <>
          <input type='hidden' name='date' value={defaults.date} />
          <Input type='date' defaultValue={defaults.date} disabled aria-label='Data' />
        </>
      ) : (
        <Input name='date' type='date' defaultValue={defaults.date} max={type === 'daily' ? defaults.date : latestDate} required aria-label={dateLabel} />
      )}
      {fields === 'check' ? (
        <label className='flex flex-col gap-1 text-sm'>
          {amountLabel}
          <Input name='amount' inputMode='decimal' defaultValue={defaults.amount} required />
        </label>
      ) : (
        <Input name='amount' inputMode='decimal' defaultValue={defaults.amount} placeholder='Valor (R$)' required aria-label={amountLabel} />
      )}
      {type === 'card' && (
        cards?.length ? (
          <div className='grid grid-cols-[minmax(0,1fr)_6rem] gap-3'>
            <label className='flex min-w-0 flex-col gap-1 text-sm'>
              Cartão
              <NativeSelect name='cardId' required className='w-full'>
                {cards.map(({ id, name }) => <NativeSelectOption key={id} value={id}>{name}</NativeSelectOption>)}
              </NativeSelect>
            </label>
            <label className='flex flex-col gap-1 text-sm'>
              Parcelas
              <Input name='installments' type='number' min={1} max={120} defaultValue={1} required />
            </label>
          </div>
        ) : (
          <p className='text-sm'>Para registrar a compra, <Link href='/cards' className='underline'>cadastre um cartão</Link>.</p>
        )
      )}
      {fields !== 'check' && (
        <Input name='description' defaultValue={defaults.description} placeholder='Descrição' aria-label='Descrição' />
      )}
      {withRecurrence && type !== 'daily' && <RepetitionFields />}
      {/* The warning is about "all": choosing another scope hides it, and the server asks again if needed. */}
      {state.warning && scope === 'all' && (
        <div role='alert' className='rounded-md border border-amber-500 bg-amber-50 p-3 text-sm text-amber-900'>
          <p>{impactMessage(state.warning)}</p>
          <p>Para seguir assim, confirme abaixo. Se mudar algo, o aviso volta.</p>
          <input type='hidden' name='ackCount' value={state.warning.count} />
          <input type='hidden' name='ackBalance' value={state.warning.balanceChangeCents} />
        </div>
      )}
      {state.error && (
        <p role='alert' className='text-sm text-red-600 dark:text-red-400'>
          {state.error}
        </p>
      )}
      <Button type='submit' disabled={pending || (type === 'card' && !cards?.length)}>
        {state.warning && scope === 'all' ? 'Confirmar e alterar todos' : submitLabel}
      </Button>
    </form>
  )
}
