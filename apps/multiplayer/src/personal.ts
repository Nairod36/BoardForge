import { Decor } from '@tableverse/game-schema'
import { digest } from './vault'

// Only the first matchmaking connection can spend a pass. Room invitations
// and saved seat keys never grant the ability to edit someone's home.
const valid = (id: string, pass: unknown): pass is string =>
  typeof id === 'string' &&
  /^[a-f0-9]{18}$/.test(id) &&
  typeof pass === 'string' &&
  /^[a-f0-9]{64}$/.test(pass)

export async function homeDecor(id: string, pass: unknown) {
  if (!valid(id, pass)) return
  const { database } = await import('@tableverse/database')
  const record = await database.personalSalon.findFirst({
    where: { id, passHash: digest(pass), expires: { gt: new Date() } },
    select: { decor: true },
  })
  return Decor.safeParse(record?.decor).data
}
export async function spendPass(id: string, pass: unknown) {
  if (!valid(id, pass)) return false
  const { database } = await import('@tableverse/database')
  const result = await database.personalSalon.updateMany({
    where: { id, passHash: digest(pass), expires: { gt: new Date() } },
    data: { passHash: null },
  })
  return result.count === 1
}
export async function storeDecor(id: string, decor: Decor) {
  const { database } = await import('@tableverse/database')
  await database.personalSalon.update({ where: { id }, data: { decor }, select: { id: true } })
}
