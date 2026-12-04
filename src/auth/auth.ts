import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { APIError } from 'better-auth/api'
import { nextCookies } from 'better-auth/next-js'
import type { PrismaClient } from '../generated/prisma/client'
import { db as appDb } from '../lib/db'
import { parseAllowedEmails } from './allowed-emails'

export const SIGN_UP_CLOSED_MESSAGE =
  'O cadastro não está aberto. Só e-mails autorizados podem criar uma conta.'

type Options = { db: PrismaClient; allowedEmails: string[]; secret?: string }

// ADR-0001: sign-up is restricted to an allowlist. Opening it later means removing the `before` hook.
export function createAuth({ db, allowedEmails, secret }: Options) {
  return betterAuth({
    secret,
    database: prismaAdapter(db, { provider: 'postgresql' }),
    emailAndPassword: { enabled: true },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const email = user.email.trim().toLowerCase()
            if (!allowedEmails.includes(email)) {
              throw new APIError('FORBIDDEN', { message: SIGN_UP_CLOSED_MESSAGE })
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
