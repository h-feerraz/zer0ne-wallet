'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { saveSettingsAction, type SettingsField, type SettingsFormState } from './actions'

function Field({
  name,
  label,
  help,
  defaultValue,
  placeholder,
  error,
}: {
  name: SettingsField
  label: string
  help: string
  defaultValue: string
  placeholder: string
  error?: string
}) {
  return (
    <div className='flex flex-col gap-2'>
      <label htmlFor={name} className='text-sm font-medium'>
        {label}
      </label>
      <p id={`${name}-help`} className='text-sm text-muted-foreground'>
        {help}
      </p>
      <Input
        id={name}
        name={name}
        inputMode='decimal'
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-describedby={error ? `${name}-help ${name}-error` : `${name}-help`}
        aria-invalid={error ? true : undefined}
      />
      {error && (
        <p id={`${name}-error`} role='alert' className='text-sm text-red-600 dark:text-red-400'>
          {error}
        </p>
      )}
    </div>
  )
}

export function SettingsForm({ values }: { values: Record<SettingsField, string> }) {
  const [state, action, pending] = useActionState<SettingsFormState, FormData>(saveSettingsAction, {})
  const errorOf = (field: SettingsField) => (state.field === field ? state.error : undefined)
  return (
    <form action={action} className='flex flex-col gap-5'>
      <Field
        name='plannedDailySpending'
        label='Diário previsto (R$)'
        help='Quanto você estima gastar por dia no dia a dia. Os dias futuros da projeção descontam este valor, e hoje também, até você registrar um gasto do diário.'
        defaultValue={values.plannedDailySpending}
        placeholder='0,00'
        error={errorOf('plannedDailySpending')}
      />
      <Field
        name='attentionThreshold'
        label='Limite de atenção (R$)'
        help='O saldo de um dia fica amarelo de zero até este valor, e verde acima dele. Deixe vazio para usar o padrão: 7 dias de diário previsto.'
        defaultValue={values.attentionThreshold}
        placeholder='Padrão'
        error={errorOf('attentionThreshold')}
      />
      {/* Always in the DOM so screen readers announce the change. */}
      <p role='status' className='text-sm text-green-700 dark:text-green-500'>
        {!state.error && state.saved ? 'Salvo.' : ''}
      </p>
      <Button type='submit' disabled={pending}>
        Salvar
      </Button>
    </form>
  )
}
