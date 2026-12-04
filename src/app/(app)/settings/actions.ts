'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/auth/require-user'
import { saveSettings } from '@/data/settings'
import { db } from '@/lib/db'
import { parseReais } from '@/lib/money'

export type SettingsField = 'attentionThreshold' | 'plannedDailySpending'
export type SettingsFormState = { error?: string; field?: SettingsField; saved?: number }

// Empty means "not set" (the default); zero is a valid value.
function readOptionalReais(form: FormData, field: SettingsField): number | null | { error: string } {
  const text = String(form.get(field) ?? '').trim()
  if (text === '') return null
  if (/^0+(,0+)?$/.test(text)) return 0
  const parsed = parseReais(text)
  if ('error' in parsed) {
    return { error: parsed.error === 'too-high' ? 'Valor muito alto.' : 'Informe um valor como 1.234,56, ou deixe vazio.' }
  }
  return parsed.cents
}

export async function saveSettingsAction(previous: SettingsFormState, form: FormData): Promise<SettingsFormState> {
  const userId = await requireUser()
  const plannedDailySpendingCents = readOptionalReais(form, 'plannedDailySpending')
  if (typeof plannedDailySpendingCents === 'object' && plannedDailySpendingCents !== null) {
    return { ...previous, error: plannedDailySpendingCents.error, field: 'plannedDailySpending' }
  }
  const attentionThresholdCents = readOptionalReais(form, 'attentionThreshold')
  if (typeof attentionThresholdCents === 'object' && attentionThresholdCents !== null) {
    return { ...previous, error: attentionThresholdCents.error, field: 'attentionThreshold' }
  }
  try {
    await saveSettings(db, userId, { attentionThresholdCents, plannedDailySpendingCents })
  } catch (error) {
    console.error('Could not save the settings', error)
    return { ...previous, error: 'Não foi possível salvar. Tente de novo.' }
  }
  revalidatePath('/')
  revalidatePath('/settings')
  return { saved: (previous.saved ?? 0) + 1 }
}
