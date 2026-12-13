import { tmpdir } from 'node:os'
import { join } from 'node:path'
// Invoked by Docker exec from the old, still live release.
import { randomUUID } from 'node:crypto'
import { readFile, writeFile, rename } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'

const dir = join(tmpdir(), 'boardforge-update')
async function call(cmd) {
  const id = randomUUID(),
    deadline = Date.now() + 5000
  const temp = join(dir, 'request.tmp')
  await writeFile(temp, JSON.stringify({ cmd, id, deadline }), { mode: 0o600 })
  await rename(temp, join(dir, 'request'))
  while (Date.now() < deadline) {
    await wait(100)
    try {
      const reply = JSON.parse(await readFile(join(dir, 'reply'), 'utf8'))
      if (reply.id === id) return reply.status
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
    }
  }
  throw Error('No response from game server')
}
if (process.argv[2] === 'check') console.log(await call('check'))
else if (process.argv[2] === 'cancel') {
  if ((await call('cancel')) !== 'cancelled') process.exitCode = 1
} else {
  const until = Date.now() + 20 * 60_000
  while (true) {
    const status = await call('poll')
    if (status === 'ready') {
      console.log(status)
      break
    }
    if (status !== 'busy') throw Error('Maintenance status unavailable')
    if (Date.now() >= until) {
      await call('cancel')
      console.log('deferred')
      break
    }
    await wait(2000)
  }
}
