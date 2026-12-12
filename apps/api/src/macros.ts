import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Plan } from '@tableverse/game-schema'
const worker = fileURLToPath(new URL('./macro-worker.mjs', import.meta.url))
let running = 0
export async function compile(input: unknown) {
  const source = JSON.stringify(input)
  if (!source || Buffer.byteLength(source) > 64000 || running >= 2) throw Error('Capacité dépassée')
  running++
  try {
    const result = await new Promise<string>((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [
          '--permission',
          '--allow-fs-read=' + worker,
          '--disable-proto=throw',
          '--disallow-code-generation-from-strings',
          '--max-old-space-size=32',
          worker,
        ],
        {
          env: {},
          stdio: ['pipe', 'pipe', 'ignore'],
          timeout: 1500,
          killSignal: 'SIGKILL',
          shell: false,
        },
      )
      const chunks: Buffer[] = []
      let size = 0
      child.on('error', reject)
      child.stdin.on('error', () => child.kill('SIGKILL'))
      child.stdout.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > 96000) child.kill('SIGKILL')
        else chunks.push(chunk)
      })
      child.on('close', (code) =>
        code === 0 && size <= 96000
          ? resolve(Buffer.concat(chunks).toString('utf8'))
          : reject(Error('Macro invalide')),
      )
      child.stdin.end(source)
    })
    return Plan.parse(JSON.parse(result))
  } finally {
    running--
  }
}
