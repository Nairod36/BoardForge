import { MechanicMenu } from './MechanicActions'
import { VariantSummary } from './VariantRules'
import { playerOnly } from './platform'
import { FeltActions, GaleSignal } from './FeltActions'
import { goScore, matched, pokerHand, twentyOne } from '@tableverse/engine'
import { TablePeople } from './TablePeople'
import { MissionActions, objective, instruction } from './CampaignPanel'
import { useState, useRef, useEffect } from 'react'
import { BookOpen, History, LogOut, Link2, UsersRound } from 'lucide-react'
import { type Play, preset } from '@tableverse/renderer'
import { CameraMenu } from './CameraMenu'
import {
  type Match,
  teamWin,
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
import { useRoom, leave, copyInvite } from './Rooms'
import { inDiscord } from './DiscordActivity'
import { Social } from './Social'
import { ReturnToSalon } from './Salon'
import { CoverArt } from './CoverArt'
function prompt(m: Match) {
  if (m.mission) return instruction(m)
  if (m.classic?.result) return 'Vérifiez les scores puis lancez la distribution suivante.'
  if (m.classic?.pending) return 'Choisissez la couleur suivante.'
  if (!m.width && m.choices.length === 1 && m.choices[0].label === 'Passer')
    return 'Aucune carte compatible. Passez la main.'
  if (m.classic?.promote !== undefined) return 'Choisissez la pièce de promotion.'
  if (m.classic?.chain !== undefined) return 'Continuez la rafle avec le même pion.'
  if (
    m.classic &&
    m.choices.some((o) => o.label === 'Piocher') &&
    ['eight', 'aurora', 'gale'].includes(m.id)
  )
    return 'Aucune carte compatible. Touchez la pioche.'

  switch (m.id) {
    case 'chess':
      return m.classic?.check
        ? 'Échec ! Protégez votre roi.'
        : 'Déplacez une pièce sur une case éclairée.'
    case 'go':
      return (m.classic?.passes ?? 0) + 1 >= value(m, 'passes', 2)
        ? 'La prochaine passe termine la partie.'
        : 'Posez une pierre sur une intersection libre ou passez.'
    case 'draughts':
      return m.choices.some((o) => o.kind === 'push')
        ? 'Prise obligatoire. Sautez le pion adverse.'
        : 'Déplacez un pion en diagonale.'
    case 'reversi':
      return 'Posez votre disque sur une des cases éclairées.'
    case 'four':
      return 'Touchez une colonne ou glissez-y votre jeton.'
    case 'noughts':
      return 'Touchez une case pour y poser votre symbole.'
    case 'gale': {
      if (m.choices.some((o) => o.label === 'Rafale !'))
        return 'Annoncez « Rafale ! » avant votre avant-dernière carte.'
      if (m.classic?.debt)
        return (
          (value(m, 'reflect', 1)
            ? 'Abri renvoie +' +
              Math.min(250, m.classic.debt * value(m, 'multiplier', 1)) +
              ' au dernier expéditeur'
            : 'Abri annule le cumul') +
          (value(m, 'stack', 1) ? ' · +' + value(m, 'burden', 2) + ' cumule' : '') +
          ' · ou encaissez.'
        )
      if (m.classic?.called) return 'Dernière carte annoncée. Jouez une carte.'
      if (m.classic?.exposed !== undefined) return 'Le prochain coup ferme le contre.'
      return 'Même couleur, même signe ou Boussole.'
    }
    case 'eight':
      return 'Suivez la valeur ou la couleur. Un huit ou un joker est libre.'
    case 'aurora':
      return value(m, 'eclipse', 1)
        ? 'Même ciel, même nombre ou somme de 14.'
        : 'Même ciel ou même nombre.'
    case 'poker':
      return m.step === value(m, 'changes', 3)
        ? 'Échanges terminés. Validez votre main.'
        : 'Échangez jusqu’à ' + value(m, 'changes', 3) + ' cartes, puis validez.'
    case 'blackjack':
      return m.choices.length === 1
        ? 'Vous avez 21 ! Confirmez votre main.'
        : 'Tirez une carte ou gardez votre main.'
    case 'battle':
      return 'Touchez le paquet pour retourner votre carte.'
    case 'rummy':
      return m.classic?.drawn
        ? 'Défaussez une carte au centre.'
        : 'Piochez ou prenez la carte exposée.'
    case 'president':
      return m.table.length
        ? 'Montez avec le même nombre de cartes ou passez.'
        : 'Choisissez le nombre de cartes puis glissez une valeur.'
    case 'tides':
      return m.bids.includes(-1)
        ? 'Combien de plis allez-vous gagner ?'
        : m.table.length
          ? 'Fournissez la famille ' + symbols[Math.floor(m.table[0] / 10)] + ' si possible.'
          : 'Glissez votre carte au centre du tapis.'
    case 'masks':
      return 'Glissez une mise au centre. Les doublons s’annulent.'
    case 'elixir':
      return 'Tirez une carte de la pioche ou distillez avant un doublon.'
    case 'fireflies':
      return (
        'Posez une carte au centre, passez le reste ' + (m.round % 2 ? 'à gauche.' : 'à droite.')
      )
    case 'garden':
      return 'Choisissez un paysage puis une case. Les terrasses dorées doublent le gain.'
    case 'prism':
      return 'Déposez sur un point lumineux ou retirez un de vos cristaux à la base.'
    case 'courier':
      return 'Rejoignez un colis puis son port. Suivez le vent pour aller plus loin.'
    case 'basalt':
      return 'Sélectionnez un golem. Occupez les trois sanctuaires au centre.'
    case 'armada':
      return 'Sélectionnez un navire. Rapportez les cristaux à votre port.'
  }
}
function subScore(m: Match, i: number) {
  if (m.mission) {
    const c = m.mission,
      f = m.figures[i]
    return isAdventure(c.book.mode)
      ? c.phase === 'draft'
        ? 'J' + (i + 1)
        : c.book.roster[f.role].name +
          ' · ' +
          f.hp +
          '/' +
          f.max +
          ' PV · Niv. ' +
          c.traits[i].level
      : m.tokens[i] + ' PC'
  }
  if (m.classic) {
    if (m.width) {
      if (m.id === 'four') return i ? 'Jaune' : 'Rouge'
      if (m.id === 'noughts') return i ? 'Cercle' : 'Croix'
      const side = (m.id === 'chess' ? i === 0 : i === 1) ? 'Blancs' : 'Noirs'
      return side + (m.id === 'go' ? ' · ' + m.tricks[i] + ' prise(s)' : '')
    }
    if (m.id === 'battle') return 'J' + (i + 1)
    if (m.id === 'poker' && m.sets[i].length) return m.sets[i].map((v) => face(m.id, v)).join(' ')
    if (m.id === 'blackjack' && m.classic.result) return m.tricks[i] + ' / 21'
    if (m.id === 'gale' && m.classic.exposed === i) return '1 carte !'
    if (m.id === 'gale' && m.classic.called && i === m.lead) return 'Rafale !'
    return m.handSizes[i] + (m.handSizes[i] === 1 ? ' carte' : ' cartes')
  }
  const f = m.figures.find((q) => q.owner === i)
  switch (m.id) {
    case 'tides':
      return m.bids[i] < 0 ? 'Annonce…' : m.tricks[i] + ' / ' + m.bids[i] + ' plis'
    case 'masks':
      return m.sets[i].length + ' reliques · ' + m.handSizes[i] + ' mises'
    case 'fireflies':
      return m.sets[i].map((v) => ['☾', '★', '✿', '◈'][v]).join(' ') || 'En collecte'
    case 'elixir':
      return m.tokens[i] + ' antidotes'
    case 'courier':
      return f && f.cargo >= 0 ? '→ ' + routes[f.cargo] : 'Souffles × ' + m.tokens[i]
    case 'prism':
      return m.tokens[i] + ' retraits'
    case 'garden':
      return m.owners.filter((x) => x === i).length + ' paysages'
    default:
      return m.figures.filter((q) => q.owner === i && q.hp > 0).length + ' unités'
  }
}

export function usePlay(view: RoomView) {
  const [lens, steer] = useState(() => preset(view.game.match?.mission ? 'close' : 'table'))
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
          choose(move) {
            const room = useRoom.getState().room
            if (!game.match) return
            const choice = game.match.choices.indexOf(move)
            if (can && choice >= 0 && room?.connection.isOpen)
              room.send('intent', {
                revision: game.revision,
                action: { type: 'choose', index: choice },
              })
          },
        }
      : undefined
  return { play }
}
function info(m: Match, seat: number) {
  if (m.mission) return objective(m)
  if (m.classic) {
    if (m.classic.result) return m.classic.result
    const hand = m.hands[seat]
    if (m.id === 'blackjack') return hand?.length ? 'Main · ' + twentyOne(hand) + ' / 21' : 'Banque'
    if (m.id === 'poker')
      return (
        (hand?.length === 5 ? pokerHand(hand, m.variant) + ' · ' : '') +
        m.step +
        ' / ' +
        value(m, 'changes', 3) +
        ' échanges'
      )
    if (m.id === 'rummy' && hand?.length === 7) return matched(hand) + ' / 7 cartes combinées'
    if (m.id === 'battle') return m.guard ? 'Bataille !' : m.stock + ' en pioche'
    if (m.id === 'gale') {
      if (m.classic.pending) return 'Boussole'
      return (
        (m.classic.direction === 1 ? '↻ ' : '↺ ') +
        galeMarks[m.wind] +
        ' ' +
        galeColors[m.wind] +
        (m.classic.debt ? ' · +' + m.classic.debt : '')
      )
    }
    if (m.id === 'president') return ['', 'Simple', 'Paire', 'Brelan', 'Carré'][m.step]
    if (m.id === 'eight' || m.id === 'aurora')
      return m.classic.pending
        ? 'Annonce'
        : (m.classic.direction === 1 ? '↻ ' : '↺ ') + (m.id === 'eight' ? suits : skies)[m.wind]
    if (m.id === 'go') {
      if (!m.classic.passes) return 'Komi ' + value(m, 'komi', 6.5).toLocaleString('fr-FR')
      const [black, white] = goScore(
        m.tiles,
        value(m, 'komi', 6.5),
        value(m, 'scoring', 0),
        m.tricks,
      )
      return 'Si passe · Noir ' + black + ' / Blanc ' + white.toLocaleString('fr-FR')
    }
    if (m.id === 'reversi' && m.choices.length)
      return m.choices.length + (m.choices.length === 1 ? ' coup possible' : ' coups possibles')
    if (m.id === 'chess' && m.classic.check) return 'Échec'
    return ''
  }
  const sum = m.table.reduce((n, c) => n + (c % 10), 0)
  switch (m.id) {
    case 'masks':
      return (
        'Lot · ' + sum + ' pts' + (m.history.length ? '　Mises · ' + m.history.join(' / ') : '')
      )
    case 'tides':
      return (
        'Atout · ' + symbols[m.wind] + (m.history.length && !m.table.length ? '　Dernier pli' : '')
      )
    case 'elixir':
      return (
        sum +
        (m.table.length >= 4 ? value(m, 'bonus', 5) : 0) +
        ' pts' +
        (m.guard ? ' · Protégé' : '')
      )
    case 'fireflies':
      return (
        'Choix ' +
        Math.min(value(m, 'hand', 5), m.step + 1) +
        ' / ' +
        value(m, 'hand', 5) +
        (m.sealed[seat] >= 0 ? ' · ' + face(m.id, m.sealed[seat]) : '')
      )
    case 'courier':
    case 'armada':
      return 'Vent ' + winds[m.wind] + ' ' + ['→', '↓', '←', '↑'][m.wind]
    case 'prism':
      return '4 cristaux alignés'
    case 'basalt':
      return 2 - m.step + (m.step ? ' action' : ' actions')
    case 'garden':
      return 'Terrasse ×2'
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
  const [panel, set] = useState<'Règles' | 'Journal'>()
  const room = useRoom((s) => s.room)
  const retrying = useRoom((s) => s.retrying)
  const name = (i: number) => view.presence[i]?.name || game.players[i]?.name || 'Invité'
  const won = game.winner !== null
  const waiting = view.connected !== game.players.length
  const scores = m.teams ? totals(m, game.players) : undefined
  const lead = m.mission?.outcome
    ? m.mission.outcome === 'won'
      ? 'Victoire collective'
      : 'Mission échouée'
    : won
      ? teamWin(m)
        ? 'Victoire · équipe ' + m.teams![m.victors[0]]
        : (m.victors.length > 1 ? 'Égalité · ' : 'Victoire · ') + m.victors.map(name).join(' · ')
      : retrying
        ? 'Reconnexion…'
        : waiting
          ? 'En attente · ' + view.connected + '/' + game.players.length
          : play.can
            ? 'À vous de jouer'
            : name(game.active) + ' joue'
  const overview = play.camera === 'room'
  const event = game.events[0]
  return (
    <>
      <div className="felt-bar">
        <ReturnToSalon view={view} />
        <div className="felt-title">
          <b>{m.mission || m.variant ? view.metadata.name : detail.name}</b>
          <small>
            Table {play.index + 1} · Manche {m.round}
            {m.limit ? ' / ' + m.limit : ''}
          </small>
        </div>
        <MechanicMenu game={game} seat={seat} board={view.board} disabled={retrying || waiting} />
        <Social inline />
        {media}
        <Icon title="Participants" onClick={members}>
          <UsersRound />
        </Icon>
        <Icon title="Journal" onClick={() => set('Journal')}>
          <History />
        </Icon>
        <Icon title="Règles" onClick={() => set('Règles')}>
          <BookOpen />
        </Icon>
        <Icon title="Quitter la salle" onClick={leave}>
          <LogOut />
        </Icon>
      </div>
      <CameraMenu play={play} />
      {!overview && (
        <TablePeople
          view={view}
          score={(i) => (
            <>
              {!(m.mission && isAdventure(m.mission.book.mode)) &&
                m.id !== 'prism' &&
                (!!m.variant?.rules.length ||
                  !m.classic ||
                  ['poker', 'battle', 'blackjack', 'reversi'].includes(m.id) ||
                  (won && ['go', 'rummy'].includes(m.id))) &&
                (scores
                  ? 'Équipe ' + Number(scores[i].toFixed(2))
                  : Number(game.players[i].points.toFixed(2))) + ' pts · '}
              {subScore(m, i)}
            </>
          )}
        />
      )}
      <div className={'felt-status' + (m.mission ? ' mission-status' : '')}>
        {m.id === 'gale' && !won && !waiting && !retrying && <GaleSignal view={view} play={play} />}
        {overview ? (
          <>
            {event?.type === 'gale' && (
              <small className="gale-report" role="status">
                {name(event.player)} · {event.message}
              </small>
            )}
            <Button
              variant="default"
              onClick={() => play.steer((l) => ({ ...l, overview: false }))}
            >
              Revenir à la table
            </Button>
          </>
        ) : (
          <>
            <div role="status">
              <b>{lead}</b>
              {!won && !waiting && <span>{info(m, seat)}</span>}
            </div>
            {play.can && (!m.mission || m.mission.phase !== 'draft') && (
              <div className="felt-tip">{prompt(m)}</div>
            )}
            {waiting && !won && !inDiscord && room && seat >= 0 && (
              <Button onClick={() => copyInvite(room.roomId)}>
                <Link2 />
                Inviter
              </Button>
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
                className={event.type === 'gale' ? 'gale-report' : undefined}
                role={event.type === 'gale' ? 'status' : undefined}
              >
                {name(event.player)} · {event.message}
              </small>
            )}
            {!won && !m.mission && !waiting && !retrying && (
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
      {panel && (
        <Modal title={panel} close={() => set(undefined)}>
          <div className="ed-rules">
            {panel === 'Règles' ? (
              <>
                <CoverArt id={m.id} />
                <h3>{m.mission || m.variant ? view.metadata.name : detail.name}</h3>
                {m.teams && (
                  <div className="team-rules">
                    <strong>Jeu en équipe</strong>
                    <p>
                      {m.id === 'prism'
                        ? 'Alignez quatre cristaux de votre équipe.'
                        : ['eight', 'president', 'gale', 'aurora'].includes(m.id)
                          ? 'La première main vide fait gagner toute son équipe.'
                          : 'Les scores des équipiers s’additionnent. Le meilleur total remporte la partie.'}
                      {m.id === 'gale' && ' Seul un adversaire peut faire un contre-Rafale.'}
                      {detail.category === 'Wargame' &&
                        ' Les unités alliées peuvent se soutenir et ne peuvent pas se cibler pour attaquer.'}
                      {m.handSizes.some((n) => n > 0) &&
                        ' Ouvrez Équipe pour consulter les mains et suggérer une carte. Chacun joue uniquement ses propres cartes.'}{' '}
                      Le canal Équipe reste privé.
                    </p>
                  </div>
                )}
                {m.mission && <p>{m.mission.book.intro}</p>}
                {!m.classic && (
                  <p>
                    {m.width
                      ? 'Faites glisser une pièce sur une case éclairée ou sélectionnez-la puis touchez la case.'
                      : 'Faites glisser une carte au centre du tapis ou sélectionnez-la puis touchez le centre.'}
                  </p>
                )}
                {m.variant && (
                  <>
                    <h3>Règles de cette variante</h3>
                    <VariantSummary settings={m.variant} id={m.id} />
                    <p>Les réglages de la variante priment sur les règles du modèle ci-dessous.</p>
                  </>
                )}
                {detail.rules.map((r, i) => (
                  <p key={r}>
                    <b>{i + 1}</b>
                    {r}
                  </p>
                ))}
              </>
            ) : (
              <>
                {m.mission?.log.map((line, i) => (
                  <p key={'m' + i}>{line}</p>
                ))}
                {!event && <p>La partie vient de commencer.</p>}
                {game.events.map((e) => (
                  <p key={e.revision}>
                    <b>{e.revision}</b>
                    {name(e.player)} · {e.message}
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
