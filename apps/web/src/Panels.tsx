import { useCollections } from './ModelCollections'
import { MechanicActions } from './MechanicActions'
import { DuelPanel } from './Duel'
import { PlayerList } from './Social'
import { Face, rackFor } from './Cards'
import { gameText, sideLabel, templateLabel, translate } from './i18n'
import { assetTitle, KitsButton, Library, Tile, type ShelfProps } from './Library'
import { SeriesPlay } from './SeriesPlay'
import { Squad } from './Squad'
import { NumberBox } from './controls'
import { Lab, Timeline } from './Lab'
import { project } from '@tableverse/engine'
import { Invitation, useRoom } from './Rooms'
import { useState } from 'react'
import {
  Link2,
  Minus,
  ChevronDown,
  ChevronRight,
  PackageOpen,
  Clock3,
  Box,
  Search,
  Eye,
  EyeOff,
  Lock,
  Layers3,
  Hexagon,
  Plus,
  Folder,
  FolderOpen,
  ChevronUp,
  TreePine,
  Castle,
  Mountain,
  Diamond,
  Dices,
  Shield,
  Pyramid,
  Spade,
  Crown,
  Flag,
  ScrollText,
  Terminal,
  ArrowRight,
  Heart,
  Coins,
  RotateCcw,
} from 'lucide-react'
import { phaseAllows, kinds, type Entity, type Kind } from '@tableverse/game-schema'
import { assets } from '@tableverse/asset-library'
import { useEditor, objectTools } from '@tableverse/editor'

import { Button, Icon, Section } from './controls'

const glyphs: Partial<Record<Kind, typeof Box>> = {
  tree: TreePine,
  mountain: Mountain,
  crystal: Diamond,
  die: Dices,
  castle: Castle,
  knight: Shield,
  wizard: Pyramid,
  pawn: Crown,
  flag: Flag,
  deck: Spade,
  card: Spade,
}
export function Tree({
  multiple,
  menu,
  create,
}: {
  multiple: boolean
  menu: (x: number, y: number, id: string) => void
  create: () => void
}) {
  const { selected, select, doc, edit } = useEditor()
  const [query, setQuery] = useState(''),
    [fold, setFold] = useState<Record<string, boolean>>({})
  const groups = [...new Set(doc.entities.map((e) => e.group))]
  const links = [...new Set(doc.entities.map(objectTools.groupOf).filter(Boolean))]
  const row = (e: Entity) => {
    const group = objectTools.groupOf(e)
    const Glyph = glyphs[e.components.Mesh.kind] ?? Box
    return (
      <div
        key={e.id}
        className={'tree-row ' + (selected.includes(e.id) ? 'on ' : '') + (e.hidden ? 'off' : '')}
        onContextMenu={(ev) => menu(ev.clientX, ev.clientY, e.id)}
      >
        <button onClick={(ev) => select(e.id, multiple || ev.shiftKey)}>
          <Glyph style={{ color: e.components.Mesh.color }} />
          <span>{templateLabel(e.name)}</span>
        </button>
        {group && (
          <small className="group-number">
            <Link2 />
            {links.indexOf(group) + 1}
          </small>
        )}
        {e.locked && <Lock />}
        <button
          hidden={!!doc.settings.astra}
          title={e.hidden ? translate('Afficher') : translate('Masquer')}
          onClick={() =>
            edit(translate('Visibilité'), (d) => {
              d.entities.find((x) => x.id === e.id)!.hidden = !e.hidden
            })
          }
        >
          {e.hidden ? <EyeOff /> : <Eye />}
        </button>
      </div>
    )
  }
  return (
    <>
      <h2>
        <Layers3 />
        {translate('Scène')} <small>{doc.entities.length}</small>
        <Icon title={translate('Nouveau plateau')} onClick={create}>
          <Plus />
        </Icon>
      </h2>
      <div className="search">
        <Search />
        <input
          aria-label={translate('Rechercher un objet')}
          value={query}
          placeholder={translate('Rechercher un objet…')}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="scroll tree">
        <button
          className={'board-link ' + (!selected.length ? 'on' : '')}
          onClick={() => select('')}
        >
          <Hexagon />
          {translate('Plateau')}
          <small>
            {doc.board.cols} × {doc.board.rows}
          </small>
        </button>
        {groups.map((g) => {
          const list = doc.entities.filter(
            (e) =>
              e.group === g &&
              templateLabel(e.name).toLowerCase().includes(query.trim().toLowerCase()),
          )
          const open = !!query || !(fold[g] ?? g === 'Décors')
          return list.length ? (
            <div key={g}>
              <button className="group" onClick={() => setFold({ ...fold, [g]: open })}>
                {open ? <ChevronDown /> : <ChevronRight />}
                {open ? <FolderOpen /> : <Folder />}
                {translate(g)}
                <small>{list.length}</small>
              </button>
              {open && list.map(row)}
            </div>
          ) : null
        })}
      </div>
    </>
  )
}
export function Assets(props: ShelfProps & { simple: boolean }) {
  return props.simple ? <Library {...props} /> : <ExpertShelf {...props} />
}
function ExpertShelf({ collapsed, collapse, openKits }: ShelfProps) {
  const { add, past, doc } = useEditor()
  const library = useCollections()
  const [tab, setTab] = useState(0),
    [category, setCategory] = useState('Tout'),
    [search, setSearch] = useState('')
  return (
    <div className="dock">
      <header>
        {[PackageOpen, Clock3, Terminal].map((I, i) => (
          <button
            key={i}
            className={tab === i ? 'on' : ''}
            onClick={() => {
              setTab(i)
              if (collapsed) collapse()
            }}
          >
            <I />
            {[translate('Bibliothèque'), translate('Historique'), 'Console'][i]}
          </button>
        ))}
        {!collapsed && !tab && (
          <>
            <KitsButton open={openKits} />
            {library.control}
            <select
              aria-label={translate('Catégorie')}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {['Tout', ...new Set(kinds.map((k) => assets[k][2]))].map((c) => (
                <option key={c} value={c}>
                  {c === 'Tout' ? translate('Toutes les catégories') : translate(c)}
                </option>
              ))}
            </select>
            <div className="search">
              <Search />
              <input
                value={search}
                placeholder={translate('Rechercher…')}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </>
        )}
        <Icon title={collapsed ? translate('Développer') : translate('Réduire')} onClick={collapse}>
          {collapsed ? <ChevronUp /> : <ChevronDown />}
        </Icon>
      </header>
      {!collapsed &&
        (tab === 0 ? (
          <div
            className="shelf"
            onWheel={(e) => {
              e.currentTarget.scrollLeft += e.deltaY
            }}
          >
            {library.tiles(
              search,
              (mesh) => category === 'Tout' || category === assets[mesh.kind][2],
            )}
            {kinds
              .filter(
                (k) =>
                  (!doc.settings.astra || (k !== 'deck' && k !== 'card')) &&
                  library.includes(k) &&
                  (category === 'Tout' || category === assets[k][2]) &&
                  assetTitle(k).toLowerCase().includes(search.toLowerCase()),
              )
              .map((k) => (
                <Tile key={k} kind={k} organize={library.action} insert={() => add(k)} />
              ))}
          </div>
        ) : (
          <div className="logs scroll">
            {tab === 1 ? (
              past.length ? (
                [...past].reverse().map((e, i) => (
                  <div key={i}>
                    {past.length - i} · {e.label}
                  </div>
                ))
              ) : (
                translate('Aucune modification')
              )
            ) : (
              <>
                <div>
                  {translate('Schéma v')}
                  {doc.schemaVersion} {translate('· Projet valide')}
                </div>
                <div>
                  {doc.entities.length} {translate('objets ·')} {doc.rules.nodes.length}{' '}
                  {translate('nœuds ·')} {doc.players.length} {translate('joueurs')}
                </div>
                {Object.entries(doc.variables).map(([k, v]) => (
                  <div key={k}>
                    {k} = {v}
                  </div>
                ))}
              </>
            )}
          </div>
        ))}
    </div>
  )
}
export function PlayPanel({ viewer, online = false }: { viewer?: number; online?: boolean }) {
  const { game, doc: original, preview, selected, send, play, select } = useEditor()
  const doc = preview ?? original
  const { view: remote, retrying } = useRoom()
  if (!game) return null
  const responder = game.runtime?.pending?.seat
  const s = online ? game : project(game, responder ?? game.active)
  if (s.duel)
    return (
      <>
        <MechanicActions game={s} seat={viewer ?? s.active} board={remote?.board ?? doc.board} />
        <DuelPanel game={s} />
      </>
    )
  const description = (remote?.metadata ?? doc.metadata).description
  const me = viewer ?? s.active
  const can =
    !s.runtime?.pending &&
    me >= 0 &&
    !retrying &&
    (!remote || remote.connected === s.players.length) &&
    (!(remote?.turns ?? doc.settings.turns) || me === s.active) &&
    s.winner === null
  const tactical = s.entities.some((e) => e.components.Unit)
  const hasRegions = s.entities.some((e) => e.components.CustomProperties?.claimable)
  const actionsFirst = !!s.series && online && remote?.connected === s.players.length
  const hasPath = s.entities.some((e) => e.components.CustomProperties?.runner)
  const item = s.entities.find((e) => selected.includes(e.id)),
    c = item?.components
  return (
    <>
      <h2>
        <ScrollText /> {translate('Partie · Tour')} {s.turn}
      </h2>
      <div className="scroll">
        {!actionsFirst && (
          <>
            <Invitation />
            {online && <PlayerList />}
          </>
        )}
        <MechanicActions
          game={s}
          board={remote?.board ?? doc.board}
          seat={viewer ?? responder ?? me}
          disabled={retrying || (!!remote && remote.connected !== s.players.length)}
        />
        {s.series && s.series !== 'ether' ? (
          <SeriesPlay s={s} board={remote?.board ?? doc.board} me={me} can={can} />
        ) : tactical ? (
          <Squad
            game={s}
            me={me}
            can={can}
            board={remote?.board ?? doc.board}
            description={description}
            online={online}
          />
        ) : (
          <>
            {description && <p className="hint">{description}</p>}
            <Section
              name={
                s.winner === null
                  ? sideLabel(s.players[s.active].name) + ' ' + translate('joue')
                  : (s.match?.mission?.reason ??
                    sideLabel(s.players[s.winner].name) + ' ' + translate('a gagné !'))
              }
            >
              {s.players.map((p, i) => (
                <div className="player" key={i} style={{ color: p.color }}>
                  {sideLabel(p.name)}
                  {i === viewer ? ' ' + translate('(vous)') : ''}
                  {s.gameMaster && i === 0 ? ' ' + translate('· MJ') : ''}
                  {remote && !remote.online.includes(i) ? ' ' + translate('· absent') : ''}
                  <small>
                    <Heart />
                    {p.health} <Coins />
                    {p.gold} ·{' '}
                    {hasRegions
                      ? s.entities.filter(
                          (e) =>
                            e.components.CustomProperties?.claimable &&
                            e.components.Ownership === i,
                        ).length +
                        ' ' +
                        translate('régions')
                      : (hasPath ? p.progress + ' ' + translate('cases ·') + ' ' : '') +
                        p.points +
                        ' pts'}
                  </small>
                </div>
              ))}
              {s.phases.length > 1 && (
                <label>
                  {s.phases[s.phase]}
                  <Button
                    variant="outline"
                    disabled={!can || s.phase === s.phases.length - 1}
                    onClick={() => send({ type: 'phase' })}
                  >
                    {translate('Phase suivante')}
                  </Button>
                </label>
              )}
              <Button
                variant="default"
                disabled={!can || s.runtime?.menu?.canEnd === false}
                onClick={() => send({ type: 'end' })}
              >
                {translate('Terminer le tour')} <ArrowRight />
              </Button>
              {!online && (
                <Button onClick={() => play(true)}>
                  <RotateCcw /> {translate('Recommencer')}
                </Button>
              )}
            </Section>
            {!online && <Lab key={game.revision} game={game} />}
          </>
        )}
        {!s.series &&
          (!tactical ||
            s.entities.some(
              (e) => e.components.Deck || e.components.Card || e.components.Dice,
            )) && (
            <>
              <Section name={(tactical ? undefined : item?.name) ?? 'Actions'}>
                {s.gameMaster && me === 0 && item && c?.Visibility && c.Visibility !== 'public' && (
                  <Button variant="outline" onClick={() => send({ type: 'reveal', id: item.id })}>
                    {translate('Rendre public')}
                  </Button>
                )}
                {item && remote?.locks[item.id] !== undefined && (
                  <small>
                    {translate('Manipulation ·')} {s.players[remote.locks[item.id]].name}
                  </small>
                )}
                {!tactical && !item && (
                  <p>{translate('Sélectionnez une pièce ou glissez-la sur le plateau.')}</p>
                )}
                {s.entities
                  .filter((e) => !e.hidden)
                  .filter(
                    (e) =>
                      e.components.Dice ||
                      e.components.Card ||
                      e.components.Deck ||
                      (e.components.CustomProperties?.claimable &&
                        e === item &&
                        e.components.Ownership === undefined),
                  )
                  .filter(
                    (e) =>
                      !e.components.Card?.showPlayed &&
                      (e.components.Ownership === undefined || e.components.Ownership === me),
                  )
                  .map((e) => {
                    const { Deck, Dice, Card } = e.components
                    return (
                      <div key={e.id} className="stack">
                        <Button
                          variant="outline"
                          disabled={
                            !can ||
                            e.locked ||
                            Deck?.cards.length === 0 ||
                            !phaseAllows(
                              s.runtime,
                              Dice ? 'roll' : Deck ? 'draw' : Card ? 'flip' : 'claim',
                            ) ||
                            (!!Dice && hasPath && s.used.includes('roll'))
                          }
                          onClick={() => {
                            select(e.id)
                            send({
                              type: Dice ? 'roll' : Deck ? 'draw' : Card ? 'flip' : 'claim',
                              id: e.id,
                            })
                          }}
                        >
                          {Dice ? (
                            <>
                              <Dices /> {translate('Lancer D')}
                              {Dice.sides} · {Dice.value}
                            </>
                          ) : Deck ? (
                            translate('Piocher ·') + ' ' + Deck.cards.length
                          ) : Card ? (
                            Card.faceUp ? (
                              Card.data.name + ' ' + translate('· Cacher')
                            ) : (
                              translate('Retourner la carte')
                            )
                          ) : (
                            translate('Conquérir')
                          )}
                        </Button>
                        {Deck && !s.blockedActions?.includes('deal') && (
                          <Button
                            disabled={
                              !can ||
                              !phaseAllows(s.runtime, 'deal') ||
                              e.locked ||
                              Deck.cards.length < s.players.length
                            }
                            onClick={() => send({ type: 'deal', id: e.id })}
                          >
                            {translate('Distribuer à tous')}
                          </Button>
                        )}
                        {Deck && (
                          <Button
                            disabled={!can || !phaseAllows(s.runtime, 'shuffle') || e.locked}
                            onClick={() => send({ type: 'shuffle', id: e.id })}
                          >
                            {translate('Mélanger')}
                          </Button>
                        )}
                      </div>
                    )
                  })}
                {c && !c.Draggable && <small>{translate('Position fixe')}</small>}
              </Section>
              {s.played?.length ? (
                <Section name={translate('Cartes jouées')}>
                  <div className="table-cards">
                    {s.played.map(({ name, player }, i) => (
                      <div key={i}>
                        <Face name={name} />
                        <small>{s.players[player].name}</small>
                      </div>
                    ))}
                  </div>
                </Section>
              ) : null}
              {me >= 0 && !rackFor(s, me) && (
                <Section name={translate('Ma main')}>
                  {s.players[me].hand.map((card, index) => (
                    <div className="row hand-card" key={index}>
                      <Button
                        key={index}
                        disabled={
                          !can ||
                          !phaseAllows(s.runtime, 'play') ||
                          card.cost > s.players[me].gold ||
                          ['counter', 'shield', 'retaliate'].includes(card.ability?.kind ?? '')
                        }
                        variant="outline"
                        onClick={() => send({ type: 'play', index })}
                      >
                        {card.effect === 'none' ? (
                          <>
                            <Face name={card.name} />
                            {translate('Jouer')}
                          </>
                        ) : (
                          <>
                            {card.name} · {card.effect === 'damage' ? '−' : '+'}
                            {card.power}{' '}
                            {card.effect === 'gain' ? translate('or') : translate('PV')} ·{' '}
                            {card.cost} {translate('or')}
                          </>
                        )}
                      </Button>
                      {!s.blockedActions?.includes('discard') && (
                        <Icon
                          title={translate('Défausser')}
                          disabled={!can || !phaseAllows(s.runtime, 'discard')}
                          onClick={() => send({ type: 'discard', index })}
                        >
                          <Minus />
                        </Icon>
                      )}
                    </div>
                  ))}
                  {!s.players[me].hand.length && <small>{translate('Main vide')}</small>}
                </Section>
              )}
            </>
          )}
        {actionsFirst && (
          <details className="series-people">
            <summary>{translate('Participants')}</summary>
            <Invitation />
            <PlayerList />
          </details>
        )}
        {!online && <Timeline />}
        <Section name={translate('Journal')}>
          {s.events.map((ev) => (
            <div key={ev.revision}>
              {ev.revision} · {gameText(ev.message)}
              <small>{ev.trace.join(' → ')}</small>
            </div>
          ))}
        </Section>
        {!s.series && Object.keys(s.variables).length > 0 && (
          <Section name="Variables">
            {Object.entries(s.variables).map(([k, v]) => (
              <div key={k}>
                {online ? (
                  <>
                    {k} = {v}
                  </>
                ) : (
                  <label>
                    {k}
                    <NumberBox
                      label={'Variable ' + k}
                      value={v}
                      onChange={(value) =>
                        useEditor.setState({
                          timeline: undefined,
                          game: { ...game, variables: { ...game.variables, [k]: value } },
                        })
                      }
                    />
                  </label>
                )}
              </div>
            ))}
          </Section>
        )}
      </div>
    </>
  )
}
