import { translate } from './i18n'
import { useState } from 'react'
import { prepare, useEditor } from '@tableverse/editor'
import { Button, Modal } from './controls'
const example = JSON.stringify(
  [
    {
      op: 'createEntity',
      id: 'tour',
      name: 'Tour de garde',
      kind: 'castle',
      position: [1, 0, 1],
      color: '#9572fc',
    },
    { op: 'validateGame' },
  ],
  null,
  2,
)
export function Commands({ close }: { close: () => void }) {
  const { doc, edit } = useEditor()
  const [source, type] = useState(example),
    [error, fail] = useState(''),
    [plan, preview] = useState<ReturnType<typeof prepare>>()
  function check() {
    fail('')
    preview(undefined)
    try {
      if (new TextEncoder().encode(source).length > 100000)
        throw Error(translate('Limite de 100 ko'))
      preview(prepare(doc, JSON.parse(source)))
    } catch (e) {
      fail((e as Error).message)
    }
  }
  const changed = plan && JSON.stringify(doc) !== JSON.stringify(plan.next)
  return (
    <Modal title={translate('Commandes du projet')} close={close}>
      <p>
        {translate(
          'Prévisualisez un lot JSON avant de l’appliquer. Un seul Ctrl + Z annule tout le lot. L’exemple crée un château.',
        )}
      </p>
      <textarea
        rows={11}
        aria-label={translate('Commandes JSON')}
        spellCheck="false"
        className="font-mono"
        value={source}
        onChange={(e) => {
          type(e.target.value)
          preview(undefined)
          fail('')
        }}
      />
      <Button variant="outline" onClick={check}>
        {translate('Vérifier les commandes')}
      </Button>
      {error && <p role="alert">{error}</p>}
      {plan && (
        <>
          <p>
            {plan.operations} {translate('commandes ·')} {plan.next.entities.length}{' '}
            {translate('objets ·')} {plan.next.rules.nodes.length} {translate('nœuds')}
          </p>
          {plan.log.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {changed ? (
            <Button
              variant="default"
              onClick={() => {
                edit(translate('Lot de commandes'), (d) => Object.assign(d, plan.next))
                close()
              }}
            >
              {translate('Appliquer le lot')}
            </Button>
          ) : (
            <p>{translate('Aucune modification du projet.')}</p>
          )}
        </>
      )}
    </Modal>
  )
}
