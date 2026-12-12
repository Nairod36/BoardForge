import { createApi } from './app'
const app = await createApi()
await app.listen({ port: Number(process.env.PORT || 3001), host: process.env.HOST || '127.0.0.1' })
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, async () => {
    await app.close()
  })
}
