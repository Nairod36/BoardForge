import { useCollections } from './ModelCollections'
import { useEffect, useRef, useState } from 'react'
import { Boxes, Box, Search, ChevronDown, ChevronUp, LayoutGrid, Upload, Rows2 } from 'lucide-react'
import { kinds, type Kind } from '@tableverse/game-schema'
import { thumbnail } from '@tableverse/renderer'
import { assets } from '@tableverse/asset-library'
import { modelRole, useEditor } from '@tableverse/editor'
import { locale, localized, translate as t } from './i18n'
import { Icon, Button } from './controls'

const order: Kind[] = [
  'wizard',
  'knight',
  'fox',
  'warden',
  'drake',
  'pawn',
  'castle',
  'oak',
  'die',
  'deck',
  'balloon',
  'wisp',
  'potion',
  'palm',
  'boat',
  'mill',
]
const all = [...order, ...kinds.filter((k) => !order.includes(k))]
const groups = ['Tout', ...new Set(kinds.map((k) => assets[k][2]))]
const normalized = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

export function assetTitle(kind: Kind) {
  return kind === 'rook' && locale !== 'fr' ? localized('Tour', 'Rook') : t(assets[kind][0])
}
export function Tile({
  kind,
  insert,
  organize,
}: {
  kind: Kind
  insert: () => void
  organize: ReturnType<typeof useCollections>['action']
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const [seen, mark] = useState(false)
  const [, color] = assets[kind]
  const title = assetTitle(kind)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          mark(true)
          observer.disconnect()
        }
      },
      { rootMargin: '90px' },
    )
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <div className="asset-cell">
      <button
        ref={ref}
        className="asset"
        title={t('Ajouter ·') + ' ' + title}
        draggable
        onDragStart={(e) => e.dataTransfer.setData('application/tableverse', kind)}
        onClick={insert}
      >
        {seen ? <img draggable={false} alt="" src={thumbnail(kind, color)} /> : <Box />}
        <span>{title}</span>
      </button>
      {organize({ id: kind, name: title, role: modelRole(kind) })}
    </div>
  )
}
export function KitsButton({ open }: { open: () => void }) {
  return (
    <Button
      className="kit-toggle"
      aria-label={t('Bibliothèques 3D')}
      title={t('Bibliothèques 3D')}
      onClick={open}
    >
      <Boxes />
      <span>{t('Bibliothèques 3D')}</span>
    </Button>
  )
}
export type ShelfProps = {
  collapsed: boolean
  collapse: () => void
  expanded: boolean
  expand: (value: boolean) => void
  openKits: () => void
  importModel: () => void
}
export function Library({
  collapsed,
  collapse,
  expanded,
  expand,
  openKits,
  importModel,
}: ShelfProps) {
  const [group, set] = useState('Tout'),
    [search, query] = useState('')
  const { add, doc } = useEditor()
  const library = useCollections(() => expand(false))
  const saved = library.tiles(search, (mesh) => group === 'Tout' || group === assets[mesh.kind][2])
  const matches = all.filter(
    (k) =>
      (!doc.settings.astra || (k !== 'deck' && k !== 'card')) &&
      library.includes(k) &&
      (group === 'Tout' || group === assets[k][2]) &&
      normalized(assetTitle(k) + ' ' + t(assets[k][2])).includes(normalized(search)),
  )
  return (
    <div className="dock library">
      <header>
        <Button
          className="catalog"
          onClick={() => {
            if (collapsed) collapse()
            expand(!expanded || collapsed)
          }}
        >
          {expanded && !collapsed ? <Rows2 /> : <LayoutGrid />}
          {t(expanded && !collapsed ? 'Réduire' : 'Objets')} <b>{matches.length + saved.length}</b>
        </Button>
        {!collapsed && (
          <>
            <KitsButton open={openKits} />
            {library.control}
            <div
              className="categories"
              onWheel={(e) => {
                e.currentTarget.scrollLeft += e.deltaY
              }}
            >
              {groups.slice(0, 5).map((g) => (
                <button
                  key={g}
                  aria-pressed={g === group}
                  onClick={() => {
                    set(g)
                    query('')
                  }}
                >
                  {t(g)}
                </button>
              ))}
            </div>
            <select
              aria-label={t('Catégorie')}
              value={group}
              onChange={(e) => {
                set(e.target.value)
                query('')
              }}
            >
              {groups.map((g) => (
                <option value={g} key={g}>
                  {group === 'Tout' && g === 'Tout' ? t('Autres catégories') : t(g)}
                </option>
              ))}
            </select>
            <div className="search">
              <Search />
              <input
                type="search"
                value={search}
                placeholder={t('Rechercher…')}
                onChange={(e) => query(e.target.value)}
              />
            </div>
            <Icon title={t('Importer un modèle 3D')} onClick={importModel}>
              <Upload />
            </Icon>
          </>
        )}
        <Icon title={t(collapsed ? 'Développer' : 'Masquer la bibliothèque')} onClick={collapse}>
          {collapsed ? <ChevronUp /> : <ChevronDown />}
        </Icon>
      </header>
      {!collapsed && (
        <div
          key={group + search + library.active?.name}
          className="shelf"
          onWheel={(e) => {
            if (!expanded) e.currentTarget.scrollLeft += e.deltaY
          }}
        >
          {saved}
          {matches.map((kind) => (
            <Tile
              key={kind}
              kind={kind}
              organize={library.action}
              insert={() => {
                add(kind)
                expand(false)
              }}
            />
          ))}
          {!matches.length && !saved.length && (
            <Button
              onClick={() => {
                query('')
                library.clear()
                set('Tout')
              }}
            >
              {t('Aucun résultat · Tout afficher')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
