import { placement, letterCost, type GameState, type Match } from '@tableverse/game-schema'
import { range, shuffle, finish, type Option } from './editionHelpers'
const words =
  'AS AU AI AN AH CA CE DE DU EN ET EU ES JE IL LA LE LI MA ME MI NE NI NO NU ON OU OS OR SI SA SE SU TA TE TU UN VA VU VIE RAT RUE PIE LIT SEL SOL BAL ETE THE LES DES PAS EST NET POT SAC ABRI AILE AMBRE ARBRE AZUR AUBE ACIER ANCRE AVION BRISE BOIS BRUME BANC BORD CORAIL CLEF CRI CIEL CHAT COEUR DUNE DENT DEFI DARD DUEL ECHO ELAN ETOILE ECRAN ENFER ETANG EST ECLAIR EAU FAIM FLOT FER FLEUR FIL GRAIN GLACE GOUT GEANT HIVER HIBOU ILE IRIS IMAGE IVOIRE IMPACT JEU JOUR KILO LUNE LAC LOUP LION MER MAIN MIEL MONDE MOT NUIT NUAGE NORD NAVIRE NOM OR OMBRE ORAGE OCEAN OURS PONT PLUME PAS POIRE QUAI RIVE ROBE ROC RUE REVE ROSE RAIL ROI SEL SOLEIL SABLE SOIR SUD SOURIS SAC TOIT TIGE TRAIN TOUR TEMPS TISSU TERRE UNIVERS USINE VENT VAGUE VOIX VILLE WAGON XYLOPHONE YEUX YOGA ZINC ZERO'.split(
    ' ',
  )

export function openLetters(s: GameState, m: Match) {
  m.tiles = range(121).map(() => -1)
  m.deck = shuffle(
    s,
    [9, 2, 2, 3, 15, 2, 2, 2, 8, 1, 1, 5, 3, 6, 6, 2, 1, 6, 6, 6, 6, 2, 1, 1, 1, 1, 2].flatMap(
      (v, i) => Array(v).fill(i),
    ),
  )
  for (const h of m.hands) h.push(...m.deck.splice(0, 7))
  m.parlor!.phase = 'Croisez les mots'
}
export function letters(s: GameState, m: Match, input?: string): Option[] {
  const a = s.active,
    h = m.hands[a],
    p = m.parlor!
  function next(skip: boolean) {
    m.step = skip ? m.step + 1 : 0
    s.active = (a + 1) % m.hands.length
    if (!s.active) m.round++
    if (!m.hands[a].length || m.step >= m.hands.length * 2) {
      m.hands.forEach((hand, i) => {
        const rest = hand.reduce((sum, c) => sum + letterCost(c), 0)
        s.players[i].points -= rest
        if (!m.hands[a].length) s.players[a].points += rest
      })
      finish(s)
    }
    return p.note
  }
  function put(start: number, step: number, word: string): Option | undefined {
    const move = placement(m.tiles, h, start, step, word)
    if (!move) return
    return {
      word: word.toUpperCase(),
      label: word.toUpperCase() + ' +' + move.score,
      amount: move.score,
      slot: start,
      from: step,
      apply() {
        m.tiles = move.tiles
        m.hands[a] = [...move.hand, ...m.deck.splice(0, 7 - move.hand.length)]
        s.players[a].points += move.score
        p.note = [word.toUpperCase(), ...move.cross].join(' · ') + ' +' + move.score
        return next(false)
      },
    }
  }
  function exchange(indices: number[]): Option {
    if (
      m.deck.length < 7 ||
      !indices.length ||
      indices.some((i) => !Number.isInteger(i) || i < 0 || i >= h.length) ||
      new Set(indices).size !== indices.length
    )
      throw Error('Échange impossible')
    return {
      label: 'Échanger',
      amount: 1,
      apply() {
        const returned = indices.map((i) => h[i])
        const drawn = m.deck.splice(0, indices.length)
        indices.forEach((i, j) => (h[i] = drawn[j]))
        m.deck = shuffle(s, [...m.deck, ...returned])
        p.note = 'Lettres échangées · ' + indices.length
        return next(true)
      },
    }
  }
  if (input !== undefined) {
    if (/^swap:[0-6]{1,7}$/.test(input)) return [exchange([...input.slice(5)].map(Number))]
    if (!/^\d{1,3}:(1|11):[A-Za-z]{2,11}$/.test(input)) throw Error('Placement impossible')
    const [i, d, w] = input.split(':')
    const action = w && put(Number(i), Number(d), w)
    if (!action) throw Error('Placement impossible')
    return [action]
  }
  const opts: Option[] = [
    {
      label: 'Passer',
      apply() {
        p.note = 'Tour passé'
        return next(true)
      },
    },
  ]
  if (m.deck.length >= 7) opts.push(exchange(range(h.length)))
  // Short suggestions for automated players. Humans compose freely.
  const occupied = m.tiles.some((x) => x >= 0)
  const anchors = occupied ? range(121).filter((i) => m.tiles[i] >= 0) : [60]
  for (const w of words) {
    for (let k = 0; k < w.length; k++) {
      for (const i of anchors) {
        if (occupied && m.tiles[i] % 26 !== w.charCodeAt(k) - 65) continue
        for (const d of [1, 11]) {
          const option = put(i - d * k, d, w)
          if (option) {
            opts.push(option)
            if (opts.length >= 10) return opts
          }
        }
      }
    }
  }
  return opts
}
