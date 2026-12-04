'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/auth/require-user'
import { saveAttentionThreshold } from '@/data/settings'
import { db } from '@/lib/db'
import { parseReais } from '@/lib/money'

export type SettingsFormState = { error?: string; saved?: number }

// Empty goes back to the default; zero is a valid threshold (only negative days are flagged).
function readThreshold(text: string): number | null | { error: string } {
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
  const text = String(form.get('attentionThreshold') ?? '').trim()
  const cents = readThreshold(text)
  if (typeof cents === 'object' && cents !== null) return { ...previous, error: cents.error }
  try {
    await saveAttentionThreshold(db, userId, cents)
  } catch (error) {
    console.error('Could not save the settings', error)
    return { ...previous, error: 'Não foi possível salvar. Tente de novo.' }
  }
  revalidatePath('/')
  revalidatePath('/settings')
  return { saved: (previous.saved ?? 0) + 1 }
}
