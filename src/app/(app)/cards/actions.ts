'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/auth/require-user'
import { archiveCard, createCard, updateCard } from '@/data/cards'
import { db } from '@/lib/db'
import { todayInSaoPaulo } from '@/lib/money'
import type { EntryFormState } from '../actions'

export async function saveCard(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const id = String(form.get('id') ?? '')
  const name = String(form.get('name') ?? '').trim()
  const closingDay = Number(form.get('closingDay'))
  const dueDay = Number(form.get('dueDay'))
  const validDay = (day: number) => Number.isInteger(day) && day >= 1 && day <= 31
  if (!name || name.length > 80) return { ...previous, error: 'Informe um nome de até 80 caracteres.' }
  if (!validDay(closingDay) || !validDay(dueDay)) return { ...previous, error: 'Informe dias de fechamento e vencimento de 1 a 31.' }

  try {
    const input = { name, closingDay, dueDay }
    if (id) {
      if (!(await updateCard(db, userId, id, input))) return { ...previous, error: 'Cartão não encontrado.' }
    } else {
      await createCard(db, userId, input)
    }
  } catch (error) {
    console.error('Could not save the card', error)
    return { ...previous, error: 'Não foi possível salvar o cartão.' }
  }
  revalidatePath('/cards')
  revalidatePath('/')
  return { saved: (previous.saved ?? 0) + 1 }
}

export async function removeCard(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  try {
    if (!(await archiveCard(db, userId, String(form.get('id') ?? ''), todayInSaoPaulo()))) {
      return { ...previous, error: 'Cartão não encontrado.' }
    }
  } catch (error) {
    console.error('Could not remove the card', error)
    return { ...previous, error: 'Não foi possível excluir o cartão.' }
  }
  revalidatePath('/cards')
  revalidatePath('/')
  return { saved: (previous.saved ?? 0) + 1 }
}
