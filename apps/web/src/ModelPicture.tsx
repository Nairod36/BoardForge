import { Suspense } from 'react'
import { Boxes } from 'lucide-react'
import { thumbnail, useModel } from '@tableverse/renderer'
import type { Entity } from '@tableverse/game-schema'
import { translate as t } from './i18n'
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
    <img alt="" src={thumbnail(mesh.kind, mesh.color, undefined, 6, mesh.triangles)} />
  )
}
