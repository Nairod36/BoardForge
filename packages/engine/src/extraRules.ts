import { allied, type GameState, type Move, type ExtraRule } from '@tableverse/game-schema'
import { finish, take } from './editionHelpers'

// Additional rules are bounded data. They run once per accepted action, never recursively.
// Public counters must never depend on a concealed card (a bid, a draft pick or a poker swap).
export function applyExtras(
  prev: GameState,
  s: GameState,
  move: Move,
  duelAction?: 'strike' | 'guard',
) {
  const m = s.match!,
    prior = prev.match!,
    actor = prev.active
  const rules = (m?.variant ?? s.duelVariant)?.rules
  if (!rules?.length || s.winner !== null) return ''
  const counts = (s.ruleCounts ??= rules.map(() => 0))
  const gained = s.players[actor].points > prev.players[actor].points
  const next = s.active
  const moved = move.from !== undefined && move.cell !== undefined
  const test = (r: ExtraRule) => {
    if (r.minPoints && s.players[actor].points < r.minPoints) return false
    if (r.cell !== -1 && move.cell !== r.cell) return false
    if (r.card !== -1 && move.card !== r.card) return false
    switch (r.event) {
      case 'action':
        return true
      case 'strike':
      case 'guard':
        return r.event === duelAction
      case 'drop':
        return (
          move.kind === 'drop' ||
          (['garden', 'boxes', 'mills'].includes(m.id) &&
            move.from === undefined &&
            !move.kind &&
            move.cell !== undefined)
        )
      case 'card':
        return move.card !== undefined
      case 'round':
        return m.round > prior.round
      case 'draw':
        return move.label === 'Piocher'
      case 'pass':
        return move.label === 'Passer'
      case 'gain':
        return gained
      case 'last':
        return m.hands[actor].length === 1 && prior.hands[actor].length > 1
      case 'move':
        return moved && !move.kind
      default:
        return move.kind === r.event
    }
  }
  const notes: string[] = []
  for (const [k, r] of rules.entries()) {
    if (!test(r) || ++counts[k] % r.every !== 0) continue
    if (r.effect === 'win') {
      if (m) finish(s, [actor])
      else s.winner = actor
      notes.push('objectif atteint')
      break
    }
    if (r.effect === 'reverse') {
      if (m.classic?.debt) continue
      m.classic!.direction! *= -1
      if (s.active !== actor)
        s.active = (actor + m.classic!.direction! + s.players.length) % s.players.length
      notes.push('sens inversé')
      continue
    }
    if (r.effect === 'again') {
      if (!m.classic?.pending && !m.classic?.debt) {
        s.active = actor
        notes.push('rejouez')
      }
      continue
    }
    for (const [i, p] of s.players.entries()) {
      const sameTeam = m ? allied(m, i, actor) : i === actor
      if (
        r.target === 'actor'
          ? i !== actor
          : r.target === 'next'
            ? i !== next
            : r.target === 'allies'
              ? !sameTeam
              : sameTeam
      )
        continue
      if (r.effect === 'draw') {
        let n = 0
        while (n < r.amount && take(s, m, i)) n++
        if (m.classic?.exposed === i && m.hands[i].length !== 1) delete m.classic!.exposed
        notes.push('J' + (i + 1) + ' pioche ' + n)
      } else {
        const d = r.effect === 'points' ? r.amount : -r.amount
        if (m) {
          const bonus = (m.rulePoints ??= s.players.map(() => 0))
          bonus[i] += d
        }
        p.points += d
        notes.push('J' + (i + 1) + (d > 0 ? ' +' : ' ') + d + ' pts')
      }
    }
  }
  return notes.length ? ' · ' + notes.slice(0, 4).join(' · ') : ''
}
