import { testDatabaseUrl } from './test-database-url'

// Safety net: inside tests, DATABASE_URL points at the test database too, so code that
// uses the app's own client (src/lib/db.ts) can never touch the development database.
process.env.DATABASE_URL = testDatabaseUrl()
