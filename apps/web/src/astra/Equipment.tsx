import { useEffect, useState } from 'react'
import { draftOwner } from '@tableverse/editor'
import { miniature } from '@tableverse/asset-library'
import { AstraEquipment, type AstraGear } from '@tableverse/game-schema'
import { Text, Num } from './Fields'
import { WordSlots } from './Keywords'
import { localized as l } from '../i18n'

export function useEquipment() {
  const key = 'astra.equipment.' + (draftOwner() ?? 'local')
  const [message, report] = useState('')
  function read() {
    try {
      return AstraEquipment.array().parse(JSON.parse(localStorage.getItem(key) ?? '[]'))
    } catch {
      return []
    }
  }
  const [items, set] = useState<AstraGear[]>(read)
  useEffect(() => {
    const refresh = () => set(read())
    window.addEventListener('boardforge-equipment', refresh)
    return () => window.removeEventListener('boardforge-equipment', refresh)
  }, [key])
  function store(next: AstraGear[]) {
    try {
      localStorage.setItem(key, JSON.stringify(AstraEquipment.array().parse(next)))
      window.dispatchEvent(new Event('boardforge-equipment'))
      report(l('Catalogue enregistré', 'Catalog saved'))
      return true
    } catch {
      report(
        l('Vérifiez les valeurs et l’espace disponible.', 'Check values and available storage.'),
      )
    }
  }
  function saveGear(v: AstraGear, index = -1) {
    const item = { ...v, keyword: v.keyword || v.name.slice(0, 32).trim() }
    return store([item, ...items.filter((_, i) => i !== index)])
  }
  return { items, saveGear, store, message }
}
export function EquipmentFields({
  v,
  gear,
  combat = true,
}: {
  v: AstraGear
  gear: (q: Partial<AstraGear>) => void
  combat?: boolean
}) {
  return (
    <>
      <Text
        name={l('Mot-clé équipement', 'Equipment keyword')}
        max={32}
        value={v.keyword ?? ''}
        empty
        on={(keyword) => gear({ keyword: keyword || undefined })}
      />
      <Text name={l('Nom', 'Name')} value={v.name} on={(name) => gear({ name })} />
      {combat && (
        <Num
          name={l('Exemplaires', 'Copies')}
          min={1}
          max={6}
          value={v.copies ?? 1}
          on={(copies) => gear({ copies })}
        />
      )}
      <WordSlots kind="item" values={v.traits} set={(traits) => gear({ traits })} />
      <div className="as-grid">
        {(['dice', 'sides', 'threshold', 'bonus', 'range', 'damage'] as const).map((k, j) => (
          <Num
            key={k}
            name={l(['Dés', 'Faces', 'Seuil', 'Bonus', 'Portée', 'Dégâts'][j], k)}
            min={[1, 2, 1, -12, 1, 1][j]}
            max={[12, 100, 100, 12, 1000, 12][j]}
            value={v[k]}
            on={(n) => gear({ [k]: n })}
          />
        ))}
      </div>
      <input
        aria-label={l('Couleur', 'Color')}
        type="color"
        value={v.color}
        onChange={(e) => gear({ color: e.target.value })}
      />
    </>
  )
}
const fresh = () => ({
  ...miniature('new', 'new', 'wizard').gear[0],
  name: l('Nouvel équipement', 'New equipment'),
})
export function EquipmentPage() {
  const { items, saveGear, store, message } = useEquipment()
  const [index, select] = useState(-1)
  const [item, set] = useState<AstraGear>(fresh)
  function open(i: number) {
    select(i)
    set(items[i] ?? fresh())
  }
  return (
    <>
      <h3>{l('Équipement', 'Equipment')}</h3>
      <p>
        {l(
          'Le mot-clé identifie les porteurs dans les règles. Par défaut, le nom sert de mot-clé. Les fiches équipées gardent leur copie.',
          'Rules identify bearers by keyword. The name is the default keyword. Equipped profiles keep their copy.',
        )}
      </p>
      <div className="as-row">
        <button onClick={() => open(-1)}>+ {l('Créer', 'Create')}</button>
        {items.map((v, i) => (
          <button key={i} aria-pressed={i === index} onClick={() => open(i)}>
            {v.name}
          </button>
        ))}
      </div>
      <section key={index}>
        <EquipmentFields v={item} gear={(q) => set({ ...item, ...q })} />
      </section>
      <div className="as-row">
        <button
          className="as-go"
          onClick={() => {
            if (saveGear(item, index)) open(-1)
          }}
        >
          {l('Enregistrer dans le catalogue', 'Save to catalog')}
        </button>
        {index >= 0 && (
          <button
            onClick={() => {
              if (store(items.filter((_, i) => i !== index))) open(-1)
            }}
          >
            {l('Retirer', 'Remove')}
          </button>
        )}
        <small role="status">{message}</small>
      </div>
    </>
  )
}
