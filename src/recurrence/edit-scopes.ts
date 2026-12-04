import type { EntryType } from '../entries/entry-types'
import { signedAmount } from '../projection/todays-balance'
import { addDays } from '../projection/calendar'
import type { RecurrenceRecord } from './expand'

// Editing an occurrence of a recurrence has three scopes (ADR 0002). These pure functions
// say what each scope produces; the data layer saves it.

/** What the form can change in the rule: the values every occurrence shares. */
export type RecurrenceChanges = {
  type: EntryType
  /** Integer cents, positive. */
  amountCents: number
  description: string
}

/** Only this occurrence: the entry that takes its place, linked to the occurrence it replaces. */
export function onlyThis(rule: Pick<RecurrenceRecord, 'id'>, occurrenceDate: string, changes: RecurrenceChanges & { date: string }) {
  return {
    recurrenceId: rule.id,
    occurrenceDate,
    status: 'planned' as const,
    ...changes,
  }
}

/**
 * This one and the following: the rule ends the day before this occurrence, and a new rule
 * starts at it with the new values. When this is the first occurrence nothing earlier is left,
 * so there is no rule to end (`ended` is null) and the old rule is simply replaced.
 */
export function splitFrom(rule: RecurrenceRecord, occurrenceDate: string, changes: RecurrenceChanges) {
  const monthly = rule.every.unit === 'month' || rule.every.unit === 'year'
  const next = {
    ...changes,
    startDate: occurrenceDate,
    every: rule.every,
    endDate: rule.endDate,
    // The occurrence may be a day cut short (28 Feb of a rule on the 31st): the new rule keeps aiming
    // for the original day, so the later occurrences, and the entries linked to them, stay the same.
    anchorDay: monthly ? (rule.anchorDay ?? +rule.startDate.slice(8, 10)) : null,
  }
  const ended = occurrenceDate <= rule.startDate ? null : { ...rule, endDate: addDays(occurrenceDate, -1) }
  return { ended, next }
}

/** All occurrences: the rule takes the new values. */
export const editAll = (rule: RecurrenceRecord, changes: RecurrenceChanges): RecurrenceRecord => ({ ...rule, ...changes })

export type EditImpact = {
  /** Confirmed entries the edit would change. */
  count: number
  /** How much the balance moves, in cents (negative: it drops). */
  balanceChangeCents: number
}

type ConfirmedEntry = RecurrenceChanges

/** The warning shown before "all": the confirmed entries it rewrites and what that does to the balance. */
export function allEditImpact(confirmed: readonly ConfirmedEntry[], changes: RecurrenceChanges): EditImpact {
  const sign = (entry: { type: EntryType; amountCents: number }) => signedAmount({ ...entry, date: '' })
  return confirmed.reduce<EditImpact>(
    (impact, entry) => {
      const same = entry.type === changes.type && entry.amountCents === changes.amountCents && entry.description === changes.description
      if (same) return impact
      return { count: impact.count + 1, balanceChangeCents: impact.balanceChangeCents + sign(changes) - sign(entry) }
    },
    { count: 0, balanceChangeCents: 0 },
  )
}
