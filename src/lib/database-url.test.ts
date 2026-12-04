import { describe, expect, it } from 'vitest'
import { appDatabaseUrl, migrationDatabaseUrl } from './database-url'

const pooled = 'postgres://u:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?sslmode=require&supa=base-pooler.x'
const session = 'postgres://u:p@aws-0-sa-east-1.pooler.supabase.com:5432/postgres?sslmode=require'
const local = 'postgresql://test:test@localhost:5433/zer0ne_wallet'

describe('appDatabaseUrl', () => {
  it('prefers DATABASE_URL', () => {
    expect(appDatabaseUrl({ DATABASE_URL: local, POSTGRES_URL: pooled })).toBe(local)
  })

  it('falls back to the Supabase integration pooled URL', () => {
    expect(appDatabaseUrl({ POSTGRES_URL: pooled })).toContain(':6543/')
  })

  it('keeps sslmode=require as encryption without CA check, as psql does', () => {
    const url = new URL(appDatabaseUrl({ POSTGRES_URL: pooled })!)
    expect(url.searchParams.get('sslmode')).toBe('require')
    expect(url.searchParams.get('uselibpqcompat')).toBe('true')
  })

  it('leaves URLs without sslmode untouched', () => {
    expect(appDatabaseUrl({ DATABASE_URL: local })).toBe(local)
  })

  it('is undefined when nothing is set', () => {
    expect(appDatabaseUrl({})).toBeUndefined()
  })
})

describe('migrationDatabaseUrl', () => {
  it('on Vercel uses DIRECT_URL, then the integration non-pooling URL, never the pooled one', () => {
    expect(migrationDatabaseUrl({ VERCEL: '1', DIRECT_URL: session, POSTGRES_URL_NON_POOLING: pooled })).toBe(session)
    expect(migrationDatabaseUrl({ VERCEL: '1', POSTGRES_URL_NON_POOLING: session })).toBe(session)
    expect(migrationDatabaseUrl({ VERCEL: '1', DATABASE_URL: pooled, POSTGRES_URL: pooled })).toBeUndefined()
  })

  it('locally falls back to DATABASE_URL', () => {
    expect(migrationDatabaseUrl({ DATABASE_URL: local })).toBe(local)
  })
})
