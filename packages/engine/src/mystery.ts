import { dossier, type Match, type GameState } from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'
const facts = (k: number) => [Math.floor(k / 16), 4 + (Math.floor(k / 4) % 4), 8 + (k % 4)]
export const evidence = (k: number) =>
  dossier((k % 4) * 4 ** (2 - Math.floor(k / 4)))[Math.floor(k / 4)]
export function openCase(s: GameState, m: Match) {
  const p = m.parlor!
  const facts = range(12)
  p.secret = [0, 4, 8].map((i) => shuffle(s, facts.slice(i, i + 4))[0])
  const deck = shuffle(
    s,
    facts.filter((x) => !p.secret!.includes(x)),
  )
  deck.forEach((c, i) => m.hands[i % m.hands.length].push(c))
  p.notes = m.hands.map((h) => h.slice())
  p.eliminated = []
  p.phase = 'Explorer ou accuser'
  m.tokens = m.hands.map((_, i) => i % 4)
}
export function mystery(s: GameState, m: Match): Option[] {
  const p = m.parlor!,
    a = s.active,
    n = m.hands.length,
    known = p.notes![a],
    out = p.eliminated!
  function next(from: number) {
    delete p.asker
    p.phase = 'Explorer ou accuser'
    do {
      from = (from + 1) % n
      if (!from) m.round++
    } while (out.includes(from))
    s.active = from
  }
  if (p.asker !== undefined) {
    const asked = p.asker,
      question = m.history.at(-1)!
    return m.hands[a]
      .filter((c) => facts(question).includes(c))
      .map((c) => ({
        label: 'Montrer ' + evidence(c),
        apply() {
          const list = p.notes![asked]
          if (!list.includes(c)) list.push(c)
          p.note = 'J' + (a + 1) + ' a montré une carte à J' + (asked + 1)
          next(asked)
          return p.note
        },
      }))
  }
  const possibilities = range(64).filter((k) => facts(k).every((x) => !known.includes(x)))
  if (p.phase === 'Interroger') {
    return range(64)
      .filter((k) => facts(k)[1] === 4 + m.tokens[a])
      .map((caseId) => ({
        caseId,
        label: dossier(caseId).join(' · '),
        amount:
          facts(caseId).filter((x) => !known.includes(x)).length * 10 -
          Number(m.history.includes(caseId)),
        apply() {
          m.history.push(caseId)
          for (let j = 1; j < n; j++) {
            const seat = (a + j) % n
            if (m.hands[seat].some((c) => facts(caseId).includes(c))) {
              p.asker = a
              s.active = seat
              p.phase = 'Réfuter en privé'
              p.note = dossier(caseId).join(' · ')
              return p.note
            }
          }
          p.note = dossier(caseId).join(' · ') + ' · Aucune réfutation'
          if (facts(caseId).every((c) => !m.hands[a].includes(c)))
            p.notes![a] = range(12).filter((c) => !facts(caseId).includes(c))
          next(a)
          return p.note
        },
      }))
  }
  const walk = range(4).map((i) => ({
    label: 'Aller · ' + evidence(4 + i),
    amount: possibilities.filter((k) => facts(k)[1] === 4 + i && !m.history.includes(k)).length + 1,
    apply() {
      m.tokens[a] = i
      p.phase = 'Interroger'
      p.note = 'J' + (a + 1) + ' · ' + evidence(i + 4)
      return p.note
    },
  }))
  const accuse = range(64).map((caseId) => ({
    caseId,
    label: 'Accuser · ' + dossier(caseId).join(' · '),
    amount: possibilities.length === 1 && possibilities[0] === caseId ? 100 : -100,
    apply() {
      const win = facts(caseId).every((c) => p.secret!.includes(c))
      if (win) {
        s.players[a].points++
        finish(s, [a])
      } else {
        out.push(a)
        next(a)
        if (out.length === n - 1) {
          s.players[s.active].points++
          finish(s, [s.active])
        }
      }
      p.note = (win ? 'Résolu · ' : 'Fausse accusation · ') + dossier(caseId).join(' · ')
      if (s.winner !== null) p.note += ' · Solution : ' + p.secret!.map(evidence).join(' · ')
      return p.note
    },
  }))
  return [...walk, ...accuse]
}
