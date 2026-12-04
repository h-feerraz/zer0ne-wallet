import { describe, expect, it } from 'vitest'
import { authBaseUrl } from './base-url'

describe('authBaseUrl', () => {
  it('prefers BETTER_AUTH_URL', () => {
    expect(authBaseUrl({ BETTER_AUTH_URL: 'http://localhost:3000', VERCEL_PROJECT_PRODUCTION_URL: 'app.vercel.app' })).toBe(
      'http://localhost:3000',
    )
  })

  it('falls back to the Vercel production domain in production', () => {
    expect(authBaseUrl({ VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'app.vercel.app' })).toBe('https://app.vercel.app')
  })

  it('does not use the production domain on previews', () => {
    expect(authBaseUrl({ VERCEL_ENV: 'preview', VERCEL_PROJECT_PRODUCTION_URL: 'app.vercel.app' })).toBeUndefined()
  })

  it('is undefined when nothing is set', () => {
    expect(authBaseUrl({})).toBeUndefined()
  })
})
