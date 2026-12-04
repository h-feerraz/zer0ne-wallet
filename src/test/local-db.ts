import { createDbClient } from '../lib/db'
import { testDatabaseUrl } from './test-database-url'

// Integration tests use only the test database (TEST_DATABASE_URL), never DATABASE_URL.
export function createLocalTestDb() {
  return createDbClient(testDatabaseUrl())
}
