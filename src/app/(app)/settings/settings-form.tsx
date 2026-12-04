'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { saveSettingsAction, type SettingsFormState } from './actions'

export function SettingsForm({ attentionThreshold }: { attentionThreshold: string }) {
  const [state, action, pending] = useActionState<SettingsFormState, FormData>(saveSettingsAction, {})
  return (
    <form action={action} className='flex flex-col gap-3'>
      <label htmlFor='attentionThreshold' className='text-sm font-medium'>
        Limite de atenção (R$)
      </label>
      <p id='attentionThreshold-help' className='text-sm text-zinc-500'>
        O saldo de um dia fica amarelo de zero até este valor, e verde acima dele. Deixe vazio para usar o padrão: 7 dias
        de diário previsto (zero enquanto o diário não existir).
      </p>
      <Input
        id='attentionThreshold'
        name='attentionThreshold'
        inputMode='decimal'
        defaultValue={attentionThreshold}
        placeholder='Padrão'
        aria-describedby={state.error ? 'attentionThreshold-help attentionThreshold-error' : 'attentionThreshold-help'}
        aria-invalid={state.error ? true : undefined}
      />
      {state.error && (
        <p id='attentionThreshold-error' role='alert' className='text-sm text-red-600'>
          {state.error}
        </p>
      )}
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
