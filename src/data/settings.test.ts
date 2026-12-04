import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createLocalTestDb } from '../test/local-db'
import { getSettings, saveSettings } from './settings'

// Integration test (seam 2): runs against the disposable test database.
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

describe('settings', () => {
  const unset = { attentionThresholdCents: null, plannedDailySpendingCents: null }

  it('has no attention threshold and no planned daily spending until the person sets them', async () => {
    expect(await getSettings(db, userA)).toEqual(unset)
  })

  it('saves and clears both values', async () => {
    await saveSettings(db, userA, { attentionThresholdCents: 50_000, plannedDailySpendingCents: 5_000 })
    expect(await getSettings(db, userA)).toEqual({ attentionThresholdCents: 50_000, plannedDailySpendingCents: 5_000 })

    await saveSettings(db, userA, unset)
    expect(await getSettings(db, userA)).toEqual(unset)
  })

  it('refuses a negative planned daily spending', async () => {
    await expect(saveSettings(db, userA, { attentionThresholdCents: null, plannedDailySpendingCents: -1 })).rejects.toThrow()
  })

  it('keeps each user settings apart', async () => {
    await saveSettings(db, userA, { attentionThresholdCents: 50_000, plannedDailySpendingCents: 5_000 })
    await saveSettings(db, userB, { attentionThresholdCents: 10_000, plannedDailySpendingCents: null })

    expect(await getSettings(db, userA)).toEqual({ attentionThresholdCents: 50_000, plannedDailySpendingCents: 5_000 })
    expect(await getSettings(db, userB)).toEqual({ attentionThresholdCents: 10_000, plannedDailySpendingCents: null })
  })
})
