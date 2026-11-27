import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    // Integration files share the dedicated test database. Concurrency is exercised within tests.
    fileParallelism: false,
  },
})
