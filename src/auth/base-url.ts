type Env = Record<string, string | undefined>

/**
 * Public URL Better Auth uses to build links and check request origins. BETTER_AUTH_URL wins;
 * on Vercel Production it falls back to the project's production domain, so no manual setting is needed.
 */
export function authBaseUrl(env: Env = process.env): string | undefined {
  if (env.BETTER_AUTH_URL) return env.BETTER_AUTH_URL
  if (env.VERCEL_ENV === 'production' && env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
  return undefined
}
