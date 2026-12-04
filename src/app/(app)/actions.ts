'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/auth/require-user'
import { confirmEntry, createEntry, deleteEntry, updateEntry } from '@/data/entries'
import { ENTRY_TYPES, type EntryType } from '@/entries/entry-types'
import { db } from '@/lib/db'
import { isValidEntryDate, parseReais } from '@/lib/money'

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

export async function createEntryAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const fields = readEntryFields(form)
  if ('error' in fields) return { ...previous, error: fields.error }
  return save(
    previous,
    async () => {
      await createEntry(db, userId, fields)
      return true
    },
    SAVE_ERROR,
  )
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
  return save(previous, () => deleteEntry(db, userId, String(form.get('id') ?? '')), 'Lançamento não encontrado.')
}
