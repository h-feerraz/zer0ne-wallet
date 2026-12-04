import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createLocalTestDb } from '../test/local-db'
import { readGreeting } from './greeting'

// Integration test: runs against the disposable test database (docker compose up -d).
const db = createLocalTestDb()

beforeEach(async () => {
  await db.greeting.deleteMany()
})

afterAll(async () => {
  await db.$disconnect()
})

describe('readGreeting', () => {
  it('returns the message of a saved greeting', async () => {
    await db.greeting.create({ data: { message: 'Olá do banco de dados!' } })

    expect(await readGreeting(db)).toBe('Olá do banco de dados!')
  })

  it('returns null when there is no greeting', async () => {
    expect(await readGreeting(db)).toBeNull()
  })
})
