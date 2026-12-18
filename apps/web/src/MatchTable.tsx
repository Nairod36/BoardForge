import { Parlor, Bank } from './Parlor'
import { waitingForPlayers } from './Bots'
import { TurnControls } from './TurnControls'
import { gameText, translate } from './i18n'
import { MechanicMenu } from './MechanicActions'
import { VariantSummary } from './VariantRules'
import { playerOnly } from './platform'
import { FeltActions, GaleSignal, SelectionHint } from './FeltActions'
import { goScore, matched, pokerHand, twentyOne } from '@tableverse/engine'
import { TablePeople } from './TablePeople'
import { MissionActions, objective, instruction } from './CampaignPanel'
import { useState, useRef, useEffect } from 'react'
import { BookOpen, History, LogOut, UsersRound } from 'lucide-react'
import { type Play, preset } from '@tableverse/renderer'
import { CameraMenu } from './CameraMenu'
import {
  type Match,
  teamWin,
  palmTasks,
  value,
  totals,
  isAdventure,
  type Lift,
  collection,
  symbols,
  skies,
  galeColors,
  galeMarks,
  suits,
  routes,
  winds,
  face,
} from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { Button, Icon, Modal } from './controls'
import { useRoom, leave } from './Rooms'
import { Social } from './Social'
import { ReturnToSalon } from './Salon'
import { GameRules } from './GameRules'
import { isCommunityEdition } from '@tableverse/game-schema'
function prompt(m: Match) {
  if (m.id === 'atolls') return translate('Posez un îlot. Les nombres indiquent le gain immédiat.')
  if (m.id === 'thirteen') return translate('Visez 13. Un dépassement récompense votre voisin.')
  if (m.social) {
    return translate(
      {
        memory: 'Retenez les quatre positions avant de cacher votre main.',
        claim: 'Même valeur ? Défiez un rival ou bluffez.',
        answer: 'Acceptez ou exigez une preuve pour le double de points.',
        proof: 'Retrouvez la carte annoncée parmi les quatre positions.',
        refresh: 'Retenez la nouvelle carte avant de continuer.',
        draw: 'Touchez une flèche pour tirer une carte du cercle.',
        task: 'Défi facultatif, avec ou sans boisson.',
        balance: 'Compensez le décalage. Pose courte +1 ou longue +3.',
      }[m.social.phase],
    )
  }
  if (m.mission) return instruction(m)
  if (m.classic?.result)
    return translate('Vérifiez les scores puis lancez la distribution suivante.')
  if (m.id === 'hearts') {
    if (m.classic?.outgoing) return translate('Passez trois cartes face cachée.')
    if (!m.step && !m.table.length) return translate('Ouvrez avec le 2♣.')
    return m.table.length
      ? translate('Suivez la couleur si possible.')
      : translate('Ouvrez le pli. Évitez les cœurs et la dame de pique.')
  }
  if (m.id === 'oldmaid')
    return translate('Touchez une carte face cachée ou choisissez son numéro.')
  if (m.id === 'gofish')
    return m.classic?.target === undefined
      ? translate('Choisissez à qui demander une carte.')
      : translate('Touchez une carte de votre main pour demander sa valeur.')
  if (m.id === 'boxes') return translate('Tracez un côté. Fermez un carré pour rejouer.')
  if (m.id === 'mills') {
    if (m.classic?.pending)
      return translate('Moulin ! Retirez un pion adverse parmi les pions éclairés.')
    if (m.tokens.some(Boolean))
      return translate(
        'Posez un pion. Alignez-en 3 sur un même trait pour en prendre un à l’adversaire.',
      )
    const side = m.choices.find((o) => o.from !== undefined)?.from
    if (
      side !== undefined &&
      value(m, 'fly', 1) &&
      m.tiles.filter((v) => v === m.tiles[side]).length === 3
    )
      return translate('Il vous reste 3 pions. Sélectionnez-en un puis sautez sur un point libre.')
    return translate('Sélectionnez un pion puis sa destination.')
  }
  if (m.id === 'kalah') return translate('Touchez un creux éclairé pour semer ses graines.')
  if (m.stakes?.phase === 'wager')
    return translate('Misez avant la donne. Jetons fictifs, sans valeur réelle.')
  if (m.stakes?.phase === 'bet') return translate('Le montant inclut les jetons déjà engagés.')
  if (m.classic?.pending) return translate('Choisissez la couleur suivante.')
  if (!m.width && m.choices.length === 1 && m.choices[0].label === 'Passer')
    return translate('Aucune carte compatible. Passez la main.')
  if (m.classic?.promote !== undefined) return translate('Choisissez la pièce de promotion.')
  if (m.classic?.chain !== undefined) return translate('Continuez la rafle avec le même pion.')
  if (
    m.classic &&
    m.choices.some((o) => o.label === 'Piocher') &&
    ['eight', 'aurora', 'gale'].includes(m.id)
  )
    return translate('Aucune carte compatible. Touchez la pioche.')

  switch (m.id) {
    case 'chess':
      return m.classic?.check
        ? translate('Échec ! Protégez votre roi.')
        : translate('Déplacez une pièce sur une case éclairée.')
    case 'go':
      return (m.classic?.passes ?? 0) + 1 >= value(m, 'passes', 2)
        ? translate('La prochaine passe termine la partie.')
        : translate('Posez une pierre sur une intersection libre ou passez.')
    case 'draughts':
      return m.choices.some((o) => o.kind === 'push')
        ? translate('Prise obligatoire. Sautez le pion adverse.')
        : translate('Déplacez un pion en diagonale.')
    case 'reversi':
      return translate('Posez votre disque sur une des cases éclairées.')
    case 'four':
      return translate('Touchez une colonne ou glissez-y votre jeton.')
    case 'noughts':
      return translate('Touchez une case pour y poser votre symbole.')
    case 'gale': {
      if (m.choices.some((o) => o.label === 'Rafale !'))
        return translate('Annoncez « Rafale ! » avant votre avant-dernière carte.')
      if (m.classic?.debt)
        return (
          (value(m, 'reflect', 1)
            ? translate('Abri renvoie +') +
              Math.min(250, m.classic.debt * value(m, 'multiplier', 1)) +
              ' ' +
              translate('au dernier expéditeur')
            : translate('Abri annule le cumul')) +
          (value(m, 'stack', 1) ? ' · +' + value(m, 'burden', 2) + ' ' + translate('cumule') : '') +
          ' ' +
          translate('· ou encaissez.')
        )
      if (m.classic?.called) return translate('Dernière carte annoncée. Jouez une carte.')
      if (m.classic?.exposed !== undefined) return translate('Le prochain coup ferme le contre.')
      return translate('Même couleur, même signe ou Boussole.')
    }
    case 'eight':
      return translate('Suivez la valeur ou la couleur. Un huit ou un joker est libre.')
    case 'aurora':
      return value(m, 'eclipse', 1)
        ? translate('Même ciel, même nombre ou somme de 14.')
        : translate('Même ciel ou même nombre.')
    case 'poker':
      return m.step === value(m, 'changes', 3)
        ? translate('Échanges terminés. Validez votre main.')
        : translate('Échangez jusqu’à') +
            ' ' +
            value(m, 'changes', 3) +
            ' ' +
            translate('cartes, puis validez.')
    case 'blackjack':
      return m.choices.length === 1
        ? translate('Vous avez 21 ! Confirmez votre main.')
        : translate('Tirez une carte ou gardez votre main.')
    case 'battle':
      return translate('Touchez le paquet pour retourner votre carte.')
    case 'rummy':
      return m.classic?.drawn
        ? translate('Défaussez une carte au centre.')
        : translate('Piochez ou prenez la carte exposée.')
    case 'president':
      return m.table.length
        ? translate('Montez avec le même nombre de cartes ou passez.')
        : translate('Choisissez le nombre de cartes puis glissez une valeur.')
    case 'tides':
      return m.bids.includes(-1)
        ? translate('Combien de plis allez-vous gagner ?')
        : m.table.length
          ? translate('Fournissez la famille') +
            ' ' +
            translate(symbols[Math.floor(m.table[0] / 10)]) +
            ' ' +
            translate('si possible.')
          : translate('Glissez votre carte au centre du tapis.')
    case 'masks':
      return translate('Glissez une mise au centre. Les doublons s’annulent.')
    case 'elixir':
      return translate('Tirez une carte de la pioche ou distillez avant un doublon.')
    case 'fireflies':
      return (
        translate('Posez une carte au centre, passez le reste') +
        ' ' +
        (m.round % 2 ? translate('à gauche.') : translate('à droite.'))
      )
    case 'garden':
      return translate(
        'Choisissez un paysage puis une case. Les terrasses dorées doublent le gain.',
      )
    case 'prism':
      return translate('Déposez sur un point lumineux ou retirez un de vos cristaux à la base.')
    case 'courier':
      return translate('Rejoignez un colis puis son port. Suivez le vent pour aller plus loin.')
    case 'basalt':
      return translate('Sélectionnez un golem. Occupez les trois sanctuaires au centre.')
    case 'armada':
      return translate('Sélectionnez un navire. Rapportez les cristaux à votre port.')
  }
}
function subScore(m: Match, i: number) {
  if (m.parlor) {
    if (m.id === 'tarot') return m.tricks[i] + ' ' + translate('plis')
    if (m.id === 'scopa')
      return (
        m.sets[i].length + ' ' + translate('cartes') + ' · Scopa ×' + (m.parlor.sweeps?.[i] ?? 0)
      )
    if (m.id === 'battlecards') return ''
    if (m.id === 'visions')
      return [
        m.lead === i ? translate('Rêveur') : '',
        m.parlor.roundScores ? '+' + m.parlor.roundScores[i] + ' pts' : '',
      ]
        .filter(Boolean)
        .join(' · ')
    return ''
  }
  if (m.social) return translate('J') + (i + 1)
  if (m.id === 'thirteen') return m.handSizes[i] + ' ' + translate('cartes')
  if (m.id === 'atolls') return m.owners.filter((x) => x === i).length + ' ' + translate('îlots')
  if (m.stakes) {
    const b = m.stakes
    if (b.net)
      return (
        (b.net[i] > 0 ? '+' : '') +
        b.net[i] +
        (m.sets[i].length
          ? ' · ' +
            (m.id === 'blackjack'
              ? m.tricks[i] + '/21'
              : m.sets[i].map((v) => face(m.id, v)).join(' '))
          : '')
      )
    if (b.folded[i]) return translate(b.paid[i] ? 'Couché' : 'Hors jeu')
    return translate('Mise') + ' ' + b.paid[i]
  }
  if (m.mission) {
    const c = m.mission,
      f = m.figures[i]
    return isAdventure(c.book.mode)
      ? c.phase === 'draft'
        ? translate('J') + (i + 1)
        : c.book.roster[f.role].name +
          ' · ' +
          f.hp +
          '/' +
          f.max +
          ' ' +
          translate('PV · Niv.') +
          ' ' +
          c.traits[i].level
      : m.tokens[i] + ' ' + translate('PC')
  }
  if (m.classic) {
    if (m.id === 'mills')
      return m.tokens[i]
        ? m.tokens[i] + ' ' + translate('à poser')
        : m.tiles.filter((x) => x === i).length + ' ' + translate('pions')
    if (m.id === 'kalah') return translate('Grenier')
    if (m.id === 'boxes') return translate('Carrés')
    if (m.id === 'hearts') return translate('Donne') + ' +' + m.tricks[i]
    if (m.id === 'gofish' && m.sets[i].length)
      return (
        translate('Carrés de cartes') +
        ' · ' +
        m.sets[i].map((r) => face(m.id, r).slice(0, -1)).join(' ')
      )
    if (m.width) {
      if (m.id === 'four') return i ? translate('Jaune') : translate('Rouge')
      if (m.id === 'noughts') return i ? translate('Cercle') : translate('Croix')
      const side = (m.id === 'chess' ? i === 0 : i === 1) ? translate('Blancs') : translate('Noirs')
      return side + (m.id === 'go' ? ' · ' + m.tricks[i] + ' ' + translate('prise(s)') : '')
    }
    if (m.id === 'battle') return translate('J') + (i + 1)
    if (m.id === 'poker' && m.sets[i].length) return m.sets[i].map((v) => face(m.id, v)).join(' ')
    if (m.id === 'blackjack' && m.classic.result) return m.tricks[i] + ' / 21'
    if (m.id === 'gale' && m.classic.exposed === i) return translate('1 carte !')
    if (m.id === 'gale' && m.classic.called && i === m.lead) return translate('Rafale !')
    return (
      m.handSizes[i] + (m.handSizes[i] === 1 ? ' ' + translate('carte') : ' ' + translate('cartes'))
    )
  }
  const f = m.figures.find((q) => q.owner === i)
  switch (m.id) {
    case 'tides':
      return m.bids[i] < 0
        ? translate('Annonce…')
        : m.tricks[i] + ' / ' + m.bids[i] + ' ' + translate('plis')
    case 'masks':
      return (
        m.sets[i].length +
        ' ' +
        translate('reliques ·') +
        ' ' +
        m.handSizes[i] +
        ' ' +
        translate('mises')
      )
    case 'fireflies':
      return m.sets[i].map((v) => ['☾', '★', '✿', '◈'][v]).join(' ') || translate('En collecte')
    case 'elixir':
      return m.tokens[i] + ' antidotes'
    case 'courier':
      return f && f.cargo >= 0
        ? '→ ' + translate(routes[f.cargo])
        : translate('Souffles ×') + ' ' + m.tokens[i]
    case 'prism':
      return m.tokens[i] + ' ' + translate('retraits')
    case 'garden':
      return m.owners.filter((x) => x === i).length + ' ' + translate('paysages')
    default:
      return m.figures.filter((q) => q.owner === i && q.hp > 0).length + ' ' + translate('unités')
  }
}

export function usePlay(view: RoomView) {
  const [lens, steer] = useState(() => preset(view.game.match?.mission ? 'close' : 'table'))
  const [inspection, inspect] = useState<Play['inspection']>()
  const last = useRef(0)
  const retrying = useRoom((s) => s.retrying)
  const game = view.game
  const index = view.playingAt ?? 0
  const can =
    game.winner === null &&
    view.connected === game.players.length &&
    !retrying &&
    view.seat === game.active
  useEffect(() => {
    inspect(undefined)
    steer(preset(view.game.match?.mission ? 'close' : 'table'))
  }, [game.match?.id, view.salon?.waiting, view.seat, view.metadata.name, index])
  function preview(lift: Lift | null) {
    const { room, view: current, previews } = useRoom.getState()
    if (
      !room?.connection.isOpen ||
      !can ||
      !current ||
      current.playingAt !== view.playingAt ||
      current.game.revision !== game.revision ||
      !current.game.match
    )
      return
    const next = { ...previews }
    if (lift) next[index] = { seat: view.seat, table: index, revision: game.revision, lift }
    else delete next[index]
    useRoom.setState({ previews: next })
    const now = performance.now()
    if (!lift || now - last.current >= 70 || last.current === 0) {
      room.send('preview', { lift, revision: game.revision })
      last.current = lift ? now : 0
    }
  }
  const play: Play | undefined =
    !view.salon?.waiting && (playerOnly || game.match || view.salon)
      ? {
          index,
          seat: view.seat,
          can,
          camera: lens.overview ? 'room' : lens.mode,
          lens,
          steer,
          preview,
          inspect,
          inspection: can && inspection?.revision === game.revision ? inspection : undefined,
          choose(move, input) {
            const room = useRoom.getState().room
            if (!game.match) return
            const choice = game.match.choices.indexOf(move)
            if (can && choice >= 0 && room?.connection.isOpen)
              room.send('intent', {
                revision: game.revision,
                action: {
                  type: 'choose',
                  index: choice,
                  ...(input !== undefined ? { input } : {}),
                },
              })
          },
        }
      : undefined
  return { play }
}
function info(m: Match, seat: number) {
  if (m.id === 'pyramid') {
    const h = m.hands[seat] ?? []
    if (h.length)
      return h
        .map((v, i) => (m.social!.phase === 'refresh' ? m.step + 1 : i + 1) + ' · ' + face(m.id, v))
        .join('   /   ')
    return m.table.length ? face(m.id, m.table.at(-1)!) + ' · ' + m.round + ' pts' : ''
  }
  if (m.id === 'palm') {
    const p = m.social!,
      top = p.pile.at(-1)
    if (p.phase === 'task')
      return face(m.id, m.table[0]) + ' · ' + translate(palmTasks[m.table[0] % 13])
    return (
      translate('Pile') +
      ' · ' +
      p.pile.length +
      (top
        ? ' · ' +
          (top.x < 0 ? '←' : '→') +
          Math.abs(top.x) +
          ' ' +
          (top.z < 0 ? '↑' : '↓') +
          Math.abs(top.z)
        : '')
    )
  }
  if (m.id === 'thirteen') return translate('Compteur') + ' · ' + m.step + ' / 13'
  if (m.id === 'atolls')
    return translate('Perle +3') + ' · ' + translate('Jonction') + ' +' + value(m, 'bridge', 4)
  if (m.mission) return objective(m)
  if (m.classic) {
    if (m.classic.result) return gameText(m.classic.result)
    if (m.id === 'hearts') {
      const pass = m.classic.outgoing?.[seat]
      if (pass && pass.length < 3)
        return (
          translate('Vers') +
          ' ' +
          translate('J') +
          (((seat + m.classic.direction!) % m.hands.length) + 1) +
          ' · ' +
          pass.length +
          '/3'
        )
      return (
        translate('Donne') +
        ' ' +
        m.round +
        '/' +
        m.limit +
        (m.table.length ? ' · ' + suits[Math.floor(m.table[0] / 13)] : '')
      )
    }
    if (m.id === 'gofish' || m.id === 'oldmaid')
      return m.classic.target === undefined
        ? translate('Pioche') + ' · ' + m.stock
        : translate('Adversaire') + ' · ' + translate('J') + (m.classic.target + 1)
    if (m.id === 'boxes') return m.step + ' / ' + (m.width ** 2 - 1) / 2 + ' ' + translate('traits')
    if (m.id === 'mills')
      return m.classic.pending
        ? translate('Prise')
        : m.tokens.some(Boolean)
          ? translate('Placement')
          : translate('Déplacement')
    if (m.id === 'kalah') return translate('Graines') + ' · ' + m.tiles[6] + ' – ' + m.tiles[13]
    if (m.stakes?.phase === 'wager')
      return seat >= 0 && m.stakes.paid[seat]
        ? translate('Mise validée')
        : seat >= 0 && m.stakes.folded[seat]
          ? translate('Hors jeu')
          : translate('Mise') +
            ' · 2 – ' +
            Math.min(200, Math.floor((m.stakes.opening[seat] ?? 200) / 2) * 2)
    if (m.stakes?.phase === 'bet')
      return (
        'Pot · ' +
        m.stakes.paid.reduce((a, b) => a + b, 0) +
        ' · ' +
        translate('Mise') +
        ' ' +
        Math.max(...m.stakes.paid) +
        (m.hands[seat]?.length ? ' · ' + translate(pokerHand(m.hands[seat], m.variant)) : '')
      )
    const hand = m.hands[seat]
    if (m.id === 'blackjack')
      return hand?.length
        ? translate('Main ·') + ' ' + twentyOne(hand) + ' / 21'
        : translate('Banque')
    if (m.id === 'poker')
      return (
        (hand?.length === 5
          ? (m.variant?.combos?.length ? pokerHand(hand, m.variant) : translate(pokerHand(hand))) +
            ' · '
          : '') +
        m.step +
        ' / ' +
        value(m, 'changes', 3) +
        ' ' +
        translate('échanges')
      )
    if (m.id === 'rummy' && hand?.length === 7)
      return matched(hand) + ' / 7 ' + translate('cartes combinées')
    if (m.id === 'battle')
      return m.guard ? translate('Bataille !') : m.stock + ' ' + translate('en pioche')
    if (m.id === 'gale') {
      if (m.classic.pending) return translate('Boussole')
      return (
        (m.classic.direction === 1 ? '↻ ' : '↺ ') +
        galeMarks[m.wind] +
        ' ' +
        translate(galeColors[m.wind]) +
        (m.classic.debt ? ' · +' + m.classic.debt : '')
      )
    }
    if (m.id === 'president') return translate(['', 'Simple', 'Paire', 'Brelan', 'Carré'][m.step])
    if (m.id === 'eight' || m.id === 'aurora')
      return m.classic.pending
        ? translate('Annonce')
        : (m.classic.direction === 1 ? '↻ ' : '↺ ') +
            translate((m.id === 'eight' ? suits : skies)[m.wind])
    if (m.id === 'go') {
      if (!m.classic.passes)
        return 'Komi ' + value(m, 'komi', 6.5).toLocaleString(translate('fr-FR'))
      const [black, white] = goScore(
        m.tiles,
        value(m, 'komi', 6.5),
        value(m, 'scoring', 0),
        m.tricks,
      )
      return (
        translate('Si passe · Noir') +
        ' ' +
        black +
        ' / ' +
        translate('Blanc') +
        ' ' +
        white.toLocaleString(translate('fr-FR'))
      )
    }
    if (m.id === 'reversi' && m.choices.length)
      return (
        m.choices.length +
        (m.choices.length === 1
          ? ' ' + translate('coup possible')
          : ' ' + translate('coups possibles'))
      )
    if (m.id === 'chess' && m.classic.check) return translate('Échec')
    return ''
  }
  const sum = m.table.reduce((n, c) => n + (c % 10), 0)
  switch (m.id) {
    case 'masks':
      return (
        translate('Lot ·') +
        ' ' +
        sum +
        ' pts' +
        (m.history.length ? '　' + translate('Mises ·') + ' ' + m.history.join(' / ') : '')
      )
    case 'tides':
      return (
        translate('Atout ·') +
        ' ' +
        translate(symbols[m.wind]) +
        (m.history.length && !m.table.length ? ' ' + translate('Dernier pli') : '')
      )
    case 'elixir':
      return (
        sum +
        (m.table.length >= 4 ? value(m, 'bonus', 5) : 0) +
        ' pts' +
        (m.guard ? ' ' + translate('· Protégé') : '')
      )
    case 'fireflies':
      return (
        translate('Choix') +
        ' ' +
        Math.min(value(m, 'hand', 5), m.step + 1) +
        ' / ' +
        value(m, 'hand', 5) +
        (m.sealed[seat] >= 0 ? ' · ' + face(m.id, m.sealed[seat]) : '')
      )
    case 'courier':
    case 'armada':
      return (
        translate('Vent') +
        ' ' +
        translate(winds[m.wind]) +
        ' ' +
        ['→', '↓', '←', '↑'][m.wind] +
        (m.id === 'armada' && seat >= 0 ? ' · ↻ ×' + m.tokens[seat] : '')
      )
    case 'prism':
      return translate('4 cristaux alignés')
    case 'basalt':
      return (
        2 -
        m.step +
        (m.step ? ' action' : ' actions') +
        (seat >= 0 ? ' · ' + translate('Charges') + ' ×' + m.tokens[seat] : '')
      )
    case 'garden':
      return translate('Terrasse ×2')
  }
}
export function TableTools({
  media,
  view,
  play,
  members,
}: {
  view: RoomView
  play: Play
  members: () => void
  media?: React.ReactNode
}) {
  const { game, seat } = view,
    m = game.match!,
    detail = collection[m.id]
  const [panel, set] = useState<'Règles' | 'Journal' | 'Jetons fictifs'>()
  const retrying = useRoom((s) => s.retrying)
  const name = (i: number) => view.presence[i]?.name || game.players[i]?.name || translate('Invité')
  const won = game.winner !== null
  const waiting = view.connected !== game.players.length
  const scores = m.teams ? totals(m, game.players) : undefined
  const lead = m.mission?.outcome
    ? m.mission.outcome === 'won'
      ? translate('Victoire collective')
      : translate('Mission échouée')
    : won
      ? m.id === 'oldmaid' && m.victors.length === game.players.length - 1 && !value(m, 'first', 0)
        ? translate('Pouilleux') +
          ' · ' +
          name(game.players.findIndex((_, i) => !m.victors.includes(i)))
        : teamWin(m)
          ? translate('Victoire · équipe') + ' ' + m.teams![m.victors[0]]
          : (m.victors.length > 1 ? translate('Égalité ·') + ' ' : translate('Victoire ·') + ' ') +
            m.victors.map(name).join(' · ')
      : retrying
        ? translate('Reconnexion…')
        : waiting
          ? translate('En attente ·') + ' ' + view.connected + '/' + game.players.length
          : play.can
            ? translate('À vous de jouer')
            : name(game.active) + ' ' + translate('joue')
  const title =
    (m.variant || m.mission) && view.metadata.name !== detail.name
      ? view.metadata.name
      : translate(detail.name)
  const overview = play.camera === 'room'
  const event = game.events[0]
  return (
    <>
      <div className="felt-bar">
        <ReturnToSalon view={view} />
        <div className="felt-title">
          <b>{title}</b>
          <small>
            Table {play.index + 1} {translate('· Manche')} {m.round}
            {m.limit ? ' / ' + m.limit : ''}
          </small>
        </div>
        <MechanicMenu game={game} seat={seat} board={view.board} disabled={retrying || waiting} />
        <TurnControls view={view} />
        <Social inline />
        {media}
        <Icon title="Participants" onClick={members}>
          <UsersRound />
        </Icon>
        <Icon title={translate('Journal')} onClick={() => set('Journal')}>
          <History />
        </Icon>
        <Icon title={translate('Règles')} onClick={() => set('Règles')}>
          <BookOpen />
        </Icon>
        <Icon title={translate('Quitter la salle')} onClick={leave}>
          <LogOut />
        </Icon>
      </div>
      <CameraMenu play={play} />
      {m.id === 'quays' && !overview && (
        <Bank active={game.active} m={m} seat={seat} players={game.players} name={name} />
      )}
      {!overview && (
        <TablePeople
          view={view}
          score={(i) => (
            <>
              {!(m.mission && isAdventure(m.mission.book.mode)) &&
                m.id !== 'prism' &&
                (!!m.variant?.rules.length ||
                  !m.classic ||
                  [
                    'hearts',
                    'kalah',
                    'boxes',
                    'gofish',
                    'poker',
                    'battle',
                    'blackjack',
                    'reversi',
                  ].includes(m.id) ||
                  (won && ['go', 'rummy'].includes(m.id))) &&
                (scores
                  ? translate('Équipe') + ' ' + Number(scores[i].toFixed(2))
                  : Number(game.players[i].points.toFixed(2))) +
                  (m.id === 'battlecards'
                    ? ' cartes'
                    : m.id === 'quays'
                      ? ' ◉'
                      : m.stakes
                        ? ' ◉'
                        : ' pts')}
              <span className="score-detail">{subScore(m, i)}</span>
            </>
          )}
        />
      )}
      {!waitingForPlayers(view) && (
        <div
          data-turn={
            overview || waiting || retrying ? 'idle' : won ? 'end' : play.can ? 'mine' : 'other'
          }
          className={'felt-status' + (m.mission ? ' mission-status' : '')}
        >
          {m.id === 'gale' && !won && !waiting && !retrying && (
            <GaleSignal view={view} play={play} />
          )}
          {overview ? (
            <>
              {event?.type === 'gale' && (
                <small className="gale-report" role="status">
                  {name(event.player)} · {gameText(event.message)}
                </small>
              )}
              <Button
                variant="default"
                onClick={() => play.steer((l) => ({ ...l, overview: false }))}
              >
                {translate('Revenir à la table')}
              </Button>
            </>
          ) : (
            <>
              <div className="turn-heading" role="status">
                <b key={lead}>{lead}</b>
                {!won && !waiting && (
                  <span>{m.parlor ? translate(m.parlor.phase) : info(m, seat)}</span>
                )}
              </div>
              {m.stakes && (
                <button
                  type="button"
                  className="chip-wallet"
                  onClick={() => set('Jetons fictifs')}
                  aria-haspopup="dialog"
                >
                  {translate('Jetons fictifs')}
                  {seat >= 0 && (
                    <>
                      {' '}
                      · {game.players[seat].points} ◉ · {translate('Mise')} {m.stakes.paid[seat]}{' '}
                      {m.stakes.net &&
                        ' · Δ ' + (m.stakes.net[seat] > 0 ? '+' : '') + m.stakes.net[seat]}
                    </>
                  )}{' '}
                  ›
                </button>
              )}
              {m.parlor && (
                <Parlor
                  balance={game.players[seat]?.points ?? 0}
                  m={m}
                  seat={seat}
                  choose={play.choose}
                  can={play.can}
                />
              )}
              {!m.parlor && play.can && (!m.mission || m.mission.phase !== 'draft') && (
                <SelectionHint m={m} play={play} fallback={prompt(m)} />
              )}
              {m.mission && (
                <MissionActions
                  key={m.mission.phase + play.can + game.active}
                  m={m}
                  can={play.can}
                  choose={play.choose}
                />
              )}
              {event && (
                <small
                  key={event.revision}
                  className={event.type === 'gale' ? 'gale-report' : 'last-action'}
                  role={event.type === 'gale' ? 'status' : undefined}
                >
                  {name(event.player)} · {gameText(event.message)}
                </small>
              )}
              {!m.parlor && !won && !m.mission && !waiting && !retrying && (
                <FeltActions
                  name={name}
                  key={play.index + '-' + m.id + '-' + seat}
                  m={m}
                  play={play}
                  revision={game.revision}
                />
              )}
            </>
          )}
        </div>
      )}
      {panel && (
        <Modal title={translate(panel)} close={() => set(undefined)}>
          <div className="ed-rules">
            {panel === 'Jetons fictifs' && m.stakes ? (
              <>
                <table className="chip-ledger">
                  <thead>
                    <tr>
                      {['Joueur', 'Mise', 'Solde', 'Gain net'].map((key) => (
                        <th key={key}>{translate(key)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {game.players.map((p, i) => {
                      const b = m.stakes!,
                        diff = b.net?.[i]
                      return (
                        <tr key={i}>
                          <th scope="row" style={{ color: p.color }}>
                            {name(i)}
                            {b.folded[i]
                              ? ' · ' + translate(b.paid[i] ? 'Couché' : 'Hors jeu')
                              : ''}
                          </th>
                          <td>{b.paid[i]}</td>
                          <td>{p.points}</td>
                          <td>{diff === undefined ? '—' : (diff > 0 ? '+' : '') + diff}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                {m.sets.map(
                  (cards, i) =>
                    cards.length > 0 && (
                      <p key={i}>
                        {name(i)} · {cards.map((v) => face(m.id, v)).join(' ')} ·{' '}
                        {m.id === 'poker'
                          ? translate(pokerHand(cards, m.variant))
                          : twentyOne(cards) + '/21'}
                      </p>
                    ),
                )}
                <p>
                  {translate(
                    'Les jetons sont propres à cette partie, sans valeur réelle et sans achat. Le solde ne se transfère pas.',
                  )}
                </p>
              </>
            ) : panel === 'Règles' ? (
              <>
                {m.variant &&
                  (!m.stakes ||
                    m.variant.guide ||
                    m.variant.ranking ||
                    m.variant.combos ||
                    m.variant.rules.length ||
                    Object.keys(m.variant.values).length > 1) && (
                    <div className="game-variant">
                      <h3>{translate('Règles de cette variante')}</h3>
                      <VariantSummary settings={m.variant} id={m.id} />
                      <p>
                        {translate(
                          'Les réglages de cette partie passent avant les règles de base.',
                        )}
                      </p>
                    </div>
                  )}
                {isCommunityEdition(m.id) ? (
                  <h3>{title}</h3>
                ) : (
                  <GameRules id={m.id} name={title} match={m} />
                )}
                {m.teams && (
                  <div className="team-rules">
                    <strong>{translate('Jeu en équipe')}</strong>
                    <p>
                      {m.id === 'prism'
                        ? translate('Alignez quatre cristaux de votre équipe.')
                        : ['eight', 'president', 'gale', 'aurora'].includes(m.id)
                          ? translate('La première main vide fait gagner toute son équipe.')
                          : translate(
                              'Les scores des équipiers s’additionnent. Le meilleur total remporte la partie.',
                            )}
                      {m.id === 'gale' &&
                        ' ' + translate('Seul un adversaire peut faire un contre-Rafale.')}
                      {detail.category === 'Wargame' &&
                        ' ' +
                          translate(
                            'Les unités alliées peuvent se soutenir et ne peuvent pas se cibler pour attaquer.',
                          )}
                      {m.handSizes.some((n) => n > 0) &&
                        ' ' +
                          translate(
                            'Ouvrez Équipe pour consulter les mains et suggérer une carte. Chacun joue uniquement ses propres cartes.',
                          )}{' '}
                      {translate('Le canal Équipe reste privé.')}
                    </p>
                  </div>
                )}
                {m.mission && <p>{translate(m.mission.book.intro)}</p>}
                {isCommunityEdition(m.id) && (
                  <p>
                    {m.width
                      ? translate(
                          'Faites glisser une pièce sur une case éclairée ou sélectionnez-la puis touchez la case.',
                        )
                      : translate(
                          'Faites glisser une carte au centre du tapis ou sélectionnez-la puis touchez le centre.',
                        )}
                  </p>
                )}
                {isCommunityEdition(m.id) &&
                  detail.rules.map((r, i) => (
                    <p key={r}>
                      <b>{i + 1}</b>
                      {translate(r)}
                    </p>
                  ))}
              </>
            ) : (
              <>
                {m.mission?.log.map((line, i) => (
                  <p key={'m' + i}>{line}</p>
                ))}
                {!event && <p>{translate('La partie vient de commencer.')}</p>}
                {game.events.map((e) => (
                  <p key={e.revision}>
                    <b>{e.revision}</b>
                    {name(e.player)} · {gameText(e.message)}
                  </p>
                ))}
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
