import { describe, expect, it } from 'vitest'
import { entryStatus } from './entry-status'

// Seam 1: dates are 'YYYY-MM-DD' in America/Sao_Paulo. "Overdue" is never stored:
// it is a planned entry whose date has passed.
const today = '2026-12-10'

describe('entryStatus', () => {
  it.each(['2026-12-10', '2026-12-11', '2027-06-01'])('is planned for a planned entry dated %s (today or later)', (date) => {
    expect(entryStatus({ status: 'planned', date }, today)).toBe('planned')
  })

  it.each(['2026-12-09', '2026-01-01'])('is overdue for a planned entry dated %s (before today)', (date) => {
    expect(entryStatus({ status: 'planned', date }, today)).toBe('overdue')
  })

  it.each(['2026-12-09', '2026-12-10', '2026-12-20'])('is confirmed for a confirmed entry dated %s, whatever the date', (date) => {
    expect(entryStatus({ status: 'confirmed', date }, today)).toBe('confirmed')
  })
})
