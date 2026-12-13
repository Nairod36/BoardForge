import { useEffect, useRef, useState } from 'react'
import { Eye, SmilePlus, X } from 'lucide-react'
import { ReactionIcon } from '@tableverse/renderer'
import { Emote } from '@tableverse/game-schema'
import type { RoomView } from '@tableverse/networking'
import { Button } from './controls'
import { translate as t } from './i18n'
import { spectatorName, useRoom } from './Rooms'
import './emotes.css'

export const emotes: Record<Emote, { icon: string; label: string }> = {
  wave: { icon: '👋', label: 'Saluer' },
  clap: { icon: '👏', label: 'Applaudir' },
  laugh: { icon: '😂', label: 'Rire' },
  cheer: { icon: '🎉', label: 'Célébrer' },
  heart: { icon: '❤️', label: 'Envoyer un cœur' },
  think: { icon: '🤔', label: 'Réfléchir' },
  no: { icon: '🙅', label: 'Dire non' },
  fuck: { icon: '🖕', label: 'Fuck' },
  yes: { icon: '👍', label: 'Dire oui' },
}
const choices = Emote.options

function Wheel({ choose, close }: { choose: (kind: Emote) => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [highlight, setHighlight] = useState<Emote>()
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="emote-wheel"
      aria-label={t('Roue des émotes')}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      onKeyDown={(e) => {
        // Keep the board shortcuts and camera out of the modal.
        e.stopPropagation()
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
        const k = e.key.toLowerCase()
        // On AZERTY the top row produces symbols without Shift.
        const digit = e.code.startsWith('Digit') ? e.code.slice(5) : k
        if (k === 'escape' || k === 'e') {
          e.preventDefault()
          close()
        } else if (/^[1-9]$/.test(digit)) {
          e.preventDefault()
          choose(choices[Number(digit) - 1])
        } else if (k.startsWith('arrow')) {
          e.preventDefault()
          const step = k === 'arrowleft' ? -1 : k === 'arrowup' ? -3 : k === 'arrowdown' ? 3 : 1
          const n = choices.length
          const i = highlight ? choices.indexOf(highlight) : step > 0 ? -step : 0
          dialog
            .current!.querySelectorAll<HTMLButtonElement>('.emote-choice')
            [(i + step + n) % n].focus()
        }
      }}
    >
      <header>
        <strong>{t('Émotes')}</strong>
        <button
          className="emote-center"
          aria-label={t('Fermer')}
          onClick={close}
          onPointerEnter={() => setHighlight(undefined)}
          onFocus={() => setHighlight(undefined)}
        >
          <X />
        </button>
      </header>
      {choices.map((kind, i) => (
        <button
          key={kind}
          className="emote-choice"
          aria-label={t(emotes[kind].label)}
          aria-keyshortcuts={String(i + 1)}
          data-kind={kind}
          onPointerEnter={() => setHighlight(kind)}
          onFocus={() => setHighlight(kind)}
          onClick={() => choose(kind)}
        >
          <span aria-hidden="true">
            <ReactionIcon kind={kind} icon={emotes[kind].icon} />
            <strong>{t(emotes[kind].label)}</strong>
            <kbd>{i + 1}</kbd>
          </span>
        </button>
      ))}
    </dialog>
  )
}

export function EmoteWheel() {
  const { room, retrying, view, reactions } = useRoom()
  const [open, setOpen] = useState(false)
  const active = view && reactions?.[view.seat]
  const disabled = !!retrying || !room || !!active
  useEffect(() => {
    if (disabled) setOpen(false)
    if (disabled || open) return
    function shortcut(e: KeyboardEvent) {
      if (
        e.key.toLowerCase() !== 'e' ||
        e.repeat ||
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target instanceof Element &&
          e.target.closest('input, textarea, select, [contenteditable]')) ||
        document.querySelector('[role="dialog"], dialog[open]')
      )
        return
      e.preventDefault()
      setOpen(true)
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [disabled, open])

  return (
    <>
      <Button
        variant={open ? 'active' : 'outline'}
        className="emote-trigger"
        title={t('Émotes') + ' (E)'}
        aria-label={t('Émotes')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="E"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {active ? (
          <b aria-hidden="true">
            <ReactionIcon kind={active.kind} icon={emotes[active.kind].icon} />
          </b>
        ) : (
          <SmilePlus />
        )}
        <span>{t('Émotes')}</span>
      </Button>
      {open && !disabled && (
        <Wheel
          close={() => setOpen(false)}
          choose={(kind) => {
            if (room.connection.isOpen) room.send('emote', kind)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

// The close-up board camera does not render the seats.
export function ReactionFeed({
  view,
  reactions,
}: {
  view: RoomView
  reactions: ReturnType<typeof useRoom.getState>['reactions']
}) {
  return (
    <div className="reaction-feed" role="status" aria-live="polite">
      {Object.entries(reactions ?? {}).map(([seat, reaction]) => {
        const player = view.game.players[Number(seat)]
        const person = view.presence[Number(seat)]
        if (!person) return null
        const { icon, label } = emotes[reaction.kind]
        return (
          <div key={seat} className="name-tag" data-spectator={!player}>
            {player ? (
              <i style={{ background: player.color }} />
            ) : (
              <Eye aria-label={t('Spectateur')} />
            )}
            <span>{person.name || player?.name || spectatorName(Number(seat))}</span>
            <b role="img" aria-label={t(label)}>
              <ReactionIcon kind={reaction.kind} icon={icon} />
              <small>{t(label)}</small>
            </b>
          </div>
        )
      })}
    </div>
  )
}
