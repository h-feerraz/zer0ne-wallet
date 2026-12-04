import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLocalTestDb } from '../test/local-db'
import { createAuth } from './auth'

// Integration test (seam 2): runs against the disposable test database (docker compose up -d).
const db = createLocalTestDb()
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

  describe('through the real route handler (/api/auth/sign-up/email)', () => {
    const signUp = (email: string) =>
      auth.handler(
        new Request('http://localhost:3000/api/auth/sign-up/email', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
          body: JSON.stringify({ name: 'Eve', email, password: 'a-long-password-1' }),
        }),
      )

    it.each(['eve@example.com', 'EVE@Example.com', 'ana@example.com.evil.com'])(
      'answers 403 and creates no user for %j',
      async (email) => {
        const response = await signUp(email)

        expect(response.status).toBe(403)
        expect((await response.json()).message).toMatch(/não está aberto/i)
        expect(await db.user.count()).toBe(0)
      },
    )

    it('rejects an email padded with spaces and creates no user', async () => {
      const response = await signUp('  eve@example.com  ')

      expect(response.status).toBeGreaterThanOrEqual(400)
      expect(await db.user.count()).toBe(0)
    })

    it('accepts an allowed email in another letter case', async () => {
      const response = await signUp('ANA@Example.com')

      expect(response.status).toBe(200)
      expect((await db.user.findMany()).map((u) => u.email)).toEqual(['ana@example.com'])
    })
  })
})

describe('production secret', () => {
  const options = { db, allowedEmails: [] }

  // An unset secret falls back to the environment, so make that empty too.
  beforeEach(() => vi.stubEnv('BETTER_AUTH_SECRET', ''))
  afterEach(() => vi.unstubAllEnvs())

  it.each([undefined, '', 'replace-with-a-random-secret'])('refuses to start with the secret %j', (secret) => {
    expect(() => createAuth({ ...options, secret, production: true })).toThrow(/BETTER_AUTH_SECRET/)
  })

  it('starts with a real secret in production', () => {
    expect(() => createAuth({ ...options, secret: 'x'.repeat(40), production: true })).not.toThrow()
  })

  it('does not require a secret outside production', () => {
    expect(() => createAuth({ ...options, production: false })).not.toThrow()
  })
})

