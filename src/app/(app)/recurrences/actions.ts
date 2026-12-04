'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/auth/require-user'
import { listManagedRecurrences, restoreOccurrence, updateRepetition } from '@/data/recurrence-management'
import { db } from '@/lib/db'
import { isValidEntryDate, todayInSaoPaulo } from '@/lib/money'
import { readRepeat } from '@/recurrence/repetition-form'
import type { EntryFormState } from '../actions'

async function save(previous: EntryFormState, write: () => Promise<boolean>, rejected: string): Promise<EntryFormState> {
  try {
    if (!(await write())) return { ...previous, error: rejected }
  } catch (error) {
    console.error('Could not change recurrence', error)
    return { ...previous, error: 'Não foi possível salvar a alteração. Tente de novo.' }
  }
  revalidatePath('/')
  revalidatePath('/recurrences')
  return { saved: (previous.saved ?? 0) + 1 }
}

export async function saveRepetition(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const id = String(form.get('recurrenceId') ?? '')
  const rule = (await listManagedRecurrences(db, userId)).find((item) => item.id === id)
  if (!rule) return { ...previous, error: 'Recorrência não encontrada.' }
  const repetition = readRepeat(form, rule.startDate)
  if (!repetition) return { ...previous, error: 'Informe o intervalo da repetição.' }
  if ('error' in repetition) return { ...previous, error: repetition.error }
  return save(previous, () => updateRepetition(db, userId, id, repetition, todayInSaoPaulo()),
    'A alteração não está disponível. A revisão não pode adicionar mais atrasados se já houver mais de 400 ocorrências passadas.')
}

export async function restoreSkipped(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const recurrenceId = String(form.get('recurrenceId') ?? '')
  const occurrenceDate = String(form.get('occurrenceDate') ?? '')
  if (!isValidEntryDate(occurrenceDate)) return { ...previous, error: 'Informe uma data válida.' }
  return save(previous, () => restoreOccurrence(db, userId, { recurrenceId, occurrenceDate }), 'Ocorrência excluída não encontrada.')
}
