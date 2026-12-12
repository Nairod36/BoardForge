import type { Graph, RuleNode, GameAction } from '@tableverse/game-schema'

export function node(kind: RuleNode['kind'], id: string, x: number, y: number): RuleNode {
  return {
    kind,
    id,
    x,
    y,
    trigger: 'roll',
    source: kind === 'condition' ? 'die' : 'constant',
    op: '>=',
    value: 1,
    key: 'score',
    effect: 'score',
    text: 'Bien joué !',
  }
}
// Nodes are declarative. Only these two engine callbacks can access the game.
export function run(
  graph: Graph,
  event: GameAction['type'],
  read: (n: RuleNode) => number,
  apply: (n: RuleNode, value: number) => void,
) {
  const trace: string[] = [],
    visited = new Set<string>()
  let budget = 128
  function execute(n: RuleNode, depth: number) {
    if (depth > 32 || --budget < 0) throw Error('Limite de calcul des règles atteinte')
    if (visited.has(n.id)) return
    visited.add(n.id)
    const a = read(n),
      b = n.value
    if (n.kind === 'condition') {
      const ok = { '=': a === b, '>': a > b, '<': a < b, '>=': a >= b, '<=': a <= b }[n.op]
      trace.push([a, n.op, b, ok ? '✓' : '×'].join(' '))
      if (!ok) return
    } else if (n.kind === 'effect') {
      apply(n, a)
      trace.push(n.effect + ' ' + a)
    } else trace.push(n.trigger)
    for (const e of graph.edges)
      if (e.source === n.id) {
        const next = graph.nodes.find((x) => x.id === e.target)
        if (!next) throw Error('Connexion sans destination')
        execute(next, depth + 1)
      }
  }
  for (const n of graph.nodes) if (n.kind === 'event' && n.trigger === event) execute(n, 0)
  return trace
}
