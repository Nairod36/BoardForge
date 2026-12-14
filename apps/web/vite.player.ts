import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

// One offline bundle for the two native hosts. There is no studio entry point.
export default defineConfig({
  plugins: [react(), tailwind()],
  publicDir: false,
  preview: {
    proxy: {
      '/api': 'http://127.0.0.1:3001',
      '/rooms': {
        target: 'http://127.0.0.1:2567',
        ws: true,
        rewrite: (url: string) => url.replace(/^\/rooms/, ''),
      },
    },
  },
  define: {
    'process.env.NODE_ENV': '"production"',
    'import.meta.env.VITE_ROOM_URL': '"/rooms"',
    'import.meta.env.BOARDFORGE_LEGAL': 'true',
  },
  build: {
    target: ['safari16', 'chrome111'],
    outDir: '../mobile/build/client',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: 'src/player.tsx',
      name: 'BoardForgePlayer',
      formats: ['iife'],
      fileName: () => 'game.js',
      cssFileName: 'game',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
