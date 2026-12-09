import { defineConfig } from 'vitest/config';

/** Database tests against the local Supabase stack (`npx supabase start`). Skipped when it is down. */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['supabase/tests/**/*.test.ts'],
    testTimeout: 20_000,
  },
});
