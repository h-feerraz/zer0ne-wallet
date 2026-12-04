import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { APIError } from 'better-auth/api'
import { nextCookies } from 'better-auth/next-js'
import type { PrismaClient } from '../generated/prisma/client'
import { db as appDb } from '../lib/db'
import { parseAllowedEmails } from './allowed-emails'
import { authBaseUrl } from './base-url'
import { SIGN_UP_CLOSED_CODE, SIGN_UP_CLOSED_MESSAGE } from './error-messages'

export const EXAMPLE_SECRET = 'replace-with-a-random-secret'

type Options = {
  db: PrismaClient
  allowedEmails: string[]
  secret?: string
  /** Defaults to a running production server; `next build` does not count, so previews still build. */
  production?: boolean
}

const isProductionServer = () =>
  process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build'

// ADR-0001: sign-up is restricted to an allowlist. Opening it later means removing the `before` hook.
export function createAuth({
  db,
  allowedEmails,
  secret = process.env.BETTER_AUTH_SECRET,
  production = isProductionServer(),
}: Options) {
  if (production && (!secret || secret === EXAMPLE_SECRET)) {
    throw new Error('BETTER_AUTH_SECRET is missing or still the example text. Set a real secret (openssl rand -base64 32).')
  }
  return betterAuth({
    secret,
    baseURL: authBaseUrl(),
    // Keep attempt counts in the database: serverless instances do not share memory,
    // so the default in-memory limit would not stop password guessing. Active in production only.
    rateLimit: { storage: 'database' },
    database: prismaAdapter(db, { provider: 'postgresql' }),
    // changeEmail is off. If it is ever turned on, repeat the allowlist check in a
    // `databaseHooks.user.update.before` hook, or an email could be changed to one outside the list.
    emailAndPassword: { enabled: true },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const email = user.email.trim().toLowerCase()
            if (!allowedEmails.includes(email)) {
              throw new APIError('FORBIDDEN', { message: SIGN_UP_CLOSED_MESSAGE, code: SIGN_UP_CLOSED_CODE })
            }
            return { data: { ...user, email } }
          },
        },
      },
    },
    plugins: [nextCookies()],
  })
}

export const auth = createAuth({
  db: appDb,
  allowedEmails: parseAllowedEmails(process.env.ALLOWED_EMAILS),
})
