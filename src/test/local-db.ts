import 'dotenv/config'
import { createDbClient } from '../lib/db'

// Integration tests delete data, so they refuse any database that is not on this machine.
export function createLocalTestDb() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set: copy .env.example to .env.')
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error('Integration tests run only against a local test database.')
  }
  return createDbClient(url)
}
