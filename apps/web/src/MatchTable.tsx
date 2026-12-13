import { useState, type CSSProperties } from 'react'
import {
  BookOpen,
  History,
  LogOut,
  Link2,
  Trophy,
  UsersRound,
  Wind,
  Check,
  Home,
  Star,
  Heart,
} from 'lucide-react'
import {
  type GameState,
  type Match,
  type Move,
  type Title,
  address,
  collection,
  face,
  homeCell,
  insects,
  flora,
  routes,
  symbols,
  units,
  winds,
} from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { useEditor } from '@tableverse/editor'
import { Button, Icon, Modal } from './controls'
import { useRoom, leave, copyInvite, sendTable } from './Rooms'
import { inDiscord } from './DiscordActivity'
import { Social, PlayerList } from './Social'
import { Portrait } from './Portrait'
import { ReturnToSalon } from './Salon'
import { CoverArt } from './CoverArt'

const hue = ['#68dafe', '#ffc363', '#ff91c7', '#69edb3', '#fb814b', '#acdeff']
const hueStyle = (color: string) => ({ '--ink': color }) as CSSProperties
const artist = (id: Title, c: number) =>
  id === 'tides'
    ? Math.floor(c / 10)
    : id === 'masks'
      ? 10 + Math.floor(c / 10)
      : id === 'fireflies'
        ? 12 + c
        : 4 + Math.floor(c / 10)
function PaintedCard({ id, c, coin = false }: { id: Title; c: number; coin?: boolean }) {
  const pos = coin ? 5 : artist(id, c)
  const label = coin ? 'Mise' : face(id, c).split(' ')[0]
  const value = id === 'fireflies' ? '✦' : c % 10
  return (
    <span
      className="play-card"
      style={hueStyle(coin ? '#ffc76b' : hue[(id === 'fireflies' ? c : Math.floor(c / 10)) % 6])}
    >
      <b>{value}</b>
      {pos === 12 && id === 'masks' ? (
        <CoverArt bare id={id} />
      ) : (
        <i
          style={{
            backgroundPosition:
              ((pos % 4) * 100) / 3 + '% ' + (Math.floor(pos / 4) * 100) / 3 + '%',
          }}
        />
      )}
      <strong>{label}</strong>
    </span>
  )
}
function prompt(m: Match) {
  switch (m.id) {
    case 'tides':
      return m.bids.includes(-1)
        ? 'Combien de plis allez-vous gagner ?'
        : m.table.length
          ? 'Fournissez la famille ' + symbols[Math.floor(m.table[0] / 10)] + ' si possible.'
          : 'Ouvrez le pli avec une carte de votre choix.'
    case 'masks':
      return 'Choisissez une mise secrète. Les doublons s’annulent.'
    case 'elixir':
      return 'Distillez avant le premier doublon de famille.'
    case 'fireflies':
      return 'Gardez une carte, passez le reste ' + (m.round % 2 ? 'à gauche.' : 'à droite.')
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
type Mode = { m: Match; s: GameState; me: number; choose: (o: Move) => void; can: boolean }
function Cards({ m, s, me, choose, can }: Mode) {
  const cards = m.hands[me] ?? []
  const bidding = m.id === 'tides' && m.bids.includes(-1)
  const mine = m.sealed[me]
  const sum = m.table.reduce((n, c) => n + (c % 10), 0)
  const visibleCards = m.table.length ? m.table : m.id === 'tides' ? m.history : []
  return (
    <section className="card-felt">
      <div className="card-caption">
        {m.id === 'tides' && (
          <>
            Atout · {symbols[m.wind]}{' '}
            <span>
              {bidding
                ? 'Annonces'
                : m.table.length
                  ? 'Pli en cours'
                  : m.history.length
                    ? 'Dernier pli'
                    : 'Premier pli'}
            </span>
          </>
        )}
        {m.id === 'elixir' && (
          <>
            Mélange · {sum + (m.table.length >= 4 ? 5 : 0)} pts {m.guard && <span>Protégé</span>}
          </>
        )}
        {m.id === 'masks' && (
          <>
            Lot · {sum} pts <span>+4 par paire</span>
          </>
        )}
        {m.id === 'fireflies' && (
          <>
            Récolte {Math.min(5, m.step + 1)} / 5 · {m.round % 2 ? '←' : '→'}
          </>
        )}
      </div>
      <div className="card-centre">
        {m.id === 'fireflies' ? (
          <div className="firefly-book">
            {insects.map((name, i) => (
              <div key={name}>
                <PaintedCard id={m.id} c={i} />
                <strong>× {m.sets[me]?.filter((x) => x === i).length ?? 0}</strong>
                <small>
                  {['6 par paire', '12 par trio', '1 · 3 · 6 · 10 · 15', '2 et majorité'][i]}
                </small>
              </div>
            ))}
          </div>
        ) : visibleCards.length ? (
          visibleCards.map((v, i) => (
            <div key={m.round + '-' + i + '-' + v}>
              <PaintedCard id={m.id} c={v} />
              {m.id === 'tides' && m.table.length > 0 && (
                <small>J{((m.lead + i) % s.players.length) + 1}</small>
              )}
            </div>
          ))
        ) : (
          <div className="table-seal">
            <CoverArt id={m.id} bare />
            <span>
              {s.winner !== null
                ? 'Partie terminée'
                : m.id === 'elixir'
                  ? 'Pioche · ' + m.stock
                  : 'Les annonces sont ouvertes'}
            </span>
          </div>
        )}
      </div>
      <div className="reveal-row">
        {m.id === 'masks' &&
          m.history.length > 0 &&
          'Mises révélées · ' + m.history.map((v, i) => 'J' + (i + 1) + ' / ' + v).join('   ')}
        {mine >= 0 && (
          <span>
            <Check size={14} />
            Votre choix · {m.id === 'masks' ? mine : face(m.id, mine)}
          </span>
        )}
        {m.id === 'masks' && m.sets[me]?.length > 0 && (
          <span>Vos lots · {m.sets[me].map((x) => face(m.id, x)).join(', ')}</span>
        )}
      </div>
      <div className="hand-zone">
        {me >= 0 && cards.length > 0 && <small>Votre main</small>}
        <div className="hand-cards">
          {cards.map((c, i) => {
            const opt = m.choices.find((o) => o.card === c)
            return (
              <button
                key={c + '-' + i}
                className="card-choice"
                aria-label={m.id === 'masks' ? 'Mise ' + c : face(m.id, c)}
                disabled={!can || !opt}
                data-legal={!!opt}
                onClick={() => opt && choose(opt)}
              >
                <PaintedCard id={m.id} c={c} coin={m.id === 'masks'} />
              </button>
            )
          })}
        </div>
        <div className="choice-bar">
          {m.choices
            .filter((o) => o.card === undefined)
            .map((o) => (
              <button
                className="choice-action"
                key={o.label}
                disabled={!can}
                onClick={() => choose(o)}
              >
                {o.label}
                {o.detail && <small>{o.detail}</small>}
              </button>
            ))}
        </div>
      </div>
    </section>
  )
}
const pieces: Record<string, number[]> = { basalt: [0, 1, 2], armada: [4, 5], courier: [6] }
function miniature(index: number) {
  return (
    <span
      aria-hidden="true"
      className="figurine"
      style={{
        backgroundPosition:
          ((index % 4) * 100) / 3 + '% ' + (Math.floor(index / 4) * 100) / 3 + '%',
      }}
    />
  )
}
function Terrain({ m, cell: i }: { m: Match; cell: number }) {
  const tile = m.tiles[i]
  if (m.id === 'garden')
    return tile >= 0 ? (
      miniature(8 + tile)
    ) : [7, 10, 14, 21, 25, 28].includes(i) ? (
      <span className="terrace">×2</span>
    ) : null
  if (m.id === 'prism') return tile >= 0 ? <span className="cut-gem" /> : null
  const parcel = m.market.indexOf(i)
  const port = [0, 1, 2, 3].find((n) => homeCell(n, m.width) === i)
  if (m.id === 'courier' || m.id === 'armada') {
    const air = m.id === 'armada'
    if (port !== undefined && (!air || port < m.tokens.length) && parcel < 0)
      return (
        <span
          className="port"
          style={hueStyle(air ? ['#64d9fa', '#ff9477', '#c6a0ff', '#93e595'][port] : hue[port])}
        >
          <Home />
          {air ? 'J' + (port + 1) : routes[port]}
        </span>
      )
    if (parcel >= 0)
      return (
        <span className="parcel" style={hueStyle(air ? '#82ecff' : hue[parcel])}>
          {miniature(air ? 7 : 15)}
          {air ? '' : routes[parcel]}
        </span>
      )
    if (tile === 1) return miniature(14)
    if (tile === 2) return <Star className="gust" />
  } else if (tile === 1) return miniature(12)
  else if (tile === 2) return miniature(13)
  else if (tile === 3) return <span className="shrine">{miniature(3)}</span>
  return null
}
function MapTable({ s, m, me, choose, can }: Mode) {
  const [slot, selectSlot] = useState(0)
  const [selected, select] = useState<number>()
  const unitsHere = m.figures.filter((f) => f.owner === me && f.hp > 0 && !f.spent)
  const current =
    unitsHere.find((f) => f.cell === selected) ??
    unitsHere.find((f) => m.choices.some((o) => o.from === f.cell)) ??
    unitsHere[0]
  const roleNames = units[m.id as keyof typeof units]
  const legals = m.choices.filter(
    (o) =>
      (o.from === undefined || o.from === current?.cell) &&
      (o.slot === undefined || o.slot === slot),
  )
  const end = legals.find((o) => o.cell === undefined)
  const war = m.id === 'armada' || m.id === 'basalt'
  return (
    <section className="map-area">
      <div className="map-sheet" style={{ '--width': m.width } as CSSProperties}>
        {m.tiles.map((tile, i) => {
          const f = m.figures.find((q) => q.cell === i)
          const owner = f?.owner ?? (m.id === 'prism' ? tile : m.owners[i])
          const ink = s.players[owner]?.color
          const option = legals.find((o) => o.cell === i)
          const mine = f && unitsHere.includes(f)
          const label =
            address(i, m.width) +
            ' · ' +
            [
              f ? roleNames[f.role] + ' J' + (f.owner + 1) + ' · ' + f.hp + ' ♥' : '',
              option?.label,
              option?.detail,
            ]
              .filter(Boolean)
              .join(' ')
          return (
            <button
              key={i}
              type="button"
              aria-label={label}
              title={label}
              style={hueStyle(ink ?? '#e4daff')}
              className="terrain"
              data-piece={!!f}
              data-owner={!!ink}
              data-selected={!!f && current === f && can}
              data-legal={option ? (option.kind ?? 'step') : undefined}
              data-last={m.lastCell === i}
              data-won={m.winning.includes(i)}
              disabled={!can || (!option && !mine)}
              onClick={() => {
                if (option) choose(option)
                else if (mine) select(i)
              }}
            >
              <Terrain m={m} cell={i} />
              {f && (
                <span
                  className="unit-base"
                  key={f.owner + '-' + f.role}
                  data-spent={f.spent && f.owner === s.active}
                >
                  {miniature(pieces[m.id][f.role])}
                  {m.tiles[i] === 3 && m.id === 'basalt' && <span className="held">✦</span>}
                  {war && <b>{f.hp}♥</b>}
                  {f.cargo >= 0 && (
                    <i style={{ color: m.id === 'courier' ? hue[f.cargo] : '#9bf6ff' }}>◆</i>
                  )}
                </span>
              )}
              {option && (
                <span className="cell-offer">
                  {option.kind === 'remove'
                    ? '−'
                    : option.kind === 'push' || option.kind === 'heal'
                      ? option.detail
                      : m.id === 'garden'
                        ? option.detail
                        : option.label.includes('Souffle')
                          ? '−1'
                          : option.detail === 'Livrer +5'
                            ? '+5'
                            : '•'}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {war && me >= 0 && (
        <div className="squad" aria-label="Mes unités">
          {m.figures
            .filter((f) => f.owner === me)
            .map((f) => (
              <button
                key={f.role}
                disabled={!can || !unitsHere.includes(f)}
                aria-pressed={can && current === f}
                onClick={() => select(f.cell)}
              >
                {miniature(pieces[m.id][f.role])}
                <span>
                  <b>{roleNames[f.role]}</b>
                  <small>
                    {!f.hp
                      ? 'Retour au prochain tour'
                      : f.spent && s.active === me
                        ? 'A déjà agi'
                        : m.id === 'basalt'
                          ? ['5 cœurs', 'Portée 3', 'Soin +2'][f.role]
                          : ['Réparation +2', 'Portée 3'][f.role]}
                  </small>
                </span>
              </button>
            ))}
        </div>
      )}
      <div className="map-dock">
        {m.id === 'garden' &&
          m.market.map((type, i) => (
            <button key={i} aria-pressed={slot === i} onClick={() => selectSlot(i)} disabled={!can}>
              {miniature(8 + type)}
              {flora[type]}
            </button>
          ))}
        {m.id === 'prism' && <span>• Déposer　 − Retirer · {m.tokens[me] ?? 0} restants</span>}
        {(m.id === 'armada' || m.id === 'courier') && (
          <span>
            <Wind /> {winds[m.wind]} {['→', '↓', '←', '↑'][m.wind]}
          </span>
        )}
        {m.id === 'courier' && (
          <span>
            {current && current.cargo >= 0 ? '→ Port ' + routes[current.cargo] : 'Colis → port'} · ★{' '}
            {m.tokens[me] ?? 0}
          </span>
        )}
        {war && (
          <>
            {current && can && (
              <span>
                {roleNames[current.role]}
                <Heart />
                {current.hp}/{current.max}
              </span>
            )}
            <span>
              {2 - m.step} {m.step === 1 ? 'action' : 'actions'}
            </span>
          </>
        )}
        {end && (
          <button disabled={!can} className="choice-action" onClick={() => choose(end)}>
            {end.label}
          </button>
        )}
      </div>
    </section>
  )
}
export function MatchTable({ view }: { view: RoomView }) {
  const { game: s, seat: me } = view,
    m = s.match!,
    detail = collection[m.id]
  const { room, retrying } = useRoom()
  const [panel, show] = useState<'Règles' | 'Journal' | 'Participants'>()
  const notice = useEditor((e) => e.notice)
  const name = (i: number) => view.presence[i]?.name || s.players[i].name
  const waiting = view.connected !== s.players.length
  const won = s.winner !== null,
    can = !won && !waiting && !retrying && me === s.active
  const choose = (option: Move) => {
    if (can && room?.connection.isOpen)
      room.send('intent', {
        revision: s.revision,
        action: { type: 'choose', index: m.choices.indexOf(option) },
      })
  }
  const mode = { m, s, me, choose, can }
  const toggle = () => show(undefined)
  const lead = won
    ? (m.victors.length > 1 ? 'Égalité · ' : 'Victoire de ') + m.victors.map(name).join(' · ')
    : retrying
      ? 'Reconnexion…'
      : waiting
        ? 'En attente de joueurs · ' + view.connected + '/' + s.players.length
        : can
          ? 'À vous de jouer'
          : name(s.active) + ' joue'
  return (
    <main
      className="edition online"
      data-id={m.id}
      style={{ '--light': detail.accent } as CSSProperties}
    >
      <div className="ed-horizon">
        <CoverArt bare id={m.id} />
      </div>
      <header className="ed-head">
        <ReturnToSalon view={view} />
        <div className="ed-title">
          <b>{detail.name}</b>
          <small>
            Manche {m.round}
            {m.limit ? ' / ' + m.limit : ''}
          </small>
        </div>
        <Social />
        <Icon title="Participants" onClick={() => show('Participants')}>
          <UsersRound />
        </Icon>
        <Icon title="Journal" onClick={() => show('Journal')}>
          <History />
        </Icon>
        <Icon title="Règles" onClick={() => show('Règles')}>
          <BookOpen />
        </Icon>
        <Icon title="Quitter la salle" onClick={leave}>
          <LogOut />
        </Icon>
      </header>
      <div className="score-line">
        {s.players.map((p, i) => (
          <div
            key={i}
            className="ed-player"
            title={name(i) + ' · ' + subScore(m, i)}
            style={hueStyle(p.color)}
            data-turn={!won && s.active === i}
            data-victor={m.victors.includes(i)}
          >
            {view.presence[i] && <Portrait person={view.presence[i]} />}
            <div>
              <b>
                J{i + 1} · {name(i)}
                {me === i ? ' (vous)' : ''}
              </b>
              <small>{subScore(m, i)}</small>
            </div>
            {m.sealed[i] !== -1 && <Check />}
            {m.id !== 'prism' && <strong>{p.points}</strong>}
          </div>
        ))}
      </div>
      <div className="ed-call" role="status">
        <strong>
          {won && <Trophy />}
          {lead}
        </strong>
        {!won && !waiting && <span>{prompt(m)}</span>}
        {won && view.salon?.host === me && (
          <Button
            variant="default"
            onClick={() => sendTable({ kind: 'return', revision: s.revision })}
          >
            Retour au salon
          </Button>
        )}
        {waiting && !won && me >= 0 && !inDiscord && room && (
          <Button onClick={() => copyInvite(room.roomId)}>
            <Link2 />
            Inviter
          </Button>
        )}
        {waiting && !won && inDiscord && (
          <span>Invitez un ami dans cette activité et sur la même table.</span>
        )}
      </div>
      {m.width ? <MapTable key={s.revision} {...mode} /> : <Cards {...mode} />}
      <footer className="action-stream" aria-live="polite">
        {s.events[0] ? name(s.events[0].player) + ' · ' + s.events[0].message : detail.summary}
      </footer>
      {panel && (
        <Modal title={panel} close={toggle}>
          {panel === 'Participants' ? (
            <PlayerList />
          ) : panel === 'Règles' ? (
            <div className="ed-rules">
              <CoverArt id={m.id} />
              <h3>{detail.name}</h3>
              {detail.rules.map((r, i) => (
                <p key={r}>
                  <b>{i + 1}</b>
                  {r}
                </p>
              ))}
            </div>
          ) : (
            <div className="ed-rules">
              {!s.events.length && <p>La partie vient de commencer.</p>}
              {s.events.map((e) => (
                <p key={e.revision}>
                  <b>{e.revision}</b>
                  {name(e.player)} · {e.message}
                </p>
              ))}
            </div>
          )}
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </main>
  )
}
