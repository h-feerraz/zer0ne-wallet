import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createLocalTestDb } from '../test/local-db'
import { confirmEntry, createEntry, deleteEntry, listEntries, undoEntryCheck, updateEntry } from './entries'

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

const input = { type: 'income', date: '2026-12-01', amountCents: 100_050, description: 'Salário' } as const

describe('entries', () => {
  it('stores integer cents and starts planned', async () => {
    const entry = await createEntry(db, userA, input)

    expect(entry).toMatchObject({ type: 'income', date: '2026-12-01', amountCents: 100_050, status: 'planned' })
    expect(await listEntries(db, userA)).toEqual([entry])
  })

  it("user A does not read user B's entries", async () => {
    await createEntry(db, userB, input)

    expect(await listEntries(db, userA)).toEqual([])
  })

  it("user A does not alter user B's entries", async () => {
    const entryOfB = await createEntry(db, userB, input)

    expect(await updateEntry(db, userA, entryOfB.id, { amountCents: 1 })).toBe(false)
    expect(await deleteEntry(db, userA, entryOfB.id)).toBe(false)
    expect(await listEntries(db, userB)).toEqual([entryOfB])
  })

  it('lets the owner alter and delete an entry', async () => {
    const entry = await createEntry(db, userA, input)

    expect(await updateEntry(db, userA, entry.id, { amountCents: 2_000 })).toBe(true)
    expect((await listEntries(db, userA))[0].amountCents).toBe(2_000)
    expect(await deleteEntry(db, userA, entry.id)).toBe(true)
    expect(await listEntries(db, userA)).toEqual([])
  })

  it.each([0, -500])('makes the database refuse an amount of %i cents', async (amountCents) => {
    await expect(
      db.entry.create({ data: { userId: userA, type: 'income', date: new Date('2026-12-01'), amountCents } }),
    ).rejects.toThrow()
  })

  describe('confirming', () => {
    it('sets the real date and amount and marks the entry confirmed', async () => {
      const entry = await createEntry(db, userA, input)

      expect(await confirmEntry(db, userA, entry.id, { date: '2026-11-28', amountCents: 99_900 })).toBe(true)
      expect((await listEntries(db, userA))[0]).toMatchObject({
        id: entry.id,
        status: 'confirmed',
        date: '2026-11-28',
        amountCents: 99_900,
        description: 'Salário',
      })
    })

    it("refuses to let user A confirm user B's entry, leaving it unchanged", async () => {
      const entryOfB = await createEntry(db, userB, input)

      expect(await confirmEntry(db, userA, entryOfB.id, { date: '2026-11-28', amountCents: 1 })).toBe(false)
      expect(await listEntries(db, userB)).toEqual([entryOfB])
    })

    it('lets only the owner undo a check while retaining the latest date and amount', async () => {
      const entry = await createEntry(db, userB, input)
      await confirmEntry(db, userB, entry.id, { date: '2026-11-28', amountCents: 99_900 })

      expect(await undoEntryCheck(db, userA, entry.id)).toBe(false)
      expect(await undoEntryCheck(db, userB, entry.id)).toBe(true)
      expect(await listEntries(db, userB)).toEqual([
        { ...entry, status: 'planned', date: '2026-11-28', amountCents: 99_900 },
      ])
    })

    it('does nothing for an entry that does not exist', async () => {
      expect(await confirmEntry(db, userA, 'missing', { date: '2026-11-28', amountCents: 1 })).toBe(false)
    })
  })
})

