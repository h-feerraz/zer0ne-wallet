import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Migrations need a direct connection; Supabase's pooled URL does not support them.
    url: process.env['DIRECT_URL'] ?? process.env['DATABASE_URL'],
  },
})
