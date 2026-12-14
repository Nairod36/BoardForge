import { lazy, Suspense, useState } from 'react'
import { Boxes } from 'lucide-react'
import { Button } from './controls'

const Workbench = lazy(() => import('./MechanicEditor'))

export function Mechanics() {
  const [open, show] = useState(false)
  return (
    <>
      <Button
        className="mk-trigger"
        title="Mécaniques"
        aria-label="Mécaniques"
        onClick={() => show(true)}
      >
        <Boxes />
        <span>Mécaniques</span>
      </Button>
      {open && (
        <Suspense fallback={<span role="status">Ouverture…</span>}>
          <Workbench close={() => show(false)} />
        </Suspense>
      )}
    </>
  )
}
