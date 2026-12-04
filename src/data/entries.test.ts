import 'dotenv/config'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createDbClient } from '../lib/db'
import { createEntry, deleteEntry, listEntries, updateEntry } from './entries'

// Integration test (seam 2): runs against the disposable test database (docker compose up -d).
// It deletes data, so it refuses any database that is not on this machine.
const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set; copy .env.example to .env.')
if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error('Integration tests run only against a local test database.')
}

const db = createDbClient(url)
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
})
