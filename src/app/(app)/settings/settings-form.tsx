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
        aria-describedby='attentionThreshold-help'
      />
      {state.error && (
        <p role='alert' className='text-sm text-red-600'>
          {state.error}
        </p>
      )}
      {!state.error && state.saved && <p role='status' className='text-sm text-green-700'>Salvo.</p>}
      <Button type='submit' disabled={pending}>
        Salvar
      </Button>
    </form>
  )
}
