import {
  ports,
  portPrice,
  portRent,
  districts,
  district,
  type Match,
  type GameState,
} from '@tableverse/game-schema'
import { finish, range, shuffle, type Option } from './editionHelpers'
export function openHarbor(s: GameState, m: Match) {
  m.owners = ports.map(() => -1)
  m.tiles = ports.map(() => 0)
  s.players.forEach((x) => (x.points = 1000))
  m.parlor!.phase = 'Lancer les dés'
  m.parlor!.detained = m.hands.map(() => 0)
  m.parlor!.payments = s.players.map((_, to) => ({
    from: -1,
    to,
    value: 1000,
    reason: 'Capital de départ',
  }))
  m.parlor!.insolvent = []
  m.parlor!.mortgage = []
  m.deck = shuffle(s, range(10))
}
export function harbor(s: GameState, m: Match, input?: string): Option[] {
  const a = s.active,
    p = m.parlor!,
    n = m.hands.length,
    player = s.players[a],
    out = p.insolvent!,
    jail = p.detained!
  const pos = m.tokens[a],
    money = player.points
  const pledged = p.mortgage!
  const alive = range(n).filter((x) => !out.includes(x))
  const nextSeat = (i: number) => {
    do {
      i = (i + 1) % n
    } while (out.includes(i))
    return i
  }
  function end() {
    m.history = []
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
  function transfer(from: number, to: number, value: number, reason: string) {
    if (!value) return
    if (from >= 0) s.players[from].points -= value
    if (to >= 0) s.players[to].points += value
    p.payments = [{ from, to, value, reason }, ...(p.payments ?? []).slice(0, 19)]
  }
  function pay(cost: number, owner = -1, reason = 'Dette') {
    const net = Math.min(cost, player.points)
    transfer(a, owner, net, reason)
    if (net < cost) {
      p.debt = { sum: cost - net, owner }
      p.phase = 'Régler la dette'
      p.note += ' · Reste ' + p.debt.sum
    }
  }
  function surrender() {
    const owner = p.debt!.owner
    out.push(a)
    delete p.debt
    m.owners.forEach((x, i) => {
      if (x === a) {
        m.owners[i] = owner
        m.tiles[i] = 0
        if (owner < 0) p.mortgage = p.mortgage!.filter((j) => j !== i)
      }
    })
    end()
    return (p.note = 'J' + (a + 1) + ' · Faillite')
  }
  function purchase(i: number, buyer: number, cost: number) {
    m.owners[i] = buyer
    transfer(
      buyer,
      -1,
      cost,
      (p.phase === 'Enchères du port' ? 'Enchères · ' : 'Achat · ') + ports[i],
    )
    p.note = ports[i] + ' · J' + (buyer + 1) + ' achète pour ' + cost
  }
  if (p.phase === 'Enchères du port') {
    const origin = m.lead,
      i = m.tokens[origin],
      price = input === undefined ? Math.min(money, (p.offer ?? 0) + 10) : Number(input)
    if (
      input !== undefined &&
      (!/^[1-9]\d{0,8}$/.test(input) || price <= (p.offer ?? 0) || price > money)
    )
      throw Error('Offre impossible')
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
        delete p.offer
        delete p.passes
      } else {
        do {
          s.active = nextSeat(s.active)
        } while (!waiting.includes(s.active))
        p.note = ports[i] + ' · ' + p.offer + ' ◉'
      }
      return p.note
    }
    const opts: Option[] = [{ label: 'Passer', port: i, amount: 0, apply: () => bid(true) }]
    if (price > (p.offer ?? 0))
      opts.push({
        label: 'Enchérir ' + price,
        port: i,
        amount: price <= portPrice[i] ? 5 : -1,
        apply: () => bid(false),
      })
    return input === undefined ? opts : opts.slice(1)
  }
  if (p.phase === 'Acheter ou vendre aux enchères') {
    const opts: Option[] = [
      {
        label: 'Passer · mise aux enchères',
        port: pos,
        apply() {
          if (!portPrice[pos] || m.owners[pos] !== -1) throw Error('Terrain indisponible')
          p.note = ports[pos] + ' · Achat refusé, la banque ouvre les enchères'
          p.phase = 'Enchères du port'
          m.lead = a
          p.passes = []
          p.offer = 0
          delete p.bidder
          s.active = nextSeat(a)
          return p.note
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
  if (p.phase === 'Gestion' || p.debt) {
    const opts: Option[] = p.debt
      ? []
      : [
          {
            label: p.doubles && !jail[a] ? 'Rejouer' : 'Terminer',
            port: pos,
            apply() {
              end()
              return (p.note = 'Fin du déplacement')
            },
          },
        ]
    function liquidate(gain: number, label: string) {
      transfer(-1, a, gain, label)
      p.note = label + ' +' + gain
      if (p.debt) {
        const { sum, owner } = p.debt
        delete p.debt
        p.phase = 'Gestion'
        pay(sum, owner)
      }
      return p.note
    }
    m.owners.forEach((x, i) => {
      if (x !== a || (!p.debt && m.history.includes(i))) return
      const group = districts[district(i)],
        price = portPrice[i],
        cost = Math.ceil(price / 2)
      const complete = group.every((k) => m.owners[k] === a && !pledged.includes(k))
      if (
        !p.debt &&
        complete &&
        group.every((k) => m.tiles[k] >= m.tiles[i]) &&
        m.tiles[i] < 5 &&
        money >= cost
      )
        opts.push({
          label: (m.tiles[i] === 4 ? 'Hôtel ' : 'Maison ') + cost,
          port: i,
          amount: money > cost + 60 ? 4 : -1,
          apply() {
            transfer(a, -1, cost, 'Construction · ' + ports[i])
            m.history.push(i)
            m.tiles[i]++
            return (p.note = 'Construction · ' + ports[i])
          },
        })
      if (m.tiles[i] && group.every((k) => m.tiles[k] <= m.tiles[i]))
        opts.push({
          label: 'Revendre +' + Math.floor(cost / 2),
          port: i,
          amount: -2,
          apply() {
            m.history.push(i)
            m.tiles[i]--
            return liquidate(Math.floor(cost / 2), 'Vente · ' + ports[i])
          },
        })
      if (!pledged.includes(i) && group.every((k) => !m.tiles[k]))
        opts.push({
          label: 'Hypothéquer +' + cost,
          port: i,
          amount: -3,
          apply() {
            m.history.push(i)
            pledged.push(i)
            return liquidate(cost, 'Hypothèque · ' + ports[i])
          },
        })
      if (!p.debt && pledged.includes(i) && money >= Math.ceil(cost * 1.1))
        opts.push({
          label: 'Racheter ' + Math.ceil(cost * 1.1),
          port: i,
          amount: money > price + 150 ? 3 : -1,
          apply() {
            transfer(a, -1, Math.ceil(cost * 1.1), 'Rachat · ' + ports[i])
            m.history.push(i)
            pledged.splice(pledged.indexOf(i), 1)
            return (p.note = 'Rachat · ' + ports[i])
          },
        })
    })
    if (!opts.length) opts.push({ label: 'Faillite', port: pos, apply: surrender })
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
        p.cast = [x, y]
        p.note = x + ' + ' + y
        if (jail[a]) {
          if (!pair && ++jail[a] <= 3) {
            p.note += ' · Au fort'
            end()
            return p.note
          }
          if (!pair) pay(40, -1, 'Sortie du fort')
          jail[a] = 0
          if (p.debt) {
            return p.note
          }
        } else p.doubles = pair ? (p.doubles ?? 0) + 1 : 0
        if (p.doubles === 3) {
          jail[a] = 1
          m.tokens[a] = 7
          p.note += ' · Au fort'
          end()
          return p.note
        }
        const i = (pos + x + y) % ports.length
        m.tokens[a] = i
        p.journey = {
          seat: a,
          path: range(x + y + 1).map((k) => (pos + k) % ports.length),
          roll: true,
          turn: s.turn,
        }
        p.note += ' · ' + ports[i]
        if (pos + x + y >= ports.length) {
          transfer(-1, a, 65, 'Passage au départ')
          p.note += ' +65'
        }
        p.phase = 'Gestion'
        if (i === 21) {
          jail[a] = 1
          m.tokens[a] = 7
          p.note += ' · Au fort'
          p.journey.path.push(7)
        } else if (ports[i] === 'Taxe') {
          p.note += ' · Droits de quai 150'
          pay(150, -1, 'Droits de quai')
        } else if (ports[i] === 'Courrier' || ports[i] === 'Marée') {
          if (!m.deck.length) m.deck = shuffle(s, range(10))
          const card = m.deck.pop()!
          const value = [-120, -60, 50, 100, 80, -150, -90, -80, 30, -100][card]
          p.note +=
            ' · ' +
            [
              'Tempête',
              'Réparation',
              'Prime',
              'Héritage',
              'Régate',
              'Naufrage',
              'Amende',
              'Entretien',
              'Dividende',
              'Sauvetage',
            ][card]
          p.note += ' · ' + (value > 0 ? '+' : '') + value
          const reason = p.note.split(' · ').at(-2)!
          if (value < 0) pay(-value, -1, reason)
          else transfer(-1, a, value, reason)
        } else if (portPrice[i]) {
          const owner = m.owners[i]
          if (owner < 0) p.phase = 'Acheter ou vendre aux enchères'
          else if (owner !== a) {
            const rent = portRent(m.owners, m.tiles, i, pledged)
            p.note += ' · Loyer ' + rent
            pay(rent, owner, 'Loyer · ' + ports[i])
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
        transfer(a, -1, 40, 'Sortie du fort')
        jail[a] = 0
        return (p.note = 'Sortie du fort')
      },
    })
  return moves
}
