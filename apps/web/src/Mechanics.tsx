import { translate } from './i18n'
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
        title={translate('Mécaniques')}
        aria-label={translate('Mécaniques')}
        onClick={() => show(true)}
      >
        <Boxes />
        <span>{translate('Mécaniques')}</span>
      </Button>
      {open && (
        <Suspense fallback={<span role="status">{translate('Ouverture…')}</span>}>
          <Workbench close={() => show(false)} />
        </Suspense>
      )}
    </>
  )
}
