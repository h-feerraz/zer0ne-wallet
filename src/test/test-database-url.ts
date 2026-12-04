// The URL of the disposable test database. Tests delete data, so it must be on this machine
// (the check against the development database is in global-setup.ts, before DATABASE_URL is replaced).
export function testDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.TEST_DATABASE_URL
  if (!url) throw new Error('TEST_DATABASE_URL is not set: copy .env.example to .env.')
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error('Integration tests run only against a local test database.')
  }
  return url
}
