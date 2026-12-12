import { translate } from './i18n'
import { useEffect, useRef, useState } from 'react'
import { useEditor } from '@tableverse/editor'
import type { Entity, GameState } from '@tableverse/game-schema'
import { project } from '@tableverse/engine'
import { sandbox } from '@tableverse/physics'
import { Button, Section, Toggle, NumberBox } from './controls'

export function Body({ e, change }: { e: Entity; change: (f: (x: Entity) => void) => void }) {
  const p = e.components.PhysicsBody
  return (
    <Section name={translate('Physique locale')} closed>
      <label>
        {translate('Corps physique')}
        <Toggle
          value={!!p}
          label={translate('Corps physique')}
          onChange={(on) =>
            change((x) => {
              if (on)
                x.components.PhysicsBody = {
                  fixed: false,
                  shape: x.components.Mesh.kind === 'sphere' ? 'ball' : 'box',
                  bounce: 0.4,
                  friction: 0.5,
                  vx: 0,
                  vz: 0,
                }
              else delete x.components.PhysicsBody
            })
          }
        />
      </label>
      {p && (
        <>
          <p>
            {translate(
              'Pour tester les collisions, choisissez Tester puis Simuler la physique. Les pièces restent verticales.',
            )}
          </p>
          <label>
            {translate('Immobile')}
            <Toggle
              value={p.fixed}
              label={translate('Immobile')}
              onChange={(v) => change((x) => (x.components.PhysicsBody!.fixed = v))}
            />
          </label>
          <label>
            Collision
            <select
              value={p.shape}
              onChange={(ev) =>
                change(
                  (x) =>
                    (x.components.PhysicsBody!.shape = ev.target.value === 'ball' ? 'ball' : 'box'),
                )
              }
            >
              <option value="box">{translate('Boîte')}</option>
              <option value="ball">{translate('Sphère')}</option>
            </select>
          </label>
          {(
            [
              ['bounce', translate('Rebond'), 0, 1],
              ['friction', translate('Frottement'), 0, 2],
              ['vx', translate('Vitesse X'), -10, 10],
              ['vz', translate('Vitesse Z'), -10, 10],
            ] as const
          ).map(([key, label, min, max]) => (
            <label key={key}>
              {label}
              <NumberBox
                label={label}
                min={min}
                max={max}
                value={p[key]}
                onChange={(v) => change((x) => (x.components.PhysicsBody![key] = v))}
              />
            </label>
          ))}
        </>
      )}
    </Section>
  )
}

type Sequence = { start: GameState; last: GameState; frames: Awaited<ReturnType<typeof sandbox>> }
export function Lab({ game }: { game: GameState }) {
  const [track, setTrack] = useState<Sequence>()
  const [running, run] = useState(false),
    [busy, wait] = useState(false),
    [frame, setFrame] = useState(0)
  const alive = useRef(true)
  useEffect(
    () => () => {
      alive.current = false
    },
    [],
  )
  const visible = project(game, game.active).entities
  const enabled = visible.some(
    (e) => e.components.PhysicsBody && !e.components.PhysicsBody.fixed && !e.locked,
  )
  async function begin() {
    wait(true)
    try {
      const frames = await sandbox(
        (useEditor.getState().preview ?? useEditor.getState().doc).board,
        visible,
      )
      if (alive.current && useEditor.getState().game === game) {
        setTrack({ start: game, last: game, frames })
        setFrame(0)
        run(true)
      }
    } catch (e) {
      useEditor.getState().notify((e as Error).message)
    } finally {
      if (alive.current) wait(false)
    }
  }
  function seek(s: Sequence, index: number) {
    if (useEditor.getState().game !== s.last) {
      run(false)
      setTrack(undefined)
      return
    }
    const positions = s.frames[index - 1]
    const next = index
      ? {
          ...s.start,
          entities: s.start.entities.map((e) => {
            const position = positions.get(e.id)
            if (!position) return e
            return {
              ...e,
              components: { ...e.components, Transform: { ...e.components.Transform, position } },
            }
          }),
        }
      : s.start
    s.last = next
    setFrame(index)
    useEditor.setState({ game: next, timeline: undefined })
  }
  useEffect(() => {
    if (!track || !running) return
    const time = performance.now(),
      first = frame
    let handle = 0
    function advance(now: number) {
      const i = Math.min(track!.frames.length, first + Math.max(0, Math.floor((now - time) * 0.06)))
      seek(track!, i)
      if (i === track!.frames.length) run(false)
      else handle = requestAnimationFrame(advance)
    }
    handle = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(handle)
  }, [track, running])
  if (!enabled) return null
  return (
    <Section name={translate('Laboratoire local')}>
      {track && track.last === game ? (
        <>
          <label>
            {translate('Image')} {frame} / {track.frames.length}
            <input
              aria-label={translate('Image simulée')}
              type="range"
              min={0}
              max={track.frames.length}
              value={frame}
              onChange={(e) => {
                run(false)
                seek(track, +e.target.value)
              }}
            />
          </label>
          <Button
            variant="outline"
            onClick={() => {
              if (frame === track.frames.length) seek(track, 0)
              run(!running)
            }}
          >
            {running
              ? 'Pause'
              : frame === track.frames.length
                ? translate('Rejouer')
                : translate('Reprendre')}
          </Button>
          <Button
            disabled={running || frame === track.frames.length}
            onClick={() => seek(track, frame + 1)}
          >
            {translate('Avancer d’une image')}
          </Button>
          <Button
            onClick={() => {
              run(false)
              seek(track, 0)
              setTrack(undefined)
            }}
          >
            {translate('Annuler la simulation')}
          </Button>
        </>
      ) : (
        <Button variant="outline" disabled={busy} onClick={begin}>
          {busy ? translate('Calcul en cours…') : translate('Simuler la physique')}
        </Button>
      )}
    </Section>
  )
}

export function Timeline() {
  const { timeline, seek, doc: original, preview } = useEditor()
  const doc = preview ?? original
  if (!timeline)
    return (
      <p className="hint">{translate('Relancez le test pour enregistrer un nouveau scénario.')}</p>
    )
  const { actions, cursor } = timeline
  const save = () => {
    const commands = [
      { op: 'simulateGame', seed: doc.settings.seed, actions: actions.slice(0, cursor) },
    ]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(commands, null, 2)], { type: 'application/json' }),
    )
    a.download = doc.metadata.name + '-scenario.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  return (
    <Section name={translate('Scénario de test')} closed>
      <p>
        {translate('Graine')} {doc.settings.seed} · action {cursor} / {actions.length}
      </p>
      <Button variant="outline" disabled={!cursor} onClick={() => seek(cursor - 1)}>
        {translate('Action précédente')}
      </Button>
      <Button
        variant="outline"
        disabled={cursor >= actions.length}
        onClick={() => seek(cursor + 1)}
      >
        {translate('Action suivante')}
      </Button>
      <Button disabled={!cursor} onClick={save}>
        {translate('Exporter le scénario')}
      </Button>
      <p>
        {translate(
          'Collez le JSON dans « Commandes du projet » sur le même plateau pour le rejouer.',
        )}
      </p>
    </Section>
  )
}
