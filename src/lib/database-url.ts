// Connection URLs come from our own variables (local, or set by hand) or from the
// Supabase integration for Vercel, which syncs POSTGRES_URL and POSTGRES_URL_NON_POOLING.
type Env = Record<string, string | undefined>

/** URL the app uses at runtime: the pooled connection in production. */
export function appDatabaseUrl(env: Env = process.env): string | undefined {
  const url = env.DATABASE_URL ?? env.POSTGRES_URL
  return url && withLibpqSsl(url)
}

/**
 * URL for `prisma migrate`. Supabase's transaction pooler does not support migrations, so on
 * Vercel there is no fallback to the pooled URL: a missing value fails clearly.
 */
export function migrationDatabaseUrl(env: Env = process.env): string | undefined {
  if (env.VERCEL) return env.DIRECT_URL ?? env.POSTGRES_URL_NON_POOLING
  return env.DIRECT_URL ?? env.DATABASE_URL
}

// node-postgres treats sslmode=require as verify-full, which rejects Supabase's own CA.
// libpq semantics keep the connection encrypted without the CA check, as psql does.
function withLibpqSsl(url: string): string {
  const parsed = new URL(url)
  if (parsed.searchParams.get('sslmode') !== 'require' || parsed.searchParams.has('uselibpqcompat')) return url
  parsed.searchParams.set('uselibpqcompat', 'true')
  return parsed.toString()
}
