import { defineConfig, devices } from '@playwright/test';

/**
 * Two phones against the local Supabase stack (`npx supabase start`): sign-in through a real
 * magic-link email (Mailpit), invites, realtime and offline sync. Run with `npm run e2e:sync`.
 */
const LOCAL_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

export default defineConfig({
  testDir: 'tests/e2e-sync',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4175',
    ...devices['Pixel 7'],
    locale: 'he-IL',
  },
  outputDir: './test-results-sync',
  webServer: {
    command:
      'vite build --outDir dist-sync --emptyOutDir && vite preview --outDir dist-sync --port 4175 --strictPort',
    url: 'http://localhost:4175',
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: LOCAL_ANON_KEY,
    },
  },
});
