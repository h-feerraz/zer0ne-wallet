import 'dotenv/config'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createDbClient } from '../lib/db'
import { readGreeting } from './greeting'

// Integration test: runs against the disposable test database (docker compose up -d).
// It deletes data, so it refuses any database that is not on this machine.
const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set: copy .env.example to .env.')
if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error('Integration tests run only against a local test database.')
}

const db = createDbClient(url)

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
