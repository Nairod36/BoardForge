import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
const { version } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as { version: string }
export default defineConfig(({ mode }) => {
  // Preview the two drafts locally without shipping draft contacts in a public build.
  const pages = ['conditions.html', 'confidentialite.html'].map((fileName) => ({
    fileName,
    source: readFileSync(new URL('../../docs/discord/' + fileName, import.meta.url), 'utf8'),
  }))
  const enabled =
    mode !== 'portable' &&
    (mode === 'legal-preview' ||
      pages.every((page) => !/<mark>|Brouillon à valider/i.test(page.source)))
  return {
    define: {
      'import.meta.env.BOARDFORGE_LEGAL': JSON.stringify(enabled),
      // The VPS assigns a patch number. Local and portable builds use the release baseline.
      'import.meta.env.BOARDFORGE_VERSION': JSON.stringify(process.env.BOARDFORGE_VERSION || version),
    },
    plugins: [
      react(),
      tailwind(),
      ...(mode === 'portable' ? [viteSingleFile()] : []),
      enabled && {
        name: 'boardforge-legal',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const page = pages.find((p) => '/' + p.fileName === req.url?.split('?')[0])
            if (!page) return next()
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(page.source)
          })
        },
        generateBundle() {
          for (const page of pages) this.emitFile({ type: 'asset', ...page })
        },
      },
    ],
    server: {
      host: '127.0.0.1',
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.tableverse/**'] },
      proxy: {
        '/api': 'http://127.0.0.1:3001',
      },
    },
    build: { outDir: mode === 'portable' ? 'portable' : 'dist', chunkSizeWarningLimit: 2300 },
  }
})
