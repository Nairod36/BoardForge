import type { RuleNode } from '@tableverse/game-schema'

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
