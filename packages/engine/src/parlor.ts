import { dreamClues, scene, parlorFace, type GameState, type Match } from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'
import { dealCards, scopa, tarot } from './parlorCards'
import { openHarbor, harbor } from './harbor'
import { openLetters, letters } from './letters'
import { openCase, mystery } from './mystery'
export function setupParlor(s: GameState, m: Match) {
  const p = (m.parlor = { phase: '', note: '' })
  m.limit = 0
  m.tokens.fill(0)
  switch (m.id) {
    case 'tarot':
      m.limit = 1
      return dealCards(s, m)
    case 'scopa':
      return dealCards(s, m)
    case 'quays':
      return openHarbor(s, m)
    case 'alibis':
      return openCase(s, m)
    case 'lexicon':
      return openLetters(s, m)
    case 'battlecards': {
      const deck = shuffle(s, range(52))
      m.hands = [deck.slice(0, 26), deck.slice(26)]
      s.players.forEach((x) => (x.points = 26))
      p.phase = 'Retourner les cartes'
      break
    }
    case 'visions':
      m.deck = shuffle(s, range(110))
      for (const h of m.hands) h.push(...m.deck.splice(0, 6))
      p.phase = 'Donnez un indice'
      break
  }
}
function battle(s: GameState, m: Match): Option[] {
  const p = m.parlor!
  return [
    {
      label: p.duel ? 'Bataille !' : 'Retourner les cartes',
      apply() {
        const [left, right] = m.hands
        const award = (i: number) => {
          const pot = m.table.length
          m.hands[i].push(...shuffle(s, m.table.splice(0)))
          s.players.forEach((x, j) => (x.points = m.hands[j].length))
          p.duel = false
          p.phase = 'Retourner les cartes'
          p.note = 'J' + (i + 1) + ' ramasse ' + pot + ' cartes'
          if (!m.hands[1 - i].length) finish(s, [i])
        }
        if (p.duel && Math.min(left.length, right.length) > 1)
          m.table.push(left.shift()!, right.shift()!)
        const x = left.shift()!,
          y = right.shift()!
        m.market = [x, y]
        m.table.push(x, y)
        if (x % 13 === y % 13) {
          p.duel = true
          p.phase = 'Bataille !'
          p.note = 'Égalité · ' + m.table.length + ' cartes en jeu'
          if (!left.length && !right.length) {
            s.players.forEach((v) => (v.points = 0))
            finish(s, [0, 1])
          } else if (!left.length || !right.length) award(left.length ? 0 : 1)
        } else award(x % 13 > y % 13 ? 0 : 1)
        s.players.forEach((v, i) => (v.points = m.hands[i].length))
        s.active = 1 - s.active
        m.round++
        return m.market.map((c) => parlorFace(m.id, c)).join(' / ') + ' · ' + p.note
      },
    },
  ]
}
function dreams(s: GameState, m: Match, input?: string): Option[] {
  const p = m.parlor!,
    a = s.active,
    n = m.hands.length,
    hand = m.hands[a]
  if (!p.clue)
    return dreamClues.map((label) => ({
      label,
      apply() {
        const clue = input?.trim() ?? label
        if (!clue || clue.length > 80 || /[\u0000-\u001f]/.test(clue))
          throw Error('Indice invalide')
        delete p.reveal
        delete p.roundScores
        p.clue = clue
        p.phase = 'Choisissez une scène'
        return clue
      },
    }))
  if (!p.votes)
    return hand.map((card, i) => ({
      card,
      label: scene(card),
      apply() {
        hand.splice(i, 1)
        if (n === 3 && a !== m.lead && m.sealed[a] === -1) {
          m.sealed[a] = card
          p.phase = 'Ajoutez un second leurre'
          return 'Scène déposée'
        }
        if (m.sealed[a] === -1) m.sealed[a] = card
        else (p.extra ??= Array(n).fill(-1))[a] = card
        s.active = (a + 1) % n
        p.phase = 'Choisissez une scène'
        if (s.active === m.lead) {
          const pool = [...m.sealed, ...(p.extra ?? []).filter((x) => x >= 0)]
          if (n === 2) pool.push(...m.deck.splice(0, 2))
          m.market = shuffle(s, pool)
          p.votes = Array(n).fill(-1)
          p.phase = 'Retrouvez la scène du rêveur'
          s.active = (m.lead + 1) % n
        }
        return 'Scène déposée'
      },
    }))
  const answer = m.sealed[m.lead]
  return m.market
    .filter((c) => c !== m.sealed[a] && c !== p.extra?.[a])
    .map((card) => ({
      card,
      label: scene(card),
      apply() {
        p.votes![a] = card
        s.active = (a + 1) % n
        if (s.active !== m.lead) return 'Vote enregistré'
        const hits = p.votes!.filter((c) => c === answer).length
        const before = s.players.map((x) => x.points)
        const mixed = hits > 0 && hits < n - 1
        s.players.forEach((player, i) => {
          if (n === 2) {
            player.points += hits ? (i === m.lead ? 1 : 3) : i === m.lead ? 2 : 0
            return
          }
          if (i === m.lead) {
            if (mixed) player.points += 3
            return
          }
          player.points += mixed ? (p.votes![i] === answer ? 3 : 0) : 2
          player.points += Math.min(
            3,
            p.votes!.filter((c) => c >= 0 && (m.sealed[i] === c || p.extra?.[i] === c)).length,
          )
        })
        p.roundScores = s.players.map((x, i) => x.points - before[i])
        p.reveal = m.market.map((card) => ({
          card,
          seat: m.hands.findIndex((_, i) => m.sealed[i] === card || p.extra?.[i] === card),
          votes: range(n).filter((i) => p.votes![i] === card),
        }))
        p.answer = answer
        p.note = p.clue + ' · ' + scene(answer) + ' · ' + hits + '/' + (n - 1)
        m.market = []
        m.sealed.fill(-1)
        delete p.votes
        delete p.extra
        delete p.clue
        if (
          s.players.some((x) => x.points >= 30) ||
          m.deck.length < m.hands.reduce((v, h) => v + 6 - h.length, 0) + (n === 2 ? 2 : 0)
        )
          finish(s)
        else {
          m.round++
          m.lead = s.active = (m.lead + 1) % n
          p.phase = 'Donnez un indice'
          for (const h of m.hands) h.push(...m.deck.splice(0, 6 - h.length))
        }
        return p.note
      },
    }))
}
export function parlorMoves(s: GameState, m: Match, input?: string): Option[] {
  switch (m.id) {
    case 'tarot':
      return tarot(s, m)
    case 'scopa':
      return scopa(s, m)
    case 'battlecards':
      return battle(s, m)
    case 'visions':
      return dreams(s, m, input)
    case 'quays':
      return harbor(s, m, input)
    case 'alibis':
      return mystery(s, m)
    case 'lexicon':
      return letters(s, m, input)
    default:
      throw Error('Jeu inconnu')
  }
}
