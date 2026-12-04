import { isValidEntryDate } from '../lib/money'
import type { RecurrenceUnit } from './occurrences'

type Failure = { error: string }

const UNITS: readonly RecurrenceUnit[] = ['day', 'week', 'month', 'year']

// The "repeat every N ..." part of the form. An empty interval means the entry does not repeat.
export function readRepeat(form: FormData, startDate: string): Failure | { every: { count: number; unit: RecurrenceUnit }; endDate: string | null } | null {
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

