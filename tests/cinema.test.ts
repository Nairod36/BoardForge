import { it, expect } from 'vitest'
import { Client, type Room } from 'colyseus.js'
import { createServer } from '../apps/multiplayer/src/server'
import { duel } from '../packages/asset-library/src'
import { Walking } from '../apps/multiplayer/src/walking'
import {
  parseScreenLink,
  frameSamples,
  type NowPlaying,
  type RoomView,
} from '../packages/networking/src'
import {
  onSofa,
  sofaPlace,
  televisionGain,
  insideDesk,
  type Positions,
} from '../packages/game-schema/src'

it('keeps the sofa reachable in every layout and fades TV sound to silence', () => {
  for (const layout of [1, 2, 3] as const) {
    const hall = new Walking(layout)
    for (let i = 0; i < 4; i++) {
      hall.enter(i)
      const point = sofaPlace(hall.positions, i)
      expect(hall.move(i, point)).toBe(true)
      for (let step = 0; step < 140; step++) {
        hall.step()
        expect(hall.tables.some((t) => insideDesk(hall.positions[i], t))).toBe(false)
      }
      expect(onSofa(hall.positions[i])).toBe(true)
      expect(televisionGain(hall.positions[i])).toBeGreaterThan(0.95)
    }
    expect(new Set(Object.values(hall.positions).map((p) => p.x)).size).toBe(4)
  }
  expect(televisionGain({ x: 0, z: -5 })).toBeGreaterThan(televisionGain({ x: 0, z: 0 }))
  expect(televisionGain({ x: 0, z: 9 })).toBe(0)
  expect(televisionGain()).toBe(0)
})
it('normalizes YouTube IDs without tracking parameters and accepts direct video sources only', () => {
  const id = 'abcde-FG_12'
  for (const url of [
    'https://youtu.be/' + id + '?si=a',
    'https://m.youtube.com/watch?v=' + id + '&list=test',
    'https://www.youtube.com/shorts/' + id,
    'https://www.youtube-nocookie.com/embed/' + id,
  ])
    expect(parseScreenLink(url)).toEqual({ kind: 'youtube', label: 'YouTube', source: id })
  expect(parseScreenLink('https://media.example.org/a.webm?q=3#1')?.source).toBe(
    'https://media.example.org/a.webm?q=3',
  )
  for (const u of [
    'javascript:alert(1)',
    'https://youtu.be/no',
    'https://youtube.com.example.org/watch?v=' + id,
    'http://example.com/a.mp4',
    'https://127.0.0.1/a.mp4',
    'https://a:b@example.org/a.mp4',
    'https://example.com/a.m3u8',
    'https://tv.local/a.mp4',
  ])
    expect(parseScreenLink(u)).toBeUndefined()
})

it('binds consented audio and a mobile TV player to a single Discord seat and revokes both', async () => {
  const server = createServer()
  await server.listen(26886, '127.0.0.1')
  const peers: Room[] = []
  const client = () => new Client('ws://127.0.0.1:26886')
  const connect = async (key?: string) => {
    const peer = key
      ? await client().create('companion', { key })
      : await client().joinOrCreate('activity', { instance: 'a'.repeat(64) })
    peers.push(peer)
    const s = {
      mode: '',
      ticket: '',
      live: false,
      view: undefined as RoomView | undefined,
      positions: {} as Positions,
      media: null as NowPlaying | null,
      frames: [] as Uint8Array[],
      left: false,
    }
    peer.onMessage('view', (view: RoomView) => {
      s.view = view
    })
    peer.onMessage('ready', (m: string) => {
      s.mode = m
    })
    peer.onMessage('audio', (a: Uint8Array) => s.frames.push(a))
    peer.onMessage('companion', (e: { key?: string; active?: boolean }) => {
      if (e.key) s.ticket = e.key
      s.live = !!e.active
    })
    peer.onMessage('positions', (p: Positions) => (s.positions = p))
    peer.onMessage('media', (m: NowPlaying | null) => {
      s.media = m
    })
    peer.onLeave(() => (s.left = true))
    for (const event of [
      'mediaQueue',
      'locks',
      'tables',
      'presence',
      'rejected',
      'maintenance',
      'hall',
    ])
      peer.onMessage(event, () => {})
    await expect.poll(() => (key ? s.mode : s.view)).toBeTruthy()
    return { peer, s }
  }
  try {
    const a = await connect(),
      b = await connect()
    b.peer.send('voice', 'listen')
    a.peer.send('voice', 'listen')
    a.peer.send('companion', 'mic')
    await expect.poll(() => a.s.ticket).toHaveLength(48)
    const key = a.s.ticket
    const mic = await connect(key)
    expect(mic.s.view).toBeUndefined()
    await expect(client().create('companion', { key })).rejects.toThrow()
    mic.peer.sendBytes('audio', new Uint8Array(frameSamples))
    mic.peer.send('voice', 'speak')
    await expect.poll(() => a.s.live).toBe(true)
    expect(b.s.frames).toHaveLength(0)
    mic.peer.sendBytes('audio', new Uint8Array(frameSamples).fill(7))
    await expect.poll(() => b.s.frames.length).toBe(1)
    expect(b.s.frames[0][0]).toBe(a.s.view!.seat)
    a.peer.send('voice', 'listen')
    await expect.poll(() => mic.s.left).toBe(true)
    b.peer.send('media', { kind: 'link', url: 'https://example.org/ignored.mp4' })
    a.peer.send('media', { kind: 'link', url: 'https://youtu.be/abcde-FG_12' })
    await expect.poll(() => b.s.media?.source).toBe('abcde-FG_12')
    expect(onSofa(a.s.positions[0])).toBe(false)
    a.peer.send('companion', 'tv')
    await expect.poll(() => a.s.ticket).not.toBe(key)
    const screen = await connect(a.s.ticket)
    expect(screen.s.mode).toBe('tv')
    await expect.poll(() => screen.s.media?.kind).toBe('youtube')
    a.peer.send('media', { kind: 'seek', time: 25 })
    a.peer.send('media', { kind: 'pause' })
    await expect.poll(() => screen.s.media?.playing).toBe(false)
    expect(screen.s.media!.time).toBeGreaterThanOrEqual(25)
    const firstId = screen.s.media!.id
    // The host's TV player reports duration. Advancing to the next YouTube
    // suggestion does not require a second browser or grant.
    b.peer.send('media', { kind: 'link', url: 'https://music.youtube.com/watch?v=M7lc1UVf-VE' })
    screen.peer.send('duration', { kind: 'duration', id: firstId, duration: 24 })
    a.peer.send('media', { kind: 'play' })
    await expect.poll(() => screen.s.media?.source).toBe('M7lc1UVf-VE')
    expect(screen.s.media?.id).not.toBe(firstId)
    expect(screen.s.left).toBe(false)
    a.peer.send('walk', sofaPlace(a.s.positions, 0))
    await expect.poll(() => onSofa(a.s.positions[0]), { timeout: 15000 }).toBe(true)
    a.peer.send('walk', { x: 0, z: 7 })
    await expect.poll(() => onSofa(a.s.positions[0]), { timeout: 15000 }).toBe(false)
    a.peer.send('media', { kind: 'pause' })
    await expect.poll(() => screen.s.media?.playing).toBe(false)
    expect(screen.s.left).toBe(false)
    const track = screen.s.media!.id
    a.peer.send('visit', { table: 0 })
    await expect.poll(() => a.s.view?.tables?.[0].host).toBe(0)
    const table = (kind: 'project' | 'return') =>
      a.peer.sendBytes(
        'table',
        new TextEncoder().encode(
          JSON.stringify({
            kind,
            revision: a.s.view!.game.revision,
            ...(kind === 'project' ? { definition: duel() } : {}),
          }),
        ),
      )
    table('project')
    await expect.poll(() => a.s.view?.playingAt).toBe(0)
    a.peer.send('media', { kind: 'play' })
    await expect.poll(() => screen.s.media?.playing).toBe(true)
    table('return')
    await expect.poll(() => a.s.view?.salon?.waiting).toBe(true)
    a.peer.send('media', { kind: 'pause' })
    await expect.poll(() => screen.s.media?.playing).toBe(false)
    expect(screen.s.media?.id).toBe(track)
    expect(screen.s.left).toBe(false)
    a.peer.send('decorate', { name: 'Club', layout: 2, screen: false, theme: 'garden' })
    await expect.poll(() => b.s.media).toBeNull()
    await expect.poll(() => screen.s.left).toBe(true)
    a.peer.send('media', { kind: 'link', url: 'https://example.org/cinema.mp4' })
    a.peer.send('media', { kind: 'track', track: 'cafe' })
    await expect.poll(() => b.s.media?.kind).toBe('music')
  } finally {
    await Promise.allSettled(peers.filter((p) => p.connection.isOpen).map((p) => p.leave()))
    await server.gracefullyShutdown(false)
  }
}, 65000)
