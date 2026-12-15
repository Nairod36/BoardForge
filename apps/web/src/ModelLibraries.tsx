import { useCollections } from './ModelCollections'
import { useState, useRef, useEffect, Suspense } from 'react'
import {
  Armchair,
  BookOpen,
  Boxes,
  Building2,
  Castle,
  ChefHat,
  ExternalLink,
  Ghost,
  Heart,
  Landmark,
  Link2,
  Orbit,
  Search,
  Upload,
  X,
} from 'lucide-react'
import { kits, type Kit, type Entity } from '@tableverse/game-schema'
import { thumbnail, useModel } from '@tableverse/renderer'
import { modelRole, useEditor } from '@tableverse/editor'
import { locale, translate as t } from './i18n'
import { Button, Modal } from './controls'
import { kitLabel } from './kitLabels'
import { githubModel } from './modelSource'
import './kits.css'

const categories: Record<Kit, [string, typeof Boxes]> = {
  town: ['Ville', Building2],
  hex: ['Moyen Âge', Landmark],
  dungeon: ['Donjon', Castle],
  orbit: ['Base spatiale', Orbit],
  home: ['Mobilier', Armchair],
  food: ['Restaurant', ChefHat],
  spooky: ['Halloween', Ghost],
}
const portals = [
  ['Kenney', 'https://kenney.nl/assets', 'Décors, véhicules et villes'],
  ['Quaternius', 'https://quaternius.com/', 'Personnages et univers fantastiques'],
  ['Poly Pizza', 'https://poly.pizza/', 'Petits modèles low poly'],
  ['Poly Haven', 'https://polyhaven.com/models', 'Objets et décors réalistes'],
  ['Sketchfab', 'https://sketchfab.com/3d-models?features=downloadable', 'Modèles téléchargeables'],
  ['Fab', 'https://www.fab.com/', 'Collections et environnements 3D'],
]
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
const groups = Object.keys(categories) as Kit[]
const featured: Record<Kit, string[]> = {
  town: [
    'building_D',
    'car_taxi',
    'watertower',
    'car_police',
    'building_A',
    'streetlight',
    'car_hatchback',
    'bench',
    'building_C',
    'trafficlight_A',
  ],
  hex: [
    'building_windmill_blue',
    'building_home_A_blue',
    'hex_river_A',
    'building_market_blue',
    'building_blacksmith_blue',
    'building_lumbermill_blue',
    'building_watermill_blue',
    'building_church_blue',
    'hex_road_A',
    'building_tower_A_blue',
  ],
  dungeon: [
    'chest_gold',
    'pillar_decorated',
    'stairs_walled',
    'banner_shield_blue',
    'keyring',
    'table_long_decorated_A',
    'barrel_large',
    'shelf_small_candles',
  ],
  orbit: [
    'spacetruck',
    'basemodule_E',
    'windturbine_tall',
    'lander_A',
    'drill_structure',
    'rock_A',
    'basemodule_garage',
    'spacetruck_trailer',
  ],
  home: [
    'couch_pillows',
    'lamp_standing',
    'shelf_B_large_decorated',
    'armchair',
    'bed_double_B',
    'book_set',
    'table_low',
    'chair_A_wood',
  ],
  food: [
    'food_burger',
    'crate_tomatoes',
    'fridge_A_decorated',
    'food_stew',
    'oven',
    'chair_A',
    'table_round_A_small_decorated',
    'pan_A',
  ],
  spooky: [
    'pumpkin_orange_jackolantern',
    'crypt',
    'skull_candle',
    'tree_dead_large_decorated',
    'shrine_candles',
    'arch_gate',
    'coffin_decorated',
    'bench',
  ],
}
const catalog = groups.flatMap((group) => {
  const names = kits[group].names
  const first = featured[group].filter((key) => names.includes(key))
  return [...new Set([...first, ...names])].map((key) => {
    return {
      group,
      key,
      id: group + ':' + key,
      type: kitType(key, group + ':' + key),
      get label() {
        return kitLabel(key)
      },
      get search() {
        return normalize(
          [kitLabel(key), key.replaceAll('_', ' '), t(categories[group][0])].join(' '),
        )
      },
    }
  })
})
function Picture({ id, color }: { id: string; color: string }) {
  const packed = useModel(id)
  if (!packed)
    return (
      <small role="alert">{t('Modèles indisponibles. Rechargez la page pour réessayer.')}</small>
    )
  return <img src={thumbnail('cube', color, packed)} draggable={false} alt="" />
}
export function ModelPicture({ mesh }: { mesh: Entity['components']['Mesh'] }) {
  return mesh.kit ? (
    <Suspense fallback={<Boxes />}>
      <Picture id={mesh.kit} color={mesh.color} />
    </Suspense>
  ) : (
    <img alt="" src={thumbnail(mesh.kind, mesh.color)} />
  )
}
function PlaceButton({
  item,
  visible,
  place,
}: {
  item: (typeof catalog)[number]
  visible: boolean
  place: () => void
}) {
  const packed = useModel(visible ? item.id : undefined)
  return (
    <button
      className="kit-place"
      disabled={!packed}
      onClick={place}
      title={t('Ajouter ·') + ' ' + item.label + ' · ' + item.key}
    >
      <div>
        {packed ? (
          <img alt="" src={thumbnail('cube', '#ffffff', packed)} draggable={false} />
        ) : visible ? (
          <small>{t('Modèles indisponibles. Rechargez la page pour réessayer.')}</small>
        ) : (
          <Boxes />
        )}
      </div>
      <span>{item.label}</span>
    </button>
  )
}
function kitType(key: string, id: string) {
  const role = modelRole(id)
  if (role !== 'prop') return role
  if (
    /^(bench|armchair|bed|cabinet|chair|couch|shelf|shelves|stool|table|kitchen|fridge|oven)/.test(
      key,
    )
  )
    return 'furniture'
  if (/^(car_|lander|spacetruck|wheelbarrow)/.test(key)) return 'vehicle'
  if (/^(food_|stew|ketchup|mustard)/.test(key)) return 'food'
  if (/^(terrain|hex|path|road|floor|base$|landingpad)/.test(key)) return 'ground'
  return 'prop'
}
function KitTile({
  organize,
  item,
  place,
  liked,
  toggle,
}: {
  item: (typeof catalog)[number]
  place: () => void
  liked: boolean
  toggle: () => void
  organize: ReturnType<typeof useCollections>['action']
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '72px' },
    )
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={ref} className="kit-tile">
      <Suspense
        fallback={
          <button className="kit-place" disabled>
            <div>
              <Boxes />
            </div>
            <span>{item.label}</span>
          </button>
        }
      >
        <PlaceButton item={item} visible={visible} place={place} />
      </Suspense>
      <button
        className="kit-like"
        aria-label={t('Favoris') + ' · ' + item.label}
        aria-pressed={liked}
        onClick={toggle}
      >
        <Heart />
      </button>
      {organize({ id: item.id, name: item.label, role: modelRole(item.id) })}
    </div>
  )
}
function OtherLibraries({ file, close }: { file: () => void; close: () => void }) {
  const [url, setUrl] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const controller = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => controller.current?.abort(), [])
  async function remote() {
    const request = (controller.current = new AbortController())
    const timeout = setTimeout(() => request.abort(), 15000)
    wait(true)
    fail('')
    try {
      const result = await githubModel(url.trim(), request.signal)
      if (request.signal.aborted) return
      useEditor.getState().add('cube', undefined, result)
      close()
    } catch (e) {
      fail(
        e instanceof TypeError || request.signal.aborted
          ? t('Fichier inaccessible')
          : t((e as Error).message),
      )
    } finally {
      clearTimeout(timeout)
      wait(false)
    }
  }
  return (
    <div className="kit-external">
      <h3>{t('Importer un modèle')}</h3>
      <p>
        {t(
          'OBJ, STL, GLB ou glTF intégré. Géométrie statique seule, 2 Mo et 1 500 triangles maximum. Les textures et animations externes ne sont pas importées.',
        )}
      </p>
      <Button variant="default" disabled={busy} onClick={file}>
        <Upload />
        {t('Choisir un fichier')}
      </Button>
      <small>{t('Fichier GitHub public')}</small>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void remote()
        }}
      >
        <Link2 />
        <input
          aria-label={t('Lien brut GitHub')}
          placeholder="https://raw.githubusercontent.com/…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          type="url"
          required
          disabled={busy}
        />
        <Button variant="outline" disabled={busy || !url.trim()}>
          {busy ? t('Import en cours…') : t('Importer le lien')}
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      <h3>{t('Où trouver des modèles ?')}</h3>
      <p>
        {t(
          'Téléchargez un fichier compatible sur le site de votre choix. Vérifiez sa licence avant tout partage et créditez son auteur si nécessaire.',
        )}
      </p>
      <div className="kit-portals">
        {portals.map(([name, url, info]) => (
          <a key={name} href={url} target="_blank" rel="noreferrer">
            <strong>
              {name}
              <ExternalLink />
            </strong>
            <small>{t(info)}</small>
          </a>
        ))}
      </div>
    </div>
  )
}
const favoritesKey = 'boardforge.kits.favorites'
function stored() {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? '[]')
    if (Array.isArray(data)) return catalog.filter((c) => data.includes(c.id)).map((c) => c.id)
  } catch {
    /* Storage can be disabled in private windows. */
  }
  return []
}
export function ModelLibraries({ close, file }: { close: () => void; file: () => void }) {
  const [category, setCategory] = useState<Kit | 'favorites' | 'sources'>('town')
  const [search, query] = useState('')
  const [favorites, like] = useState(stored)
  const library = useCollections(close)
  const [type, setType] = useState('')
  const types = [
    ['wall', 'Murs et barrières', 'Walls and fences'],
    ['door', 'Portes', 'Doors'],
    ['building', 'Bâtiments', 'Buildings'],
    ['bridge', 'Ponts', 'Bridges'],
    ['stairs', 'Escaliers', 'Stairs'],
    ['solid', 'Arbres et rochers', 'Trees and rocks'],
    ['furniture', 'Mobilier', 'Furniture'],
    ['ground', 'Sols et chemins', 'Ground and paths'],
    ['vehicle', 'Véhicules', 'Vehicles'],
    ['food', 'Nourriture', 'Food'],
    ['prop', 'Autres décors', 'Other scenery'],
  ]
  const words = normalize(search).split(/\s+/)
  const results = catalog.filter(
    (item) =>
      library.includes(item.id) &&
      (!type || item.type === type) &&
      (category === 'favorites'
        ? favorites.includes(item.id)
        : library.active || type || search.trim() || category === item.group) &&
      (!search.trim() || words.every((word) => item.search.includes(word))),
  )
  const selected = category === 'sources' || category === 'favorites' ? null : kits[category]
  const source =
    selected && !search && !library.active && !type
      ? 'https://github.com/KayKit-Game-Assets/' + selected.repo + '/tree/' + selected.revision
      : 'https://github.com/KayKit-Game-Assets'
  function open(next: typeof category) {
    query('')
    setType('')
    library.clear()
    setCategory(next)
  }
  return (
    <Modal title={t('Bibliothèques 3D')} close={close}>
      <div
        className="kit-window"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            close()
          }
        }}
      >
        <nav>
          <strong>
            KayKit <b>{catalog.length}</b>
          </strong>
          {groups.map((group) => {
            const [title, I] = categories[group]
            return (
              <button
                key={group}
                aria-pressed={!search && !type && !library.active && category === group}
                onClick={() => open(group)}
              >
                <I />
                {t(title)}
                <small>{kits[group].names.length}</small>
              </button>
            )
          })}
          <button
            aria-pressed={!search && category === 'favorites'}
            onClick={() => open('favorites')}
          >
            <Heart />
            {t('Favoris')}
            <small>{favorites.length}</small>
          </button>
          <button aria-pressed={category === 'sources'} onClick={() => open('sources')}>
            <BookOpen />
            {t('Autres sources')}
          </button>
        </nav>
        {category === 'sources' ? (
          <OtherLibraries file={file} close={close} />
        ) : (
          <div className="kit-browser">
            <div className="kit-search">
              {library.control}
              <select
                aria-label={locale === 'fr' ? 'Type de modèle' : 'Model type'}
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="">{locale === 'fr' ? 'Tous les types' : 'All types'}</option>
                {types
                  .filter(([id]) => catalog.some((c) => c.type === id))
                  .map(([id, fr, en]) => (
                    <option value={id} key={id}>
                      {locale === 'fr' ? fr : en}
                    </option>
                  ))}
              </select>
              <label className="search">
                <Search />
                <input
                  placeholder={t('Rechercher dans toutes les collections…')}
                  value={search}
                  onChange={(e) => query(e.target.value)}
                />
                {search && (
                  <button aria-label={t('Effacer')} onClick={() => query('')}>
                    <X />
                  </button>
                )}
              </label>
              <Button variant="outline" onClick={() => open('sources')}>
                <Upload />
                {t('Importer')}
              </Button>
            </div>
            <div className="kit-grid" key={category + search}>
              {results.map((item) => (
                <KitTile
                  key={item.id}
                  item={item}
                  organize={library.action}
                  liked={favorites.includes(item.id)}
                  toggle={() => {
                    const list = favorites.includes(item.id)
                      ? favorites.filter((id) => id !== item.id)
                      : [...favorites, item.id]
                    like(list)
                    try {
                      localStorage.setItem(favoritesKey, JSON.stringify(list))
                    } catch {
                      useEditor.getState().notify(t('Favoris temporaires'))
                    }
                  }}
                  place={() => {
                    useEditor.getState().add('cube', undefined, { kit: item.id, name: item.label })
                    close()
                  }}
                />
              ))}
              {!results.length && (
                <p>
                  {t(
                    search || type || library.active
                      ? 'Aucun modèle trouvé'
                      : 'Cliquez sur un cœur pour retrouver vos modèles ici.',
                  )}
                </p>
              )}
            </div>
            <div className="kit-credit">
              <span>
                {results.length} {results.length === 1 ? t('Modèle').toLowerCase() : t('modèles')} ·{' '}
                {t('Cliquez pour ajouter')}
              </span>
              <a href={source} target="_blank" rel="noreferrer">
                Kay Lousberg · CC0 <ExternalLink />
              </a>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
