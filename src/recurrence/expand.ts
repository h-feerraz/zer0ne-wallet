import type { EntryType } from '../entries/entry-types'
import { occurrences, type RecurrenceRule } from './occurrences'

export type RecurrenceRecord = RecurrenceRule & {
  id: string
  type: EntryType
  /** Integer cents, positive. */
  amountCents: number
  description: string
}

// An occurrence calculated from a rule. It has the shape of an entry, so the projection
// treats it like one. Its id is not a database id: see isOccurrence.
export type OccurrenceEntry = {
  id: string
  recurrenceId: string
  occurrenceDate: string
  type: EntryType
  status: 'planned'
  date: string
  amountCents: number
  description: string
}

const PREFIX = 'occ:'
export const occurrenceId = (recurrenceId: string, occurrenceDate: string) => `${PREFIX}${recurrenceId}:${occurrenceDate}`
export const isOccurrence = (entry: { id: string }) => entry.id.startsWith(PREFIX)

// The planned entries of every rule, from each rule's start date up to (not including) `end`.
// An occurrence the person already acted on has an entry of its own, which stands in its place.
export function expandRecurrences(
  rules: readonly RecurrenceRecord[],
  linked: readonly { recurrenceId: string; occurrenceDate: string }[],
  end: string,
): OccurrenceEntry[] {
  const taken = new Set(linked.map((entry) => `${entry.recurrenceId}|${entry.occurrenceDate}`))
  return rules.flatMap((rule) =>
    occurrences(rule, rule.startDate, end)
      .filter((date) => !taken.has(`${rule.id}|${date}`))
      .map((date) => ({
        id: occurrenceId(rule.id, date),
        recurrenceId: rule.id,
        occurrenceDate: date,
        type: rule.type,
        status: 'planned' as const,
        date,
        amountCents: rule.amountCents,
        description: rule.description,
      })),
  )
}
