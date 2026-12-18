import { homeDecor, spendPass, storeDecor } from './personal'
import { Companions, CompanionRoom } from './companion'
import { Maintenance } from './maintenance'
const updating =
  'Mise à jour en cours. Vous pourrez démarrer une nouvelle partie après le redémarrage.'
import { Playback, Screening, type Member } from './media'
import { Walking } from './walking'
import { prepareTable } from './salon'
import { randomBytes } from 'node:crypto'
import { createServer as createHttpServer } from 'node:http'
import { Server, Room, ServerError, type Client } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import {
  Intent,
  Rematch,
  TableVisit,
  Preview,
  type HallView,
  type TableStatus,
  SalonName,
  TableRequest,
  tableBytes,
  tableLimit,
  Chat,
  chatLimit,
  spectatorLimit,
  type ChatChannel,
  Hold,
  animals,
  Profile,
  Voice,
  frameSamples,
  type Presence,
  LobbyVote,
  difference,
  type RoomView,
  type RoomListing,
  type Line,
} from '@tableverse/networking'
import {
  Decor,
  diceTrays,
  teamWin,
  type Team,
  chair,
  insideDesk,
  gameChair,
  seatAngles,
  fitTable,
  type ProjectSurface,
  Emote,
  emoteDuration,
  type GameState,
  type GameAction,
} from '@tableverse/game-schema'
import { act, astra, project, visible, master, onBoard } from '@tableverse/engine'
import { Vault, lookup, digest, type Checkpoint } from './vault'
import { TurnMemory } from './turn'
import { accounts, claimAccount, recordPlay, PresenceLease } from './accounts'
import {
  botBudget,
  botKey,
  botLevelOf,
  botLevels,
  botDelay,
  botProfile,
  botSession,
  think,
  type BotLevel,
} from './bots'

function seriesWin(game: GameState, index: number) {
  if (game.astra) return Number(astra.victors(game).includes(index))
  if (game.match?.teams) return Number(teamWin(game.match) && game.match.victors.includes(index))
  const outcome = game.match?.mission?.outcome
  return Number(
    outcome ? outcome === 'won' : index === game.winner && (game.match?.victors.length ?? 0) < 2,
  )
}
type Options = {
  inviteTable?: number
  personal?: string
  pass?: string
  salon?: string
  decor?: unknown
  instance?: string
  definition?: unknown
  useProjectTeams?: boolean
  open?: boolean
  spectate?: boolean
  token?: string
  resume?: string
  /** Single-use ticket from /api/play-ticket. Links this connection to an account for rewards. */
  account?: string
  patches?: boolean
  profile?: unknown
  seats?: number
  versionId?: string
}
type Services = {
  gate: Maintenance
  companions: Companions
  media: Screening
  vault: Vault
  rooms: Map<string, RoomListing>
  loadVersion?: (id: string, listed: boolean, seats?: number) => Promise<unknown>
}
// One WebSocket per person. A session is either the hall or one private game at a desk.
// Only the current session receives game messages or sends filtered state to the socket.
class TableRoom extends Room {
  private root!: Session
  private instance?: string
  async onCreate(options: Options & { services: Services }) {
    if (this.roomName === 'activity') {
      if (typeof options.instance !== 'string' || !/^[0-9a-f]{64}$/.test(options.instance))
        throw new ServerError(400, 'Instance invalide')
      this.instance = options.instance
      options = {
        services: options.services,
        salon: 'Club Discord',
        decor: { layout: 2, theme: 'neon', screen: true },
      }
    }
    if (
      options.services.gate.state &&
      (options.resume || !options.salon || options.definition || options.versionId)
    )
      throw new ServerError(503, updating)
    this.root = new Session(this, options.services)
    await this.root.create(options)
    this.root.register()
    this.onMessage('*', (c, type, body) => this.root.receive(c, String(type), body))
    this.clock.setInterval(() => this.root.tick(), 50)
  }
  async onJoin(c: Client, opts: Options) {
    if (this.instance && opts.instance !== this.instance)
      throw new ServerError(403, 'Instance différente')
    await this.root.onJoin(c, opts)
    await claimAccount(c.sessionId, opts.account)
    this.root.registerPresence(c)
  }
  onLeave(c: Client) {
    this.root?.onLeave(c)
    accounts.delete(c.sessionId)
  }
  onDispose() {
    this.root?.onDispose()
  }
}

class Session {
  // Consent belongs to a live seat, never to a saved checkpoint.
  private ready = new Set<number>()
  private finalists: Record<number, Profile> = {}
  private floor = {
    active: (): number =>
      this.data.salon?.waiting
        ? Array.from(this.children.values()).reduce((n, child) => n + child.floor.active(), 0)
        : Number(
            this.data.game.winner === null &&
              this.online.some((seat) => !this.isBot(seat)) &&
              this.data.keys.length === this.data.game.players.length,
          ),
    notify: (state: import('@tableverse/networking').UpdateNotice) => {
      for (const c of this.owner.clients) c.send('maintenance', state)
    },
  }
  register() {
    this.services.gate.floors.add(this.floor)
  }
  private get roomId() {
    return this.owner.roomId
  }
  private children = new Map<number, Session>()
  private station = new Map<number, number>()
  private prior = new Map<number, Pick<Checkpoint, 'definition' | 'versionId'>>()
  private handlers = new Map<string, (c: Client, body: unknown) => void>()
  private get clients() {
    return this.owner.clients.filter((c) => this.seats.has(c.sessionId) && this.current(c) === this)
  }
  private current(c: Client): Session {
    for (const game of this.children.values()) if (game.seats.has(c.sessionId)) return game
    return this
  }
  private onMessage(name: string, handler: (c: Client, body: unknown) => void) {
    this.handlers.set(name, handler)
  }
  private broadcast(name: string, body: unknown) {
    for (const c of this.clients) c.send(name, body)
  }
  receive(c: Client, type: string, body: unknown) {
    // Playback belongs to the room, including members seated at a child table.
    const active =
      type === 'media' || (type === 'companion' && body === 'tv') ? this : this.current(c)
    active.handlers.get(type)?.(c, body)
  }
  private leases = new Map<string, PresenceLease>()
  registerPresence(c: Client) {
    const id = accounts.get(c.sessionId)
    if (!this.seats.has(c.sessionId) || this.disposed) {
      accounts.delete(c.sessionId)
      return
    }
    if (!id || !this.data.salon || this.owner.roomName === 'activity') return
    this.leases.set(c.sessionId, new PresenceLease(c.sessionId, id))
    this.refreshPresence()
  }
  private refreshPresence() {
    const { salon, open } = this.data
    if (!salon) return
    for (const [id, lease] of this.leases) {
      const host = salon.personal ? this.homeowner === id : this.host === this.seats.get(id)
      lease.update(this.roomId, salon.name, open && salon.waiting, host && salon.waiting)
    }
  }
  private playback?: Playback
  private frame = 0
  tick() {
    if (this.owner.roomName === 'activity')
      for (const c of this.owner.clients) this.services.companions.tick(c)
    if (this.data?.salon?.waiting && this.walking.step()) {
      for (const c of this.owner.clients) c.send('positions', this.walking.positions)
    }
    this.botStep()
    for (const table of this.children.values()) table.botStep()
    if (++this.frame % 10 === 0) this.playback?.tick()
    if (this.frame % 100 === 0 && this.playback?.current?.playing) this.refreshMedia(false)
    if (this.frame % 200 === 0) this.refreshPresence()
    if (this.frame % 20 === 0) {
      this.releaseExpired()
      for (const table of this.children.values()) table.releaseExpired()
    }
  }
  constructor(
    private owner: TableRoom,
    private services: Services,
    private parent?: Session,
    private desk?: number,
  ) {}
  private save(next: Checkpoint) {
    if (this.parent && this.desk !== undefined) {
      const root = {
        ...this.parent.data,
        tables: { ...this.parent.data.tables, [this.desk]: next },
      }
      this.parent.save(root)
      this.parent.data = root
    } else if (this.owner.roomName !== 'activity' && !next.salon?.personal)
      this.services.vault.write(this.roomId, next)
  }
  private get multiple() {
    return !this.parent && this.walking.tables.length > 1
  }
  private reserved(seat: number) {
    const key = this.data.keys[seat]
    return key && Array.from(this.children.values()).some((t) => t.data.keys.includes(key))
  }
  private group(index: number) {
    return Array.from(this.station)
      .filter(([seat, t]) => t === index && seat >= 0)
      .map(([seat]) => seat)
  }
  private seating?: { definition: Checkpoint['definition']; angles: number[] }
  private get facing() {
    const { definition, game } = this.data
    if (this.seating?.definition === definition) return this.seating.angles
    const opening = { ...game, entities: definition.entities }
    const angles = seatAngles(
      game.players.length,
      game.match,
      game.match ? [] : definition.entities.filter((e) => visible(opening, e, -1)),
    )
    this.seating = { definition, angles }
    return angles
  }
  // Cache only an observer projection for the current revision, never a player's view.
  private observation?: { game: GameState; state: GameState; trays: ReturnType<typeof diceTrays> }
  private observe() {
    const { game } = this.data
    if (this.observation?.game === game) return this.observation
    const state = project(game, -1)
    return (this.observation = { game, state, trays: diceTrays(state) })
  }
  private publicBoard?: ProjectSurface
  private displayBoard(): ProjectSurface {
    const { game, definition } = this.data
    if (this.publicBoard?.revision === game.revision) return this.publicBoard
    const { state } = this.observe()
    const event = state.events[0]
    return (this.publicBoard = {
      board: definition.board,
      path: definition.settings.path,
      revision: state.revision,
      facing: this.facing,
      duel: game.duel,
      objectives: state.astra?.books.field.zones.flatMap((zone) => {
        if (!zone.objective || !zone.cells.length) return []
        const held = astra.control(state, zone)
        return [
          {
            point: astra.center(definition.board, zone.cells[0]),
            points: zone.objective.points,
            color: held.state === 'held' ? state.players[held.seat].color : '#ffce72',
          },
        ]
      }),
      deckSizes: Object.fromEntries(
        state.entities.flatMap((e) =>
          e.components.Deck ? [[e.id, e.components.Deck.cards.length]] : [],
        ),
      ),
      event: event && {
        revision: event.revision,
        dieId: event.dieId,
        pulse: event.pulse,
        routes: event.routes,
      },
      entities: state.entities.map(({ id, components: c }) => ({
        id,
        locked: true,
        hidden: false,
        name: '',
        group: '',
        components: {
          Transform: c.Transform,
          Mesh: c.Mesh,
          Ownership: c.Ownership,
          Card: c.Card,
          Dice: c.Dice,
          Unit: c.Unit,
          Draggable: false,
        },
      })),
    })
  }
  private arrangement(): TableStatus[] {
    return this.walking.tables.map((_, index) => {
      const game = this.children.get(index)
      const global = (slot: number) => {
        if (!game) return undefined
        for (const [id, local] of game.seats) if (local === slot) return game.hallSeat(id, local)
      }
      const players = this.group(index)
      const watchers = Array.from(this.station)
        .filter(([s, t]) => t === index && (s < 0 || !players.includes(s)))
        .map(([s]) => s)
      const last = this.prior.get(index)?.definition
      if (!game)
        return {
          players,
          watchers,
          host: players[0] ?? null,
          capacity: tableLimit,
          ...(last
            ? {
                last: {
                  name: last.metadata.name,
                  players: last.players.length,
                  ...(last.settings.teams ? { teams: true } : {}),
                },
              }
            : {}),
        }
      const playing = game.online.map(global).filter((n): n is number => n !== undefined)
      const { state, trays } = game.observe()
      const event = game.data.game.events[0]
      const actor = event && !event.audience ? global(event.player) : undefined
      return {
        players: playing,
        trays,
        ...(state.match
          ? {
              surface: {
                match: state.match,
                revision: state.revision,
                active: state.active,
                colors: state.players.map((p) => p.color),
              },
            }
          : { project: game.displayBoard() }),
        slots: game.slots(),
        watchers: [...watchers, ...players.filter((s) => !playing.includes(s))],
        host: game.host === null ? null : (global(game.host) ?? null),
        ...(actor !== undefined ? { action: { seat: actor, revision: event.revision } } : {}),
        capacity: state.players.length,
        game: game.data.definition.metadata.name,
        turn: global(state.active),
        round: state.turn,
        winner: state.winner === null ? null : global(state.winner),
      }
    })
  }
  // Computer seats are visible to the hall, but never consume a member slot
  // or receive a human's seat token. Different tables may have the same local seat.
  private hallSeat(id: string, seat: number) {
    return this.desk !== undefined && this.isBot(seat)
      ? tableLimit * (1 + this.desk) + seat
      : this.parent?.seats.get(id)
  }
  private slots() {
    const slots: Record<number, number> = {}
    for (const [id, seat] of this.seats) {
      const global = this.hallSeat(id, seat)
      if (global !== undefined) slots[seat] = global
    }
    return slots
  }
  private hall(tables?: TableStatus[]): HallView | undefined {
    if (!this.parent) return
    return {
      host: this.parent.host,
      presence: this.parent.profiles,
      decor: this.parent.data.salon?.decor,
      slots: this.slots(),
      tables: tables ?? this.parent.arrangement(),
    }
  }
  private syncHall() {
    if (!this.children.size) return
    const tables = this.arrangement()
    for (const table of this.children.values()) {
      const hall = table.hall(tables)
      if (hall) table.broadcast('hall', hall)
    }
  }
  private announce() {
    if (!this.multiple) return
    const tables = this.arrangement()
    for (const c of this.owner.clients) c.send('tables', tables)
  }
  private gestures = new Map<string, { time: number; n: number }>()
  private preview(c: Client, raw: unknown) {
    const s = this.data.game,
      seat = this.seats.get(c.sessionId)
    if (
      !s.match ||
      seat !== s.active ||
      !this.full ||
      s.winner !== null ||
      !this.rate(c, this.gestures, 24)
    )
      return
    const result = Preview.safeParse(raw)
    if (!result.success || s.revision !== result.data.revision) return
    let lift = result.data.lift
    if (lift) {
      const { kind, source } = lift
      if ((kind === 'unit' || kind === 'tile') !== (source !== undefined)) return
      // A hand can be sorted by value (e.g. Masks). Hide the starting slot
      // even from someone recording the stream of cursor coordinates.
      if (
        kind === 'card' &&
        (Math.abs(lift.z) > 0.58 ||
          s.match.id === 'masks' ||
          s.match.id === 'fireflies' ||
          s.match.id === 'poker')
      ) {
        lift = { kind: 'card', x: 0, z: (seat % 2 ? -1 : 1) * Math.min(0.92, Math.abs(lift.z)) }
      }
      const legal = project(s, seat).match!.choices
      if (
        !legal.some((o) =>
          kind === 'unit'
            ? o.from === source
            : kind === 'tile'
              ? o.slot === source
              : kind === 'jewel'
                ? o.kind === 'drop'
                : kind === 'deck'
                  ? o.label === 'Piocher' ||
                    o.label === 'Retourner' ||
                    o.label.startsWith('Encaisser +')
                  : o.card !== undefined,
        )
      )
        return
    }
    for (const peer of this.owner.clients)
      if (peer !== c)
        peer.send('preview', { table: this.desk ?? 0, revision: s.revision, seat, lift })
  }
  private shareGrip(seat: number, grip?: import('@tableverse/game-schema').MotionOnTable['grip']) {
    if (this.desk === undefined) return
    for (const peer of this.owner.clients)
      if (!this.seats.has(peer.sessionId))
        peer.send('preview', {
          table: this.desk,
          seat,
          revision: this.data.game.revision,
          lift: null,
          grip,
        })
  }
  private child(i: number, saved: Checkpoint) {
    const table = new Session(this.owner, this.services, this, i)
    table.data = saved
    table.install()
    table.restoreBots()
    this.children.set(i, table)
    return table
  }
  private attach(c: Client, table: Session, local: number) {
    const id = c.sessionId,
      seat = this.seats.get(id)!
    const profile = this.profiles[seat]
    // Only the microphone depends on the current table's voice audience.
    this.services.companions.close(c, 'mic')
    delete profile.vote
    profile.voice = 'off'
    table.seats.set(id, local)
    table.profiles[local] = profile
    if (this.patches.has(id)) table.patches.add(id)
    this.station.set(seat, table.desk!)
    const { game, definition } = table.data
    this.walking.move(
      seat,
      gameChair(
        this.walking.tables[table.desk!],
        local,
        table.facing,
        fitTable(game.match, game.match ? undefined : definition.board),
      ),
    )
  }
  private visit(c: Client, raw: unknown) {
    const seat = this.seats.get(c.sessionId)
    if (!this.multiple || seat === undefined || !this.rate(c)) return
    const parsed = TableVisit.safeParse(raw)
    if (!parsed.success) return
    const { table: index, watch } = parsed.data
    const desk = this.walking.tables[index]
    if (!desk) return
    const game = this.children.get(index)
    if (!game) {
      if (seat < 0) return c.send('rejected', 'Prenez place pour jouer.')
      this.station.set(seat, index)
      delete this.profiles[seat].vote
      this.walking.move(seat, chair(desk, this.group(index).indexOf(seat)))
      this.sync(true)
      return
    }
    if (this.services.gate.state?.stage === 'switching') return c.send('rejected', updating)
    let local = -1
    if (watch || seat < 0) {
      while (game.profiles[local]) local--
      if (local < -spectatorLimit) return c.send('rejected', 'Tribune complète')
    } else {
      const key = this.data.keys[seat]
      local = game.data.keys.indexOf(key)
      if (local < 0) {
        if (this.services.gate.state) return c.send('rejected', updating)
        local = game.data.keys.length
        if (local >= game.data.game.players.length)
          return c.send('rejected', 'Table complète ou sièges réservés. Vous pouvez observer.')
        const next = { ...game.data, keys: [...game.data.keys, key] }
        try {
          game.save(next)
        } catch {
          return c.send('rejected', 'Sauvegarde impossible')
        }
        game.data = next
      }
    }
    this.attach(c, game, local)
    game.sync(true)
    this.sync(true)
  }
  private stand(c: Client) {
    const seat = this.seats.get(c.sessionId)
    if (seat === undefined || !this.multiple) return
    const game = this.current(c)
    if (game !== this) {
      game.drop(c)
      this.profiles[seat].voice = 'off'
      game.sync(true)
    }
    this.station.delete(seat)
    delete this.profiles[seat].vote
    this.sync(true)
    this.refreshMedia()
  }
  private finish(index: number, c: Client) {
    const t = this.children.get(index)
    if (!t) return
    const data = {
      ...this.data,
      tables: { ...this.data.tables },
      game: { ...this.data.game, revision: this.data.game.revision + 1 },
    }
    delete data.tables[index]
    try {
      this.save(data)
    } catch {
      return c.send('rejected', 'Sauvegarde impossible')
    }
    this.data = data
    this.prior.set(index, { definition: t.data.definition, versionId: t.data.versionId })
    t.disposed = true
    for (const [id, slot] of t.seats) {
      const seat = t.hallSeat(id, slot)
      if (seat === undefined) continue
      if (t.isBot(slot)) {
        delete this.profiles[seat]
        this.walking.leave(seat)
        continue
      }
      this.profiles[seat].voice = 'off'
      if (slot < 0) this.station.delete(seat)
    }
    this.children.delete(index)
    this.sync(true)
    this.refreshMedia()
  }
  private formation(req: TableRequest, players: number[], previous?: Team[]) {
    if (req.kind === 'return') return
    const formation = req.kind === 'again' ? undefined : req.formation
    if (
      formation &&
      (formation.members.length !== players.length ||
        players.some((seat, i) => this.profiles[seat]?.peer !== formation.members[i]))
    )
      throw Error('Les joueurs ont changé. Reformez les équipes.')
    const teams = req.kind === 'again' ? previous : formation?.teams
    // Only current humans have a peer id. Open seats are assigned their team
    // before the deal, so a new participant never changes existing alliances.
    if (
      teams &&
      (teams.length < players.length || (req.kind === 'again' && teams.length !== players.length))
    )
      throw Error('Reformez les équipes pour ce nombre de joueurs.')
    return teams
  }
  private async startGame(c: Client, req: TableRequest) {
    const seat = this.seats.get(c.sessionId)!
    const index = this.station.get(seat)
    if (
      index === undefined ||
      this.group(index)[0] !== seat ||
      this.children.has(index) ||
      req.kind === 'return' ||
      req.revision !== this.data.game.revision
    )
      return c.send('rejected', 'Rejoignez une table libre en premier pour choisir son jeu.')
    const last = this.prior.get(index)
    const versionId =
      req.kind === 'release' ? req.versionId : req.kind === 'again' ? last?.versionId : undefined
    const raw = versionId
      ? await this.services.loadVersion?.(
          versionId,
          this.data.open,
          Math.max(
            2,
            this.group(index).length,
            req.kind === 'release' ? (req.seats ?? 0) : (last?.definition.players.length ?? 0),
          ),
        )
      : req.kind === 'project'
        ? req.definition
        : req.kind === 'again'
          ? last?.definition
          : undefined
    if (
      this.seats.get(c.sessionId) !== seat ||
      this.group(index)[0] !== seat ||
      this.children.has(index) ||
      !this.multiple ||
      this.data.game.revision !== req.revision
    )
      return
    if (this.services.gate.state) return c.send('rejected', updating)
    const players = this.group(index)
    const setup = prepareTable(
      raw,
      false,
      req.revision + 1,
      this.formation(req, players, last?.definition.settings.teams),
    )
    if (players.length > setup.game.players.length)
      return c.send('rejected', 'Trop de joueurs à cette table.')
    const saved: Checkpoint = {
      format: 1,
      open: false,
      versionId,
      ...setup,
      keys: players.map((s) => this.data.keys[s]),
      salon: { name: this.data.salon!.name, waiting: false },
    }
    const data = {
      ...this.data,
      tables: { ...this.data.tables, [index]: saved },
    }
    this.save(data)
    this.data = data
    const game = this.child(index, saved)
    for (const member of this.clients) {
      const local = players.indexOf(this.seats.get(member.sessionId)!)
      if (local >= 0) this.attach(member, game, local)
    }
    game.sync(true)
    this.sync(true)
  }
  private homeowner?: string
  private decorating = false
  private async decorate(c: Client, raw: unknown) {
    if (
      this.parent ||
      !this.data.salon?.waiting ||
      (this.data.salon.personal
        ? this.homeowner !== c.sessionId
        : this.seats.get(c.sessionId) !== this.host) ||
      this.decorating ||
      !this.rate(c)
    )
      return
    const result = Decor.safeParse(raw)
    if (!result.success) return
    const decor = result.data
    const previous = this.data.salon.decor
    const newLayout = decor.layout !== this.walking.tables.length
    const resize =
      newLayout || JSON.stringify(previous?.positions) !== JSON.stringify(decor.positions)
    if (resize && (this.children.size || this.loading.size))
      return c.send('rejected', 'Terminez les parties avant de déplacer les tables.')
    const personal = this.data.salon.personal
    if (personal) {
      this.decorating = true
      try {
        await storeDecor(this.roomId, decor)
      } catch {
        return c.send('rejected', 'Sauvegarde impossible')
      } finally {
        this.decorating = false
      }
    }
    // Other members can move or join while the write is pending.
    const next = {
      ...this.data,
      open: personal ? decor.listed === true : this.data.open,
      salon: { ...this.data.salon, name: decor.name, decor },
    }
    try {
      this.save(next)
    } catch {
      return c.send('rejected', 'Sauvegarde impossible')
    }
    this.data = next
    if (!decor.screen) this.playback?.hideScreen()
    if (resize) {
      const previousWalk = this.walking
      if (newLayout) {
        this.station.clear()
        this.prior.clear()
      }
      this.walking = new Walking(decor.layout, decor.positions)
      for (const s of this.seats.values()) {
        const station = this.station.get(s)
        const spot = previousWalk.positions[s]
        if (station !== undefined && s >= 0)
          this.walking.positions[s] = chair(
            this.walking.tables[station],
            this.group(station).indexOf(s),
          )
        else if (spot && !this.walking.tables.some((d) => insideDesk(spot, d)))
          this.walking.positions[s] = { x: spot.x, z: spot.z }
        else this.walking.enter(s)
        if (newLayout) delete this.profiles[s].vote
      }
    }
    this.sync(true)
  }

  private host: number | null = null
  private walking = new Walking()
  private last?: Pick<Checkpoint, 'definition' | 'versionId'>
  private loading = new Set<number>()
  private data!: Checkpoint

  private seats = new Map<string, number>()
  private counts = new Map<string, { time: number; n: number }>()
  private views = new Map<string, GameState>()
  private patches = new Set<string>()
  private lastEmote = new Map<string, number>()
  private teamChats = new Map<Team, Line[]>()
  private chats: Record<Exclude<ChatChannel, 'teamChat'>, Line[]> = { chat: [], spectatorChat: [] }
  private profiles: Record<number, Presence> = {}
  private audioCounts = new Map<string, { time: number; n: number }>()
  private locks = new Map<string, { seat: number; until: number }>()
  private get online() {
    return Array.from(this.seats.values())
      .filter((i) => i >= 0)
      .sort((a, b) => a - b)
  }
  private get humans() {
    return this.online.filter((i) => !this.isBot(i))
  }
  private get full() {
    return this.online.length === this.data.game.players.length
  }
  async create(options: Options) {
    const { vault, loadVersion } = this.services
    if (vault.active.size >= 100) throw new ServerError(429, 'Capacité atteinte')
    if (options.personal !== undefined) {
      const decor = await homeDecor(options.personal, options.pass)
      if (
        !decor ||
        vault.active.has(options.personal) ||
        options.resume ||
        options.definition ||
        options.versionId
      )
        throw new ServerError(403, 'Salon personnel indisponible')
      this.owner.roomId = options.personal
      this.data = {
        format: 1,
        salon: { personal: true, name: decor.name, waiting: true, decor },
        ...prepareTable(undefined, true),
        keys: [],
        open: decor.listed === true,
      }
    } else if (options.resume) {
      try {
        this.data = vault.read(options.resume, options.token)
        if (this.data.salon?.personal) throw Error('Salon personnel')
        this.owner.roomId = options.resume
      } catch {
        throw new ServerError(403, 'Reprise indisponible')
      }
    } else {
      const versionId = options.versionId
      const raw = versionId
        ? await loadVersion?.(versionId, options.open === true, options.seats)
        : options.definition
      try {
        const name = options.salon === undefined ? undefined : SalonName.parse(options.salon)
        const waiting = !!name && !versionId && options.definition === undefined
        this.owner.roomId = randomBytes(9).toString('hex')
        this.data = {
          format: 1,
          ...(name
            ? {
                salon: {
                  name,
                  waiting,
                  ...(waiting && options.decor
                    ? { decor: Decor.parse({ ...(options.decor as object), name }) }
                    : {}),
                },
              }
            : {}),
          ...prepareTable(
            raw,
            waiting,
            0,
            !versionId && options.useProjectTeams === true ? 'preset' : undefined,
          ),
          keys: [],
          open: options.open === true,
          versionId,
        }
      } catch {
        throw new ServerError(400, 'Projet invalide')
      }
    }
    vault.active.add(this.roomId)
    this.owner.maxClients =
      (this.data.salon ? tableLimit : this.data.game.players.length) + spectatorLimit
    if (this.owner.roomName !== 'activity') await this.owner.setPrivate(true) // only the curated directory below is public
    this.walking = new Walking(this.data.salon?.decor?.layout, this.data.salon?.decor?.positions)
    for (const [i, state] of Object.entries(this.data.tables ?? {})) this.child(Number(i), state)
    this.install()
    this.restoreBots()
  }
  private restoreBots() {
    if (!this.data.salon?.waiting)
      this.data.keys.forEach((key, seat) => {
        const level = botLevelOf(key)
        if (level) this.seatBot(seat, level)
      })
  }
  private refreshMedia(queueChanged = true) {
    if (!this.playback) return
    const current = this.playback.current
    for (const c of this.owner.clients) {
      if (!this.seats.has(c.sessionId)) continue
      c.send('media', current)
      if (queueChanged) c.send('mediaQueue', this.playback.upcoming)
    }
  }
  private mediaMember(c: Client): Member {
    const session = c.sessionId
    const seat = this.seats.get(session)
    const profile = seat !== undefined ? this.profiles[seat] : undefined
    return {
      session,
      by:
        profile?.name ||
        (seat !== undefined && seat >= 0
          ? 'Joueur ' + (seat + 1)
          : 'Spectateur ' + Math.abs(seat ?? 1)),
      active: () =>
        !!this.data.salon &&
        !!profile &&
        this.seats.has(session) &&
        this.profiles[this.seats.get(session)!] === profile,
      owner: () => this.host !== null && this.host === this.seats.get(session),
      screen: () => this.data.salon?.decor?.screen !== false,
      reject: (message) => c.send('rejected', message),
    }
  }
  private install() {
    this.onMessage('preview', (c, body) => this.preview(c, body))
    this.onMessage('stand', (c) => {
      if (this.rate(c)) (this.parent ?? this).stand(c)
    })
    if (this.data.salon && !this.parent) {
      this.playback = new Playback(this.services.media, () => this.refreshMedia())
      this.onMessage('media', (c, raw) => {
        if (!this.rate(c)) return
        const ticket = this.playback!.control(raw, this.mediaMember(c))
        if (ticket) c.send('upload', ticket)
      })
      this.onMessage('visit', (c, raw) => this.visit(c, raw))
      this.onMessage('decorate', (c, raw) => this.decorate(c, raw))
      this.onMessage('clearDesk', (c, i) => {
        if (
          this.host === this.seats.get(c.sessionId) &&
          typeof i === 'number' &&
          this.children.get(i)?.humans.length === 0 &&
          this.rate(c)
        )
          this.finish(i, c)
      })
      const motion = (type: 'walk' | 'drive') =>
        this.onMessage(type, (client, raw) => {
          const seat = this.seats.get(client.sessionId)
          if (seat !== undefined && this.data.salon?.waiting && this.rate(client))
            if (
              (type === 'drive' ? this.walking.drive(seat, raw) : this.walking.move(seat, raw)) &&
              this.station.delete(seat)
            ) {
              delete this.profiles[seat].vote
              this.broadcast('presence', this.profiles)
              this.announce()
            }
        })
      motion('walk')
      motion('drive')
    }
    this.onMessage('vote', (client, raw) => {
      const seat = this.seats.get(client.sessionId)
      if (seat === undefined || seat < 0 || !this.data.salon?.waiting || !this.rate(client)) return
      const vote = LobbyVote.safeParse(raw)
      if (
        !vote.success ||
        vote.data.revision !== this.data.game.revision ||
        (!(this.multiple ? this.prior.has(this.station.get(seat) ?? -1) : this.last) &&
          vote.data.choice === 'again')
      )
        return
      this.profiles[seat].vote = vote.data
      this.broadcast('presence', this.profiles)
    })
    this.onMessage('rematch', (client, body) => this.rematch(client, body))
    this.onMessage('bots', (client, body) => this.addBots(client, body))
    this.onMessage('table', (client, bytes) => this.changeTable(client, bytes))
    this.onMessage('switchSeat', (client) => this.switchSeat(client))
    this.onMessage('resync', (client) => {
      if (this.rate(client)) this.sync(true, client)
    })
    this.onMessage('emote', (client, raw) => {
      const id = client.sessionId
      const seat = this.seats.get(id)
      if (seat === undefined || !this.rate(client)) return
      const now = Date.now()
      if (now - (this.lastEmote.get(id) ?? 0) < emoteDuration) return
      const emote = Emote.safeParse(raw)
      if (!emote.success) return
      this.lastEmote.set(id, now)
      this.broadcast('emote', { seat, kind: emote.data })
    })
    for (const channel of ['chat', 'spectatorChat', 'teamChat'] as const) {
      this.onMessage(channel, (client, raw) => {
        const seat = this.seats.get(client.sessionId)
        if (seat === undefined || (channel === 'chat' && seat < 0) || !this.rate(client)) return
        const text = Chat.safeParse(raw)
        if (!text.success) return
        const teams = this.data.game.match?.teams
        const team = teams?.[seat]
        if (channel === 'teamChat' && !team) return
        const history =
          channel === 'teamChat' ? (this.teamChats.get(team!) ?? []) : this.chats[channel]
        if (channel === 'teamChat') this.teamChats.set(team!, history)
        const serial = (history.at(-1)?.serial ?? 0) + 1
        const line = {
          seat,
          serial,
          name:
            this.profiles[seat].name ||
            (this.data.salon ? this.data.game.players[seat]?.name || 'Spectateur ' + -seat : ''),
          text: text.data,
        }
        history.push(line)
        if (history.length > chatLimit) history.shift()
        for (const recipient of this.clients) {
          const viewer = this.seats.get(recipient.sessionId)
          if (
            viewer !== undefined &&
            (channel === 'spectatorChat' || viewer >= 0) &&
            (channel !== 'teamChat' || teams?.[viewer] === team)
          )
            recipient.send(channel, line)
        }
      })
    }
    this.onMessage('profile', (client, raw) => {
      const seat = this.seats.get(client.sessionId)
      const profile = Profile.safeParse(raw)
      if (seat === undefined || !profile.success || !this.rate(client)) return
      Object.assign(this.profiles[seat], { look: undefined }, profile.data)
      if (this.parent) this.parent.broadcast('presence', this.parent.profiles)
      this.broadcast('presence', this.profiles)
      const lobby = this.parent ?? this
      lobby.syncHall()
    })
    if (this.owner.roomName === 'activity')
      this.onMessage('companion', (client, kind) => {
        if (kind === 'cancel') {
          this.services.companions.close(client, 'mic')
          return
        }
        if (!this.rate(client) || (kind !== 'mic' && kind !== 'tv')) return
        const seat = this.seats.get(client.sessionId)
        if (seat === undefined || (seat < 0 && kind === 'mic')) return
        const current = this.playback?.current
        const profile = this.profiles[seat]
        const valid = () => {
          if (
            !this.seats.has(client.sessionId) ||
            (kind === 'mic' &&
              ((this.parent ?? this).current(client) !== this || this.profiles[seat] !== profile))
          )
            return false
          if (kind === 'mic') return profile.voice !== 'off'
          return (
            !!current &&
            ['link', 'youtube'].includes(current.kind) &&
            (this.playback?.current?.id === current.id ||
              (current.kind === 'youtube' && this.playback?.current?.kind === 'youtube')) &&
            !!this.data.salon &&
            this.data.salon.decor?.screen !== false
          )
        }
        if (!valid() || (kind === 'mic' && profile.voice !== 'listen')) return
        this.services.companions.issue(client, kind, {
          valid,
          media: () => this.playback?.current ?? null,
          duration: (report) => {
            if (kind === 'tv' && valid()) this.playback?.control(report, this.mediaMember(client))
          },
          microphone: (active) => {
            if (!valid()) return false
            profile.voice = active ? 'speak' : 'listen'
            this.broadcast('presence', this.profiles)
            client.send('companion', { kind, active })
            return true
          },
          samples: (bytes) => this.handlers.get('audio')?.(client, bytes),
        })
      })
    this.onMessage('voice', (client, raw) => {
      const seat = this.seats.get(client.sessionId)
      const mode = Voice.safeParse(raw)
      if (seat === undefined || seat < 0 || !mode.success) return
      this.services.companions.close(client, 'mic')
      const previous = this.profiles[seat].voice
      if (previous === mode.data) return
      // Stopping audio must work even during a burst of game messages.
      if (!this.rate(client) && mode.data !== 'off' && previous !== 'speak') return
      this.profiles[seat].voice = mode.data
      this.broadcast('presence', this.profiles)
    })
    // Only a seated, opted-in speaker can send audio. No client-supplied sender ID.
    this.onMessage('audio', (client, bytes) => {
      const seat = this.seats.get(client.sessionId)
      if (
        !this.rate(client, this.audioCounts, 32) ||
        seat === undefined ||
        seat < 0 ||
        this.profiles[seat]?.voice !== 'speak' ||
        !(bytes instanceof Uint8Array) ||
        bytes.byteLength !== frameSamples
      )
        return
      const frame = new Uint8Array(frameSamples + 1)
      frame[0] = seat
      frame.set(bytes, 1)
      for (const other of this.clients) {
        const to = this.seats.get(other.sessionId)
        // Drop late speech instead of adding latency to game updates.
        const socket = other.ref as { bufferedAmount?: number }
        if (
          other !== client &&
          to !== undefined &&
          to >= 0 &&
          this.profiles[to]?.voice !== 'off' &&
          (socket.bufferedAmount ?? 0) < 32768
        )
          other.sendBytes('audio', frame)
      }
    })
    this.onMessage('hold', (client, raw) => {
      const seat = this.seats.get(client.sessionId),
        req = Hold.safeParse(raw)
      if (
        this.data.salon?.waiting ||
        seat === undefined ||
        seat < 0 ||
        !req.success ||
        !this.rate(client)
      )
        return
      if (!req.data.release && (!this.full || this.data.game.winner !== null)) return
      const { game, definition } = this.data
      const { id, release, position } = req.data
      const e = game.entities.find((item) => item.id === id)
      const lock = this.locks.get(id)
      if (game.astra || !e || !visible(game, e, seat) || e.locked || (lock && lock.seat !== seat))
        return
      if (release) {
        if (!lock) return
        this.locks.delete(id)
        if (this.parent && visible(game, e, -1)) this.shareGrip(seat)
      } else {
        if (
          !master(game, seat) &&
          (!e.components.Draggable ||
            !!e.components.Unit ||
            (definition.settings.turns && game.active !== seat) ||
            (e.components.Ownership !== undefined && e.components.Ownership !== seat))
        )
          return
        this.free(seat)
        this.locks.set(id, { seat, until: Date.now() + 8000 })
      }
      if (!lock || release) this.sendLocks()
      if (!release && position && !e.components.Zone) {
        if (!onBoard(definition.board, position)) return
        // A preview never mutates the game or bypasses a private zone at either end.
        const preview = {
          ...e,
          components: { ...e.components, Transform: { ...e.components.Transform, position } },
        }
        if (this.parent && visible(game, e, -1) && visible(game, preview, -1))
          this.shareGrip(seat, { id, position })
        for (const other of this.clients) {
          const viewer = this.seats.get(other.sessionId)
          if (
            other !== client &&
            viewer !== undefined &&
            visible(game, e, viewer) &&
            visible(game, preview, viewer)
          )
            other.send('grip', { seat, id, position })
        }
      }
    })
    this.onMessage('undoTurn', (client, raw) => {
      const seat = this.seats.get(client.sessionId)
      const input = raw as { revision?: number; all?: boolean }
      const { game } = this.data
      if (
        seat === undefined ||
        seat < 0 ||
        !this.rate(client) ||
        !this.full ||
        this.data.salon?.waiting ||
        input?.revision !== game.revision ||
        typeof input.all !== 'boolean' ||
        this.services.gate.state?.stage === 'switching'
      )
        return
      try {
        const ok = this.memory.restore(game, seat, input.all, (restored) => {
          const next = { ...this.data, game: restored }
          this.save(next)
          this.data = next
          this.freePlayResponses = []
        })
        if (!ok) return
      } catch {
        return client.send('rejected', 'Sauvegarde impossible')
      }
      this.locks.clear()
      this.publicBoard = undefined
      this.sync(true)
      this.sendLocks()
    })
    this.onMessage('intent', (client, raw) => {
      const seat = this.seats.get(client.sessionId)
      if (seat === undefined || !this.rate(client)) return
      const parsed = Intent.safeParse(raw)
      if (
        seat < 0 ||
        this.data.salon?.waiting ||
        !this.full ||
        !parsed.success ||
        parsed.data.revision !== this.data.game.revision
      ) {
        client.send(
          'rejected',
          parsed.success && parsed.data.action.type === 'gale'
            ? 'Réaction trop tardive ou table en attente.'
            : 'Action non autorisée, périmée ou salle en attente',
        )
        return
      }
      const { action } = parsed.data
      this.perform(seat, action, client)
    })
  }
  // ——— Computer players ———
  private disposed = false
  private thinking = false
  private stuck = -1
  private freePlayResponses: number[] = []
  private get freePlay() {
    const { game, definition } = this.data
    return !definition.settings.turns && !game.match && !game.duel && !game.astra && !game.series
  }
  private botTurn = { key: '', count: 0 }
  private isBot(seat: number) {
    return !!botLevelOf(this.data.keys[seat])
  }
  private seatBot(seat: number, level: BotLevel) {
    this.seats.set(botSession(seat), seat)
    this.profiles[seat] = { ...botProfile(level, seat), voice: 'off' }
    if (this.parent && this.desk !== undefined) {
      const slot = this.hallSeat(botSession(seat), seat)!
      this.parent.profiles[slot] = this.profiles[seat]
      const { game, definition } = this.data
      this.parent.walking.positions[slot] = gameChair(
        this.parent.walking.tables[this.desk],
        seat,
        this.facing,
        fitTable(game.match, game.match ? undefined : definition.board),
      )
    }
  }
  // Never take a disconnected player's seat. Older clients fill every open seat.
  private addBots(client: Client, body: unknown) {
    const seat = this.seats.get(client.sessionId)
    const level = (body as { level?: unknown } | null)?.level
    if (seat === undefined || seat < 0 || !this.rate(client)) return
    if (this.data.salon?.waiting || this.full || this.data.game.winner !== null)
      return client.send('rejected', 'Les robots ne peuvent pas rejoindre cette table.')
    if (!(botLevels as readonly unknown[]).includes(level))
      return client.send('rejected', 'Niveau de robot inconnu.')
    if (this.services.gate.state) return client.send('rejected', updating)
    const online = new Set(this.online)
    const keys = [...this.data.keys]
    const free = this.data.game.players.map((_, i) => i).filter((i) => !online.has(i) && !keys[i])
    if (!free.length) return client.send('rejected', 'Aucune place libre pour un robot.')
    const count = (body as { count?: unknown }).count
    if (count !== undefined) {
      if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > free.length)
        return client.send('rejected', 'Nombre de robots indisponible.')
      free.length = count
    }
    for (const i of free) keys[i] = botKey(level as BotLevel)
    for (let i = 0; i < keys.length; i++) keys[i] ??= ''
    const next = { ...this.data, keys }
    try {
      this.save(next)
    } catch {
      return client.send('rejected', 'Sauvegarde impossible')
    }
    this.data = next
    for (const i of free) this.seatBot(i, level as BotLevel)
    this.sync(true)
    this.parent?.sync(true)
  }
  // Called on every tick: lets the computer player whose turn it is think, then play.
  private botStep() {
    if (this.thinking || this.data?.salon?.waiting || this.disposed) return
    const { game, definition } = this.data
    if (game.winner !== null || this.stuck === game.revision) return
    const freePlay = this.freePlay
    const seat = game.runtime?.pending?.seat ?? (freePlay ? this.freePlayResponses[0] : game.active)
    if (seat === undefined) return
    const level = botLevelOf(this.data.keys[seat])
    if (!level || !this.full) return
    if (this.services.gate.state?.stage === 'switching') return
    const turn = game.turn + ':' + seat
    if (this.botTurn.key !== turn) this.botTurn = { key: turn, count: 0 }
    const revision = game.revision,
      started = Date.now()
    this.thinking = true
    void think({
      definition,
      state: game,
      seat,
      level,
      turnActions: this.botTurn.count,
      ...(botBudget[level] ? { budgetMs: botBudget[level] } : {}),
    })
      .then(async (action) => {
        const pause = botDelay(level, game) - (Date.now() - started)
        if (pause > 0) await new Promise((r) => setTimeout(r, pause))
        if (this.disposed || this.data.game !== game || !this.full) return
        if (freePlay && !game.runtime?.pending) this.freePlayResponses.shift()
        if (!action) {
          if (freePlay && this.freePlayResponses.length) return
          this.stuck = revision
          return
        }
        this.botTurn.count++
        this.perform(seat, action)
        // A refused move must not be retried forever on the same position.
        if (this.data.game.revision === revision) this.stuck = revision
      })
      .catch((e) => {
        console.error('BoardForge · robot', (e as Error).message)
        this.stuck = revision
      })
      .finally(() => {
        this.thinking = false
      })
  }
  // Applies one action for a seat. People and computer players share this exact path.
  private memory = new TurnMemory()
  private perform(seat: number, action: GameAction, client?: Client) {
    if (
      this.services.gate.state &&
      (this.services.gate.state.stage === 'switching' ||
        (action.type === 'duel' && action.choice === 'again'))
    )
      return client?.send('rejected', updating)
    const lock = 'id' in action && action.id ? this.locks.get(action.id) : undefined
    const targetLock =
      (action.type === 'pulse' || action.type === 'craft') && action.target
        ? this.locks.get(action.target)
        : undefined
    const skillLock =
      action.type === 'craft' && action.source ? this.locks.get(action.source) : undefined
    if ([lock, targetLock, skillLock].some((l) => l && l.seat !== seat && l.until > Date.now())) {
      client?.send('rejected', 'Objet déjà manipulé')
      return
    }
    let game: GameState
    try {
      game = act(this.data.definition, this.data.game, action, seat)
    } catch (e) {
      client?.send('rejected', (e as Error).message)
      return
    }
    const finished = game.winner !== null
    const boundary = finished || this.data.game.winner !== null
    const next = { ...this.data, game }
    if (finished && this.data.game.winner === null) {
      const previous = this.data.series
      // A cooperative victory belongs to the whole group. A competitive tie grants no win.
      next.series = {
        round: (previous?.round ?? 0) + 1,
        wins: game.players.map((_, i) => (previous?.wins[i] ?? 0) + seriesWin(game, i)),
      }
    }
    try {
      this.save(next)
    } catch {
      client?.send('rejected', 'Sauvegarde impossible, action annulée')
      return
    }
    if (client) {
      this.memory.record(this.data.game, game, seat, action)
      // No turn clock on a free board. Give each bot one response per human move
      // without letting bots trigger an endless chain of moves among themselves.
      if (this.freePlay) this.freePlayResponses = this.online.filter((i) => this.isBot(i))
    } else this.memory.clear()
    this.data = next
    if (action.type === 'end' || game.winner !== null) this.locks.clear()
    else this.free(seat)
    if (boundary) {
      this.ready.clear()
      this.finalists = {}
      if (finished) {
        for (const i of this.online) {
          const { name, animal, look } = this.profiles[i]
          this.finalists[i] = { name, animal, look }
        }
        void this.reward(game)
      }
    }
    this.sync(boundary)
    this.sendLocks()
  }
  // Each signed-in player at this table gets XP and points once per finished game.
  // The database decides eligibility: published game, enough players, daily cap.
  private async reward(game: GameState) {
    const versionId = this.data.versionId
    if (!versionId) return
    const seated = this.online.filter((seat) => seat >= 0)
    const players = seated.filter((seat) => !this.isBot(seat)).length,
      bots = seated.length - players
    const done = new Set<string>()
    for (const client of this.clients) {
      const seat = this.seats.get(client.sessionId),
        userId = accounts.get(client.sessionId)
      if (seat === undefined || seat < 0 || !userId || done.has(userId)) continue
      done.add(userId)
      try {
        const reward = await recordPlay(
          userId,
          versionId,
          seriesWin(game, seat) === 1,
          players,
          bots,
        )
        if (reward) client.send('reward', reward)
      } catch (e) {
        console.error('BoardForge · récompense de partie', (e as Error).message)
      }
    }
  }
  private rematch(c: Client, body: unknown) {
    const seat = this.seats.get(c.sessionId)
    if (seat === undefined || !this.rate(c)) return
    const { game, definition, salon } = this.data
    const request = Rematch.safeParse(body)
    if (
      !request.success ||
      seat < 0 ||
      salon?.waiting ||
      game.duel ||
      game.winner === null ||
      request.data.revision !== game.revision
    )
      return c.send('rejected', 'Demande de revanche invalide.')
    if (!request.data.ready) {
      if (this.ready.delete(seat)) this.sync(true)
      return
    }
    if (this.services.gate.state) return c.send('rejected', updating)
    if (!this.full) return c.send('rejected', 'La table est incomplète.')
    if (this.ready.has(seat)) return
    // Computer players are always ready for another round.
    const bots = this.online.filter((s) => s !== seat && this.isBot(s) && !this.ready.has(s)).length
    if (this.ready.size + bots + 1 < game.players.length) {
      this.ready.add(seat)
      this.sync(true)
      return
    }
    try {
      const next = {
        ...this.data,
        ...prepareTable(definition, false, game.revision + 1, definition.settings.teams, game),
      }
      this.save(next)
      this.data = next
    } catch {
      return c.send('rejected', 'Impossible de relancer la partie.')
    }
    this.ready.clear()
    this.freePlayResponses = []
    this.botTurn = { key: '', count: 0 }
    this.finalists = {}
    this.locks.clear()
    this.sync(true)
    this.sendLocks()
  }
  private vacant() {
    const online = new Set(this.online)
    return this.data.game.players.findIndex((_, i) => !online.has(i) && !this.reserved(i))
  }

  private switchSeat(client: Client) {
    const old = this.seats.get(client.sessionId)
    if (old === undefined || !this.data.salon?.waiting || !this.rate(client)) return
    if (old >= 0 && this.reserved(old))
      return client.send('rejected', 'Une partie en cours utilise ce siège.')
    const keys = [...this.data.keys]
    let seat = -1,
      token: string | undefined
    if (old < 0) {
      seat = this.vacant()
      if (seat < 0) return client.send('rejected', 'Table complète')
      token = randomBytes(32).toString('hex')
      keys[seat] = digest(token)
    } else {
      if (this.online.length < 2) return client.send('rejected', 'Gardez un joueur à table')
      while (this.profiles[seat]) seat--
      if (seat < -spectatorLimit) return client.send('rejected', 'Tribune complète')
      keys[old] = ''
    }
    const next = { ...this.data, keys }
    try {
      this.save(next)
    } catch {
      return client.send('rejected', 'Sauvegarde impossible')
    }
    this.data = next
    this.station.delete(old)
    const spot = this.walking.positions[old]
    this.walking.leave(old)
    this.walking.positions[seat] = { x: spot.x, z: spot.z }
    this.seats.set(client.sessionId, seat)
    this.profiles[seat] = { ...this.profiles[old], voice: 'off' }
    delete this.profiles[seat].vote
    delete this.profiles[old]
    this.chats.chat = []
    this.sync(true, undefined, client, token)
  }

  private async changeTable(client: Client, bytes: unknown) {
    if (this.decorating) return client.send('rejected', 'Sauvegarde en cours')
    const salon = this.data.salon
    if (
      !salon ||
      !this.rate(client) ||
      !(bytes instanceof Uint8Array) ||
      bytes.byteLength > tableBytes + 1024
    )
      return
    const reject = (why: string) => client.send('rejected', why)
    if (!this.multiple && (this.host !== this.seats.get(client.sessionId) || this.host === null))
      return reject('Seul l’hôte peut changer de jeu.')
    // Other tables can choose and load their games in the same lobby revision.
    const slot = this.multiple ? (this.station.get(this.seats.get(client.sessionId)!) ?? -1) : -1
    if (this.loading.has(slot)) return reject('Un jeu est déjà en cours de chargement.')
    this.loading.add(slot)
    try {
      const req = TableRequest.parse(JSON.parse(new TextDecoder().decode(bytes)))
      if (this.services.gate.state && req.kind !== 'return') return reject(updating)
      if (this.multiple) {
        await this.startGame(client, req)
        return
      }
      if (this.parent) {
        if (req.kind === 'return' && req.revision === this.data.game.revision)
          this.parent.finish(this.desk!, client)
        return
      }
      const waiting = req.kind === 'return'
      if (waiting === salon.waiting || req.revision !== this.data.game.revision)
        return reject('La table a changé.')
      const versionId =
        req.kind === 'release'
          ? req.versionId
          : req.kind === 'again'
            ? this.last?.versionId
            : undefined
      const raw = versionId
        ? await this.services.loadVersion?.(
            versionId,
            this.data.open,
            Math.max(
              2,
              this.online.length,
              req.kind === 'release'
                ? (req.seats ?? 0)
                : (this.last?.definition.players.length ?? 0),
            ),
          )
        : req.kind === 'project'
          ? req.definition
          : req.kind === 'again'
            ? this.last?.definition
            : undefined
      if (
        this.host === null ||
        this.host !== this.seats.get(client.sessionId) ||
        this.data.game.revision !== req.revision
      )
        return reject('La table a changé.')
      if (!waiting && this.services.gate.state) return reject(updating)
      const players = this.humans
      const setup = prepareTable(
        raw,
        waiting,
        req.revision + 1,
        this.formation(req, players, this.last?.definition.settings.teams),
      )
      if (players.length > setup.game.players.length)
        return reject('Trop de joueurs à table pour ce jeu.')
      // Compact only at a game boundary, never give an absent player's hand to a newcomer.
      const next: Checkpoint = {
        ...this.data,
        ...setup,
        versionId,
        series: undefined,
        salon: { ...salon, waiting },
        keys: players.map((i) => this.data.keys[i]),
      }
      this.save(next)
      for (const seat of this.online) if (this.isBot(seat)) this.seats.delete(botSession(seat))
      this.freePlayResponses = []
      this.botTurn = { key: '', count: 0 }
      this.memory.clear()
      this.teamChats.clear()
      this.last = waiting
        ? { definition: this.data.definition, versionId: this.data.versionId }
        : undefined
      this.data = next
      this.ready.clear()
      this.finalists = {}
      const profiles: Record<number, Presence> = {}
      for (const [id, old] of this.seats) {
        const seat = old < 0 ? old : players.indexOf(old)
        this.seats.set(id, seat)
        profiles[seat] = this.profiles[old]
        delete profiles[seat].vote
      }
      this.host = players.indexOf(this.host)
      this.profiles = profiles
      this.walking = new Walking(salon.decor?.layout, salon.decor?.positions)
      if (waiting) for (const seat of this.seats.values()) this.walking.enter(seat)
      this.locks.clear()
      this.sync(true)
      this.refreshMedia()
    } catch {
      reject('Impossible de charger ce jeu. Vérifiez sa taille et sa disponibilité.')
    } finally {
      this.loading.delete(slot)
    }
  }

  private rate(client: Client, counts = this.counts, limit = 20) {
    const now = Date.now()
    let count = counts.get(client.sessionId)
    if (!count || now - count.time > 1000) {
      count = { time: now, n: 0 }
      counts.set(client.sessionId, count)
    }
    if (++count.n > limit) {
      if (count.n > 60) client.leave(4008)
      return false
    }
    return true
  }
  async onJoin(client: Client, opts: Options) {
    const mine = this.data.salon?.personal && opts.pass !== undefined
    if (mine && !(await spendPass(this.roomId, opts.pass)))
      throw new ServerError(403, 'Invitation expirée')
    const notice = this.services.gate.state
    if (
      notice &&
      (notice.stage === 'switching' ||
        (!this.data.salon?.waiting && !opts.spectate && lookup(this.data.keys, opts.token) < 0))
    )
      throw new ServerError(503, updating)
    if (notice) client.send('maintenance', notice)
    let seat = -1,
      token: string | undefined
    const { game, keys } = this.data
    if (opts.spectate === true) {
      // Negative slots are temporary, unique and independent of reserved player seats.
      while (this.profiles[seat]) seat--
      if (seat < -spectatorLimit) throw new ServerError(403, 'Tribune complète')
    } else if (
      opts.token !== undefined &&
      (!this.data.salon?.waiting || lookup(keys, opts.token) >= 0)
    ) {
      seat = lookup(keys, opts.token)
      if (seat < 0 || this.online.includes(seat)) throw new ServerError(403, 'Siège indisponible')
    } else {
      seat = this.data.salon?.waiting ? this.vacant() : keys.length
      if (seat < 0 || seat >= game.players.length) throw new ServerError(403, 'Aucune place libre')
      token = randomBytes(32).toString('hex')
      const next = { ...this.data, keys: [...keys] }
      if (next.keys[seat]) this.chats.chat = []
      next.keys[seat] = digest(token)
      this.save(next)
      this.data = next
    }
    const profile = Profile.safeParse(opts.profile)
    const index = seat < 0 ? game.players.length - seat - 1 : seat
    this.profiles[seat] = {
      ...(profile.success ? profile.data : { animal: animals[index % animals.length], name: '' }),
      ...(this.data.salon ? { peer: randomBytes(8).toString('hex') } : {}),
      voice: 'off',
    }
    if (this.data.salon?.waiting) this.walking.enter(seat)
    this.seats.set(client.sessionId, seat)
    if (mine && seat >= 0) {
      this.homeowner = client.sessionId
      this.host = seat
    }
    if (opts.patches === true) this.patches.add(client.sessionId)
    this.sync(true, undefined, client, token)
    this.refreshMedia()
    if (seat >= 0 && opts.token) {
      for (const [index, table] of this.children) {
        if (table.data.keys.includes(this.data.keys[seat])) {
          this.visit(client, { table: index })
          return
        }
      }
    }
    // A table link is just a shortcut to the same validated visit as walking up.
    // Rejoining a reserved seat above always takes priority.
    if (opts.inviteTable !== undefined)
      this.visit(client, { table: opts.inviteTable, watch: seat < 0 })
  }
  onLeave(client: Client) {
    void this.leases.get(client.sessionId)?.close()
    this.leases.delete(client.sessionId)
    const game = this.current(client)
    if (game !== this) {
      game.drop(client)
      game.sync(true)
    }
    this.drop(client)
    this.sync(true)
  }
  private drop(client: Client) {
    this.services.companions.close(client, this.parent ? 'mic' : undefined, false)
    const id = client.sessionId,
      seat = this.seats.get(id)
    if (seat === undefined) return
    if (this.homeowner === id) this.homeowner = undefined
    this.playback?.cancelUpload(id)
    this.free(seat)
    this.walking.leave(seat)
    this.ready.delete(seat)
    this.seats.delete(id)
    this.views.delete(id)
    this.counts.delete(id)
    this.gestures.delete(id)
    this.audioCounts.delete(id)
    this.lastEmote.delete(id)
    delete this.profiles[seat]
    this.patches.delete(id)
    this.station.delete(seat)
  }
  onDispose() {
    this.disposed = true
    for (const child of this.children.values()) child.disposed = true
    for (const lease of this.leases.values()) void lease.close()
    this.leases.clear()
    this.services?.gate.floors.delete(this.floor)
    this.playback?.clear()
    if (!this.data) return
    this.services?.vault.active.delete(this.roomId)
    this.services?.rooms.delete(this.roomId)
  }
  private free(seat: number) {
    for (const [id, lock] of this.locks) if (lock.seat === seat) this.locks.delete(id)
  }
  private releaseExpired() {
    const old = this.locks.size
    for (const [id, lock] of this.locks) if (lock.until <= Date.now()) this.locks.delete(id)
    if (this.locks.size !== old) this.sendLocks()
  }
  private locksFor(seat: number) {
    return Object.fromEntries(
      this.data.game.entities
        .filter((e) => this.locks.has(e.id) && visible(this.data.game, e, seat))
        .map((e) => [e.id, this.locks.get(e.id)!.seat]),
    )
  }
  private sendLocks() {
    for (const client of this.clients) {
      const seat = this.seats.get(client.sessionId)
      if (seat !== undefined) client.send('locks', this.locksFor(seat))
    }
  }
  private sync(full: boolean, only?: Client, joining?: Client, token?: string) {
    const {
      definition: { board, metadata, settings },
      game,
      keys,
      open,
      versionId,
    } = this.data
    const online = this.online,
      connected = online.length,
      capacity = game.players.length
    const salon = this.data.salon
    if (salon && (this.host === null || !online.includes(this.host)))
      this.host = this.humans[0] ?? null
    if (this.leases.size) this.refreshPresence()
    if (!this.parent && open && connected)
      this.services.rooms.set(this.roomId, {
        id: this.roomId,
        name: metadata.name,
        connected,
        capacity,
        available:
          capacity -
          (salon?.waiting
            ? connected + keys.filter((_, i) => !online.includes(i) && this.reserved(i)).length
            : keys.length),
        ...(salon ? { salon } : {}),
        spectators: this.seats.size - connected,
      })
    else if (!this.parent) this.services.rooms.delete(this.roomId)
    this.parent?.announce()
    if (full) this.syncHall()
    const hall = this.hall()
    for (const client of this.clients) {
      if (only && only !== client) continue
      const id = client.sessionId,
        seat = this.seats.get(id)
      if (seat === undefined) continue
      // The game engine uses a single public audience (-1) for all observers.
      const filtered = project(game, Math.max(-1, seat))
      const undoCount = this.memory.count(game, seat)
      const previous = this.views.get(id)
      if (!full && previous && this.patches.has(id)) {
        client.send('patch', { ...difference(previous, filtered), undoCount })
      } else {
        const view: RoomView = {
          undoCount,
          ...(game.winner !== null
            ? {
                result: {
                  ...(this.data.series ?? {
                    round: 1,
                    wins: game.players.map((_, i) => seriesWin(game, i)),
                  }),
                  ready: [...this.ready],
                  players: this.finalists,
                },
              }
            : {}),
          ...(this.multiple ? { tables: this.arrangement() } : {}),
          ...(this.parent ? { playingAt: this.desk } : {}),
          ...(hall ? { hall, positions: this.parent!.walking.positions } : {}),
          ...(salon?.waiting ? { positions: this.walking.positions } : {}),
          ...(salon
            ? {
                salon: {
                  ...salon,
                  host: this.host,
                  ...(salon.personal ? { canDecorate: this.homeowner === id } : {}),
                  ...(this.last
                    ? {
                        last: {
                          name: this.last.definition.metadata.name,
                          players: this.last.definition.players.length,
                          ...(this.last.definition.settings.teams ? { teams: true } : {}),
                        },
                      }
                    : {}),
                },
              }
            : {}),
          seat,
          game: filtered,
          facing: this.facing,
          board,
          path: settings.path,
          metadata,
          turns: settings.turns,
          connected,
          ...(!salon?.waiting ? { vacancies: capacity - keys.length } : {}),
          online,
          presence: this.profiles,
          open,
          spectators: this.seats.size - connected,
          chat: seat >= 0 ? this.chats.chat : [],
          spectatorChat: this.chats.spectatorChat,
          teamChat: filtered.match?.teams?.[seat]
            ? (this.teamChats.get(filtered.match.teams[seat]) ?? [])
            : [],
          locks: this.locksFor(seat),
          versionId,
          ...(joining === client && token ? { seatKey: token } : {}),
        }
        client.send('view', view)
      }
      this.views.set(id, filtered)
    }
  }
}
export function createServer(
  dir?: string,
  loadVersion?: Services['loadVersion'],
  gate = new Maintenance(),
) {
  const services: Services = {
    gate,
    companions: new Companions(),
    media: new Screening(),
    vault: new Vault(dir),
    rooms: new Map(),
    loadVersion,
  }
  const http = createHttpServer((req, res) => {
    const media = /^\/media\/([a-f0-9]{48})$/.exec(req.url ?? '')
    if (media) {
      void services.media.handle(media[1], req, res)
      return
    }
    if (req.url !== '/tables' || req.method !== 'GET') {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(Array.from(services.rooms.values())))
  })
  const server = new Server({
    transport: new WebSocketTransport({ server: http, maxPayload: tableBytes + 1024 }),
    greet: false,
    gracefullyShutdown: false,
  })
  server.define('table', TableRoom, { services })
  server.define('companion', CompanionRoom, { access: services.companions })
  server.define('activity', TableRoom, { services }).filterBy(['instance'])
  return server
}
