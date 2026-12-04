'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/auth/require-user'
import { createDailyExpense, deleteDailyExpense } from '@/data/daily-expenses'
import { confirmEntry, createEntry, deleteEntry, updateEntry } from '@/data/entries'
import { confirmOccurrence, createRecurrence, deleteRecurrence } from '@/data/recurrences'
import { ENTRY_TYPES, type EntryType } from '@/entries/entry-types'
import { db } from '@/lib/db'
import { isValidEntryDate, parseReais, todayInSaoPaulo } from '@/lib/money'
import { MAX_PAST_OCCURRENCES, pastOccurrenceCount, type RecurrenceUnit } from '@/recurrence/occurrences'

// `saved` counts successful saves, so a form can tell a new success from an old one.
export type EntryFormState = { error?: string; saved?: number }
export type CreateEntryState = EntryFormState

const SAVE_ERROR = 'Não foi possível salvar. Tente de novo.'

// Reads the date and the amount, which every entry form has.
type Failure = { error: string }
type DateAndAmount = { date: string; amountCents: number }
type EntryFields = DateAndAmount & { type: EntryType; description: string }

function readDateAndAmount(form: FormData): Failure | DateAndAmount {
  const date = String(form.get('date') ?? '')
  const amount = parseReais(String(form.get('amount') ?? ''))
  if (!isValidEntryDate(date)) return { error: 'Informe uma data válida.' }
  if ('error' in amount) {
    return { error: amount.error === 'too-high' ? 'Valor muito alto.' : 'Informe um valor maior que zero, como 1.234,56.' }
  }
  return { date, amountCents: amount.cents }
}

function readEntryFields(form: FormData): Failure | EntryFields {
  const type = ENTRY_TYPES.find((t) => t === form.get('type'))
  if (!type) return { error: 'Escolha o tipo do lançamento.' }
  const dateAndAmount = readDateAndAmount(form)
  if ('error' in dateAndAmount) return dateAndAmount
  return { type, ...dateAndAmount, description: String(form.get('description') ?? '').trim() }
}

// Runs a save, turning a database failure into a message instead of an unhandled error.
async function save(previous: EntryFormState, run: () => Promise<boolean>, notFound: string): Promise<EntryFormState> {
  try {
    if (!(await run())) return { ...previous, error: notFound }
  } catch (error) {
    console.error('Could not save the entry', error)
    return { ...previous, error: SAVE_ERROR }
  }
  revalidatePath('/')
  return { saved: (previous.saved ?? 0) + 1 }
}

const UNITS: readonly RecurrenceUnit[] = ['day', 'week', 'month', 'year']

// The "repeat every N ..." part of the form. An empty interval means the entry does not repeat.
function readRepeat(form: FormData, startDate: string): Failure | { every: { count: number; unit: RecurrenceUnit }; endDate: string | null } | null {
  const text = String(form.get('every') ?? '').trim()
  if (text === '') return null
  const count = Number(text)
  const unit = UNITS.find((u) => u === form.get('unit'))
  if (!/^\d+$/.test(text) || count < 1 || count > 999 || !unit) return { error: 'Informe o intervalo da repetição, de 1 a 999.' }
  const endDate = String(form.get('endDate') ?? '')
  if (endDate === '') return { every: { count, unit }, endDate: null }
  if (!isValidEntryDate(endDate)) return { error: 'Informe uma data final válida.' }
  if (endDate < startDate) return { error: 'A data final não pode ser antes da primeira data.' }
  return { every: { count, unit }, endDate }
}

// A rule that starts long ago would put hundreds of overdue entries on today; refuse it.
function tooManyOverdue(startDate: string, repeat: { every: { count: number; unit: RecurrenceUnit }; endDate: string | null }) {
  const overdue = pastOccurrenceCount({ startDate, ...repeat }, todayInSaoPaulo())
  return overdue > MAX_PAST_OCCURRENCES
    ? `Essa repetição começaria com ${overdue} lançamentos atrasados (o máximo é ${MAX_PAST_OCCURRENCES}). Use uma data inicial mais recente.`
    : null
}

// Gasto do diário: registered on the day it happened, so never after today. It does not repeat.
async function createDailyExpenseFromForm(previous: EntryFormState, form: FormData, userId: string): Promise<EntryFormState> {
  const dateAndAmount = readDateAndAmount(form)
  if ('error' in dateAndAmount) return { ...previous, error: dateAndAmount.error }
  if (dateAndAmount.date > todayInSaoPaulo()) return { ...previous, error: 'Um gasto do diário não pode ter data futura.' }
  if (String(form.get('every') ?? '').trim() !== '') return { ...previous, error: 'Um gasto do diário não se repete.' }
  const description = String(form.get('description') ?? '').trim()
  return save(previous, async () => {
    await createDailyExpense(db, userId, { ...dateAndAmount, description })
    return true
  }, SAVE_ERROR)
}

export async function createEntryAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  if (form.get('type') === 'daily') return createDailyExpenseFromForm(previous, form, userId)
  const fields = readEntryFields(form)
  if ('error' in fields) return { ...previous, error: fields.error }
  const repeat = readRepeat(form, fields.date)
  if (repeat && 'error' in repeat) return { ...previous, error: repeat.error }
  const tooMany = repeat && tooManyOverdue(fields.date, repeat)
  if (tooMany) return { ...previous, error: tooMany }
  if (repeat) {
    const { date, ...rest } = fields
    return save(previous, async () => {
      await createRecurrence(db, userId, { ...rest, startDate: date, ...repeat })
      return true
    }, SAVE_ERROR)
  }
  return save(previous, async () => {
    await createEntry(db, userId, fields)
    return true
  }, SAVE_ERROR)
}

export async function updateEntryAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const fields = readEntryFields(form)
  if ('error' in fields) return { ...previous, error: fields.error }
  return save(previous, () => updateEntry(db, userId, String(form.get('id') ?? ''), fields), 'Lançamento não encontrado.')
}

export async function confirmEntryAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const actual = readDateAndAmount(form)
  if ('error' in actual) return { ...previous, error: actual.error }
  return save(
    previous,
    () => confirmEntry(db, userId, String(form.get('id') ?? ''), { date: actual.date, amountCents: actual.amountCents }),
    'Lançamento não encontrado.',
  )
}

export async function deleteEntryAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  return save(previous, () => deleteEntry(db, userId, String(form.get('id') ?? '')), 'Não foi possível excluir. Se faz parte de uma recorrência, exclua a recorrência.')
}

// The check on one occurrence of a recurrence. `recurrenceId` and `occurrenceDate` come from the
// form, but the rule is looked up with the session user, so another user's rule is not found.
export async function confirmOccurrenceAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const actual = readDateAndAmount(form)
  if ('error' in actual) return { ...previous, error: actual.error }
  return save(
    previous,
    async () =>
      (await confirmOccurrence(db, userId, {
        recurrenceId: String(form.get('recurrenceId') ?? ''),
        occurrenceDate: String(form.get('occurrenceDate') ?? ''),
        date: actual.date,
        amountCents: actual.amountCents,
      })) !== null,
    'Lançamento não encontrado.',
  )
}

export async function deleteRecurrenceAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  return save(previous, () => deleteRecurrence(db, userId, String(form.get('recurrenceId') ?? '')), 'Recorrência não encontrada.')
}

export async function deleteDailyExpenseAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  return save(previous, () => deleteDailyExpense(db, userId, String(form.get('id') ?? '')), 'Gasto não encontrado.')
}
