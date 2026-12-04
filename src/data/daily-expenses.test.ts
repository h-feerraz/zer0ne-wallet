import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createLocalTestDb } from '../test/local-db'
import { createDailyExpense, deleteDailyExpense, listDailyExpenses } from './daily-expenses'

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

describe('daily expenses', () => {
  it('stores integer cents on the day, with an optional description', async () => {
    const lunch = await createDailyExpense(db, userA, { date: '2026-12-10', amountCents: 3_550, description: 'Almoço' })
    const coffee = await createDailyExpense(db, userA, { date: '2026-12-10', amountCents: 800, description: '' })

    expect(lunch).toMatchObject({ date: '2026-12-10', amountCents: 3_550, description: 'Almoço' })
    expect(await listDailyExpenses(db, userA)).toEqual([lunch, coffee])
  })

  it('refuses an amount of zero or less', async () => {
    await expect(createDailyExpense(db, userA, { date: '2026-12-10', amountCents: 0, description: '' })).rejects.toThrow()
  })

  it('keeps each user expenses apart', async () => {
    const mine = await createDailyExpense(db, userA, { date: '2026-12-10', amountCents: 1_000, description: '' })

    expect(await listDailyExpenses(db, userB)).toEqual([])
    expect(await deleteDailyExpense(db, userB, mine.id)).toBe(false)
    expect(await listDailyExpenses(db, userA)).toEqual([mine])
  })

  it('deletes an expense of the user', async () => {
    const mine = await createDailyExpense(db, userA, { date: '2026-12-10', amountCents: 1_000, description: '' })

    expect(await deleteDailyExpense(db, userA, mine.id)).toBe(true)
    expect(await listDailyExpenses(db, userA)).toEqual([])
  })
})
