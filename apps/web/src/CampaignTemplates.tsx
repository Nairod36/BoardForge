import { locale, translate } from './i18n'
import { useState } from 'react'
import {
  isCommunityEdition,
  titles,
  campaignIds,
  collection,
  isCampaign,
} from '@tableverse/game-schema'
import { astraKit, beaconRun, firstLight, duel, edition } from '@tableverse/asset-library'
import { useEditor } from '@tableverse/editor'
import { CoverArt } from './CoverArt'
import './campaign.css'

export function CampaignTemplates({ close }: { close: () => void }) {
  const [filter, set] = useState('JDR & Wargames')
  const list =
    filter === 'JDR & Wargames'
      ? campaignIds
      : titles.filter(
          (id) => !isCommunityEdition(id) && !isCampaign(id) && collection[id].category === filter,
        )
  return (
    <section className="quest-templates">
      {(filter === 'JDR & Wargames' || filter === 'Wargame') && <AstraTemplates close={close} />}
      <h3>{translate('Créer une variante')}</h3>
      <nav className="model-tabs">
        {['JDR & Wargames', 'Cartes', 'Plateau', 'Wargame'].map((label) => (
          <button key={label} aria-pressed={filter === label} onClick={() => set(label)}>
            {label === 'Wargame' ? translate('Escarmouches') : translate(label)}
          </button>
        ))}
      </nav>
      <p>
        {translate(
          'Ouvrez une copie, réglez les mécaniques puis testez à la table. Le modèle original reste disponible.',
        )}
      </p>
      <div>
        {list.map((id) => (
          <button
            key={id}
            onClick={() => {
              const doc = edition(id, 2)
              if (!isCampaign(id)) doc.settings.variant = { values: {}, rules: [], guide: '' }
              useEditor.getState().load(doc)
              close()
            }}
          >
            <CoverArt bare id={id} />
            <span>
              <small style={{ color: collection[id].accent }}>
                {translate(collection[id].category)} · {collection[id].minutes} min
              </small>
              {translate(collection[id].name)}
            </span>
          </button>
        ))}
        {filter === 'Cartes' && (
          <button
            onClick={() => {
              const doc = duel()
              doc.settings.variant = { values: {}, rules: [], guide: '' }
              useEditor.getState().load(doc)
              close()
            }}
          >
            <span style={{ padding: '12px' }}>
              <small>{translate('Cartes · 2 joueurs')}</small>
              {translate('Duel des remparts')}
            </span>
          </button>
        )}
      </div>
    </section>
  )
}

export function AstraTemplates({ close }: { close: () => void }) {
  return (
    <div className="as-templates">
      {(['skirmish', 'wargame'] as const).map((key, i) => (
        <button
          key={key}
          onClick={() => {
            useEditor.getState().load(astraKit(key))
            close()
          }}
        >
          <b>{i ? translate('Jeu de guerre') : locale === 'fr' ? 'Escarmouche' : 'Skirmish'}</b>
          <small>{translate(i ? 'Twin banners' : 'Mist crossing')}</small>
        </button>
      ))}
      <button
        onClick={() => {
          useEditor.getState().load(beaconRun())
          close()
        }}
      >
        <b>{translate('Beacon run')}</b>
        <small>
          {locale === 'fr' ? 'Scénario de contrôle · 3 balises' : 'Control scenario · 3 beacons'}
        </small>
      </button>
      <button
        onClick={() => {
          useEditor.getState().load(firstLight())
          close()
        }}
      >
        <b>{translate('First light')}</b>
        <small>
          {locale === 'fr' ? 'Mots-clés · éclaireurs et couvert' : 'Keywords · scouts and cover'}
        </small>
      </button>
    </div>
  )
}
