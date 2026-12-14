import { campaignIds, collection } from '@tableverse/game-schema'
import { edition } from '@tableverse/asset-library'
import { useEditor } from '@tableverse/editor'
import { CoverArt } from './CoverArt'
import './campaign.css'

export function CampaignTemplates({ close }: { close: () => void }) {
  return (
    <section className="quest-templates">
      <h3>JDR & Wargames</h3>
      <p>
        Créez une variante à partir d’un scénario jouable pour 2 à 4 joueurs. Vous pouvez annuler
        l’ouverture du modèle.
      </p>
      <div>
        {campaignIds.map((id) => (
          <button
            key={id}
            onClick={() => {
              useEditor.getState().load(edition(id, 2))
              close()
            }}
          >
            <CoverArt bare id={id} />
            <span>
              <small style={{ color: collection[id].accent }}>
                {collection[id].category} · {collection[id].minutes} min
              </small>
              {collection[id].name}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
