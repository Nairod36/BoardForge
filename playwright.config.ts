import { defineConfig } from '@playwright/test'
const localTls = process.env.BOARDFORGE_TLS_TEST === '1'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: localTls ? 'https://127.0.0.1:8443' : 'http://127.0.0.1:4173',
    ignoreHTTPSErrors: localTls,
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
    launchOptions: {
      downloadsPath: process.cwd() + '/test-results/downloads',
      executablePath: process.env.CHROMIUM,
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'],
    },
  },
  webServer: localTls
    ? []
    : [
        ...(process.env.TEST_DATABASE === '1'
          ? [
              {
                command: 'pnpm --filter @tableverse/api start',
                port: 3001,
                env: { BETTER_AUTH_URL: 'http://127.0.0.1:4173' },
              },
            ]
          : []),
        { command: 'pnpm --filter @tableverse/multiplayer start', port: 2567 },
        {
          command: 'pnpm --filter @tableverse/web exec vite preview --host 127.0.0.1 --port 4173',
          url: 'http://127.0.0.1:4173',
          reuseExistingServer: false,
        },
      ],
})
