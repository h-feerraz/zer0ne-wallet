'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/auth/require-user'
import { createEntry } from '@/data/entries'
import { ENTRY_TYPES } from '@/entries/entry-types'
import { db } from '@/lib/db'
import { isValidEntryDate, parseReais } from '@/lib/money'

export type CreateEntryState = { error?: string; saved?: number }

export async function createEntryAction(
  previous: CreateEntryState,
  form: FormData,
): Promise<CreateEntryState> {
  const userId = await requireUser()

  const type = ENTRY_TYPES.find((t) => t === form.get('type'))
  const date = String(form.get('date') ?? '')
  const amount = parseReais(String(form.get('amount') ?? ''))
  const description = String(form.get('description') ?? '').trim()

  if (!type) return { ...previous, error: 'Escolha o tipo do lançamento.' }
  if (!isValidEntryDate(date)) return { ...previous, error: 'Informe uma data válida.' }
  if ('error' in amount) {
    return {
      ...previous,
      error: amount.error === 'too-high' ? 'Valor muito alto.' : 'Informe um valor maior que zero, como 1.234,56.',
    }
  }

  try {
    await createEntry(db, userId, { type, date, amountCents: amount.cents, description })
  } catch (error) {
    console.error('Could not save the entry', error)
    return { ...previous, error: 'Não foi possível salvar. Tente de novo.' }
  }
  revalidatePath('/')
  return { saved: (previous.saved ?? 0) + 1 }
}
