import { RoomPlan } from './RoomPlan'
import { InteriorControls } from './InteriorControls'
import { useState, useEffect } from 'react'
import {
  Armchair,
  Check,
  Coffee,
  Eye,
  LayoutGrid,
  Leaf,
  Moon,
  SlidersHorizontal,
  UsersRound,
  Zap,
} from 'lucide-react'
import { Decor, type LayoutSize, themes } from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { useRoom } from './Rooms'
import { Button, Modal } from './controls'
import { translate as t } from './i18n'
import { Portrait } from './Portrait'

export const template = { name: '', layout: 1, theme: 'twilight', screen: true } as const
export const sizes = ['', 'Cocon', 'Café jeux', 'Grand club']
export const atmospheres = { twilight: 'Minuit', garden: 'Jardin', neon: 'Néon' }
export function Customize({
  value,
  set,
  locked = false,
  personal = false,
}: {
  value: Decor
  set: (d: Decor) => void
  locked?: boolean
  personal?: boolean
}) {
  return (
    <div className="club-options">
      {personal && (
        <label className="screen-switch">
          <input
            type="checkbox"
            checked={!!value.listed}
            onChange={(e) => set({ ...value, listed: e.target.checked })}
          />
          {t('Afficher dans les salons publics')}
        </label>
      )}
      <b>{t('Format du salon')}</b>
      <div>
        {([1, 2, 3] as LayoutSize[]).map((n) => (
          <button
            key={n}
            disabled={locked && n !== value.layout}
            type="button"
            aria-pressed={value.layout === n}
            onClick={() =>
              set({
                ...value,
                layout: n,
                positions: n === value.layout ? value.positions : undefined,
              })
            }
          >
            <span className={'mini-plan plan-' + n}>
              {Array.from({ length: n }, (_, i) => (
                <i key={i} />
              ))}
            </span>
            {t(sizes[n])}
            <small>
              {n} {t(n === 1 ? 'table' : 'tables')}
            </small>
          </button>
        ))}
      </div>
      {locked && <small>{t('Terminez les parties avant de déplacer les tables.')}</small>}
      <b>{t('Ambiance')}</b>
      <div>
        {themes.map((theme, i) => {
          const Icon = [Moon, Leaf, Zap][i]
          return (
            <button
              type="button"
              key={theme}
              aria-pressed={theme === value.theme}
              onClick={() => set({ ...value, theme })}
              data-theme={theme}
            >
              <Icon />
              {t(atmospheres[theme])}
            </button>
          )
        })}
      </div>
      <label className="screen-switch">
        <input
          type="checkbox"
          checked={value.screen}
          onChange={(e) => set({ ...value, screen: e.currentTarget.checked })}
        />
        {t('Afficher l’écran mural')}
      </label>
      <RoomPlan value={value} set={set} locked={locked} />
      <InteriorControls value={value} set={set} />
    </div>
  )
}
export function Settings({ view, preview }: { view: RoomView; preview: (decor?: Decor) => void }) {
  const [open, show] = useState(false)
  const salon = view.salon!
  const [value, set] = useState<Decor>({ ...template, ...salon.decor, name: salon.name })
  useEffect(() => {
    if (!open) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') show(false)
    }
    window.addEventListener('keydown', escape)
    return () => {
      preview()
      window.removeEventListener('keydown', escape)
    }
  }, [open, preview])
  useEffect(() => {
    if (open) preview(value)
  }, [open, value, preview])
  return (
    <>
      <Button
        variant="outline"
        title={t('Modifier le salon')}
        aria-label={t('Modifier le salon')}
        onClick={() => {
          set({ ...template, ...salon.decor, name: salon.name })
          show(true)
        }}
      >
        <SlidersHorizontal />
        <span className="decor-label">{t('Décorer')}</span>
      </Button>
      {open && (
        <Modal title={t('Modifier le salon')} close={() => show(false)}>
          <form
            className="member-form room-design"
            onSubmit={(e) => {
              e.preventDefault()
              if (!Decor.safeParse(value).success) return
              useRoom.getState().room?.send('decorate', value)
              show(false)
            }}
          >
            <label>
              {t('Nom du salon')}
              <input
                required
                maxLength={48}
                value={value.name}
                onChange={(e) => set({ ...value, name: e.target.value })}
              />
            </label>
            <Customize
              personal={salon.personal}
              value={value}
              set={set}
              locked={view.tables?.some((t) => !!t.game)}
            />
            <footer>
              <Button type="button" variant="outline" onClick={() => show(false)}>
                {t('Annuler')}
              </Button>
              <Button type="submit" variant="default" disabled={!Decor.safeParse(value).success}>
                <Check />
                {t(salon.personal ? 'Enregistrer le salon' : 'Appliquer')}
              </Button>
            </footer>
          </form>
        </Modal>
      )}
    </>
  )
}
export function TableMap({
  view,
  index,
  close,
}: {
  view: RoomView
  index: number
  close: () => void
}) {
  const room = useRoom((s) => s.room)
  function visit(i: number, watch = false) {
    room?.send('visit', { table: i, watch })
    close()
  }
  return (
    <Modal title={t('Tables du salon')} close={close}>
      <div className="table-list">
        {view.tables?.map((v, i) => {
          const seats = v.players.map((s) => view.presence[s]).filter(Boolean)
          const mine = v.players.includes(view.seat)
          return (
            <article key={i} data-selected={index === i}>
              <div>
                <b>
                  <Coffee />
                  {t('Table')} {i + 1}
                </b>
                <small>
                  <UsersRound />
                  {v.players.length}
                  {v.game ? '/' + v.capacity : ''}
                  {v.watchers.length > 0 && (
                    <>
                      {' '}
                      · <Eye />
                      {v.watchers.length}
                    </>
                  )}
                </small>
              </div>
              <h3>{v.game ?? t(v.players.length ? 'Choix du jeu' : 'Table libre')}</h3>
              {seats.map((p, n) => (
                <span key={p.peer}>
                  <Portrait person={p} />
                  {p.name || view.game.players[v.players[n]].name}
                  {v.turn === v.players[n] && <em>{t('À son tour')}</em>}
                </span>
              ))}
              <div className="row">
                {view.seat >= 0 && (
                  <Button
                    disabled={mine || (!!v.game && v.players.length >= v.capacity)}
                    variant="default"
                    onClick={() => visit(i)}
                  >
                    <Armchair />
                    {t(mine ? 'Votre table' : 'Rejoindre')}
                  </Button>
                )}
                {v.game && (
                  <Button variant="outline" onClick={() => visit(i, true)}>
                    <Eye />
                    {t('Observer')}
                  </Button>
                )}
                {v.game && !v.players.length && view.seat === view.salon?.host && (
                  <Button
                    variant="danger"
                    onClick={() => {
                      room?.send('clearDesk', i)
                      close()
                    }}
                  >
                    {t('Libérer la table')}
                  </Button>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </Modal>
  )
}
export function DeskButton({ open }: { open: () => void }) {
  return (
    <Button
      variant="outline"
      title={t('Tables du salon')}
      aria-label={t('Tables du salon')}
      onClick={open}
    >
      <LayoutGrid />
      <span>{t('Tables')}</span>
    </Button>
  )
}
