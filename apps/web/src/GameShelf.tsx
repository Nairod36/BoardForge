import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, UsersRound, ArrowUpRight, Search, Box } from 'lucide-react'
import { assets, duel } from '@tableverse/asset-library'
import { CoverArt } from './CoverArt'
import {
  titles,
  isClassic,
  collection,
  type Title,
  parseProject,
  type GameDefinition,
  type Kind,
} from '@tableverse/game-schema'
import { useEditor } from '@tableverse/editor'
import { thumbnail } from '@tableverse/renderer'
import { demos } from './Start'
import { Button } from './controls'
import { translate as t } from './i18n'
import { request } from './Projects'

export type Choice = {
  id: string
  name: string
  players: number
  summary: string
  edition?: Title
  definition?: GameDefinition
  versionId?: string
}
type Release = {
  id: string
  name: string
  players: number
  summary: string
  owner: { alias?: string }
}
function choice(id: string, d: GameDefinition): Choice {
  return {
    id,
    name: d.metadata.name,
    summary: d.metadata.description,
    players: d.players.length,
    definition: d,
  }
}
export const games: Choice[] = [
  choice('duel', duel()),
  ...(['gale', 'aurora', ...titles.filter((id) => id !== 'gale' && id !== 'aurora')] as const).map(
    (id) => ({
      id,
      edition: id,
      name: collection[id].name,
      players: collection[id].max,
      summary: collection[id].summary,
    }),
  ),
  ...([0, 5, 3, 4, 1, 2] as const).map((i) =>
    choice(['path', 'path3', 'path4', 'kingdom', 'arcane', 'ether'][i], parseProject(demos[i])),
  ),
]
const art: Record<string, Kind[]> = {
  path: ['flag', 'crystal', 'pawn'],
  ether: ['ember', 'gate', 'warden'],
  kingdom: ['oak', 'castle', 'coins'],
  arcane: ['potion', 'wizard', 'deck'],
  custom: ['tree', 'knight', 'die'],
}
function Cover({ id }: { id: string }) {
  const name = id.startsWith('path') ? 'path' : id
  const models = art[name] ?? art.custom
  return (
    <div aria-hidden className={'game-art art-' + name}>
      {name === 'duel' ? (
        <div className="duel-fan">
          <i>J♠</i>
          <i>K♥</i>
          <i>6♣</i>
        </div>
      ) : (
        models.map((k) => <img key={k} src={thumbnail(k, assets[k][1])} alt="" />)
      )}
    </div>
  )
}
export function GameShelf({
  onPick,
  compact = false,
  voting = false,
  count = 1,
}: {
  onPick: (value: Choice) => void
  compact?: boolean
  voting?: boolean
  count?: number
}) {
  const doc = useEditor((e) => e.doc)
  const [tab, setTab] = useState(0),
    [q, query] = useState(''),
    [page, go] = useState(0)
  const [list, update] = useState<Release[]>([]),
    [state, set] = useState('')
  useEffect(() => {
    if (tab !== 1) return
    let live = true
    set('Chargement…')
    const timer = setTimeout(
      async () => {
        try {
          const rows = await request<Release[]>(
            'releases?' + new URLSearchParams({ tab: 'public', q, page: String(page) }),
          )
          if (live) {
            update(rows)
            set(rows.length ? '' : 'Aucun jeu sur cette page.')
          }
        } catch {
          if (live) set('Galerie indisponible. Les jeux intégrés restent accessibles.')
        }
      },
      q ? 280 : 0,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [tab, q, page])
  const [category, filter] = useState('Tous')
  const entries: Choice[] = compact
    ? games.filter((g) => ['gale', 'aurora', 'chess', 'basalt'].includes(g.id))
    : tab === 0
      ? games.filter(
          (g) =>
            category === 'Tous' ||
            (category === 'Classiques' && isClassic(g.id) && !['aurora', 'gale'].includes(g.id)) ||
            (g.edition
              ? collection[g.edition].category
              : g.id === 'duel' || g.id === 'arcane'
                ? 'Cartes'
                : g.id === 'ether'
                  ? 'Wargame'
                  : 'Plateau') === category,
        )
      : tab === 1
        ? list.map((g) => ({
            ...g,
            id: 'release-' + g.id,
            versionId: g.id,
            summary: g.owner.alias ? g.owner.alias + ' · ' + g.summary : g.summary,
          }))
        : [choice('custom', doc)]
  return (
    <>
      {!compact && !voting && (
        <div className="game-tools">
          <div className="subnav">
            {['Jeux intégrés', 'Communauté', 'Mon projet'].map((label, i) => (
              <button
                key={label}
                aria-pressed={i === tab}
                onClick={() => {
                  setTab(i)
                  go(0)
                }}
              >
                {t(label)}
              </button>
            ))}
          </div>
          {tab === 1 && (
            <div className="finder">
              <Search />
              <input
                aria-label={t('Chercher un jeu')}
                placeholder={t('Chercher un jeu')}
                maxLength={100}
                value={q}
                onChange={(e) => {
                  query(e.target.value)
                  go(0)
                }}
              />
            </div>
          )}
        </div>
      )}
      {!compact && tab === 0 && (
        <nav className="ed-filters" aria-label="Types de jeux">
          {['Tous', 'Classiques', 'Cartes', 'Plateau', 'Wargame'].map((label) => (
            <button key={label} aria-pressed={category === label} onClick={() => filter(label)}>
              {label}
            </button>
          ))}
        </nav>
      )}
      {tab === 2 && (
        <p>
          {t(
            'Le projet ouvert dans l’atelier sera partagé avec la table. Votre brouillon reste intact.',
          )}
        </p>
      )}
      {tab === 1 && state ? (
        <p role="status">{t(state)}</p>
      ) : (
        <div className="game-shelf">
          {entries.map((g) => (
            <button
              className="game-tile"
              key={g.id}
              disabled={count > g.players}
              onClick={() => onPick(g)}
              title={g.summary}
            >
              {g.edition ? <CoverArt id={g.edition} /> : <Cover id={g.id} />}
              <span className="tile-details">
                <b>{t(g.name)}</b>
                <small>
                  <UsersRound />
                  {g.edition && g.players > 2 ? '2–' : ''}
                  {g.players} {t('joueurs')}
                  {g.edition && ' · ' + collection[g.edition].minutes + ' min'}
                  {count > g.players && ' · ' + t('Trop de joueurs')}
                </small>
                {!compact && <p>{t(g.summary)}</p>}
                <ArrowUpRight />
              </span>
            </button>
          ))}
        </div>
      )}
      {tab === 1 && (
        <div className="row">
          {page > 0 && (
            <Button onClick={() => go(page - 1)}>
              <ChevronLeft />
              {t('Précédent')}
            </Button>
          )}
          {!state && list.length === 12 && (
            <Button onClick={() => go(page + 1)}>
              {t('Suivant')}
              <ChevronRight />
            </Button>
          )}
        </div>
      )}
      {!compact && tab === 2 && (
        <a className="shelf-studio" href="/#/studio" target="_blank" rel="noopener">
          <Box />
          {t('Ouvrir l’atelier')}
        </a>
      )}
    </>
  )
}
