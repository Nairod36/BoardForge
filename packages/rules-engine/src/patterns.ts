import type { Graph, RuleNode } from '@tableverse/game-schema'
import { node } from './node'

type Step = Pick<RuleNode, 'kind'> &
  Partial<Pick<RuleNode, 'trigger' | 'effect' | 'op' | 'source' | 'value' | 'text'>>
const on = (trigger: RuleNode['trigger']): Step => ({ kind: 'event', trigger })
const when = (source: RuleNode['source'], value: number, op: RuleNode['op'] = '>='): Step => ({
  kind: 'condition',
  source,
  value,
  op,
})
const apply = (
  effect: RuleNode['effect'],
  value = 1,
  source: RuleNode['source'] = 'constant',
): Step => ({ kind: 'effect', effect, value, source })
const win = apply('win')
const reject = (text: string): Step => ({ ...apply('reject'), text })
type Pattern = {
  name: string
  hint: string
  field?: string
  initial?: number
  steps: (v: number) => Step[]
}

export const patterns: Record<string, Pattern> = {
  match: {
    name: 'Famille ou valeur',
    hint: 'Une carte libre doit correspondre à la famille ou à la valeur précédente. Sans famille, elle sert de joker.',
    steps: () => [
      on('play'),
      when('matches', 0, '='),
      reject('Choisissez la même famille ou la même valeur.'),
    ],
  },
  freeEnd: {
    name: 'Correspondance avec pioche',
    hint: 'Jouez la même famille ou valeur. Quand la pioche est vide, toute carte est permise.',
    steps: () => [
      on('play'),
      when('stock', 1),
      when('matches', 0, '='),
      reject('Choisissez la même famille ou la même valeur.'),
    ],
  },
  singlePlay: {
    name: 'Jouer ou piocher',
    hint: 'Interdit de jouer après avoir pioché ou joué dans ce tour.',
    steps: () => [on('play'), when('cardUsed', 1), reject('Terminez votre tour avant de rejouer.')],
  },
  singleDraw: {
    name: 'Pioche unique',
    hint: 'Interdit de piocher après avoir pioché ou joué dans ce tour.',
    steps: () => [on('draw'), when('cardUsed', 1), reject('Terminez votre tour avant de piocher.')],
  },
  noDeal: {
    name: 'Distribution initiale uniquement',
    hint: 'Bloque les distributions manuelles en cours de partie.',
    steps: () => [on('deal'), reject('Les mains sont distribuées au départ.')],
  },
  once: {
    name: 'Une carte par tour',
    hint: 'Interdit de jouer deux cartes pendant le même tour.',
    steps: () => [on('play'), when('repeated', 1), reject('Terminez votre tour avant de rejouer.')],
  },
  keep: {
    name: 'Sans défausse',
    hint: 'Les cartes doivent être jouées pour quitter la main.',
    steps: () => [on('discard'), reject('La défausse est interdite.')],
  },
  empty: {
    name: 'Dernière carte',
    hint: 'Jouer sa dernière carte donne la victoire.',
    steps: () => [on('play'), when('handSize', 0, '='), win],
  },
  tricks: {
    name: 'Course aux cartes',
    hint: 'Chaque carte jouée rapporte un point. Atteignez le score choisi pour gagner.',
    field: 'Score à atteindre',
    initial: 5,
    steps: (v) => [on('play'), apply('score'), when('points', v), win],
  },
  restore: {
    name: 'Soin à la pioche',
    hint: 'Chaque pioche rend des points de vie au joueur actif.',
    field: 'Points de vie',
    initial: 1,
    steps: (v) => [on('draw'), apply('heal', v)],
  },
  duel: {
    name: 'Duel de cartes',
    hint: 'Gagnez si la carte jouée ramène la vie du prochain adversaire à zéro.',
    steps: () => [on('play'), when('enemyHealth', 0, '<='), win],
  },
  relay: {
    name: 'Contrôle de zone',
    hint: 'Chaque relais contrôlé rapporte un point en fin de tour. Le score choisi donne la victoire.',
    field: 'Score à atteindre',
    initial: 5,
    steps: (v) => [on('end'), apply('score', 1, 'control'), when('points', v), win],
  },
  last: {
    name: 'Dernier camp',
    hint: 'Gagnez après une impulsion si aucune unité adverse visible ne reste en jeu.',
    steps: () => [on('pulse'), when('rivals', 0, '='), win],
  },
  regions: {
    name: 'Conquête',
    hint: 'Gagnez en prenant le nombre de territoires choisi.',
    field: 'Territoires',
    initial: 4,
    steps: (v) => [on('claim'), when('territories', v), win],
  },
  roll: {
    name: 'Dé gagnant',
    hint: 'Un lancer égal ou supérieur au seuil rapporte un point.',
    field: 'Seuil du dé',
    initial: 5,
    steps: (v) => [on('roll'), when('die', v), apply('score')],
  },
  race: {
    name: 'Course au dé',
    hint: 'Le résultat de chaque dé augmente le score. Atteignez le seuil pour gagner.',
    field: 'Score à atteindre',
    initial: 20,
    steps: (v) => [on('roll'), apply('score', 1, 'die'), when('points', v), win],
  },
  income: {
    name: 'Revenu par tour',
    hint: 'En fin de tour, le joueur reçoit des ressources.',
    field: 'Ressources',
    initial: 2,
    steps: (v) => [on('end'), apply('gain', v)],
  },
  wealth: {
    name: 'Fortune',
    hint: 'Terminez votre tour avec assez de ressources pour gagner.',
    field: 'Ressources',
    initial: 10,
    steps: (v) => [on('end'), when('gold', v), win],
  },
}

// Expand into ordinary nodes and edges, so editing and replay require no template registry.
export function appendPattern(g: Graph, key: string, value: number, uid: () => string) {
  if (!Object.hasOwn(patterns, key) || !Number.isInteger(value) || value < 1 || value > 10000)
    throw Error('Modèle invalide')
  const steps = patterns[key].steps(value)
  if (g.nodes.length + steps.length > 100 || g.edges.length + steps.length - 1 > 150)
    throw Error('Limite du graphe atteinte')
  let x = 40,
    y = 40
  while (
    g.nodes.some((n) => Math.abs(x - n.x) < 218 && n.y >= y - 120 && n.y < y + steps.length * 130)
  ) {
    x += 240
    if (x > 1020) {
      x = 40
      y += 550
    }
  }
  const nodes = steps.map((s, i) => ({ ...node(s.kind, uid(), x, y + i * 130), ...s }))
  g.nodes.push(...nodes)
  nodes.slice(1).forEach((n, i) => g.edges.push({ source: nodes[i].id, target: n.id }))
  return nodes[0].id
}
