import type { RoomView } from '@tableverse/networking'
import { Undo2, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { Icon, Button, Modal } from './controls'
import { useRoom } from './Rooms'
import { translate as t } from './i18n'
export function TurnControls({ view }: { view: RoomView }) {
  const [show, open] = useState(false)
  const room = useRoom((s) => s.room)
  const confirmMoves = useRoom((s) => s.confirmMoves)
  const pendingMove = useRoom((s) => s.pendingMove)
  const retrying = useRoom((s) => s.retrying)
  const count = view.undoCount ?? 0
  const cancel = () => useRoom.setState({ pendingMove: undefined })
  if (view.seat < 0 || view.game.winner !== null) return null
  const undo = (all: boolean) => {
    if (!retrying && count) room?.send('undoTurn', { revision: view.game.revision, all })
    open(false)
  }
  return (
    <>
      <Icon
        title={t('Gérer mon tour')}
        active={!!count || !!confirmMoves}
        onClick={() => open(true)}
      >
        {count ? <Undo2 /> : <ListChecks />}
      </Icon>
      {show && (
        <Modal title={t('Gérer mon tour')} close={() => open(false)}>
          <p>
            {t(
              'Vous pouvez revenir en arrière tant que la main reste à vous. Les dés et les cartes reviennent au même état.',
            )}
          </p>
          <Button disabled={!count || retrying} onClick={() => undo(false)}>
            <Undo2 />
            {t('Annuler la dernière action')}
          </Button>
          <Button disabled={!count || retrying} onClick={() => undo(true)}>
            {t('Recommencer ce tour')}
          </Button>
          <label className="screen-switch">
            <input
              type="checkbox"
              checked={!!confirmMoves}
              onChange={(e) => useRoom.setState({ confirmMoves: e.currentTarget.checked })}
            />
            {t('Confirmer mes actions avant envoi')}
          </label>
          <small>
            {t(
              'Utile quand un coup passe aussitôt la main. Les réactions chronométrées restent immédiates.',
            )}
          </small>
        </Modal>
      )}
      {pendingMove && (
        <Modal title={t('Valider cette action ?')} close={cancel}>
          <p>{t('Votre choix reste privé tant que vous ne le validez pas.')}</p>
          <div className="row">
            <Button onClick={cancel}>{t('Annuler')}</Button>
            <Button
              variant="default"
              disabled={retrying}
              onClick={() => {
                if (room?.connection.isOpen && view.game.revision === pendingMove.revision)
                  room.send('intent', pendingMove)
                cancel()
              }}
            >
              {t('Valider')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}
