import { ExportMiniature, Quick, TacticalFields } from './Quick'
import { translate } from './i18n'
import { Body } from './Lab'
import { configureCourse } from './course'
import { useState, useRef } from 'react'
import {
  SlidersHorizontal,
  Lock,
  LockOpen,
  Copy,
  Trash2,
  Link2,
  Unlink,
  Plus,
  Eye,
  EyeOff,
} from 'lucide-react'
import { useEditor } from '@tableverse/editor'
import { palette, assets, cards, deckFile, readTexture } from '@tableverse/asset-library'
import type { Entity, Board, Card } from '@tableverse/game-schema'
import { place } from '@tableverse/shared'
import { Icon, Section, Button, NumberBox, Name, Toggle } from './controls'
type Change = (f: (e: Entity) => void) => void
export function Tint({ color, set }: { color: string; set: (c: string) => void }) {
  return (
    <>
      <div className="color-input">
        <input
          type="color"
          aria-label={translate('Couleur')}
          value={color}
          onChange={(e) => set(e.target.value)}
        />
        <span>{color.toUpperCase()}</span>
      </div>
      <div className="swatches">
        {palette.map((c) => (
          <button
            key={c}
            title={c}
            aria-label={c}
            className={color.toLowerCase() === c ? 'chosen' : ''}
            style={{ background: c }}
            onClick={() => set(c)}
          />
        ))}
      </div>
    </>
  )
}
export function BoardFields({ board: b, set }: { board: Board; set: (b: Board) => void }) {
  return (
    <>
      <label>
        {translate('Grille')}
        <select
          aria-label={translate('Type de grille')}
          value={b.grid}
          onChange={(e) => set({ ...b, grid: e.target.value as Board['grid'] })}
        >
          <option value="hex">{translate('Hexagonale')}</option>
          <option value="square">{translate('Carrée')}</option>
          <option value="none">{translate('Aucune')}</option>
        </select>
      </label>
      {(['cols', 'rows', 'cellSize', 'thickness'] as const).map((k, i) => {
        const label = [
          translate('Colonnes'),
          translate('Rangées'),
          translate('Taille des cases'),
          translate('Épaisseur'),
        ][i]
        return (
          <label key={k}>
            {label}
            <NumberBox
              label={label}
              min={[2, 2, 0.5, 0.1][i]}
              max={[24, 24, 3, 2][i]}
              step={i < 2 ? 1 : 0.1}
              value={b[k]}
              onChange={(v) => set({ ...b, [k]: i < 2 ? Math.round(v) : v })}
            />
          </label>
        )
      })}
      <label>
        {translate('Couleur de base')}
        <input
          type="color"
          aria-label={translate('Couleur de base')}
          value={b.color}
          onChange={(e) => set({ ...b, color: e.target.value })}
        />
      </label>
      {Object.keys(b.terrain).length > 0 && (
        <Button variant="outline" onClick={() => set({ ...b, terrain: {} })}>
          {translate('Uniformiser le terrain')}
        </Button>
      )}
    </>
  )
}
function CardFields({ card, set }: { card: Card; set: (v: Card) => void }) {
  return (
    <div className="stack">
      <Name label={translate('Titre')} value={card.name} save={(name) => set({ ...card, name })} />
      <select
        value={card.effect}
        onChange={(e) => set({ ...card, effect: e.target.value as Card['effect'] })}
      >
        <option value="damage">{translate('Dégâts')}</option>
        <option value="heal">{translate('Soins')}</option>
        <option value="gain">{translate('Gain de ressources')}</option>
      </select>
      <div className="row">
        {(['power', 'cost'] as const).map((k) => (
          <label key={k}>
            {k === 'power' ? translate('Valeur') : translate('Coût')}
            <NumberBox
              label={k}
              min={0}
              max={100}
              step={1}
              value={card[k]}
              onChange={(v) => set({ ...card, [k]: Math.round(v) })}
            />
          </label>
        ))}
      </div>
    </div>
  )
}
function ObjectFields({ e, change }: { e: Entity; change: Change }) {
  const deckInput = useRef<HTMLInputElement>(null)
  const textureFile = useRef<HTMLInputElement>(null)
  const [linked, setLinked] = useState(true)
  const { Transform: t, Mesh: m, Dice: d, Card: c, Deck: deck } = e.components
  const { doc, paste, remove } = useEditor()
  return (
    <>
      <div className="identity">
        <div className="identity-icon" style={{ color: m.color }}>
          <span style={{ background: m.color }} />
        </div>
        <div>
          <Name
            label={translate('Nom de l’objet')}
            value={e.name}
            save={(n) => change((x) => (x.name = n))}
          />
          <small>
            {e.group} ·{' '}
            {m.triangles ? m.triangles.length / 9 + ' triangles' : translate(assets[m.kind][0])}
          </small>
        </div>
        <Icon
          title={e.locked ? translate('Déverrouiller') : translate('Verrouiller')}
          onClick={() => change((x) => (x.locked = !x.locked))}
        >
          {e.locked ? <Lock /> : <LockOpen />}
        </Icon>
      </div>
      <fieldset disabled={e.locked}>
        <Section name={translate('Transformation')}>
          {(['position', 'rotation', 'scale'] as const).map((k, i) => {
            const label = ['Position', 'Rotation', translate('Échelle')][i]
            return (
              <div key={k} className="vector">
                <div>
                  {label}
                  {i === 2 && (
                    <Icon
                      title={translate('Lier les axes')}
                      active={linked}
                      onClick={() => setLinked(!linked)}
                    >
                      {linked ? <Link2 /> : <Unlink />}
                    </Icon>
                  )}
                </div>
                <div className="triple">
                  {t[k].map((v, j) => (
                    <label key={j}>
                      <b>{'XYZ'[j]}</b>
                      <NumberBox
                        label={label + ' ' + 'XYZ'[j]}
                        value={v}
                        min={i === 2 ? 0.1 : -10000}
                        max={i === 2 ? 8 : 10000}
                        step={i === 1 ? 15 : 0.1}
                        onChange={(n) =>
                          change((x) => {
                            if (k === 'scale' && linked) x.components.Transform.scale = [n, n, n]
                            else x.components.Transform[k][j] = n
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            )
          })}
        </Section>
        <Section name={translate('Apparence')}>
          <div className="label">{translate('Couleur')}</div>
          <Tint color={m.color} set={(v) => change((x) => (x.components.Mesh.color = v))} />
          <label>
            {translate('Matériau')}
            <select
              value={m.material}
              onChange={(ev) =>
                change((x) => (x.components.Mesh.material = ev.target.value as typeof m.material))
              }
            >
              <option value="satin">{translate('Satiné')}</option>
              <option value="matte">{translate('Mat')}</option>
              <option value="metal">{translate('Métal')}</option>
            </select>
          </label>
          <label>
            {translate('Opacité')}
            <input
              type="range"
              min="10"
              max="100"
              value={m.opacity * 100}
              onChange={(ev) => change((x) => (x.components.Mesh.opacity = +ev.target.value / 100))}
            />
            <small>{Math.round(m.opacity * 100)} %</small>
          </label>
          {!d && !deck && !c && (
            <>
              <input
                hidden
                aria-label={translate('Fichier de texture')}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                ref={textureFile}
                onChange={async (ev) => {
                  const file = ev.target.files?.[0]
                  ev.target.value = ''
                  if (!file) return
                  try {
                    const texture = await readTexture(file)
                    change((x) => {
                      x.components.Mesh.texture = texture
                      x.components.Mesh.color = '#ffffff'
                    })
                  } catch (err) {
                    useEditor.getState().notify((err as Error).message)
                  }
                }}
              />
              <Button variant="outline" onClick={() => textureFile.current?.click()}>
                {m.texture ? translate('Changer la texture') : translate('Ajouter une texture')}
              </Button>
              {m.texture && (
                <Button
                  onClick={() =>
                    change((x) => {
                      delete x.components.Mesh.texture
                    })
                  }
                >
                  {translate('Retirer la texture')}
                </Button>
              )}
            </>
          )}
        </Section>
        {d && (
          <Section name={translate('Dé')}>
            <label>
              {translate('Faces')}
              <NumberBox
                label={translate('Faces')}
                min={2}
                max={100}
                step={1}
                value={d.sides}
                onChange={(v) =>
                  change((x) => (x.components.Dice = { sides: Math.round(v), value: 1 }))
                }
              />
            </label>
          </Section>
        )}
        {c && (
          <Section name={translate('Carte')}>
            <CardFields
              card={c.data}
              set={(data) => change((x) => (x.components.Card!.data = data))}
            />
            <label>
              {translate('Recto visible')}
              <Toggle
                label={translate('Recto visible')}
                value={c.faceUp}
                onChange={(v) => change((x) => (x.components.Card!.faceUp = v))}
              />
            </label>
          </Section>
        )}
        {deck && (
          <Section name={translate('Paquet ·') + ' ' + deck.cards.length}>
            {deck.cards.map((card, i) => (
              <details key={i}>
                <summary>{card.name}</summary>
                <CardFields
                  card={card}
                  set={(v) => change((x) => (x.components.Deck!.cards[i] = v))}
                />
                <Button onClick={() => change((x) => x.components.Deck!.cards.splice(i, 1))}>
                  {translate('Retirer')}
                </Button>
              </details>
            ))}
            <Button
              variant="outline"
              onClick={() => change((x) => x.components.Deck!.cards.push(cards[0]))}
            >
              <Plus /> {translate('Ajouter une carte')}
            </Button>
            <input
              ref={deckInput}
              type="file"
              aria-label={translate('Importer des cartes')}
              hidden
              accept=".csv,.json"
              onChange={async (ev) => {
                const f = ev.target.files?.[0]
                ev.target.value = ''
                if (!f) return
                try {
                  if (f.size > 100000) throw Error(translate('Paquet supérieur à 100 ko'))
                  const list = deckFile(await f.text())
                  if (deck.cards.length + list.length > 100)
                    throw Error(translate('Maximum 100 cartes par paquet'))
                  change((item) => item.components.Deck!.cards.push(...list))
                } catch (e) {
                  useEditor.getState().notify((e as Error).message.slice(0, 160))
                }
              }}
            />
            <Button variant="outline" onClick={() => deckInput.current?.click()}>
              {translate('Ajouter depuis CSV ou JSON')}
            </Button>
            <small>
              CSV · name,cost,power,effect
              <br />
              {translate('Effets · damage, heal, gain')}
            </small>
          </Section>
        )}
        <TacticalFields e={e} change={change} />
        <Body e={e} change={change} />
        <Section name={translate('Accès et zones')} closed>
          <label>
            {translate('Visible par')}
            <select
              value={e.components.Visibility ?? 'public'}
              onChange={(ev) =>
                change(
                  (x) =>
                    (x.components.Visibility = ev.target
                      .value as Entity['components']['Visibility']),
                )
              }
            >
              <option value="public">{translate('Tout le monde')}</option>
              <option value="owner">{translate('Propriétaire')}</option>
              <option value="team">{translate('Équipe')}</option>
              <option value="gm">{translate('Maître du jeu')}</option>
            </select>
          </label>
          {['team', 'owner'].includes(e.components.Visibility ?? '') &&
            e.components.Ownership === undefined && (
              <p>
                {translate(
                  'Choisissez un propriétaire dans Interactions. Sans propriétaire, seul le maître du jeu voit cet objet.',
                )}
              </p>
            )}
          <label>
            {translate('Étendre à une zone')}
            <Toggle
              label={translate('Étendre à une zone')}
              value={!!e.components.Zone}
              onChange={(v) =>
                change((x) => {
                  if (v) x.components.Zone = { width: 2, depth: 2 }
                  else delete x.components.Zone
                })
              }
            />
          </label>
          {e.components.Zone &&
            (['width', 'depth'] as const).map((k, i) => (
              <label key={k}>
                {i ? translate('Profondeur') : translate('Largeur')}
                <NumberBox
                  label={k}
                  value={e.components.Zone![k]}
                  min={0.1}
                  max={100}
                  onChange={(v) => change((x) => (x.components.Zone![k] = v))}
                />
              </label>
            ))}
        </Section>
        <Section name="Interactions">
          <label>
            {translate('Déplaçable en jeu')}
            <Toggle
              label={translate('Déplaçable en jeu')}
              value={e.components.Draggable}
              onChange={(v) => change((x) => (x.components.Draggable = v))}
            />
          </label>
          <label>
            {translate('Propriétaire')}
            <select
              value={e.components.Ownership ?? ''}
              onChange={(ev) =>
                change((x) => {
                  if (ev.target.value === '') delete x.components.Ownership
                  else x.components.Ownership = +ev.target.value
                })
              }
            >
              <option value="">{translate('Tous')}</option>
              {doc.players.map((p, i) => (
                <option key={i} value={i}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Collection
            <Name label="Collection" value={e.group} save={(v) => change((x) => (x.group = v))} />
          </label>
        </Section>
      </fieldset>
      <ExportMiniature e={e} />
      <div className="row actions">
        <Button variant="outline" onClick={() => paste(true)}>
          <Copy /> {translate('Dupliquer')}
        </Button>
        <Icon
          title={e.hidden ? translate('Afficher') : translate('Masquer')}
          onClick={() => change((x) => (x.hidden = !x.hidden))}
        >
          {e.hidden ? <EyeOff /> : <Eye />}
        </Icon>
        <Icon title={translate('Supprimer')} variant="danger" disabled={e.locked} onClick={remove}>
          <Trash2 />
        </Icon>
      </div>
    </>
  )
}
export function Inspector({
  simple,
  expert,
  boardOnly,
  path,
  brush,
  setBrush,
}: {
  simple: boolean
  expert: () => void
  boardOnly: () => void
  path: boolean
  brush?: { color: string; height: number }
  setBrush: (b: { color: string; height: number }) => void
}) {
  const { doc, selected, edit, paste, remove } = useEditor()
  const e = doc.entities.find((e) => selected.includes(e.id))
  function change(f: (e: Entity) => void) {
    edit(translate('Propriétés ·') + ' ' + e!.name, (d) =>
      f(d.entities.find((x) => x.id === e!.id)!),
    )
  }
  return (
    <>
      <h2>
        <SlidersHorizontal /> {translate(simple ? 'Personnaliser' : 'Inspecteur')}
        {simple && (
          <Button variant="outline" onClick={boardOnly}>
            {translate('Plateau')}
          </Button>
        )}
      </h2>
      <div className="scroll">
        {path ? (
          <Section name={translate('Parcours')}>
            <p>
              {translate(
                'Cliquez sur le plateau dans l’ordre du trajet. Le départ est vert, l’arrivée rose. Échap pour terminer.',
              )}
            </p>
            <strong>
              {doc.settings.path.length} {translate('étapes')}
            </strong>
            <Button
              variant="outline"
              disabled={
                !doc.settings.path.length ||
                (doc.settings.path.length <= 2 && doc.rules.nodes.some((n) => n.id === 'path_goal'))
              }
              onClick={() =>
                edit(translate('Retirer une étape'), (d) => {
                  d.settings.path.pop()
                  delete d.settings.bonuses[d.settings.path.length]
                  const goal = d.rules.nodes.find((n) => n.id === 'path_goal')
                  if (goal) goal.value = d.settings.path.length - 1
                })
              }
            >
              {translate('Retirer la dernière étape')}
            </Button>
            <p>
              {translate(
                'Ajoutez les pions et le dé manquants. Le lancer fait avancer le joueur actif. Le premier arrivé gagne.',
              )}
            </p>
            <Button
              variant="default"
              disabled={doc.settings.path.length < 2}
              onClick={() => edit(translate('Configurer la course'), configureCourse)}
            >
              {translate('Configurer la course')}
            </Button>
            {!!doc.settings.path.length && (
              <p>{translate('Points gagnés ou perdus à chaque étape')}</p>
            )}
            {doc.settings.path.map((pt, i) => (
              <label key={i}>
                {translate('Étape')} {i + 1}
                <NumberBox
                  value={doc.settings.bonuses[i] ?? 0}
                  step={1}
                  label={'Bonus ' + (i + 1)}
                  onChange={(v) =>
                    edit(translate('Bonus du parcours'), (d) => {
                      d.settings.bonuses[i] = v
                    })
                  }
                />
              </label>
            ))}
          </Section>
        ) : brush ? (
          <Section name={translate('Peindre le terrain')}>
            <p>{translate('Cliquez sur les cases à modifier. Échap pour quitter.')}</p>
            <Tint color={brush.color} set={(color) => setBrush({ ...brush, color })} />
            <label>
              {translate('Hauteur')}
              <NumberBox
                min={0}
                max={3}
                value={brush.height}
                label={translate('Hauteur')}
                onChange={(height) => setBrush({ ...brush, height })}
              />
            </label>
          </Section>
        ) : selected.length > 1 ? (
          <Section name={selected.length + ' ' + translate('objets sélectionnés')}>
            <Button variant="outline" onClick={() => paste(true)}>
              <Copy /> {translate('Dupliquer')}
            </Button>
            <Button variant="danger" onClick={remove}>
              <Trash2 />
              {translate('Supprimer')}
            </Button>
          </Section>
        ) : e ? (
          simple && !e.components.Deck && !e.components.Card && !e.components.Mesh.triangles ? (
            <Quick key={e.id} e={e} change={change} expert={expert} />
          ) : (
            <ObjectFields key={e.id} e={e} change={change} />
          )
        ) : (
          <>
            <Section name={translate('Plateau')}>
              <BoardFields
                board={doc.board}
                set={(b) =>
                  edit(translate('Configuration du plateau'), (d) => {
                    d.board = b
                    for (const {
                      components: { Transform: t },
                    } of d.entities)
                      t.position = place(b, t.position[0], t.position[2], false)
                  })
                }
              />
            </Section>
            <Section name={translate('Tours et équipes')} closed>
              <label>
                {translate('Joueur 1 maître du jeu')}
                <Toggle
                  label={translate('Maître du jeu')}
                  value={!!doc.settings.gameMaster}
                  onChange={(v) =>
                    edit(translate('Maître du jeu'), (d) => (d.settings.gameMaster = v))
                  }
                />
              </label>
              <p>
                {translate(
                  'Le maître peut déplacer et révéler les objets privés. Les mains de cartes restent personnelles.',
                )}
              </p>
              <label>
                Phases
                <input
                  key={doc.settings.phases?.join(',')}
                  placeholder={translate('Pioche, Action')}
                  defaultValue={doc.settings.phases?.join(', ')}
                  onBlur={(ev) =>
                    edit('Phases', (d) => {
                      const list = ev.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                      if (list.length) d.settings.phases = list
                      else delete d.settings.phases
                    })
                  }
                />
              </label>
              {doc.players.map((p, i) => (
                <label key={i}>
                  {p.name}
                  <input
                    key={p.team}
                    maxLength={70}
                    placeholder={translate('Équipe')}
                    defaultValue={p.team}
                    onBlur={(ev) =>
                      edit(translate('Équipe'), (d) => {
                        const value = ev.target.value.trim()
                        if (value) d.players[i].team = value
                        else delete d.players[i].team
                      })
                    }
                  />
                </label>
              ))}
            </Section>
            <Section name={translate('Partie')}>
              {doc.settings.actions && (
                <label>
                  {translate('Actions par tour')}
                  <NumberBox
                    label={translate('Actions par tour')}
                    min={1}
                    max={10}
                    step={1}
                    value={doc.settings.actions}
                    onChange={(n) =>
                      edit(
                        translate('Actions par tour'),
                        (d) => (d.settings.actions = Math.round(n)),
                      )
                    }
                  />
                </label>
              )}
              <label>
                {translate('Tour par tour')}
                <Toggle
                  label={translate('Tour par tour')}
                  value={doc.settings.turns}
                  onChange={(v) => edit(translate('Tours'), (d) => (d.settings.turns = v))}
                />
              </label>
              <label>
                {translate('Graine')}
                <NumberBox
                  label={translate('Graine')}
                  min={1}
                  max={2147483647}
                  step={1}
                  value={doc.settings.seed}
                  onChange={(v) =>
                    edit(translate('Graine'), (d) => (d.settings.seed = Math.round(v)))
                  }
                />
              </label>
              {doc.players.map((p, i) => (
                <label key={i}>
                  <input
                    type="color"
                    value={p.color}
                    onChange={(e) =>
                      edit(translate('Joueur'), (d) => (d.players[i].color = e.target.value))
                    }
                  />
                  <Name
                    label={translate('Joueur') + ' ' + (i + 1)}
                    value={p.name}
                    save={(v) => edit(translate('Joueur'), (d) => (d.players[i].name = v))}
                  />
                </label>
              ))}
              <Button
                variant="outline"
                disabled={doc.players.length === 16}
                onClick={() =>
                  edit(translate('Joueur'), (d) =>
                    d.players.push({
                      name: translate('Joueur') + ' ' + (d.players.length + 1),
                      color: palette[d.players.length % 8],
                      gold: 3,
                      health: 20,
                    }),
                  )
                }
              >
                {translate('Ajouter un joueur')}
              </Button>
              <Button
                disabled={doc.players.length <= 2}
                onClick={() => edit(translate('Joueur'), (d) => d.players.pop())}
              >
                {translate('Retirer le dernier')}
              </Button>
            </Section>
          </>
        )}
      </div>
    </>
  )
}
