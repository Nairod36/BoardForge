import { titles, type Title, collection } from '@tableverse/game-schema'
import './collection.css'
export function CoverArt({ id, bare = false }: { id: Title; bare?: boolean }) {
  const i = titles.indexOf(id)
  return (
    <span aria-hidden className={'illustration' + (bare ? ' bare' : '')}>
      <i style={{ backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%' }} />
      {!bare && <b>{collection[id].category}</b>}
    </span>
  )
}
