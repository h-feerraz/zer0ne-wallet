import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Migrations need a session connection; Supabase's transaction pooler does not support them.
    // On Vercel there is no fallback, so a missing DIRECT_URL fails clearly instead of hitting the pooler.
    url: process.env['VERCEL']
      ? process.env['DIRECT_URL']
      : (process.env['DIRECT_URL'] ?? process.env['DATABASE_URL']),
  },
})
