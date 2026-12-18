import { playerOnly } from './platform'
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, UsersRound, ArrowUpRight, Search, Box } from 'lucide-react'
import { assets, duel, astraKit, battlefield, tableGame, edition } from '@tableverse/asset-library'
import { TableArt, hasTableArt } from './TableArt'
import { CoverArt } from './CoverArt'
import {
  titles,
  isCommunityEdition,
  isClassic,
  partyCards,
  supportsTeams,
  collection,
  type Title,
  parseProject,
  gameDisplayName,
  type GameDefinition,
  type Kind,
} from '@tableverse/game-schema'
import { useRoom } from './Rooms'
import { useLocation, useNavigate } from 'react-router'
import { savedDraft, builder } from '@tableverse/editor'
import { useWorkshopSession } from './Workshop'
import { useIdentity } from './identity'
import { MemberDialog } from './Wardrobe'
import { Gem } from 'lucide-react'
import { thumbnail } from '@tableverse/renderer'
import { demos } from './Start'
import { Button } from './controls'
import { RuleDialog, RulesButton } from './GameRules'
import { isProjectGame, type ProjectGame } from './projectRules'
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
  release?: Release
}
type Release = {
  id: string
  name: string
  players: number
  summary: string
  owner: { alias?: string }
  gemCount: number
  gemmed: boolean
  mine: boolean
  catalogEdition: Title | null
}
const listedGame = (g: Release): Choice => ({
  ...g,
  name: gameDisplayName(g.name),
  id: g.catalogEdition ?? 'release-' + g.id,
  versionId: g.id,
  edition: g.catalogEdition ?? undefined,
  release: g,
})

// A community vote identifies a title. Resolve its public release before launching it.
export function useVotedReleases(enabled: boolean) {
  const [rows, setRows] = useState<Choice[]>([])
  useEffect(() => {
    if (!enabled) return
    let live = true
    request<Release[]>('releases?tab=public&catalog=1&page=0&sort=popular')
      .then((data) => {
        if (live)
          setRows(
            data
              .filter((r) => r.catalogEdition && isCommunityEdition(r.catalogEdition))
              .map(listedGame),
          )
      })
      .catch(() => {
        if (live) setRows([])
      })
    return () => {
      live = false
    }
  }, [enabled])
  return enabled ? rows : []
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
// Only the bundled miniature games offer a table override. Respect authored settings on drafts and releases.
export function canChoosePlacement(game?: Choice) {
  return !!game?.definition?.settings.astra && game.id !== 'custom' && !game.versionId
}
export function choosePlacement(game: Choice, byPlayers: boolean) {
  if (!canChoosePlacement(game)) return game
  const definition = structuredClone(game.definition!)
  const field = definition.settings.astra!.field
  if (byPlayers) field.starts = builder.startingAreas(definition)
  else delete field.starts
  return { ...game, definition }
}
// Keep the three boards for their distinct pawn offsets, but present a single race.
const races = demos.slice(0, 3).map((raw) => tableGame('path', parseProject(raw)))
export function definitionFor(game: Choice, players: number) {
  if (game.edition) {
    const gameDoc = edition(game.edition, players)
    if (!game.versionId && (game.edition === 'blackjack' || game.edition === 'poker'))
      gameDoc.settings.variant = { values: { buyIn: 500 }, rules: [], guide: '' }
    return gameDoc
  }
  if (game.id === 'path') return races[players - 2]
  return game.definition
}
export const games: Choice[] = [
  choice('duel', duel()),
  ...(
    [
      'gale',
      'aurora',
      ...titles.filter((id) => !isCommunityEdition(id) && id !== 'gale' && id !== 'aurora'),
    ] as const
  ).map((id) => ({
    id,
    edition: id,
    name: collection[id].name,
    players: collection[id].max,
    summary: collection[id].summary,
  })),
  choice('astraMist', astraKit('skirmish')),
  choice('astraBanners', battlefield('banners')),
  choice('astraBeacon', battlefield('beacon')),
  choice('astraLight', battlefield('light')),
  choice('path', races[2]),
  choice('ether', tableGame('ether', parseProject(demos[5]))),
  choice('kingdom', tableGame('kingdom', parseProject(demos[3]))),
  choice('arcane', tableGame('arcane', parseProject(demos[4]))),
]
const art: Record<string, Kind[]> = {
  astraMist: ['tree', 'wizard', 'bridge'],
  custom: ['tree', 'knight', 'die'],
}
function Cover({ id }: { id: string }) {
  if (hasTableArt(id)) return <TableArt id={id} />
  const name = id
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
  teams = false,
  locked = false,
}: {
  onPick: (value: Choice) => void
  compact?: boolean
  voting?: boolean
  count?: number
  teams?: boolean
  locked?: boolean
}) {
  const authenticated = useIdentity((s) => s.authenticated)
  const [guide, preview] = useState<{ id: Title | ProjectGame; name: string }>()
  const [login, signIn] = useState(false)
  const [sort, sortBy] = useState('popular')
  const [tick, reload] = useState(0)
  const [pending, save] = useState('')
  const [error, fail] = useState('')
  const path = useLocation().pathname
  const navigate = useNavigate()
  const room = useRoom((s) => s.room)
  const standalone = !room && !compact && (path === '/games' || path === '/games/community')
  const [localTab, setTab] = useState(0)
  const tab = standalone && path === '/games/community' ? 1 : localTab
  const [q, query] = useState(''),
    [page, go] = useState(0)
  const { access } = useWorkshopSession(!playerOnly && tab === 2)
  function finishLogin() {
    signIn(false)
    reload((x) => x + 1)
  }
  async function vote(g: Release) {
    if (!authenticated) {
      signIn(true)
      return
    }
    if (pending) return
    save(g.id)
    fail('')
    try {
      const gem = await request<Pick<Release, 'gemCount' | 'gemmed'>>('releases/' + g.id + '/gem', {
        active: !g.gemmed,
      })
      update((prev) => prev.map((x) => (x.id === g.id ? { ...x, ...gem } : x)))
      reload((x) => x + 1)
    } catch {
      fail(t('Vote impossible. Vérifiez votre connexion.'))
    } finally {
      save('')
    }
  }
  const [list, update] = useState<Release[]>([]),
    [state, set] = useState('')
  useEffect(() => {
    if (tab !== 1) return
    let live = true
    if (!tick) set('Chargement…')
    const timer = setTimeout(
      async () => {
        try {
          const rows = await request<Release[]>(
            'releases?' +
              new URLSearchParams({
                tab: 'public',
                q,
                page: String(page),
                sort,
                ...(voting ? { catalog: '1' } : {}),
                ...(teams ? { teamSize: String(count) } : {}),
              }),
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
  }, [tab, q, page, sort, tick, voting, authenticated, teams, count])
  const [category, filter] = useState('Tous')
  const entries: Choice[] = compact
    ? games.filter((g) => ['gale', 'aurora', 'chess', 'four'].includes(g.id))
    : tab === 0
      ? games.filter(
          (g) =>
            category === 'Tous' ||
            (category === 'Soirée' && partyCards(g.id)) ||
            (category === 'Classiques' &&
              (isClassic(g.id) || ['tarot', 'scopa'].includes(g.id)) &&
              !['aurora', 'gale'].includes(g.id)) ||
            (g.edition
              ? collection[g.edition].category
              : g.id === 'duel' || g.id === 'arcane'
                ? 'Cartes'
                : g.id === 'ether' || g.definition?.settings.astra
                  ? 'Wargame'
                  : 'Plateau') === category,
        )
      : tab === 1
        ? list.map(listedGame)
        : !playerOnly && access.state === 'member'
          ? [choice('custom', savedDraft(access.account))]
          : []
  const visible = teams
    ? entries.filter((g) => {
        if (g.release && !g.edition) return g.players === count
        const id = g.edition ?? g.definition?.settings.edition
        return id && supportsTeams(id, count) && (g.edition || g.players === count)
      })
    : entries
  return (
    <>
      {!compact && (
        <div className="game-tools">
          <div className="subnav">
            {['Jeux intégrés', 'Communauté', 'Mon projet']
              .slice(0, playerOnly || voting ? 2 : 3)
              .map((label, i) => (
                <button
                  key={label}
                  aria-pressed={i === tab}
                  onClick={() => {
                    if (i === tab) return
                    if (standalone) navigate(i === 1 ? '/games/community' : '/games')
                    setTab(standalone && i === 1 ? 0 : i)
                    set('Chargement…')
                    fail('')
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
                  if (e.target.value !== q) set('Chargement…')
                  query(e.target.value)
                  go(0)
                }}
              />
            </div>
          )}
        </div>
      )}
      {tab === 1 && (
        <nav className="ed-filters" aria-label={t('Classement des jeux')}>
          {['popular', 'new'].map((key) => (
            <button
              key={key}
              aria-pressed={key === sort}
              onClick={() => {
                if (key !== sort) {
                  sortBy(key)
                  go(0)
                  set('Chargement…')
                }
              }}
            >
              {t(key === 'popular' ? 'Les plus aimés' : 'Nouveautés')}
            </button>
          ))}
        </nav>
      )}
      {tab === 1 && error && <p role="alert">{error}</p>}
      {guide && <RuleDialog {...guide} close={() => preview(undefined)} />}
      {login && <MemberDialog close={finishLogin} dress={finishLogin} />}
      {!compact && tab === 0 && (
        <nav className="ed-filters" aria-label={t('Types de jeux')}>
          {['Tous', 'Classiques', 'Cartes', 'Plateau', 'Wargame', 'JDR', 'Soirée'].map((label) => (
            <button key={label} aria-pressed={category === label} onClick={() => filter(label)}>
              {t(label)}
            </button>
          ))}
        </nav>
      )}
      {!playerOnly && tab === 2 && (
        <p>
          {t(
            access.state === 'member'
              ? 'Le projet ouvert dans l’atelier sera partagé avec la table. Votre brouillon reste intact.'
              : access.state === 'checking'
                ? 'Chargement…'
                : 'Connectez-vous à l’atelier pour accéder à votre projet.',
          )}
        </p>
      )}
      {tab === 1 && state ? (
        <p role="status">{t(state)}</p>
      ) : (
        <div className="game-shelf">
          {teams && !visible.length && (
            <p role="status">
              {t('Aucun jeu compatible sur cette page. Essayez une autre catégorie.')}
            </p>
          )}
          {visible.map((g, index) => {
            const release = g.release
            const original = g.id !== 'custom' && (!release || !!release.catalogEdition)
            const name = original ? t(g.name) : g.name
            const summary = original ? t(g.summary) : g.summary
            const tile = (
              <button
                className="game-tile"
                key={g.id}
                disabled={locked || count > g.players}
                onClick={() => onPick(g)}
                title={summary}
              >
                {g.edition ? <CoverArt id={g.edition} /> : <Cover id={g.id} />}
                <span className="tile-details">
                  <b>{name}</b>
                  <small>
                    <UsersRound />
                    {(g.edition || g.id === 'path') && g.players > 2 ? '2–' : ''}
                    {g.players} {t('joueurs')}
                    {g.edition && ' · ' + collection[g.edition].minutes + ' min'}
                    {count > g.players && ' · ' + t('Trop de joueurs')}
                  </small>
                  {!compact && <p>{summary}</p>}
                  <ArrowUpRight />
                </span>
              </button>
            )
            if (!release) {
              const id = g.edition ?? (isProjectGame(g.id) ? g.id : undefined)
              if (!id || compact) return tile
              return (
                <div key={g.id} className="game-with-rules">
                  {tile}
                  <RulesButton name={name} show={() => preview({ id, name })} />
                </div>
              )
            }
            const gemTitle = t(
              release.mine
                ? 'Votre création'
                : release.gemmed
                  ? 'Retirer ma gemme'
                  : 'Donner une gemme',
            )
            return (
              <article key={g.id} className="game-release">
                {tile}
                {sort === 'popular' && release.gemCount > 0 && !q && (
                  <b className="game-rank">#{page * 12 + index + 1}</b>
                )}
                <div className="release-author">
                  <span>
                    {t('Par')} <strong>{release.owner.alias || t('Créateur anonyme')}</strong>
                  </span>
                  <button
                    type="button"
                    className="gem-vote"
                    aria-label={gemTitle + ' · ' + name}
                    title={gemTitle}
                    aria-pressed={release.gemmed}
                    disabled={!!pending || release.mine}
                    onClick={() => vote(release)}
                  >
                    <Gem />
                    {release.gemCount}
                  </button>
                </div>
              </article>
            )
          })}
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
      {!playerOnly && !compact && tab === 2 && (
        <a className="shelf-studio" href="/#/studio" target="_blank" rel="noopener">
          <Box />
          {t('Ouvrir l’atelier')}
        </a>
      )}
    </>
  )
}
