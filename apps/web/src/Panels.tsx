import { NumberBox } from './controls'
import { Lab, Timeline } from './Lab'
import { project } from '@tableverse/engine'
import { Invitation, useRoom } from './Rooms'
import { useState } from 'react'
import {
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
import { kinds, type Entity, type Kind } from '@tableverse/game-schema'
import { assets } from '@tableverse/asset-library'
import { useEditor } from '@tableverse/editor'
import { thumbnail } from '@tableverse/renderer'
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
  menu,
  create,
}: {
  menu: (x: number, y: number, id: string) => void
  create: () => void
}) {
  const { selected, select, doc, edit } = useEditor()
  const [query, setQuery] = useState(''),
    [fold, setFold] = useState<Record<string, boolean>>({})
  const groups = [...new Set(doc.entities.map((e) => e.group))]
  const row = (e: Entity) => {
    const Glyph = glyphs[e.components.Mesh.kind] ?? Box
    return (
      <div
        key={e.id}
        className={'tree-row ' + (selected.includes(e.id) ? 'on ' : '') + (e.hidden ? 'off' : '')}
        onContextMenu={(ev) => menu(ev.clientX, ev.clientY, e.id)}
      >
        <button onClick={(ev) => select(e.id, ev.shiftKey)}>
          <Glyph style={{ color: e.components.Mesh.color }} />
          <span>{e.name}</span>
        </button>
        {e.locked && <Lock />}
        <button
          title={e.hidden ? 'Afficher' : 'Masquer'}
          onClick={() =>
            edit('Visibilité', (d) => {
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
        Scène <small>{doc.entities.length}</small>
        <Icon title="Nouveau plateau" onClick={create}>
          <Plus />
        </Icon>
      </h2>
      <div className="search">
        <Search />
        <input
          aria-label="Rechercher un objet"
          value={query}
          placeholder="Rechercher un objet…"
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="scroll tree">
        <button
          className={'board-link ' + (!selected.length ? 'on' : '')}
          onClick={() => select('')}
        >
          <Hexagon />
          Plateau
          <small>
            {doc.board.cols} × {doc.board.rows}
          </small>
        </button>
        {groups.map((g) => {
          const list = doc.entities.filter(
            (e) => e.group === g && e.name.toLowerCase().includes(query.toLowerCase()),
          )
          const open = !!query || !(fold[g] ?? g === 'Décors')
          return list.length ? (
            <div key={g}>
              <button className="group" onClick={() => setFold({ ...fold, [g]: open })}>
                {open ? <ChevronDown /> : <ChevronRight />}
                {open ? <FolderOpen /> : <Folder />}
                {g}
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
export function Assets({ collapsed, collapse }: { collapsed: boolean; collapse: () => void }) {
  const { add, past, doc } = useEditor()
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
            {['Bibliothèque', 'Historique', 'Console'][i]}
          </button>
        ))}
        {!collapsed && !tab && (
          <>
            <select
              aria-label="Catégorie"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {['Tout', 'Figurines', 'Décors', 'Accessoires', 'Formes'].map((c) => (
                <option key={c} value={c}>
                  {c === 'Tout' ? 'Toutes les catégories' : c}
                </option>
              ))}
            </select>
            <div className="search">
              <Search />
              <input
                value={search}
                placeholder="Rechercher…"
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </>
        )}
        <Icon title={collapsed ? 'Développer' : 'Réduire'} onClick={collapse}>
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
            {kinds
              .filter(
                (k) =>
                  (category === 'Tout' || category === assets[k][2]) &&
                  assets[k][0].toLowerCase().includes(search.toLowerCase()),
              )
              .map((k) => {
                const [name, color] = assets[k]
                return (
                  <button
                    className="asset"
                    title={'Ajouter · ' + name}
                    key={k}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('application/tableverse', k)}
                    onClick={() => add(k)}
                  >
                    <img draggable={false} alt="" src={thumbnail(k, color)} />
                    <span>{name}</span>
                  </button>
                )
              })}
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
                'Aucune modification'
              )
            ) : (
              <>
                <div>Schéma v{doc.schemaVersion} · Projet valide</div>
                <div>
                  {doc.entities.length} objets · {doc.rules.nodes.length} nœuds ·{' '}
                  {doc.players.length} joueurs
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
  const { game, doc, selected, send, play, select } = useEditor()
  const { view: remote, retrying } = useRoom()
  if (!game) return null
  const s = online ? game : project(game, game.active)
  const description = (remote?.metadata ?? doc.metadata).description
  const me = viewer ?? s.active
  const can =
    me >= 0 &&
    !retrying &&
    (!remote || remote.connected === s.players.length) &&
    (!(remote?.turns ?? doc.settings.turns) || me === s.active) &&
    s.winner === null
  const hasRegions = s.entities.some((e) => e.components.CustomProperties?.claimable)
  const hasPath = s.entities.some((e) => e.components.CustomProperties?.runner)
  const item = s.entities.find((e) => selected.includes(e.id)),
    c = item?.components
  return (
    <>
      <h2>
        <ScrollText /> Partie · Tour {s.turn}
      </h2>
      <div className="scroll">
        <Invitation />
        {description && <p className="hint">{description}</p>}
        <Section
          name={
            s.winner === null
              ? s.players[s.active].name + ' joue'
              : s.players[s.winner].name + ' a gagné !'
          }
        >
          {s.players.map((p, i) => (
            <div className="player" key={i} style={{ color: p.color }}>
              {p.name}
              {i === viewer ? ' (vous)' : ''}
              {s.gameMaster && i === 0 ? ' · MJ' : ''}
              {remote && !remote.online.includes(i) ? ' · absent' : ''}
              <small>
                <Heart />
                {p.health} <Coins />
                {p.gold} ·{' '}
                {hasRegions
                  ? s.entities.filter(
                      (e) =>
                        e.components.CustomProperties?.claimable && e.components.Ownership === i,
                    ).length + ' régions'
                  : (hasPath ? p.progress + ' cases · ' : '') + p.points + ' pts'}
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
                Phase suivante
              </Button>
            </label>
          )}
          <Button variant="default" disabled={!can} onClick={() => send({ type: 'end' })}>
            Terminer le tour <ArrowRight />
          </Button>
          {!online && (
            <Button onClick={() => play(true)}>
              <RotateCcw /> Recommencer
            </Button>
          )}
        </Section>
        {!online && <Lab key={game.revision} game={game} />}
        <Section name={item?.name ?? 'Actions'}>
          {s.gameMaster && me === 0 && item && c?.Visibility && c.Visibility !== 'public' && (
            <Button variant="outline" onClick={() => send({ type: 'reveal', id: item.id })}>
              Rendre public
            </Button>
          )}
          {item && remote?.locks[item.id] !== undefined && (
            <small>Manipulation · {s.players[remote.locks[item.id]].name}</small>
          )}
          {!item && <p>Sélectionnez une pièce ou glissez-la sur le plateau.</p>}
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
            .filter((e) => e.components.Ownership === undefined || e.components.Ownership === me)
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
                        <Dices /> Lancer D{Dice.sides} · {Dice.value}
                      </>
                    ) : Deck ? (
                      'Piocher · ' + Deck.cards.length
                    ) : Card ? (
                      Card.faceUp ? (
                        Card.data.name + ' · Cacher'
                      ) : (
                        'Retourner la carte'
                      )
                    ) : (
                      'Conquérir'
                    )}
                  </Button>
                  {Deck && (
                    <Button
                      disabled={!can || e.locked || Deck.cards.length < s.players.length}
                      onClick={() => send({ type: 'deal', id: e.id })}
                    >
                      Distribuer à tous
                    </Button>
                  )}
                  {Deck && (
                    <Button
                      disabled={!can || e.locked}
                      onClick={() => send({ type: 'shuffle', id: e.id })}
                    >
                      Mélanger
                    </Button>
                  )}
                </div>
              )
            })}
          {c && !c.Draggable && <small>Position fixe</small>}
        </Section>
        {me >= 0 && (
          <Section name="Ma main">
            {s.players[me].hand.map((card, index) => (
              <div className="row hand-card" key={index}>
                <Button
                  key={index}
                  disabled={!can || card.cost > s.players[me].gold}
                  variant="outline"
                  onClick={() => send({ type: 'play', index })}
                >
                  {card.name} · {card.effect === 'damage' ? '−' : '+'}
                  {card.power} {card.effect === 'gain' ? 'or' : 'PV'} · {card.cost} or
                </Button>
                <Icon
                  title="Défausser"
                  disabled={!can}
                  onClick={() => send({ type: 'discard', index })}
                >
                  <Minus />
                </Icon>
              </div>
            ))}
            {!s.players[me].hand.length && <small>Main vide</small>}
          </Section>
        )}
        {!online && <Timeline />}
        <Section name="Journal">
          {s.events.map((ev) => (
            <div key={ev.revision}>
              {ev.revision} · {ev.message}
              <small>{ev.trace.join(' → ')}</small>
            </div>
          ))}
        </Section>
        {Object.keys(s.variables).length > 0 && (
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
