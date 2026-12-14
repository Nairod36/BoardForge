import { Plan, parseProject, type GameDefinition, type RuleNode } from '@tableverse/game-schema'
import { act, start } from '@tableverse/engine'
import { entity } from '@tableverse/asset-library'

export interface CreationProvider {
  propose(
    prompt: string,
    definition: Readonly<GameDefinition>,
    signal: AbortSignal,
  ): Promise<unknown>
}
export function prepare(source: GameDefinition, raw: unknown) {
  const result = Plan.safeParse(raw)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw Error('Commande invalide · ' + issue.path.join('.') + ' · ' + issue.message)
  }
  let draft = structuredClone(source),
    cost = 0
  const log: string[] = []
  function item(id: string) {
    const e = draft.entities.find((e) => e.id === id)
    if (!e) throw Error('Objet introuvable · ' + id)
    return e
  }
  for (const c of result.data) {
    switch (c.op) {
      case 'createBoard':
        draft.board = c.board
        break
      case 'createCard':
      case 'createDeck':
      case 'createEntity': {
        const e = entity(
          c.op === 'createDeck' ? 'deck' : c.op === 'createCard' ? 'card' : c.kind,
          c.position,
        )
        e.name = c.name
        e.id = c.id
        if (c.owner !== undefined) e.components.Ownership = c.owner
        if (c.op === 'createDeck') e.components.Deck = { cards: c.cards }
        if (c.op === 'createCard') e.components.Card = { data: c.card, faceUp: false }
        if (c.op === 'createEntity' && c.color) e.components.Mesh.color = c.color
        draft.entities.push(e)
        break
      }
      case 'updateEntity': {
        const e = item(c.id)
        if (c.name) e.name = c.name
        if (c.group) e.group = c.group
        if (c.position) e.components.Transform.position = c.position
        if (c.color) e.components.Mesh.color = c.color
        if (c.hidden !== undefined) e.hidden = c.hidden
        if (c.locked !== undefined) e.locked = c.locked
        break
      }
      case 'createComponent':
        Object.assign(item(c.id).components, c.components)
        break
      case 'createTeam':
        for (const seat of c.seats) {
          if (!draft.players[seat]) throw Error('Siège inconnu')
          draft.players[seat].team = c.name
        }
        break
      case 'createVariable':
        if (Object.hasOwn(draft.variables, c.key)) throw Error('Variable déjà définie')
        draft.variables[c.key] = c.value
        break
      case 'createRule':
        draft.rules.nodes.push(...c.graph.nodes)
        draft.rules.edges.push(...c.graph.edges)
        break
      case 'createPhase':
        ;(draft.settings.phases ??= []).push(c.name)
        break
      case 'createTerrain':
        if (c.i >= draft.board.cols || c.j >= draft.board.rows) throw Error('Case hors plateau')
        draft.board.terrain[c.i + ',' + c.j] = c.cell
        break
      case 'createVictoryCondition': {
        const x = Math.max(0, ...draft.rules.nodes.map((n) => n.x + 300))
        const event: RuleNode = {
          id: c.id,
          x,
          y: 0,
          kind: 'event',
          trigger: c.trigger,
          effect: 'win',
          source: c.source,
          key: c.key,
          op: c.opTest,
          value: c.value,
          text: '',
        }
        const condition = { ...event, id: c.id + '_test', kind: 'condition' as const, y: 145 }
        const win = { ...event, id: c.id + '_win', kind: 'effect' as const, y: 290 }
        draft.rules.nodes.push(event, condition, win)
        draft.rules.edges.push(
          { source: event.id, target: condition.id },
          { source: condition.id, target: win.id },
        )
        break
      }
      case 'simulateGame': {
        cost += c.actions.length + 1
        if (cost > 129) throw Error('Budget de simulation dépassé')
        const valid = parseProject(draft)
        let state = start(valid, c.seed)
        for (const action of c.actions) state = act(valid, state, action)
        log.push(
          'Simulation · tour ' +
            state.turn +
            ' · ' +
            state.revision +
            ' actions · ' +
            (state.winner === null
              ? 'en cours'
              : (state.match?.mission?.reason ??
                'victoire de ' + state.players[state.winner].name)),
        )
        break
      }
      case 'validateGame':
        draft = parseProject(draft)
        log.push('Projet valide')
        break
    }
  }
  const next = parseProject(draft)
  return { next, log, operations: result.data.length }
}
export async function propose(
  provider: CreationProvider,
  prompt: string,
  source: GameDefinition,
  signal: AbortSignal,
) {
  const reply = await provider.propose(prompt, structuredClone(source), signal)
  signal.throwIfAborted()
  return prepare(source, reply)
}
