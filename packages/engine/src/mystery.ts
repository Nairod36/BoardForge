import {
  dossier,
  caseEvidence,
  evidenceNames,
  rooms,
  hallPaths,
  hallLinks,
  type GameState,
  type Match,
} from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'
export function openCase(s: GameState, m: Match) {
  const p = m.parlor!
  p.secret = [shuffle(s, range(6))[0], 6 + shuffle(s, range(8))[0], 14 + shuffle(s, range(6))[0]]
  const deck = shuffle(
    s,
    range(20).filter((c) => !p.secret!.includes(c)),
  )
  deck.forEach((c, i) => m.hands[i % m.hands.length].push(c))
  p.notes = m.hands.map((h) => h.slice())
  p.shown = m.hands.map(() => -1)
  p.eliminated = []
  p.phase = 'Explorer ou accuser'
  m.tokens = m.hands.map((_, i) => [9, 17, 13, 21, 11, 19][i])
}
export function mystery(s: GameState, m: Match): Option[] {
  const p = m.parlor!,
    a = s.active,
    n = m.hands.length,
    known = p.notes![a],
    out = p.eliminated!,
    start = m.tokens[a]
  function next(from: number) {
    p.summoned = p.summoned?.filter((i) => i !== from)
    delete p.asker
    delete p.steps
    p.phase = 'Explorer ou accuser'
    do {
      from = (from + 1) % n
      if (!from) m.round++
    } while (out.includes(from))
    s.active = from
  }
  function afterQuestion(seat: number) {
    delete p.asker
    delete p.steps
    s.active = seat
    p.phase = 'Accuser ou terminer'
  }
  if (p.asker !== undefined) {
    const asked = p.asker,
      question = m.history.at(-1)!
    return m.hands[a]
      .filter((c) => caseEvidence(question).includes(c))
      .map((c) => ({
        label: 'Montrer ' + evidenceNames[c],
        apply() {
          const list = p.notes![asked]
          if (!list.includes(c)) list.push(c)
          p.shown![asked] = c
          p.note = 'J' + (a + 1) + ' a montré une carte à J' + (asked + 1)
          afterQuestion(asked)
          return p.note
        },
      }))
  }
  const possibilities = range(288).filter((k) => caseEvidence(k).every((x) => !known.includes(x)))
  if (p.phase === 'Interroger') {
    return range(288)
      .filter((k) => caseEvidence(k)[1] === 6 + start)
      .map((caseId) => ({
        caseId,
        label: dossier(caseId).join(' · '),
        amount:
          caseEvidence(caseId).filter((x) => !known.includes(x)).length * 10 -
          Number(m.history.includes(caseId)),
        apply() {
          p.shown![a] = -1
          m.history.push(caseId)
          const suspect = caseEvidence(caseId)[0]
          if (
            suspect < n &&
            suspect !== a &&
            !out.includes(suspect) &&
            m.tokens[suspect] !== start
          ) {
            m.tokens[suspect] = start
            p.summoned = [...new Set([...(p.summoned ?? []), suspect])]
          }
          for (let j = 1; j < n; j++) {
            const seat = (a + j) % n
            if (m.hands[seat].some((c) => caseEvidence(caseId).includes(c))) {
              p.asker = a
              s.active = seat
              p.phase = 'Réfuter en privé'
              return (p.note = dossier(caseId).join(' · '))
            }
          }
          p.note = dossier(caseId).join(' · ') + ' · Aucune réfutation'
          if (caseEvidence(caseId).every((c) => !m.hands[a].includes(c)))
            p.notes![a] = range(20).filter((c) => !caseEvidence(caseId).includes(c))
          afterQuestion(a)
          return p.note
        },
      }))
  }
  function visit(i: number, path: number[], amount: number): Option {
    return {
      slot: i,
      label: i < 8 ? rooms[i] : i === 28 ? 'Atrium' : 'Couloir ' + (i - 7),
      amount,
      apply() {
        p.journey = { seat: a, path, roll: false, turn: s.turn }
        m.tokens[a] = i
        p.note = 'J' + (a + 1) + ' · ' + (rooms[i] ?? 'Couloir')
        if (i < 8) p.phase = 'Interroger'
        else next(a)
        return p.note
      },
    }
  }
  if (p.steps) {
    const paths = hallPaths(
      start,
      p.steps,
      m.tokens.filter((_, i) => !out.includes(i)),
    )
    const opts: Option[] = []
    const goal = possibilities.map((k) => caseEvidence(k)[1] - 6)
    for (const [i, path] of paths) {
      const near = hallLinks(i).some((j) => goal.includes(j))
      opts.push(visit(i, path, i < 8 ? (goal.includes(i) ? 100 : 1) : near ? 20 : 2 + path.length))
    }
    if (!opts.length)
      opts.push({
        label: 'Passer',
        apply() {
          next(a)
          return 'Passage bloqué'
        },
      })
    return opts
  }
  const moves: Option[] = [
    {
      label: 'Lancer les dés',
      amount: 10,
      apply() {
        const dice = [1 + shuffle(s, range(6))[0], 1 + shuffle(s, range(6))[0]]
        p.cast = dice
        m.market = dice
        p.steps = dice[0] + dice[1]
        p.phase = 'Choisir une destination'
        return (p.note = p.steps + ' pas · Entrez dans une pièce pour interroger')
      },
    },
  ]
  if (start < 8 && p.summoned?.includes(a))
    moves.push({
      label: 'Interroger sur place',
      apply() {
        p.phase = 'Interroger'
        return (p.note = 'Interroger sur place · ' + rooms[start])
      },
    })
  if (start < 8 && start % 2 === 0) {
    const to = (start + 4) % 8
    moves.push({
      ...visit(to, [start, to], known.includes(to + 6) ? 0 : 8),
      label: 'Passage · ' + rooms[to],
    })
  }
  return [
    ...(p.phase === 'Accuser ou terminer'
      ? [
          {
            label: 'Terminer',
            apply() {
              next(a)
              return 'Fin de l’enquête du tour'
            },
          },
        ]
      : moves),
    ...possibilities.map((caseId) => ({
      caseId,
      label: 'Accuser · ' + dossier(caseId).join(' · '),
      amount: possibilities.length === 1 && possibilities[0] === caseId ? 300 : -100,
      apply() {
        const win = caseEvidence(caseId).every((c) => p.secret!.includes(c))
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
        if (s.winner !== null)
          p.note += ' · Solution : ' + p.secret!.map((c) => evidenceNames[c]).join(' · ')
        return p.note
      },
    })),
  ]
}
