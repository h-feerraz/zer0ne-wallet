// Vercel build: apply pending migrations only for Production, so Preview builds never
// change the production database (the Supabase integration syncs its URLs to every environment).
import { execSync } from 'node:child_process'

const run = (command) => execSync(command, { stdio: 'inherit' })

// The client lives in src/generated (gitignored). With a cached install, postinstall does not
// run, so generate it here every time.
run('prisma generate --config prisma7.config.ts')

if (process.env.VERCEL_ENV === 'production') {
  run('prisma migrate deploy --config prisma7.config.ts')
} else {
  console.log(`Skipping migrations for VERCEL_ENV=${process.env.VERCEL_ENV ?? 'unset'}.`)
}
run('next build')
