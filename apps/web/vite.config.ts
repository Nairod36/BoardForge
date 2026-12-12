import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind(), ...(mode === 'portable' ? [viteSingleFile()] : [])],
  server: {
    host: '127.0.0.1',
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.tableverse/**'] },
    proxy: {
      '/api': 'http://127.0.0.1:3001',
    },
  },
  build: { outDir: mode === 'portable' ? 'portable' : 'dist', chunkSizeWarningLimit: 2300 },
}))
