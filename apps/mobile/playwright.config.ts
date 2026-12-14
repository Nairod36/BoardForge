import { defineConfig } from '@playwright/test'
import { fileURLToPath } from 'node:url'
const cwd = fileURLToPath(new URL('../../', import.meta.url))
const format = process.env.CAPTURE_STORE
const viewport =
  format === 'iphone'
    ? { width: 440, height: 956 }
    : format === 'android'
      ? { width: 360, height: 640 }
      : { width: 390, height: 844 }
const run = (command: string, port: number, env?: Record<string, string>) => ({
  command,
  port,
  cwd,
  timeout: 120000,
  env,
})
export default defineConfig({
  testDir: 'tests',
  outputDir: 'build/test-results',
  workers: 1,
  timeout: 220000,
  expect: { timeout: 30000 },
  use: {
    actionTimeout: 35000,
    baseURL: 'http://127.0.0.1:4173',
    viewport,
    deviceScaleFactor: format ? 3 : 1,
    hasTouch: true,
    isMobile: true,
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: {
      executablePath: process.env.CHROMIUM,
      args: [
        '--enable-unsafe-swiftshader',
        '--use-angle=swiftshader',
        '--disable-dev-shm-usage',
        '--disable-gpu-compositing',
        '--disable-accelerated-2d-canvas',
      ],
    },
    screenshot: 'only-on-failure',
  },
  webServer: [
    run('node --import tsx apps/api/src/index.ts', 3001, {
      BETTER_AUTH_URL: 'http://127.0.0.1:4173',
    }),
    run('node --import tsx apps/multiplayer/src/index.ts', 2567),
    run(
      'pnpm --filter @tableverse/web exec vite preview --mode player --config vite.player.ts --outDir ../mobile/build/player --host 127.0.0.1 --port 4173 --strictPort',
      4173,
    ),
  ],
})
