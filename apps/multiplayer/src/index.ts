import { createServer } from './server'
const port = Number(process.env.PORT || 2567)
await createServer(process.env.ROOM_DIRECTORY || '.tableverse', async (id, listed) => {
  if (!process.env.DATABASE_URL || typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return
  const { database } = await import('@tableverse/database')
  return (
    await database.release.findFirst({
      where: { id, hidden: false, visibility: listed ? 'public' : { in: ['public', 'unlisted'] } },
      select: { definition: true },
    })
  )?.definition
}).listen(port, process.env.HOST || '127.0.0.1')
console.log('BoardForge · Colyseus · ' + port)
