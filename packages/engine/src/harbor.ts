import { ports, portPrice, portRent, type Match, type GameState } from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'
export function openHarbor(s: GameState, m: Match) {
  m.owners = ports.map(() => -1)
  m.tiles = ports.map(() => 0)
  s.players.forEach((x) => (x.points = 450))
  m.parlor!.phase = 'Lancer les dés'
  m.parlor!.detained = m.hands.map(() => 0)
  m.parlor!.insolvent = []
}
export function harbor(s: GameState, m: Match): Option[] {
  const a = s.active,
    p = m.parlor!,
    n = m.hands.length,
    player = s.players[a],
    out = p.insolvent!,
    jail = p.detained!
  const pos = m.tokens[a],
    money = player.points
  const alive = range(n).filter((x) => !out.includes(x))
  const nextSeat = (i: number) => {
    do {
      i = (i + 1) % n
    } while (out.includes(i))
    return i
  }
  function end() {
    p.phase = 'Lancer les dés'
    if (n - out.length === 1) {
      finish(
        s,
        alive.filter((i) => !out.includes(i)),
      )
      return
    }
    if (!out.includes(a) && p.doubles && !jail[a]) return
    p.doubles = 0
    s.active = nextSeat(a)
    if (s.active <= a) m.round++
  }
  function pay(cost: number, owner = -1) {
    const net = Math.min(cost, player.points)
    player.points -= net
    if (owner >= 0) s.players[owner].points += net
    if (net < cost) {
      out.push(a)
      m.owners.forEach((x, i) => {
        if (x === a) {
          m.owners[i] = owner
          m.tiles[i] = 0
        }
      })
      p.note += ' · Faillite'
    }
  }
  function purchase(i: number, buyer: number, cost: number) {
    m.owners[i] = buyer
    s.players[buyer].points -= cost
    p.note = ports[i] + ' · J' + (buyer + 1) + ' achète pour ' + cost
  }
  if (p.phase === 'Enchères du port') {
    const origin = m.lead,
      i = m.tokens[origin],
      price = (p.offer ?? 0) + 10
    function bid(pass: boolean) {
      if (pass) p.passes!.push(a)
      else {
        p.offer = price
        p.bidder = a
      }
      const waiting = alive.filter((k) => !p.passes!.includes(k) && k !== p.bidder)
      if (!waiting.length) {
        if (p.bidder !== undefined) purchase(i, p.bidder, p.offer!)
        else p.note = 'Sans acheteur'
        s.active = origin
        p.phase = 'Gestion'
        delete p.bidder
      } else {
        do {
          s.active = nextSeat(s.active)
        } while (!waiting.includes(s.active))
        p.note = ports[i] + ' · ' + p.offer + ' ◉'
      }
      return p.note
    }
    const opts: Option[] = [{ label: 'Passer', port: i, amount: 0, apply: () => bid(true) }]
    if (money >= price)
      opts.push({
        label: 'Enchérir ' + price,
        port: i,
        amount: price <= portPrice[i] ? 5 : -1,
        apply: () => bid(false),
      })
    return opts
  }
  if (p.phase === 'Acheter ou vendre aux enchères') {
    const opts: Option[] = [
      {
        label: 'Enchères',
        port: pos,
        apply() {
          p.phase = 'Enchères du port'
          m.lead = a
          p.passes = []
          p.offer = 0
          delete p.bidder
          s.active = nextSeat(a)
          return 'Vente de ' + ports[pos]
        },
      },
    ]
    if (money >= portPrice[pos])
      opts.unshift({
        label: 'Acheter ' + portPrice[pos],
        port: pos,
        amount: 10,
        apply() {
          purchase(pos, a, portPrice[pos])
          p.phase = 'Gestion'
          return p.note
        },
      })
    return opts
  }
  if (p.phase === 'Gestion') {
    const opts: Option[] = [
      {
        label: p.doubles ? 'Rejouer' : 'Terminer',
        port: pos,
        apply() {
          end()
          return 'Fin du déplacement'
        },
      },
    ]
    m.owners.forEach((x, i) => {
      const other = i % 3 === 1 ? i + 1 : i - 1
      const cost = portPrice[i] / 2
      if (
        x === a &&
        m.owners[other] === a &&
        m.tiles[i] <= m.tiles[other] &&
        m.tiles[i] < 4 &&
        money >= cost
      )
        opts.push({
          label: 'Bâtir ' + ports[i] + ' · ' + cost,
          port: i,
          amount: money > cost + 40 ? 4 : -1,
          apply() {
            player.points -= cost
            m.tiles[i]++
            return (p.note = 'Construction · ' + ports[i])
          },
        })
    })
    return opts
  }
  const moves: Option[] = [
    {
      label: 'Lancer les dés',
      port: pos,
      apply() {
        const die = () => 1 + shuffle(s, range(6))[0]
        const x = die(),
          y = die(),
          pair = x === y
        m.market = [x, y]
        p.note = x + ' + ' + y
        if (jail[a]) {
          if (!pair && ++jail[a] <= 3) {
            p.note += ' · Au fort'
            end()
            return p.note
          }
          if (!pair) pay(40)
          jail[a] = 0
          if (out.includes(a)) {
            end()
            return p.note
          }
        } else p.doubles = pair ? (p.doubles ?? 0) + 1 : 0
        if (p.doubles === 3) {
          jail[a] = 1
          m.tokens[a] = 3
          p.note += ' · Au fort'
          end()
          return p.note
        }
        const i = (pos + x + y) % ports.length
        m.tokens[a] = i
        p.note += ' · ' + ports[i]
        if (pos + x + y >= ports.length) {
          player.points += 20
          p.note += ' +20'
        }
        p.phase = 'Gestion'
        if (i === 9) {
          jail[a] = 1
          m.tokens[a] = 3
          p.note += ' · Au fort'
        } else if (i === 3) {
          p.note += ' · Droits de quai 100'
          pay(100)
        } else if (i === 6) {
          const value = [-90, -60, 20, 50, 80, -120][die() - 1]
          p.note += ' · ' + (value > 0 ? '+' : '') + value
          if (value < 0) pay(-value)
          else player.points += value
        } else if (portPrice[i]) {
          const owner = m.owners[i]
          if (owner < 0) p.phase = 'Acheter ou vendre aux enchères'
          else if (owner !== a) {
            const rent = portRent(m.owners, m.tiles, i)
            p.note += ' · Loyer ' + rent
            pay(rent, owner)
          }
        }
        if (out.includes(a)) end()
        return p.note
      },
    },
  ]
  if (jail[a] && money >= 40)
    moves.push({
      label: 'Sortir · 40',
      port: pos,
      apply() {
        player.points -= 40
        jail[a] = 0
        return (p.note = 'Sortie du fort')
      },
    })
  return moves
}
