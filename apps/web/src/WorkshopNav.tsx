import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Boxes,
  Box,
  Map,
  Mountain,
  Tags,
  Library,
  Check,
  ArrowRight,
  Hexagon,
  Users,
  AlertCircle,
} from 'lucide-react'
import {
  attachBooks,
  bookConflicts,
  useEditor,
  type Workspace,
  type BookMode,
} from '@tableverse/editor'
import { LanguagePicker } from './LanguagePicker'
import { locale, translate, templateLabel, sideLabel } from './i18n'
import { Modal, Button } from './controls'
import './workshopNav.css'

const l = (fr: string, en: string) => (locale === 'fr' ? fr : en)
function sections() {
  return [
    [
      'layout',
      l('Plateau 3D', '3D board'),
      Box,
      l('Objets, peinture et dimensions', 'Objects, painting and dimensions'),
    ],
    [
      'map',
      l('Carte', 'Map'),
      Map,
      l('Déploiement, relief et zones', 'Deployment, terrain and zones'),
    ],
    [
      'rules',
      translate('Rule Book'),
      BookOpen,
      l('Phases, actions et victoire', 'Phases, actions and victory'),
    ],
    [
      'field',
      translate('Board Book'),
      Mountain,
      l('Terrains, décors et objectifs', 'Terrain, scenery and objectives'),
    ],
    [
      'army',
      translate('Army Book'),
      Boxes,
      l('Figurines, profils et équipements', 'Miniatures, profiles and equipment'),
    ],
    [
      'keywords',
      l('Mots-clés', 'Keywords'),
      Tags,
      l('Composer des effets et conditions', 'Build effects and conditions'),
    ],
    [
      'books',
      l('Livres', 'Books'),
      Library,
      l('Réutiliser, importer et exporter', 'Reuse, import and export'),
    ],
  ] as const
}

export function WorkshopNav({ onChange }: { onChange?: (tab: Workspace) => void }) {
  const { doc, workspace, goTo } = useEditor()
  const [target, request] = useState<Workspace>()
  const books = doc.settings.astra
  return (
    <>
      <nav className="workshop-nav" aria-label={l('Outils de création', 'Creation tools')}>
        {sections().map(([key, title, I, hint]) => (
          <button
            key={key}
            type="button"
            title={hint}
            aria-pressed={workspace === key}
            aria-haspopup={key !== 'layout' && !books ? 'dialog' : undefined}
            aria-label={!books && key === 'map' ? l('Carte tactique', 'Tactical map') : undefined}
            onClick={() => {
              if (!books && key !== 'layout') request(key)
              else (onChange ?? goTo)(key)
            }}
          >
            <I size={16} />
            {title}
          </button>
        ))}
        <span className="workshop-mode">
          {books ? (
            <>
              <Check size={14} />
              {books.mode === 'wargame' ? translate('Jeu de guerre') : l('Escarmouche', 'Skirmish')}
            </>
          ) : null}
        </span>
        <LanguagePicker />
      </nav>
      {target && !books && <ActivateBooks target={target} close={() => request(undefined)} />}
    </>
  )
}

function ActivateBooks({ target, close }: { target: Workspace; close: () => void }) {
  const { doc, edit, goTo } = useEditor()
  const [mode, setMode] = useState<BookMode>('skirmish')
  const [grid, setGrid] = useState<'square' | 'hex'>('square')
  const issues = useMemo(() => bookConflicts(doc), [doc])
  const preview = useMemo(() => {
    if (issues.length) return
    try {
      return attachBooks(doc, mode, grid)
    } catch {
      return undefined
    }
  }, [doc, mode, grid, issues])
  const b = doc.board
  const tabs = sections()
  const targetName = tabs.find(([key]) => key === target)![1]
  const conflicts = {
    rules: l(
      'Les règles personnalisées ou le mode de jeu en cours utilisent un autre moteur.',
      'This ruleset or game mode uses a different engine.',
    ),
    private: l(
      'Des objets sont cachés ou privés. Vérifie leur visibilité avant de continuer.',
      'Review hidden or private objects before continuing.',
    ),
    cards: l(
      'Les cartes et paquets ont besoin du mode cartes.',
      'Cards and decks need card game mode.',
    ),
    path: l(
      'Ce plateau utilise un parcours. Les livres ne gèrent pas ses étapes.',
      'This board uses a track. Books cannot run its steps.',
    ),
    zones: l(
      'Des zones ou objectifs utilisent les règles classiques.',
      'Some zones or objectives use classic rules.',
    ),
    units: l(
      'Des unités ont un déplacement personnalisé ou aucun point de vie.',
      'Some units have custom movement or no health.',
    ),
  }
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [close])
  function confirm() {
    if (!preview || useEditor.getState().doc !== doc) return
    edit(l('Activer les livres', 'Enable books'), (d) => Object.assign(d, preview))
    if (useEditor.getState().doc.settings.astra) {
      goTo(target)
      close()
    }
  }
  return (
    <Modal
      title={l('Activer les livres sur ce plateau', 'Enable books on this board')}
      close={close}
    >
      <div className="book-setup">
        <div className="book-board">
          <Hexagon size={19} />
          <strong>{templateLabel(doc.metadata.name)}</strong>
          <span>
            {b.cols} × {b.rows} · {doc.entities.length}{' '}
            {doc.entities.length === 1 ? l('objet', 'object') : l('objets', 'objects')}
          </span>
        </div>
        {preview ? (
          <>
            <p>
              {l(
                'Ta carte, tes pièces et tes joueurs sont conservés. Tu peux annuler cette étape.',
                'Keep your map, pieces and players. You can undo this step.',
              )}
            </p>
            <div className="book-options">
              {(['skirmish', 'wargame'] as const).map((key, i) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={mode === key}
                  onClick={() => setMode(key)}
                >
                  {i ? <Users /> : <Box />}
                  <b>{i ? translate('Jeu de guerre') : l('Escarmouche', 'Skirmish')}</b>
                  <small>
                    {i
                      ? l('Unités et escadrons', 'Units and squads')
                      : l('Figurines individuelles', 'Individual miniatures')}
                  </small>
                  {mode === key && <Check size={16} />}
                </button>
              ))}
            </div>
            {b.grid === 'none' && (
              <label>
                {l('Grille pour le déplacement', 'Movement grid')}
                <select value={grid} onChange={(ev) => setGrid(ev.target.value as typeof grid)}>
                  <option value="square">{l('Carrée', 'Square')}</option>
                  <option value="hex">{l('Hexagonale', 'Hex')}</option>
                </select>
              </label>
            )}
            <div className="book-contents">
              {tabs.slice(2, 5).map(([key, title, I, desc]) => (
                <div key={key}>
                  <I size={17} />
                  <b>{title}</b>
                  <span>{desc}</span>
                </div>
              ))}
            </div>
            {!doc.settings.turns && (
              <p>{l('Le tour par tour sera activé.', 'Turn-based play will be enabled.')}</p>
            )}
            {doc.entities.some((e) => e.components.Dice) && (
              <p>
                {l(
                  'Les dés posés restent décoratifs. Les jets se règlent dans les livres.',
                  'Placed dice stay decorative. Configure rolls in the books.',
                )}
              </p>
            )}
            {preview.entities.some((e) => e.components.Unit) && (
              <div className="book-sides">
                <p>
                  {l(
                    'Figurines par camp · modifiable dans Plateau 3D',
                    'Miniatures by side · editable in 3D board',
                  )}
                </p>
                {preview.players.map((p, i) => (
                  <span key={i}>
                    <i style={{ background: p.color }} />
                    {sideLabel(p.name)} ·{' '}
                    {preview.entities.filter((e) => e.components.Ownership === i).length}
                  </span>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="book-warning" role="alert">
            <strong>
              <AlertCircle size={17} />
              {l('Ton projet reste intact', 'Your project is unchanged')}
            </strong>
            {issues.map(({ kind, names }) => (
              <p key={kind}>
                {conflicts[kind]} {names.slice(0, 4).join(', ')}
                {names.length > 4 ? '…' : ''}
              </p>
            ))}
            {!issues.length && (
              <p>
                {l(
                  'Vérifie la taille du projet et la limite de 100 profils différents.',
                  'Check the project size and the limit of 100 distinct profiles.',
                )}
              </p>
            )}
          </div>
        )}
        <div className="return-actions">
          <Button variant="outline" onClick={close}>
            {preview ? l('Annuler', 'Cancel') : l('Retour au plateau', 'Back to board')}
          </Button>
          {preview && (
            <Button variant="default" onClick={confirm}>
              {l('Activer et ouvrir', 'Enable and open')} {targetName} <ArrowRight size={16} />
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
