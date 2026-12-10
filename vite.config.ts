/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const PAPER = '#fbf7ea';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // A new version waits for the user to leave the screen (see main.tsx).
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'פתק — רשימת קניות משפחתית',
        short_name: 'פתק',
        description: 'רשימת קניות משותפת לכל בני הבית, שנראית כמו פתק אמיתי.',
        lang: 'he',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: PAPER,
        background_color: PAPER,
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        // The sign-in hand-off page must always come fresh from the network, never from an
        // older cached copy of the app that does not know it.
        navigateFallbackDenylist: [/^\/auth\//],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/_shared/**/*.test.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    // Tests never talk to the project in .env: local-only unless a test injects services.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
});
