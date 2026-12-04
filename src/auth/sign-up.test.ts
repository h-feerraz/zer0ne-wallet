import 'dotenv/config'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createDbClient } from '../lib/db'
import { createAuth } from './auth'

// Integration test (seam 2): runs against the disposable test database (docker compose up -d).
// It deletes data, so it refuses any database that is not on this machine.
const url = process.env.DATABASE_URL ?? ''
if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error('Integration tests run only against a local test database.')
}

const db = createDbClient(url)
const auth = createAuth({ db, allowedEmails: ['ana@example.com'] })

beforeEach(async () => {
  await db.user.deleteMany()
})

afterAll(async () => {
  await db.$disconnect()
})

describe('sign-up', () => {
  it('refuses an email outside the allowed list and creates no user', async () => {
    await expect(
      auth.api.signUpEmail({
        body: { name: 'Eve', email: 'eve@example.com', password: 'a-long-password-1' },
      }),
    ).rejects.toThrow(/não está aberto/i)

    expect(await db.user.count()).toBe(0)
  })

  it('creates the account of an allowed email, ignoring letter case', async () => {
    const result = await auth.api.signUpEmail({
      body: { name: 'Ana', email: 'Ana@Example.com', password: 'a-long-password-1' },
    })

    expect(result.user.email).toBe('ana@example.com')
    expect(await db.user.count()).toBe(1)
  })

  it('lets an existing user sign in and out', async () => {
    await auth.api.signUpEmail({
      body: { name: 'Ana', email: 'ana@example.com', password: 'a-long-password-1' },
    })

    const signedIn = await auth.api.signInEmail({
      body: { email: 'ana@example.com', password: 'a-long-password-1' },
      returnHeaders: true,
    })
    const cookie = signedIn.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
    const headers = new Headers({ cookie })
    expect((await auth.api.getSession({ headers }))?.user.email).toBe('ana@example.com')

    await auth.api.signOut({ headers })
    expect(await auth.api.getSession({ headers })).toBeNull()
  })
})
