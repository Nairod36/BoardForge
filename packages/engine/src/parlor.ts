import {
  dreamClues,
  dossier,
  ports,
  runes,
  scene,
  parlorFace,
  type Match,
  type GameState,
} from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'
import { dealCards, scopa, tarot } from './parlorCards'
const words =
  'ABRI AILE AMBRE ARBRE AZUR AUBE ACIER ANCRE AVION BRISE BOIS BRUME BANC BORD CORAIL CLEF CRI CIEL CHAT COEUR DUNE DENT DEFI DARD DUEL ECHO ELAN ETOILE ECRAN ENFER ETANG EST ECLAIR EAU FAIM FLOT FER FLEUR FIL GRAIN GLACE GOUT GEANT HIVER HIBOU ILE IRIS IMAGE IVOIRE IMPACT JEU JOUR KILO LUNE LAC LOUP LION MER MAIN MIEL MONDE MOT NUIT NUAGE NORD NAVIRE NOM OR OMBRE ORAGE OCEAN OURS PONT PLUME PAS POIRE QUAI RIVE ROBE ROC RUE REVE ROSE RAIL ROI SEL SOLEIL SABLE SOIR SUD SOURIS SAC TOIT TIGE TRAIN TOUR TEMPS TISSU TERRE UNIVERS USINE VENT VAGUE VOIX VILLE WAGON XYLOPHONE YEUX YOGA ZINC ZERO'.split(
    ' ',
  )
const draw = (s: GameState) => shuffle(s, range(26)).slice(0, 3)
export function setupParlor(s: GameState, m: Match) {
  m.parlor = { phase: '', note: '' }
  m.limit = 1
  const p = m.parlor
  switch (m.id) {
    case 'tarot':
    case 'scopa':
      return dealCards(s, m)
    case 'quays':
      m.limit = 8
      m.owners = ports.map(() => -1)
      m.tiles = ports.map(() => 0)
      m.tokens.fill(0)
      s.players.forEach((x) => (x.points = 12))
      p.phase = 'Choisissez votre escale'
      break
    case 'lexicon':
      m.limit = 6
      m.market = draw(s)
      p.phase = 'Ouvrez la chaîne'
      break
    case 'alibis':
      p.secret = [shuffle(s, range(64))[0]]
      p.clues = range(64)
      p.phase = 'Vérifiez une hypothèse'
      break
    case 'battlecards':
      m.limit = 15
      m.tokens.fill(0)
      m.deck = shuffle(s, range(40))
      s.players.forEach((x) => (x.points = 18))
      for (const h of m.hands) h.push(...m.deck.splice(0, 4))
      p.phase = 'Préparez une rune'
      break
    case 'visions':
      m.limit = 2 * m.hands.length
      m.deck = shuffle(s, range(110))
      for (const h of m.hands) h.push(...m.deck.splice(0, 4))
      p.phase = 'Choisissez un indice'
      break
  }
}
export function parlorMoves(s: GameState, m: Match): Option[] {
  const p = m.parlor!,
    a = s.active,
    n = s.players.length,
    player = s.players[a],
    hand = m.hands[a]
  function next() {
    s.active = (a + 1) % n
    if (s.active) return
    if (m.round === m.limit) {
      if (m.id === 'quays')
        m.owners.forEach((owner, i) => {
          if (owner >= 0) s.players[owner].points += m.tiles[i] * 3
        })
      finish(s)
    } else {
      m.round++
      if (m.id === 'lexicon') m.market = draw(s)
    }
  }
  switch (m.id) {
    case 'scopa':
      return scopa(s, m)
    case 'tarot':
      return tarot(s, m)
    case 'quays':
      return [1, 2, 3].flatMap((distance) => {
        const pos = m.tokens[a] + distance,
          i = pos % ports.length,
          owner = m.owners[i],
          gain = pos >= ports.length ? 5 : 0
        const rent = owner < 0 || owner === a ? 0 : Math.min(m.tiles[i] * 2, player.points + gain)
        const cost = owner < 0 ? 4 : 3
        const invest =
          i !== 0 && (owner < 0 || (owner === a && m.tiles[i] < 3)) && player.points + gain >= cost
        return (invest ? [true, false] : [false]).map((buy) => {
          const net = gain - rent - (buy ? cost : 0)
          const label =
            ports[i] +
            ' · ' +
            (buy ? (owner < 0 ? 'Construire' : 'Améliorer') : 'Accoster') +
            ' ' +
            (net > 0 ? '+' : '') +
            net +
            ' ◉'
          return {
            label,
            port: i,
            amount: net + (buy ? 6 : 0),
            apply() {
              player.points += net
              if (rent) s.players[owner].points += rent
              if (buy) {
                m.owners[i] = a
                m.tiles[i]++
              }
              m.tokens[a] = i
              next()
              return label
            },
          }
        })
      })
    case 'lexicon': {
      const available = words.filter((_, i) => !m.history.includes(i))
      const last = words[m.history.at(-1) ?? -1]?.slice(-1)
      const links = available.filter((w) => w[0] === last)
      return (links.length ? links : available).map((w) => {
        const points = w.length + 2 * m.market.filter((c) => w.includes(parlorFace(m.id, c))).length
        const label = w + ' +' + points
        return {
          label,
          word: w,
          amount: points,
          apply() {
            player.points += points
            m.history.push(words.indexOf(w))
            p.note = m.history
              .slice(-6)
              .map((i) => words[i])
              .join(' → ')
            p.phase = words.some((v, i) => !m.history.includes(i) && v[0] === w.slice(-1))
              ? 'Commencez par ' + w.slice(-1)
              : 'Ouvrez la chaîne'
            next()
            return label
          },
        }
      })
    }
    case 'alibis':
      return p.clues!.map((i) => ({
        caseId: i,
        label: parlorFace(m.id, i),
        apply() {
          const matches = (k: number) => dossier(i).filter((v, j) => dossier(k)[j] === v).length
          const hits = matches(p.secret![0])
          p.clues = p.clues!.filter((k) => matches(k) === hits)
          m.history.push(i)
          m.tiles.push(hits)
          if (hits === 3) {
            player.points++
            finish(s, [a])
          } else s.active = (a + 1) % n
          return parlorFace(m.id, i) + ' · ' + hits + ' / 3'
        },
      }))
    case 'battlecards':
      return hand.map((c, i) => ({
        card: c,
        label: runes[c % 5],
        apply() {
          hand.splice(i, 1)
          m.sealed[a] = c
          if (a === 0) {
            s.active = 1
            return 'Rune préparée'
          }
          const pair = m.sealed.map((x) => x % 5)
          m.market = [...pair]
          const damage = pair.map((r, i) => {
            if (r === 4) m.tokens[i] = 4
            if (r === 3 || r === 4) return 0
            const power = [5, 2, 3][r] + m.tokens[i]
            m.tokens[i] = 0
            return Math.max(0, power - (pair[1 - i] === 1 && r !== 2 ? 6 : 0))
          })
          s.players.forEach(
            (x, i) => (x.points = Math.max(0, x.points + (pair[i] === 3 ? 4 : 0) - damage[1 - i])),
          )
          m.sealed.fill(-1)
          for (const h of m.hands) h.push(m.deck.pop()!)
          p.note = pair
            .map((r, i) => 'J' + (i + 1) + ' ' + runes[r] + ' · ' + damage[i] + ' dégâts')
            .join(' / ')
          if (s.players.some((x) => !x.points)) finish(s)
          else next()
          return p.note
        },
      }))
    case 'visions': {
      if (!p.clue)
        return dreamClues.map((label) => ({
          label,
          apply() {
            p.clue = label
            p.phase = 'Choisissez une scène'
            return label
          },
        }))
      if (!p.votes)
        return hand.map((c, i) => ({
          card: c,
          label: scene(c),
          apply() {
            m.sealed[a] = c
            hand.splice(i, 1)
            s.active = (a + 1) % n
            if (s.active === m.lead) {
              m.market = shuffle(s, [...m.sealed, m.deck.pop()!])
              p.votes = range(n).map(() => -1)
              p.phase = 'Retrouvez la scène du rêveur'
              s.active = (m.lead + 1) % n
            }
            return 'Scène déposée'
          },
        }))
      return m.market
        .filter((c) => c !== m.sealed[a])
        .map((c) => ({
          card: c,
          label: scene(c),
          apply() {
            p.votes![a] = c
            s.active = (a + 1) % n
            if (s.active !== m.lead) return 'Vote enregistré'
            p.votes!.forEach((x, i) => {
              const owner = m.sealed.indexOf(x)
              if (owner >= 0) s.players[owner].points++
              if (owner === m.lead) s.players[i].points += 2
            })
            p.answer = m.sealed[m.lead]
            p.note = p.clue + ' · Réponse ' + scene(m.sealed[m.lead])
            m.market = []
            m.sealed.fill(-1)
            delete p.votes
            delete p.clue
            if (m.round === m.limit) finish(s)
            else {
              m.round++
              m.lead = s.active = (m.lead + 1) % n
              p.phase = 'Choisissez un indice'
              for (const h of m.hands) h.push(m.deck.pop()!)
            }
            return p.note
          },
        }))
    }
    default:
      throw Error('Jeu inconnu')
  }
}
