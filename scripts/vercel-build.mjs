// Vercel build: apply pending migrations only for Production, so Preview builds never
// change the production database (the Supabase integration syncs its URLs to every environment).
import { execSync } from 'node:child_process'

const run = (command) => execSync(command, { stdio: 'inherit' })

if (process.env.VERCEL_ENV === 'production') {
  run('prisma migrate deploy --config prisma7.config.ts')
} else {
  console.log(`Skipping migrations for VERCEL_ENV=${process.env.VERCEL_ENV ?? 'unset'}.`)
}
run('next build')
