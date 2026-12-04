'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { auth } from '@/auth/auth'
import { createEntry } from '@/data/entries'
import { db } from '@/lib/db'
import { parseReaisToCents } from '@/lib/money'

export type CreateEntryState = { error?: string; saved?: number }

const TYPES = ['income', 'expense', 'saving'] as const

export async function createEntryAction(
  previous: CreateEntryState,
  form: FormData,
): Promise<CreateEntryState> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return { ...previous, error: 'Sua sessão expirou. Entre de novo.' }

  const type = TYPES.find((t) => t === form.get('type'))
  const date = String(form.get('date') ?? '')
  const amountCents = parseReaisToCents(String(form.get('amount') ?? ''))
  const description = String(form.get('description') ?? '').trim()

  if (!type) return { ...previous, error: 'Escolha o tipo do lançamento.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return { ...previous, error: 'Informe uma data válida.' }
  }
  if (amountCents === null) return { ...previous, error: 'Informe um valor maior que zero, como 1.234,56.' }

  await createEntry(db, session.user.id, { type, date, amountCents, description })
  revalidatePath('/')
  return { saved: (previous.saved ?? 0) + 1 }
}
