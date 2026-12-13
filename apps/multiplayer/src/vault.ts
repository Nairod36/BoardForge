import type { Salon, Series } from '@tableverse/networking'
import { createHash, randomBytes } from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  statSync,
  unlinkSync,
  readdirSync,
  existsSync,
} from 'node:fs'
import { join } from 'node:path'
import type { GameDefinition, GameState } from '@tableverse/game-schema'

export type Checkpoint = {
  series?: Series
  tables?: Record<number, Checkpoint>
  salon?: Salon
  format: 1
  definition: GameDefinition
  game: GameState
  keys: string[]
  open: boolean
  versionId?: string
}
export const digest = (secret: string) => createHash('sha256').update(secret).digest('hex')
export function lookup(keys: string[], token?: string) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return -1
  return keys.indexOf(digest(token))
}
const lifetime = 7 * 24 * 3600 * 1000
export class Vault {
  readonly active = new Set<string>()
  constructor(private readonly dir?: string) {
    if (dir) {
      mkdirSync(dir, { mode: 0o700, recursive: true })
      for (const file of readdirSync(dir))
        if (
          /^[0-9a-f]{18}\.json$/.test(file) &&
          Date.now() - statSync(join(dir, file)).mtimeMs > lifetime
        )
          unlinkSync(join(dir, file))
    }
  }
  read(id: string, token?: string): Checkpoint {
    if (!this.dir || !/^[0-9a-f]{18}$/.test(id) || this.active.has(id))
      throw Error('Reprise indisponible')
    const file = join(this.dir, id + '.json')
    if (!existsSync(file) || Date.now() - statSync(file).mtimeMs > lifetime)
      throw Error('Sauvegarde absente')
    const data: Checkpoint = JSON.parse(readFileSync(file, 'utf8'))
    if (data.format !== 1 || lookup(data.keys, token) < 0) throw Error('Reprise refusée')
    return data
  }
  write(id: string, data: Checkpoint) {
    if (!this.dir) return
    const path = join(this.dir, id + '.json')
    const tmp = path + '.' + randomBytes(6).toString('hex') + '.tmp'
    try {
      writeFileSync(tmp, JSON.stringify(data), { flag: 'wx', mode: 0o600 })
      renameSync(tmp, path)
    } finally {
      if (existsSync(tmp)) unlinkSync(tmp)
    }
  }
}
