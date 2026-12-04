import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createLocalTestDb } from '../test/local-db'
import { deleteEntry, listEntries } from './entries'
import { confirmOccurrence, createRecurrence, deleteRecurrence, listRecurrences } from './recurrences'

// Integration test (seam 2): runs against the disposable test database (docker compose up -d).
const db = createLocalTestDb()
let userA: string
let userB: string

beforeEach(async () => {
  await db.user.deleteMany()
  const users = await db.user.createManyAndReturn({
    data: ['a', 'b'].map((id) => ({ id, name: id, email: `${id}@example.com` })),
  })
  ;[userA, userB] = users.map((u) => u.id)
})

afterAll(async () => {
  await db.user.deleteMany()
  await db.$disconnect()
})

const rent = {
  type: 'expense',
  amountCents: 150_000,
  description: 'Aluguel',
  startDate: '2026-12-05',
  every: { count: 1, unit: 'month' },
  endDate: null,
} as const

describe('recurrences', () => {
  it('stores a rule and lists it back, dates as text', async () => {
    const created = await createRecurrence(db, userA, { ...rent, endDate: '2027-06-05' })

    expect(created).toMatchObject({ ...rent, endDate: '2027-06-05' })
    expect(await listRecurrences(db, userA)).toEqual([created])
  })

  it("user A does not read user B's recurrences", async () => {
    await createRecurrence(db, userB, rent)

    expect(await listRecurrences(db, userA)).toEqual([])
  })

  it("user A does not delete user B's recurrence", async () => {
    const ruleOfB = await createRecurrence(db, userB, rent)

    expect(await deleteRecurrence(db, userA, ruleOfB.id)).toBe(false)
    expect(await listRecurrences(db, userB)).toEqual([ruleOfB])
  })

  it('lets the owner delete a recurrence', async () => {
    const rule = await createRecurrence(db, userA, rent)

    expect(await deleteRecurrence(db, userA, rule.id)).toBe(true)
    expect(await listRecurrences(db, userA)).toEqual([])
  })

  it.each([0, -3])('makes the database refuse an interval of %i', async (count) => {
    await expect(createRecurrence(db, userA, { ...rent, every: { count, unit: 'day' } })).rejects.toThrow()
  })

  it.each([0, -500])('makes the database refuse an amount of %i cents', async (amountCents) => {
    await expect(createRecurrence(db, userA, { ...rent, amountCents })).rejects.toThrow()
  })

  describe('confirming one occurrence', () => {
    it('creates a confirmed entry of its own, from the rule, with the real date and amount', async () => {
      const rule = await createRecurrence(db, userA, rent)

      const confirmed = await confirmOccurrence(db, userA, {
        recurrenceId: rule.id,
        occurrenceDate: '2027-01-05',
        date: '2027-01-03',
        amountCents: 149_000,
      })

      expect(confirmed).toMatchObject({
        type: 'expense',
        description: 'Aluguel',
        status: 'confirmed',
        date: '2027-01-03',
        amountCents: 149_000,
        recurrenceId: rule.id,
        occurrenceDate: '2027-01-05',
      })
      expect(await listEntries(db, userA)).toEqual([confirmed])
    })

    it('refuses to confirm the same occurrence twice', async () => {
      const rule = await createRecurrence(db, userA, rent)
      const input = { recurrenceId: rule.id, occurrenceDate: '2027-01-05', date: '2027-01-05', amountCents: 1 }

      expect(await confirmOccurrence(db, userA, input)).not.toBeNull()
      expect(await confirmOccurrence(db, userA, input)).toBeNull()
      expect(await listEntries(db, userA)).toHaveLength(1)
    })

    it('refuses a date the rule does not produce', async () => {
      const rule = await createRecurrence(db, userA, rent)

      const input = { recurrenceId: rule.id, date: '2027-01-06', amountCents: 1 }
      expect(await confirmOccurrence(db, userA, { ...input, occurrenceDate: '2027-01-06' })).toBeNull()
      expect(await confirmOccurrence(db, userA, { ...input, occurrenceDate: '2026-11-05' })).toBeNull() // before the start
    })

    it("refuses to let user A confirm an occurrence of user B's rule", async () => {
      const ruleOfB = await createRecurrence(db, userB, rent)

      const result = await confirmOccurrence(db, userA, {
        recurrenceId: ruleOfB.id,
        occurrenceDate: '2027-01-05',
        date: '2027-01-05',
        amountCents: 1,
      })

      expect(result).toBeNull()
      expect(await listEntries(db, userA)).toEqual([])
      expect(await listEntries(db, userB)).toEqual([])
    })

    it('keeps confirmed entries as plain entries when the whole rule is deleted', async () => {
      const rule = await createRecurrence(db, userA, rent)
      await confirmOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2026-12-05', date: '2026-12-05', amountCents: 150_000 })

      expect(await deleteRecurrence(db, userA, rule.id)).toBe(true)
      expect(await listEntries(db, userA)).toMatchObject([{ status: 'confirmed', amountCents: 150_000, recurrenceId: null, occurrenceDate: null }])
    })

    it('refuses to delete an entry that stands in for a checked occurrence, since the occurrence would come back', async () => {
      const rule = await createRecurrence(db, userA, rent)
      const confirmed = await confirmOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2026-12-05', date: '2026-12-05', amountCents: 150_000 })

      expect(await deleteEntry(db, userA, confirmed!.id)).toBe(false)
      expect(await listEntries(db, userA)).toEqual([confirmed])
    })
  })
})

