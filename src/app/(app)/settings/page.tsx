import { Suspense } from 'react'
import { requireUser } from '@/auth/require-user'
import { getSettings } from '@/data/settings'
import { db } from '@/lib/db'
import { centsToReais } from '@/lib/money'
import { SettingsForm } from './settings-form'

async function Settings() {
  const settings = await getSettings(db, await requireUser())
  const asText = (cents: number | null) => (cents === null ? '' : centsToReais(cents))
  return (
    <SettingsForm
      values={{
        plannedDailySpending: asText(settings.plannedDailySpendingCents),
        attentionThreshold: asText(settings.attentionThresholdCents),
      }}
    />
  )
}

export default function SettingsPage() {
  return (
    <main className='mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-8'>
      <h1 className='text-lg font-semibold'>Configurações</h1>
      <Suspense fallback={<p className='text-sm text-zinc-500'>Carregando…</p>}>
        <Settings />
      </Suspense>
    </main>
  )
}
