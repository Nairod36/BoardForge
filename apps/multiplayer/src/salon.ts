import { randomInt } from 'node:crypto'
import {
  parseProject,
  type Team,
  type GameDefinition,
  type GameState,
} from '@tableverse/game-schema'
import { tableBytes, tableLimit } from '@tableverse/networking'
import { startMatch } from '@tableverse/engine'

// This neutral table has no rules or secret state. It is never playable.
function emptyTable(): GameDefinition {
  const colors = [
    '#aa8aff',
    '#58dfba',
    '#ffb873',
    '#82cfff',
    '#f797ba',
    '#e5ce6f',
    '#72dcf2',
    '#cc92fc',
  ]
  return {
    schemaVersion: 1,
    metadata: { name: 'Table libre', description: '' },
    board: {
      cols: 8,
      rows: 6,
      grid: 'none',
      color: '#26625d',
      thickness: 0.22,
      cellSize: 1,
      terrain: {},
    },
    players: Array.from({ length: tableLimit }, (_, i) => ({
      name: 'Joueur ' + (i + 1),
      color: colors[i % colors.length],
      health: 20,
      gold: 0,
    })),
    entities: [],
    variables: {},
    rules: { nodes: [], edges: [] },
    settings: { turns: false, seed: 1, startingHand: 0, path: [], bonuses: {}, claimCost: 0 },
  }
}

export function prepareTable(
  raw: unknown,
  waiting: boolean,
  revision = 0,
  teams?: Team[] | 'preset',
  previous?: GameState,
) {
  if (!waiting && (!raw || Buffer.byteLength(JSON.stringify(raw)) > tableBytes))
    throw Error('Projet invalide')
  const definition = waiting ? emptyTable() : parseProject(raw)
  // Team visibility is a table choice. A shared project cannot turn it on silently.
  if (teams !== 'preset') {
    delete definition.settings.teams
    if (teams) definition.settings.teams = teams
  }
  const { game } = startMatch(definition, () => randomInt(1, 2147483647), previous, tableBytes)
  // Revisions never repeat within a room, including across different games.
  game.revision = revision
  return { definition, game }
}
