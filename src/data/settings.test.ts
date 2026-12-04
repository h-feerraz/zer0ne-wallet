import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createLocalTestDb } from '../test/local-db'
import { getSettings, saveAttentionThreshold } from './settings'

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
  it('has no attention threshold until the person sets one', async () => {
    expect(await getSettings(db, userA)).toEqual({ attentionThresholdCents: null })
  })

  it('saves and clears the attention threshold', async () => {
    await saveAttentionThreshold(db, userA, 50_000)
    expect(await getSettings(db, userA)).toEqual({ attentionThresholdCents: 50_000 })

    await saveAttentionThreshold(db, userA, null)
    expect(await getSettings(db, userA)).toEqual({ attentionThresholdCents: null })
  })

  it('keeps each user settings apart', async () => {
    await saveAttentionThreshold(db, userA, 50_000)
    await saveAttentionThreshold(db, userB, 10_000)

    expect(await getSettings(db, userA)).toEqual({ attentionThresholdCents: 50_000 })
    expect(await getSettings(db, userB)).toEqual({ attentionThresholdCents: 10_000 })
  })
})
