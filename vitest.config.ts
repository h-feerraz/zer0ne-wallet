import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: ['./src/test/global-setup.ts'],
    // Load .env first, then point DATABASE_URL at the test database.
    setupFiles: ['dotenv/config', './src/test/setup.ts'],
    // Integration tests share one test database and delete its rows, so files run one at a time.
    // If the suite gets slow, give each file its own database and drop this.
    fileParallelism: false,
  },
})
