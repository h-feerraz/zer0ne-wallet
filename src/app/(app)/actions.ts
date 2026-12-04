'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/auth/require-user'
import { editCardOccurrence, skipCardOccurrence } from '@/data/card-recurrence'
import { confirmStatement, createCardPurchase, undoStatementCheck } from '@/data/cards'
import { createDailyExpense, deleteDailyExpense } from '@/data/daily-expenses'
import { confirmEntry, createEntry, deleteEntry, undoEntryCheck, updateEntry } from '@/data/entries'
import { editAll, editFollowing, editOnlyThis, previewEditAll, skipOccurrence } from '@/data/recurrence-scopes'
import { confirmOccurrence, createRecurrence, deleteRecurrence } from '@/data/recurrences'
import { ENTRY_TYPES, type EntryType } from '@/entries/entry-types'
import { db } from '@/lib/db'
import { isValidEntryDate, parseReais, todayInSaoPaulo } from '@/lib/money'
import { readRepeat } from '@/recurrence/repetition-form'
import { MAX_PAST_OCCURRENCES, pastOccurrenceCount, type RecurrenceUnit } from '@/recurrence/occurrences'

// `saved` counts successful saves, so a form can tell a new success from an old one.
// `warning` asks the person to confirm before an edit of all occurrences rewrites confirmed entries.
export type EntryFormState = { error?: string; saved?: number; warning?: { count: number; balanceChangeCents: number } }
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

async function createCardPurchaseFromForm(previous: EntryFormState, form: FormData, userId: string): Promise<EntryFormState> {
  const dateAndAmount = readDateAndAmount(form)
  if ('error' in dateAndAmount) return { ...previous, error: dateAndAmount.error }
  const cardId = String(form.get('cardId') ?? '')
  const count = String(form.get('installments') ?? '')
  const installments = Number(count)
  if (!/^\d+$/.test(count) || installments < 1 || installments > 120) {
    return { ...previous, error: 'Informe o número de parcelas, de 1 a 120.' }
  }
  if (installments > dateAndAmount.amountCents) return { ...previous, error: 'Cada parcela precisa ter pelo menos R$ 0,01.' }
  const repeat = readRepeat(form, dateAndAmount.date)
  if (repeat && 'error' in repeat) return { ...previous, error: repeat.error }
  const tooMany = repeat && tooManyOverdue(dateAndAmount.date, repeat)
  if (tooMany) return { ...previous, error: tooMany }
  const description = String(form.get('description') ?? '').trim()
  return save(previous,
    () => createCardPurchase(db, userId, cardId, { ...dateAndAmount, description, installments }, repeat ?? undefined),
    'Confira o cartão e as datas. Compras não podem ser adicionadas a uma fatura já confirmada.',
  )
}

export async function createEntryAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  if (form.get('type') === 'card') return createCardPurchaseFromForm(previous, form, userId)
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
  const occurrenceDate = String(form.get('occurrenceDate') ?? '')
  if (!isValidEntryDate(occurrenceDate)) return { ...previous, error: 'Informe uma data válida.' }
  return save(
    previous,
    async () =>
      (await confirmOccurrence(db, userId, {
        recurrenceId: String(form.get('recurrenceId') ?? ''),
        occurrenceDate,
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

// The edit of one occurrence of a recurrence, in the scope the person chose (ADR 0002). `recurrenceId`
// and `occurrenceDate` come from the form, but every lookup uses the session user.
// "all" first answers with a warning when it would change confirmed entries; the person confirms by
// sending the same form back with the count and balance impact they saw (`ackCount`, `ackBalance`),
// and an edit that moved the numbers since is warned about again.
export async function editRecurrenceAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const fields = readEntryFields(form)
  if ('error' in fields) return { ...previous, error: fields.error }
  const { date, ...changes } = fields
  const recurrenceId = String(form.get('recurrenceId') ?? '')
  const occurrenceDate = String(form.get('occurrenceDate') ?? '')
  const scope = form.get('scope')
  const missing = 'Lançamento não encontrado.'
  if (!isValidEntryDate(occurrenceDate)) return { saved: previous.saved, error: missing }

  if (scope === 'this') {
    return save({ saved: previous.saved }, async () => (await editOnlyThis(db, userId, { recurrenceId, occurrenceDate, ...changes, date })) !== null, missing)
  }
  if (scope === 'following') {
    return save({ saved: previous.saved }, async () => (await editFollowing(db, userId, { recurrenceId, occurrenceDate, ...changes })) !== null, missing)
  }
  if (scope === 'all') {
    const impact = await previewEditAll(db, userId, { recurrenceId, ...changes })
    if (!impact) return { saved: previous.saved, error: missing }
    const acknowledged = form.get('ackCount') === String(impact.count) && form.get('ackBalance') === String(impact.balanceChangeCents)
    if (impact.count > 0 && !acknowledged) return { saved: previous.saved, warning: impact }
    return save({ saved: previous.saved }, async () => (await editAll(db, userId, { recurrenceId, ...changes })) !== null, missing)
  }
  return { saved: previous.saved, error: 'Escolha o que alterar.' }
}

// Delete only this occurrence of a recurrence.
export async function skipOccurrenceAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const occurrenceDate = String(form.get('occurrenceDate') ?? '')
  if (!isValidEntryDate(occurrenceDate)) return { ...previous, error: 'Informe uma data válida.' }
  return save(
    previous,
    () => skipOccurrence(db, userId, { recurrenceId: String(form.get('recurrenceId') ?? ''), occurrenceDate }),
    'Não foi possível excluir só esta ocorrência.',
  )
}

export async function deleteDailyExpenseAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  return save(previous, () => deleteDailyExpense(db, userId, String(form.get('id') ?? '')), 'Gasto não encontrado.')
}

export async function undoEntryCheckAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  return save(previous, () => undoEntryCheck(db, userId, String(form.get('id') ?? '')), 'Lançamento confirmado não encontrado.')
}

export async function confirmStatementAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const actual = readDateAndAmount(form)
  if ('error' in actual) return { ...previous, error: actual.error }
  if (actual.date > todayInSaoPaulo()) return { ...previous, error: 'A data do pagamento não pode ser futura.' }
  const cardId = String(form.get('cardId') ?? '')
  const dueDate = String(form.get('dueDate') ?? '')
  if (!isValidEntryDate(dueDate)) return { ...previous, error: 'Informe um vencimento válido.' }
  return save(previous, () => confirmStatement(db, userId, cardId, dueDate, actual), 'Fatura prevista não encontrada.')
}

export async function undoStatementCheckAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const cardId = String(form.get('cardId') ?? '')
  const dueDate = String(form.get('dueDate') ?? '')
  if (!isValidEntryDate(dueDate)) return { ...previous, error: 'Informe um vencimento válido.' }
  return save(previous, () => undoStatementCheck(db, userId, cardId, dueDate), 'Fatura confirmada não encontrada.')
}

export async function editCardOccurrenceAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const fields = readDateAndAmount(form)
  if ('error' in fields) return { ...previous, error: fields.error }
  const recurrenceId = String(form.get('recurrenceId') ?? '')
  const occurrenceDate = String(form.get('occurrenceDate') ?? '')
  const scope = form.get('scope')
  if (!isValidEntryDate(occurrenceDate) || (scope !== 'this' && scope !== 'following' && scope !== 'all')) {
    return { ...previous, error: 'Escolha a ocorrência e o que alterar.' }
  }
  const description = String(form.get('description') ?? '').trim()
  const result = await save(previous,
    () => editCardOccurrence(db, userId, scope, { recurrenceId, occurrenceDate, ...fields, description }),
    'Não foi possível alterar. Confira se a compra tem parcela paga ou se o novo valor cobre todas as parcelas.',
  )
  if (result.saved !== previous.saved) revalidatePath('/recurrences')
  return result
}

export async function skipCardOccurrenceAction(previous: EntryFormState, form: FormData): Promise<EntryFormState> {
  const userId = await requireUser()
  const recurrenceId = String(form.get('recurrenceId') ?? '')
  const occurrenceDate = String(form.get('occurrenceDate') ?? '')
  if (!isValidEntryDate(occurrenceDate)) return { ...previous, error: 'Informe uma data válida.' }
  const result = await save(previous, () => skipCardOccurrence(db, userId, { recurrenceId, occurrenceDate }),
    'Não foi possível excluir esta ocorrência. Compras com parcelas pagas são mantidas.')
  if (result.saved !== previous.saved) revalidatePath('/recurrences')
  return result
}
