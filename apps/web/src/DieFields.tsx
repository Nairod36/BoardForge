import type { Entity } from '@tableverse/game-schema'
import { thumbnail } from '@tableverse/renderer'
import { NumberBox } from './controls'
import { translate as t } from './i18n'

const presets = [2, 4, 6, 8, 10, 12, 20, 100]
export function DieFields({
  e,
  change,
  label,
}: {
  e: Entity
  change: (f: (entity: Entity) => void) => void
  label: string
}) {
  const { Dice, Mesh } = e.components
  if (!Dice) return null
  function choose(n: number) {
    const sides = Math.round(n)
    if (sides === Dice?.sides) return
    change((x) => {
      x.components.Dice = { sides, value: 1 }
      if (/^Dé à \d+ faces$/.test(x.name)) x.name = 'Dé à ' + sides + ' faces'
    })
  }
  return (
    <div className="die-fields">
      <label>
        {label}
        <NumberBox label={label} min={2} max={100} step={1} value={Dice.sides} onChange={choose} />
      </label>
      <div className="die-presets" role="group" aria-label={t('Dés classiques')}>
        {presets.map((n) => (
          <button key={n} type="button" aria-pressed={Dice.sides === n} onClick={() => choose(n)}>
            <img alt="" src={thumbnail('die', Mesh.color, undefined, n)} />D{n}
          </button>
        ))}
      </div>
      <small>{t('Saisissez un nombre de 2 à 100 ou choisissez un dé.')}</small>
    </div>
  )
}
