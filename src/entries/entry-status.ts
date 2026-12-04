import type { EntryStatus } from './entry-types'

export type DisplayStatus = EntryStatus | 'overdue'

// Planned until the check. A planned entry whose date has passed is overdue; that is derived
// from the date and today, never stored, so it needs no daily job.
export function entryStatus(entry: { status: EntryStatus; date: string }, today: string): DisplayStatus {
  if (entry.status === 'confirmed') return 'confirmed'
  return entry.date < today ? 'overdue' : 'planned'
}
