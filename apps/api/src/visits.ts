import type { Prisma } from '@tableverse/database'
import type { SocialAction } from '@tableverse/game-schema'
type Tx = Prisma.TransactionClient
// Never send the presence record itself. The socket and unlisted room code are private.
export function visitFields(now: Date) {
  return {
    privateRoom: true,
    lastSeen: true,
    rooms: { where: { expires: { gt: now } }, orderBy: { expires: 'desc' as const }, take: 1 },
  } as const
}
type Link = Prisma.FriendshipGetPayload<{
  include: {
    requests: true
    sender: { select: ReturnType<typeof visitFields> }
    recipient: { select: ReturnType<typeof visitFields> }
  }
}>
export function access(e: Link, me: string, now: Date) {
  const sent = e.senderId === me
  const [self, peer] = sent ? [e.sender, e.recipient] : [e.recipient, e.sender]
  const room = peer.rooms[0],
    mine = self.rooms[0]
  const mayEnter = sent ? e.recipientClose : e.senderClose
  const request = e.requests.find(
    (r) => r.socket === room?.socket && r.guest === me && r.expires > now,
  )
  const canJoin = !!room && (room.listed || (room.host && (mayEnter || !!request?.accepted)))
  const show = !!room && !peer.privateRoom && (room.listed || room.host)
  return {
    close: sent ? e.senderClose : e.recipientClose,
    online: peer.privateRoom
      ? undefined
      : !!room || (!!peer.lastSeen && now.getTime() - peer.lastSeen.getTime() < 65000),
    room: show
      ? { name: room.name, canJoin, pending: !!request && !request.accepted && !canJoin }
      : undefined,
    asks:
      !!mine?.host &&
      !self.privateRoom &&
      e.requests.some(
        (r) => r.socket === mine.socket && r.guest !== me && !r.accepted && r.expires > now,
      ),
  }
}
export async function visit(tx: Tx, me: string, a: Extract<SocialAction, { kind: 'visit' }>) {
  const now = new Date()
  const pair = [a.target, me].sort().join(':')
  const fields = visitFields(now)
  const edge = await tx.friendship.findUnique({
    where: { pair },
    include: { sender: { select: fields }, recipient: { select: fields }, requests: true },
  })
  if (!edge?.accepted) return false
  const sent = edge.senderId === me
  const [self, peer] = sent ? [edge.sender, edge.recipient] : [edge.recipient, edge.sender]
  const info = access(edge, me, now)
  if (a.action === 'close' || a.action === 'regular') {
    const enabled = a.action === 'close'
    await tx.friendship.update({
      where: { pair },
      data: sent ? { senderClose: enabled } : { recipientClose: enabled },
    })
    await tx.roomRequest.deleteMany({ where: { pair, guest: a.target } })
    return true
  }
  if (a.action === 'enter') {
    if (!info.room?.canJoin) return false
    return { id: peer.rooms[0].roomId }
  }
  if (a.action === 'ask') {
    if (!info.room || info.room.canJoin || info.room.pending || !peer.rooms[0].host) return false
    const data = { socket: peer.rooms[0].socket, expires: new Date(+now + 120000), accepted: false }
    await tx.roomRequest.upsert({
      where: { pair_guest: { pair, guest: me } },
      create: { pair, guest: me, ...data },
      update: data,
    })
    return true
  }
  if (!info.asks) return false
  const where = { pair, guest: a.target, socket: self.rooms[0].socket, accepted: false }
  if (a.action === 'accept')
    await tx.roomRequest.updateMany({
      where,
      data: { accepted: true, expires: new Date(+now + 120000) },
    })
  else await tx.roomRequest.deleteMany({ where })
  return true
}
