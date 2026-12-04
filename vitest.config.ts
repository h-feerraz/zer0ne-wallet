import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Integration tests share one test database and delete its rows, so files run one at a time.
    fileParallelism: false,
  },
})
