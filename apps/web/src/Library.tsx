import { useEffect, useRef, useState } from 'react'
import { Box, Search, ChevronDown, ChevronUp, LayoutGrid, Upload, Rows2 } from 'lucide-react'
import { kinds, type Kind } from '@tableverse/game-schema'
import { thumbnail } from '@tableverse/renderer'
import { assets } from '@tableverse/asset-library'
import { useEditor } from '@tableverse/editor'
import { translate as t } from './i18n'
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

export function Tile({ kind, insert }: { kind: Kind; insert: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [seen, mark] = useState(false)
  const [label, color] = assets[kind]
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
    <button
      ref={ref}
      className="asset"
      title={t('Ajouter ·') + ' ' + t(label)}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('application/tableverse', kind)}
      onClick={insert}
    >
      {seen ? <img draggable={false} alt="" src={thumbnail(kind, color)} /> : <Box />}
      <span>{t(label)}</span>
    </button>
  )
}
export type ShelfProps = {
  collapsed: boolean
  collapse: () => void
  expanded: boolean
  expand: (value: boolean) => void
  importModel: () => void
}
export function Library({ collapsed, collapse, expanded, expand, importModel }: ShelfProps) {
  const [group, set] = useState('Tout'),
    [search, query] = useState('')
  const { add } = useEditor()
  const matches = all.filter(
    (k) =>
      (group === 'Tout' || group === assets[k][2]) &&
      normalized(t(assets[k][0]) + ' ' + t(assets[k][2])).includes(normalized(search)),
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
          {t(expanded && !collapsed ? 'Réduire' : 'Objets')} <b>{matches.length}</b>
        </Button>
        {!collapsed && (
          <>
            <div className="categories">
              {groups.map((g) => (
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
                  {t(g)}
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
          key={group + search}
          className="shelf"
          onWheel={(e) => {
            if (!expanded) e.currentTarget.scrollLeft += e.deltaY
          }}
        >
          {matches.map((kind) => (
            <Tile
              key={kind}
              kind={kind}
              insert={() => {
                add(kind)
                expand(false)
              }}
            />
          ))}
          {!matches.length && (
            <Button
              onClick={() => {
                query('')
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
