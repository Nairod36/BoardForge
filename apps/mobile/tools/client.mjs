import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const mobile = fileURLToPath(new URL('../', import.meta.url))
const output = join(mobile, 'build', 'player')
mkdirSync(output, { recursive: true })
const read = (name) => readFileSync(join(mobile, name), 'utf8')
const css = read('build/client/game.css')
const game = read('build/client/game.js')
if (
  !game.includes('boardforgeBack') ||
  /openDraft\(|\/\#\/studio|\/api\/workshop|\/api\/compile|\.react-flow__renderer/.test(game)
)
  throw Error('Unexpected editor dependency in the player build')
const boot = `if (document.querySelector('#root[data-player="1"]:not([data-loaded])')) {
 const style=document.createElement('style')
 style.textContent=${JSON.stringify(css)}
 document.head.append(style);
 ${game}
}`
writeFileSync(join(output, 'player.js'), boot)
writeFileSync(
  join(output, 'index.html'),
  read('../web/public/mobile.html').replace('</body>', '<script src="/player.js"></script></body>'),
)
console.log('Player size', Buffer.byteLength(boot), 'bytes')

writeFileSync(join(output, 'capture.js'), read('build/client/capture.js'))
for (const file of ['cinema.html', 'cinema.js'])
  writeFileSync(join(output, file), read('../web/public/' + file))
