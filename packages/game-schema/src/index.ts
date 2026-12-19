import { TerrainFinish } from './terrainMaterial'
export * from './terrainMaterial'
import {
  Astra,
  AstraAction,
  AstraPiece,
  astraDependencies,
  type FigureState,
  type AstraEvent,
} from './astra'
export * from './astra'
export * from './keywordRules'
import { workshopSchema, patternsSchema, powerSchema, type Runtime } from './mechanics'
export * from './mechanics'
import { Variant, validVariant, mechanicOptions } from './variant'
export * from './variant'
export * from './social'
import {
  Campaign,
  isCampaign,
  titles,
  collection,
  teamNames,
  balancedTeams,
  supportsTeams,
  type Match,
} from './collection'
export * from './collection'
export * from './tableLayout'
export * from './avatar'
export * from './shop'
export * from './progress'
import { atelierKinds } from './atelier'
export { atelierKinds } from './atelier'
import { z } from 'zod'

import kits from './kits.json' with { type: 'json' }
export { kits }
export type Kit = keyof typeof kits
const catalog = new Set(
  Object.entries(kits).flatMap(([group, pack]) => pack.names.map((name) => group + ':' + name)),
)
const id = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/)
  .refine((s) => !(s in Object.prototype))
const name = z.string().trim().min(1).max(70)
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const number = z.number().finite().min(-10000).max(10000)
const vec = z.tuple([number, number, number])
export type Vec = z.infer<typeof vec>

// Live avatar gestures are shared by the room and renderer, never saved as game actions.
export const Emote = z.enum([
  'wave',
  'clap',
  'laugh',
  'cheer',
  'heart',
  'think',
  'no',
  'yes',
  'fuck',
])
export type Emote = z.infer<typeof Emote>
export const emoteDuration = 1800

export const kinds = [
  'wizard',
  'knight',
  'pawn',
  'castle',
  'tree',
  'mountain',
  'crystal',
  'chest',
  'bridge',
  'die',
  'deck',
  'card',
  'token',
  'cube',
  'sphere',
  'cylinder',
  'house',
  'rock',
  'flag',
  ...atelierKinds,
] as const
export type Kind = (typeof kinds)[number]
const size = z.number().min(0.01).max(128)
export const maxCards = 250
export const duelRoles = ['attack', 'shield', 'life'] as const
export type DuelRole = (typeof duelRoles)[number]
export const Card = z
  .object({
    name,
    family: name.optional(),
    rank: name.optional(),
    power: z.int().min(0).max(100),
    cost: z.int().min(0).max(100),
    ability: powerSchema.optional(),
    effect: z.enum(['damage', 'heal', 'gain', 'none']),
  })
  .strict()
export type Card = z.infer<typeof Card>
export const SceneryPlan = z.strictObject({
  seed: z.int().min(1).max(2147483647),
  rules: z
    .array(
      z.strictObject({
        id,
        count: z.int().min(1).max(100),
        frequency: z.int().min(0).max(100),
        spacing: z.int().min(0).max(24),
        maxHeight: z.number().min(0).max(3),
      }),
    )
    .min(1)
    .max(16)
    .refine((list) => new Set(list.map((r) => r.id)).size === list.length),
  // Local mesh bounds let a headless game reproduce the editor's collision checks.
  bounds: z
    .record(
      id,
      z
        .strictObject({ min: vec, max: vec })
        .refine((box) => box.min.every((m, i) => m <= box.max[i])),
    )
    .refine((map) => Object.keys(map).length <= 250),
})
export type SceneryPlan = z.infer<typeof SceneryPlan>

export const Entity = z
  .object({
    id,
    name,
    group: name,
    hidden: z.boolean(),
    locked: z.boolean(),
    components: z
      .object({
        Astra: AstraPiece.optional(),
        Transform: z.object({
          position: vec,
          rotation: vec,
          scale: z.tuple([size, size, size]),
        }),
        Mesh: z.object({
          kind: z.enum(kinds),
          kit: z
            .string()
            .max(128)
            .refine((id) => catalog.has(id), 'Modèle inconnu')
            .optional(),
          triangles: z
            .array(z.number().min(-1).max(1))
            .min(9)
            .max(13500)
            .refine((v) => v.length % 9 === 0)
            .optional(),
          texture: z
            .string()
            .length(87384)
            .regex(/^[A-Za-z0-9+/]+==$/)
            .optional(),
          color,
          material: z.enum(['matte', 'satin', 'metal']),
          opacity: z.number().min(0.1).max(1),
        }),
        Dice: z
          .object({ sides: z.int().min(2).max(100), value: z.int().min(1).max(100) })
          .optional(),
        Deck: z
          .object({
            cards: z.array(Card).max(maxCards),
            shuffleOnStart: z.boolean().optional(),
            opening: z.int().min(0).max(20).optional(),
          })
          .optional(),
        Card: z
          .object({
            data: Card,
            faceUp: z.boolean(),
            role: z.enum(duelRoles).optional(),
            showPlayed: z.boolean().optional(),
          })
          .optional(),
        Ownership: z.int().min(0).max(15).optional(),
        Visibility: z.enum(['public', 'owner', 'team', 'gm']).optional(),
        Zone: z
          .object({ width: z.number().min(0.1).max(100), depth: z.number().min(0.1).max(100) })
          .strict()
          .optional(),
        PhysicsBody: z
          .object({
            fixed: z.boolean(),
            shape: z.enum(['box', 'ball']),
            bounce: z.number().min(0).max(1),
            friction: z.number().min(0).max(2),
            vx: z.number().min(-10).max(10),
            vz: z.number().min(-10).max(10),
          })
          .strict()
          .optional(),
        Unit: z
          .object({
            health: z.int().min(0).max(30),
            maxHealth: z.int().min(0).max(30).optional(),
            pattern: patternsSchema.optional(),
            steps: z.int().min(1).max(8),
            range: z.int().min(1).max(8),
            power: z.int().min(1).max(10),
            threshold: z.int().min(1).max(6),
          })
          .strict()
          .optional(),
        Obstacle: z.boolean().optional(),
        Objective: z
          .object({ radius: z.int().min(0).max(3) })
          .strict()
          .optional(),
        Draggable: z.boolean(),
        CustomProperties: z
          .record(id, z.union([number, z.boolean(), z.string().max(256)]))
          .optional(),
      })
      .strict(),
  })
  .strict()
  .superRefine(({ components: c }, ctx) => {
    if (
      (!c.Astra && c.Transform.scale.some((v) => v < 0.1 || v > 8)) ||
      (c.Mesh.kit !== undefined && (c.Mesh.kind !== 'cube' || c.Mesh.triangles !== undefined)) ||
      (c.Mesh.triangles !== undefined && c.Mesh.kind !== 'cube') ||
      (c.Mesh.texture !== undefined && !!(c.Card || c.Deck || c.Dice)) ||
      !!c.Deck !== (c.Mesh.kind === 'deck') ||
      !!c.Card !== (c.Mesh.kind === 'card') ||
      !!c.Dice !== (c.Mesh.kind === 'die') ||
      (c.Dice && c.Dice.value > c.Dice.sides)
    )
      ctx.addIssue({ code: 'custom', message: 'Composants incompatibles avec l’objet' })
  })
export type Entity = z.infer<typeof Entity>

// Collections are separate from a project's editable instances and army profiles.
export const ModelPreset = z
  .strictObject({
    id,
    name,
    object: Entity.optional(),
    profile: Astra.shape.army.shape.profiles.element.optional(),
  })
  .refine(({ object, profile }) => {
    const c = object?.components
    if (!c && !profile) return false
    if (c?.Card || c?.Deck || !!c?.Astra !== !!(profile && object)) return false
    if (!profile) return true
    const m = profile.model
    return (
      (catalog.has(m) || kinds.some((k) => k === m && !['card', 'deck', 'die'].includes(k))) &&
      (!c || (c.Mesh.kit ?? (c.Dice ? 'cube' : c.Mesh.kind)) === m) &&
      (profile.role !== 'figure' || profile.gear.length > 0)
    )
  })
export type ModelPreset = z.infer<typeof ModelPreset>
export const ModelGroups = z.array(
  z.object({
    name,
    models: z.array(z.string()),
    presets: z.array(ModelPreset).optional(),
  }),
)
export type ModelGroup = z.infer<typeof ModelGroups>[number]
const bearing = z.number().min(0).max(360)
const Cell = z
  .object({
    color,
    height: z.number().min(0).max(3),
    slope: z
      .object({
        angle: z.number().min(0).max(60),
        direction: bearing,
        slip: z.number().min(0).max(1),
        split: z.enum(['foot', 'crest']).optional(),
        inset: z.number().min(0).max(3).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
import { terrainCap } from './terrainOutline'
export { terrainCap }
export const terrainLimit = 48
export const terrainMaterials = [
  'classic',
  'grass',
  'sand',
  'rock',
  'wood',
  'paving',
  'water',
  'plain',
] as const
export const Track = z
  .object({
    kind: z.enum(['loop', 'eight', 'wave', 'path', 'area']),
    points: z.array(vec).min(2).max(64).optional(),
    scaleX: z.number().min(0.05).max(20).optional(),
    scaleZ: z.number().min(0.05).max(20).optional(),
    smooth: z.boolean().optional(),
    closed: z.boolean().optional(),
    thickness: z.number().min(0.02).max(6).optional(),
    texture: z.enum(terrainMaterials).optional(),
    finish: TerrainFinish.optional(),
    tint: color.optional(),
    repeat: z.number().min(0.1).max(12).optional(),
    name: name.optional(),
    x: z.number().min(-40).max(40),
    z: z.number().min(-40).max(40),
    base: z.number().min(0).max(6),
    direction: bearing,
    radius: z.number().min(0.05).max(32),
    width: z.number().min(0.05).max(16),
  })
  .strict()
  .refine((t) => {
    const p = t.points
    if (t.kind !== 'path' && t.kind !== 'area') return !p
    if (!p || p.some((v) => v.some((x) => Math.abs(x * t.radius) > 100))) return false
    if (t.kind === 'area') return !!terrainCap(p)
    if (t.closed && p.length < 3) return false
    return p.every(([x, , z], i) => {
      if (!i && !t.closed) return true
      const a = p.at(i - 1)!
      return Math.hypot(a[0] - x, a[2] - z) > 0.001
    })
  }, 'Invalid terrain outline')
export type TerrainTrack = z.infer<typeof Track>
export const Board = z.object({
  tracks: z.array(Track).max(terrainLimit).optional(),
  cols: z.int().min(2).max(24),
  rows: z.int().min(2).max(24),
  grid: z.enum(['square', 'hex', 'none']),
  color,
  thickness: z.number().min(0.1).max(2),
  blockSight: z.boolean().optional(),
  cmPerCell: z.number().min(0.1).max(1000).optional(),
  cellSize: z.number().min(0.5).max(3),
  terrain: z.record(z.string().regex(/^\d{1,2},\d{1,2}$/), Cell),
})
export type Board = z.infer<typeof Board>
export const triggers = [
  'roll',
  'move',
  'draw',
  'play',
  'end',
  'claim',
  'flip',
  'shuffle',
  'discard',
  'deal',
  'phase',
  'reveal',
  'pulse',
] as const
export const effects = [
  'add',
  'score',
  'gain',
  'heal',
  'damage',
  'advance',
  'win',
  'message',
  'set',
  'multiply',
  'drawCard',
  'nextPhase',
  'reject',
] as const
export const RuleNode = z.object({
  id,
  x: number,
  y: number,
  kind: z.enum(['event', 'condition', 'effect']),
  trigger: z.enum(triggers),
  effect: z.enum(effects),
  source: z.enum([
    'constant',
    'die',
    'points',
    'gold',
    'health',
    'enemyHealth',
    'progress',
    'territories',
    'control',
    'rivals',
    'variable',
    'phase',
    'handSize',
    'matches',
    'stock',
    'cardUsed',
    'repeated',
    'turn',
  ]),
  value: number,
  key: id,
  op: z.enum(['>=', '<=', '=', '>', '<']),
  text: z.string().max(120),
})
export type RuleNode = z.infer<typeof RuleNode>
export const Graph = z
  .object({
    nodes: z.array(RuleNode).max(100),
    edges: z.array(z.object({ source: id, target: id })).max(150),
  })
  .superRefine(({ nodes, edges }, ctx) => {
    const map = new Map(nodes.map((n) => [n.id, n]))
    const visited = new Map<string, number>(),
      stack = new Set<string>()
    function invalid(key: string, depth = 0): boolean {
      if (stack.has(key) || depth > 32 || !map.has(key)) return true
      if ((visited.get(key) ?? -1) >= depth) return false
      stack.add(key)
      for (const e of edges)
        if (
          e.source === key &&
          (map.get(e.target)?.kind === 'event' || invalid(e.target, depth + 1))
        )
          return true
      stack.delete(key)
      visited.set(key, depth)
      return false
    }
    if (
      nodes.length !== map.size ||
      edges.some((e) => !map.has(e.source) || !map.has(e.target)) ||
      nodes.some((n) => invalid(n.id))
    )
      ctx.addIssue({ code: 'custom', message: 'Graphe invalide, cyclique ou trop profond' })
  })
export type Graph = z.infer<typeof Graph>
const player = z.object({ name, color, health: number, gold: number, team: name.optional() })
// The built-in duel has a public, fixed layout. Reject incomplete imports before
// the editor, the server or a replay attempts to use the six card slots.
function duelLayout(entities: Entity[]) {
  const deck = entities.find((e) => e.id === 'draw')?.components.Deck
  if (
    entities.length !== 7 ||
    !deck?.shuffleOnStart ||
    deck.opening !== 0 ||
    deck.cards.length !== 48 ||
    entities.some(
      (e) => e.hidden || !e.locked || (e.components.Visibility ?? 'public') !== 'public',
    )
  )
    return false
  const pack = [...deck.cards]
  for (const seat of [0, 1]) {
    for (const role of duelRoles) {
      const slot = entities.find((e) => e.id === role + '-' + seat)?.components
      if (slot?.Ownership !== seat || slot.Card?.role !== role || !slot.Card.faceUp) return false
      if (role !== 'attack') pack.push(slot.Card.data)
    }
  }
  return (
    new Set(pack.map((c) => c.name)).size === 52 &&
    pack.every(
      (c) => /^(?:[2-9]|10|[JQKA])[♠♥♦♣]$/u.test(c.name) && c.name === String(c.rank) + c.family,
    )
  )
}

export const TableTeams = z.array(z.enum(teamNames)).min(4).max(6)
export const GameDefinition = z
  .object({
    schemaVersion: z.literal(1),
    metadata: z.object({ name, description: z.string().max(1000) }),
    board: Board,
    entities: z.array(Entity).max(250),
    players: z.array(player).min(2).max(16),
    variables: z.record(id, number),
    rules: Graph,
    settings: z.object({
      turns: z.boolean(),
      series: z.enum(['path', 'arcane', 'kingdom', 'ether']).optional(),
      duel: z.literal(true).optional(),
      edition: z.enum(titles).optional(),
      teams: TableTeams.optional(),
      variant: Variant.optional(),
      workshop: workshopSchema.optional(),
      campaign: Campaign.optional(),
      astra: Astra.optional(),
      scenery: SceneryPlan.optional(),
      actions: z.int().min(1).max(10).optional(),
      gameMaster: z.boolean().optional(),
      phases: z.array(name).min(1).max(20).optional(),
      seed: z.int().min(1).max(2147483647),
      path: z.array(vec).max(576),
      bonuses: z.record(z.string().regex(/^\d{1,3}$/), number),
      claimCost: z.int().min(0).max(100),
      startingHand: z.int().min(0).max(10),
    }),
  })
  .strict()
  .superRefine((d, ctx) => {
    const { series } = d.settings
    if (series) {
      const owned = (seat: number) => d.entities.filter((e) => e.components.Ownership === seat)
      if (
        d.settings.astra ||
        d.settings.duel ||
        d.settings.edition ||
        d.settings.workshop ||
        d.settings.scenery ||
        d.settings.gameMaster ||
        !d.settings.turns ||
        d.rules.nodes.length ||
        d.players.length > (series === 'path' ? 4 : 2) ||
        d.entities.some(
          (e) =>
            e.hidden ||
            e.locked ||
            (e.components.Visibility && e.components.Visibility !== 'public'),
        ) ||
        (series === 'path' &&
          (d.settings.path.length < 2 ||
            !d.entities.some((e) => e.components.Dice?.sides === 6) ||
            d.players.some(
              (_, i) => !owned(i).some((e) => e.components.CustomProperties?.runner),
            ))) ||
        (series === 'arcane' &&
          d.players.some((_, i) => !owned(i).some((e) => e.components.Deck))) ||
        (series === 'kingdom' &&
          (d.board.cols !== 7 ||
            d.board.rows !== 5 ||
            d.entities.length > 40 ||
            d.players.some(
              (_, i) => !owned(i).some((e) => e.components.Mesh.kind === 'castle'),
            ))) ||
        (series === 'ether' &&
          (d.settings.actions !== 2 ||
            d.board.cols !== 9 ||
            d.board.rows !== 7 ||
            d.entities.filter((e) => e.components.Objective).length !== 3 ||
            d.players.some((_, i) => !owned(i).some((e) => e.components.Unit))))
      ) {
        ctx.addIssue({ code: 'custom', message: 'Invalid table scenario' })
      }
    }
    if (d.settings.astra) {
      const errors = astraDependencies(
        d.settings.astra,
        d.board,
        d.entities,
        (n) => catalog.has(n) || kinds.some((k) => k === n && !['card', 'deck', 'die'].includes(k)),
      )
      if (
        d.settings.edition ||
        d.settings.duel ||
        d.settings.gameMaster ||
        d.settings.workshop ||
        !d.settings.turns ||
        d.board.grid === 'none' ||
        d.rules.nodes.length
      )
        errors.push('Incompatible wargame configuration')
      if (errors.length)
        ctx.addIssue({
          code: 'custom',
          message: errors.slice(0, 8).join(' · '),
        })
    } else if (d.entities.some((e) => e.components.Astra))
      ctx.addIssue({ code: 'custom', message: 'Missing wargame books' })
    const w = d.settings.workshop
    if (w) {
      const valid = mechanicOptions(d)
      const rewards = [
        ...w.laws.flatMap((l) => l.then),
        ...w.stories.flatMap((x) => x.choices.map((c) => c.reward)),
      ]
      const checks = [
        ...w.laws.flatMap((l) => l.tests),
        ...w.stories.flatMap((x) => x.choices.flatMap((c) => c.tests)),
      ]
      if (
        w.laws.some((l) => !valid.events.includes(l.on) || (l.card && l.on !== 'play')) ||
        rewards.some(
          (r) =>
            !valid.effects.includes(r.kind) ||
            (r.kind === 'draw' && r.amount < 1) ||
            (['win', 'defeat'].includes(r.kind) && !['self', 'opponent'].includes(r.target)),
        ) ||
        checks.some((t) => !valid.stats.includes(t.stat)) ||
        w.skills.some((k) =>
          ['restore', 'blast'].includes(k.effect) ? !valid.area : !valid.effects.includes(k.effect),
        ) ||
        (w.riposte &&
          !valid.free &&
          !['rift', 'citadels', 'armada', 'basalt'].includes(d.settings.edition ?? ''))
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Cette mécanique est incompatible avec le modèle choisi.',
        })
    }
    if (
      w?.steps.length &&
      (d.settings.edition ||
        d.settings.duel ||
        !d.settings.turns ||
        w.steps.length !== d.settings.phases?.length)
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Chaque phase doit correspondre à une étape de jeu en tour par tour.',
      })
    const template = d.settings.duel ? 'duel' : d.settings.edition
    if (d.settings.variant && (!template || !validVariant(template, d.settings.variant)))
      ctx.addIssue({ code: 'custom', message: 'Option de variante invalide pour ce modèle.' })
    if (
      d.settings.teams &&
      (!d.settings.edition ||
        !supportsTeams(d.settings.edition, d.players.length) ||
        !balancedTeams(d.settings.teams, d.players.length))
    )
      ctx.addIssue({ code: 'custom', message: 'Ce jeu demande deux ou trois équipes équilibrées.' })
    if (
      isCampaign(d.settings.edition)
        ? d.settings.campaign?.mode !== d.settings.edition ||
          d.board.grid !== 'square' ||
          d.board.cols !== 9 ||
          d.board.rows !== 9
        : !!d.settings.campaign
    )
      ctx.addIssue({ code: 'custom', message: 'Scénario incompatible avec ce jeu' })
    if (
      d.settings.edition &&
      (d.settings.duel ||
        !d.settings.turns ||
        d.settings.gameMaster ||
        d.players.length > collection[d.settings.edition].max ||
        d.entities.length ||
        d.rules.nodes.length)
    )
      ctx.addIssue({ code: 'custom', message: 'Configuration de jeu invalide' })
    if (
      d.settings.duel &&
      (!d.settings.turns ||
        d.settings.gameMaster ||
        d.players.length !== 2 ||
        !duelLayout(d.entities))
    )
      ctx.addIssue({ code: 'custom', message: 'Plateau de duel invalide' })
    if (
      new Set(d.entities.map((e) => e.id)).size !== d.entities.length ||
      d.entities.some((e) => (e.components.Ownership ?? 0) >= d.players.length)
    )
      ctx.addIssue({ code: 'custom', message: 'Identifiant en double ou propriétaire absent' })
  })
export type GameDefinition = z.infer<typeof GameDefinition>
export const GameAction = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('deployment'),
    kind: z.enum(['place', 'reserve', 'default', 'ready']),
    revision: z.number().int().nonnegative(),
    id: z.string().min(1).max(64).optional(),
    dest: z.number().int().min(0).max(1151).optional(),
  }),
  AstraAction,
  z.object({ type: z.literal('move'), id, position: vec }).strict(),
  z.object({ type: z.literal('pulse'), id, target: id }).strict(),
  z.object({ type: z.literal('claim'), id }).strict(),
  z.object({ type: z.literal('end') }).strict(),
  z.strictObject({
    type: z.literal('choose'),
    index: z.int().min(0).max(511),
    input: z.string().max(80).optional(),
  }),
  z.strictObject({
    type: z.literal('craft'),
    kind: z.enum(['role', 'learn', 'skill', 'dialogue', 'reply']),
    index: z.int().min(-1).max(249),
    source: id.optional(),
    target: id.optional(),
  }),
  z.strictObject({ type: z.literal('gale'), choice: z.enum(['recover', 'counter']) }),
  z.strictObject({ type: z.literal('duel'), choice: z.enum(['strike', 'guard', 'again']) }),
  z.object({ type: z.literal('phase') }).strict(),
  z
    .object({
      type: z.literal('discard'),
      index: z
        .int()
        .min(0)
        .max(maxCards - 1),
    })
    .strict(),
  z.object({ type: z.literal('deal'), id }).strict(),
  z.object({ type: z.literal('reveal'), id }).strict(),
  z
    .object({
      type: z.literal('play'),
      index: z
        .int()
        .min(0)
        .max(maxCards - 1),
    })
    .strict(),
  ...(['roll', 'draw', 'flip', 'shuffle'] as const).map((type) =>
    z.object({ type: z.literal(type), id }).strict(),
  ),
])
export type GameAction = z.infer<typeof GameAction>
export type GameEvent = AstraEvent & {
  audience?: number[]
  enemies?: import('./tableLayout').EnemyStep[]
  dice?: import('./tableLayout').PublicRoll[]
  dieId?: string
  pieceId?: string
  pulse?: { from: Vec; to: Vec; damage: number; target: string }
  type: GameAction['type']
  revision: number
  player: number
  message: string
  trace: string[]
}
export type GameState = {
  series?: GameDefinition['settings']['series']
  astra?: {
    deployment?: { roster: Entity[] }
    scouting?: boolean
    allocation?: import('./keywordRules').Allocation
    books: Astra
    cols: number
    hex: boolean
    stats: Record<string, FigureState>
  }
  match?: Match
  duel?: true
  runtime?: Runtime
  duelVariant?: Variant
  ruleCounts?: number[]
  entities: Entity[]
  players: (GameDefinition['players'][number] & {
    hand: Card[]
    recharges?: number
    points: number
    progress: number
  })[]
  variables: Record<string, number>
  gameMaster: boolean
  phases: string[]
  phase: number
  turn: number
  active: number
  revision: number
  seed: number
  winner: number | null
  actions?: { remaining: number; limit: number }
  used: string[]
  blockedActions?: GameAction['type'][]
  played?: ({ player: number } & Pick<Card, 'name' | 'family' | 'rank'>)[]
  events: GameEvent[]
}
export type GameSnapshot = { versionId: string; state: GameState }
export type GameVersion = Readonly<{ id: string; createdAt: string; definition: GameDefinition }>
export const maxBytes = 2_000_000
// Upgrade only the four former built-in titles. Keep author-defined titles intact.
export function gameDisplayName(title: string) {
  return title.replace(/^Astra · (Mist crossing|Twin banners|Beacon run|First light)$/, '$1')
}

export function parseProject(input: unknown): GameDefinition {
  if (
    input &&
    typeof input === 'object' &&
    'schemaVersion' in input &&
    input.schemaVersion === 0 &&
    'entities' in input &&
    Array.isArray(input.entities)
  ) {
    input = {
      ...input,
      schemaVersion: 1,
      entities: input.entities.map((e) => ({ hidden: false, locked: false, ...e })),
    }
  }
  const result = GameDefinition.safeParse(input)
  if (!result.success) {
    const err = result.error.issues[0]
    throw Error('Projet invalide · ' + err.path.join('.') + ' · ' + err.message)
  }
  if (new TextEncoder().encode(JSON.stringify(result.data)).length > maxBytes)
    throw Error('Projet trop volumineux · maximum 2 Mo')
  if (result.data.settings.astra)
    result.data.metadata.name = gameDisplayName(result.data.metadata.name)
  return result.data
}
export function fromJSON(text: string) {
  if (new TextEncoder().encode(text).length > maxBytes) throw Error('Le fichier dépasse 2 Mo')
  return parseProject(JSON.parse(text))
}

// A plan is data. Every reference is resolved against a private working copy.
const itemFields = {
  id,
  name,
  position: vec.default([0, 0, 0]),
  owner: z.int().min(0).max(15).optional(),
}
export const Command = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('createBoard'), board: Board }),
  z.strictObject({
    op: z.literal('createEntity'),
    ...itemFields,
    kind: z.enum(kinds),
    color: color.optional(),
  }),
  z.strictObject({
    op: z.literal('updateEntity'),
    id,
    name: name.optional(),
    group: name.optional(),
    position: vec.optional(),
    color: color.optional(),
    hidden: z.boolean().optional(),
    locked: z.boolean().optional(),
  }),
  z.strictObject({
    op: z.literal('createComponent'),
    id,
    components: Entity.shape.components.partial(),
  }),
  z.strictObject({ op: z.literal('createVariable'), key: id, value: number }),
  z.strictObject({ op: z.literal('createRule'), graph: Graph }),
  z.strictObject({
    op: z.literal('createDeck'),
    ...itemFields,
    cards: z.array(Card).max(maxCards),
  }),
  z.strictObject({ op: z.literal('createCard'), ...itemFields, card: Card }),
  z.strictObject({
    op: z.literal('createTeam'),
    name,
    seats: z.array(z.int().min(0).max(15)).min(1).max(16),
  }),
  z.strictObject({ op: z.literal('createPhase'), name }),
  z.strictObject({
    op: z.literal('createTerrain'),
    i: z.int().nonnegative(),
    j: z.int().nonnegative(),
    cell: Cell,
  }),
  z.strictObject({
    op: z.literal('createVictoryCondition'),
    id,
    trigger: z.enum(triggers),
    source: RuleNode.shape.source,
    key: id.default('score'),
    opTest: RuleNode.shape.op.default('>='),
    value: number,
  }),
  z.strictObject({ op: z.literal('validateGame') }),
  z.strictObject({
    op: z.literal('simulateGame'),
    seed: z.int().min(1).max(2147483647).optional(),
    actions: z.array(GameAction).max(128),
  }),
])
export const Plan = z.array(Command).min(1).max(64)
export type Plan = z.infer<typeof Plan>
export * from './space'
