import { SaveModel } from './SavedModels'
import { ScaleSlider, scaled } from './ScaleSlider'
import { DieFields } from './DieFields'
import { CardFields, DeckFields } from './Cards'
import { assetTitle } from './Library'
import { ExportMiniature, Quick, TacticalFields } from './Quick'
import { sideLabel, templateLabel, translate, locale } from './i18n'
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
  Eye,
  EyeOff,
} from 'lucide-react'
import { useEditor, assignSide, builder, objectTools as objects } from '@tableverse/editor'
import { palette, readTexture } from '@tableverse/asset-library'
import type { Entity, Board } from '@tableverse/game-schema'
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
export function BoardFields({
  board: b,
  set,
  linked = false,
}: {
  board: Board
  set: (b: Board) => void
  linked?: boolean
}) {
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
          {!linked && <option value="none">{translate('Aucune')}</option>}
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
        {translate('Obstacles opaques')}
        <Toggle
          label={translate('Obstacles opaques')}
          value={b.blockSight ?? false}
          onChange={(blockSight) => set({ ...b, blockSight })}
        />
      </label>
      <label>
        {translate('Centimètres par case')}
        <NumberBox
          label={translate('Centimètres par case')}
          min={0.1}
          max={1000}
          step={0.1}
          value={b.cmPerCell ?? 2.54}
          onChange={(cmPerCell) => set({ ...b, cmPerCell })}
        />
      </label>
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
function ObjectFields({ e, change }: { e: Entity; change: Change }) {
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
            value={templateLabel(e.name)}
            save={(n) => change((x) => (x.name = n))}
          />
          <small>
            {e.group} ·{' '}
            {m.kit
              ? 'KayKit · CC0'
              : m.triangles
                ? m.triangles.length / 9 + ' triangles'
                : assetTitle(m.kind)}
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
        {d && (
          <Section name={translate('Dé') + ' · D' + d.sides}>
            <DieFields e={e} change={change} label={translate('Faces')} />
          </Section>
        )}
        {deck && <DeckFields e={e} change={change} />}
        <Section name={translate('Transformation')} closed={!!deck}>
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
                        min={i === 2 ? Math.min(0.1, v) : -10000}
                        max={i === 2 ? Math.max(8, v) : 10000}
                        step={i === 1 ? 15 : i === 2 ? 0.01 : 0.1}
                        onChange={(n) =>
                          change((x) => {
                            if (k === 'scale')
                              x.components.Transform.scale = scaled(t.scale, j, n, linked)
                            else x.components.Transform[k][j] = n
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                {k === 'scale' && (
                  <div className="axis-sliders">
                    {t.scale.map((_, j) => (
                      <ScaleSlider
                        key={j}
                        e={e}
                        axis={j}
                        linked={linked}
                        label={(locale === 'fr' ? 'Ajuster la taille ' : 'Adjust size ') + 'XYZ'[j]}
                      />
                    ))}
                  </div>
                )}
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
        {c && (
          <Section name={translate('Carte')}>
            <CardFields
              card={c.data}
              set={(data) => change((x) => (x.components.Card!.data = data))}
            />
            <label>
              {translate('Afficher la dernière carte jouée')}
              <Toggle
                label={translate('Afficher la dernière carte jouée')}
                value={c.showPlayed ?? false}
                onChange={(v) => change((x) => (x.components.Card!.showPlayed = v))}
              />
            </label>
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
        {!doc.settings.astra && (
          <>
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
                      {sideLabel(p.name)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {locale === 'fr' ? 'Dossier de scène' : 'Scene folder'}
                <Name
                  label={locale === 'fr' ? 'Dossier de scène' : 'Scene folder'}
                  value={e.group}
                  save={(v) => change((x) => (x.group = v))}
                />
              </label>
            </Section>
          </>
        )}
      </fieldset>
      <ExportMiniature e={e} />
      <div className="row actions">
        <Button variant="outline" onClick={() => paste(true)}>
          <Copy /> {translate('Dupliquer')}
        </Button>
        <Icon
          hidden={!!doc.settings.astra}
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
  objectTools,
  simple,
  expert,
  boardOnly,
  path,
  brush,
  setBrush,
}: {
  objectTools?: React.ReactNode
  simple: boolean
  expert: () => void
  boardOnly: () => void
  path: boolean
  brush?: { color: string; height: number }
  setBrush: (b: { color: string; height: number }) => void
}) {
  const { doc, selected, edit, paste, remove } = useEditor()
  const e = doc.entities.find((e) => selected.includes(e.id))
  const members = doc.entities.filter((q) => selected.includes(q.id))
  const center = members.length > 1 ? objects.centerOf(members) : undefined
  const grouped = members.some((q) => objects.groupOf(q))
  const sameGroup =
    grouped && members.every((q) => objects.groupOf(q) === objects.groupOf(members[0]))
  const army = doc.settings.astra?.army
  const miniatures =
    army && members.length > 1 && members.every((q) => q.components.Ownership !== undefined)
  const sameSide =
    miniatures && members.every((q) => q.components.Ownership === members[0].components.Ownership)
  const locked = members.some((q) => q.locked || q.hidden)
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
      <div className="scroll" key={selected.join(',')}>
        {objectTools}
        {e && selected.length === 1 && !brush && !e.components.Deck && !e.components.Card && (
          <SaveModel
            object={e}
            profile={army?.profiles.find((p) => p.id === e.components.Astra?.profile)}
          />
        )}
        {doc.settings.astra && e && selected.length === 1 && !brush && !e.components.Dice && (
          <Section name={locale === 'fr' ? 'Rôle sur le plateau' : 'Role on the board'}>
            <label>
              {locale === 'fr' ? 'Camp' : 'Side'}
              <select
                aria-label={locale === 'fr' ? 'Camp' : 'Side'}
                disabled={e.locked}
                value={e.components.Ownership ?? ''}
                onChange={(ev) =>
                  edit('Army Book', (d) =>
                    assignSide(
                      d,
                      e.id,
                      ev.target.value === '' ? undefined : Number(ev.target.value),
                    ),
                  )
                }
              >
                <option value="">{locale === 'fr' ? 'Décor' : 'Scenery'}</option>
                {doc.players.map((p, i) => (
                  <option key={i} value={i}>
                    {sideLabel(p.name)}
                  </option>
                ))}
              </select>
            </label>
            <Button variant="outline" onClick={() => useEditor.getState().goTo('army')}>
              {locale === 'fr' ? 'Modifier le profil' : 'Edit profile'}
            </Button>
            {e.components.Ownership !== undefined && (
              <Button variant="outline" onClick={() => useEditor.getState().goTo('armies')}>
                {locale === 'fr' ? 'Armées et zones de départ' : 'Armies and starting areas'}
              </Button>
            )}
          </Section>
        )}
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
            <p>
              {locked
                ? locale === 'fr'
                  ? 'Déverrouillez et affichez les pièces avant de les déplacer.'
                  : 'Unlock and show the pieces before moving them.'
                : locale === 'fr'
                  ? 'Faites glisser une pièce pour déplacer l’ensemble.'
                  : 'Drag any selected piece to move them together.'}
            </p>
            {miniatures && (
              <>
                <label>
                  {locale === 'fr' ? 'Camp' : 'Side'}
                  <select
                    disabled={locked}
                    value={sameSide ? members[0].components.Ownership : ''}
                    onChange={(ev) =>
                      edit('Army Book', (d) => {
                        for (const id of selected) assignSide(d, id, Number(ev.target.value))
                      })
                    }
                  >
                    <option value="" disabled>
                      {locale === 'fr' ? 'Plusieurs camps' : 'Multiple sides'}
                    </option>
                    {doc.players.map((p, i) => (
                      <option key={i} value={i}>
                        {sideLabel(p.name)}
                      </option>
                    ))}
                  </select>
                </label>
                {doc.settings.astra?.mode === 'wargame' && (
                  <>
                    <Button
                      variant="outline"
                      disabled={
                        !sameSide ||
                        members.length > army.maxMembers ||
                        (army.formations?.length ?? 0) >= 32
                      }
                      onClick={() => {
                        const name = 'Formation ' + ((army.formations?.length ?? 0) + 1)
                        edit(name, (d) => {
                          const a = d.settings.astra!.army
                          ;(a.formations ??= []).push(builder.formationTemplate(d, members, name))
                        })
                        if (useEditor.getState().doc !== doc)
                          useEditor
                            .getState()
                            .notify(
                              name +
                                ' · ' +
                                (locale === 'fr' ? 'Armées → Formations' : 'Armies → Formations'),
                            )
                      }}
                    >
                      {locale === 'fr' ? 'Enregistrer la formation' : 'Save formation'}
                    </Button>
                    {!sameSide && (
                      <p>
                        {locale === 'fr'
                          ? 'Choisis le même camp pour ces figurines.'
                          : 'Choose the same side for these miniatures.'}
                      </p>
                    )}
                    {members.length > army.maxMembers && (
                      <p>
                        {locale === 'fr' ? 'Taille maximale' : 'Maximum size'} · {army.maxMembers}
                      </p>
                    )}
                  </>
                )}
              </>
            )}
            {center && !locked && (
              <div className="vector">
                <div>{locale === 'fr' ? 'Position du centre' : 'Center position'}</div>
                <div className="triple">
                  {center.map((v, i) => (
                    <label key={i}>
                      <b>{'XYZ'[i]}</b>
                      <NumberBox
                        label={(locale === 'fr' ? 'Centre ' : 'Center ') + 'XYZ'[i]}
                        value={v}
                        step={0.1}
                        onChange={(n) =>
                          edit(translate('Transformation'), (d) => {
                            const first = members[0]
                            const t = structuredClone(first.components.Transform)
                            t.position[i] += n - v
                            const positions = objects.moveTogether(d, selected, first.id, t)
                            for (const q of d.entities) {
                              const next = positions.get(q.id)
                              if (next) q.components.Transform = next
                            }
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
            {!sameGroup && (
              <Button
                variant="outline"
                disabled={locked}
                onClick={() =>
                  edit(locale === 'fr' ? 'Grouper' : 'Group', (d) =>
                    objects.groupSelection(d, selected, true),
                  )
                }
              >
                <Link2 /> {locale === 'fr' ? 'Grouper' : 'Group'}
              </Button>
            )}
            {grouped && (
              <Button
                variant="outline"
                onClick={() =>
                  edit(locale === 'fr' ? 'Dégrouper' : 'Ungroup', (d) =>
                    objects.groupSelection(d, selected, false),
                  )
                }
              >
                <Unlink /> {locale === 'fr' ? 'Dégrouper' : 'Ungroup'}
              </Button>
            )}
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
            {doc.settings.scenery && (
              <Section name={locale === 'fr' ? 'Décors à chaque partie' : 'Scenery each game'}>
                <p>
                  {locale === 'fr'
                    ? 'Sélectionne un original puis ouvre Générer pour modifier les règles.'
                    : 'Select an original and open Generate to edit the rules.'}
                </p>
                {doc.settings.scenery.rules.map((r) => (
                  <Button
                    key={r.id}
                    variant="outline"
                    onClick={() => useEditor.getState().select(r.id)}
                  >
                    {templateLabel(doc.entities.find((q) => q.id === r.id)?.name ?? '—')} · ×
                    {r.count} · {r.frequency} %
                  </Button>
                ))}
                <Button
                  onClick={() =>
                    edit(locale === 'fr' ? 'Figer le décor' : 'Freeze scenery', (d) => {
                      delete d.settings.scenery
                    })
                  }
                >
                  {locale === 'fr' ? 'Figer ces copies' : 'Freeze these copies'}
                </Button>
              </Section>
            )}
            <Section name={translate('Plateau')}>
              <BoardFields
                board={doc.board}
                linked={!!doc.settings.astra}
                set={(b) =>
                  edit(translate('Configuration du plateau'), (d) => {
                    if (d.settings.astra) {
                      const {
                        cols,
                        rows,
                        grid,
                        cellSize,
                        thickness,
                        color,
                        cmPerCell,
                        blockSight,
                      } = b
                      if (
                        cols !== d.board.cols ||
                        rows !== d.board.rows ||
                        grid !== d.board.grid ||
                        cellSize !== d.board.cellSize
                      )
                        builder.resize(d, { cols, rows, grid, cellSize })
                      Object.assign(d.board, { thickness, color, cmPerCell, blockSight })
                      if (blockSight !== doc.board.blockSight)
                        d.settings.astra.rules.blockSight = !!blockSight
                      return
                    }
                    d.board = b
                    for (const {
                      components: { Transform: t },
                    } of d.entities)
                      t.position = place(b, t.position[0], t.position[2], false)
                  })
                }
              />
            </Section>
            {doc.settings.astra ? (
              <Section name={translate('Partie')}>
                <Button variant="outline" onClick={() => useEditor.getState().goTo('armies')}>
                  {locale === 'fr' ? 'Armées et zones de départ' : 'Armies and starting areas'}
                </Button>
                <Button variant="outline" onClick={() => useEditor.getState().goTo('rules')}>
                  {locale === 'fr' ? 'Phases et victoire' : 'Phases and victory'}
                </Button>
              </Section>
            ) : (
              <>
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
                      disabled={!!doc.settings.workshop?.steps.length}
                      title={translate('Réglez les actions dans Mécaniques → Phases')}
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
                      {sideLabel(p.name)}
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
                      onChange={(v) =>
                        edit(translate('Tours'), (d) => {
                          d.settings.turns = v
                          if (!v && d.settings.workshop) d.settings.workshop.steps = []
                        })
                      }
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
                        value={sideLabel(p.name)}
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
          </>
        )}
      </div>
    </>
  )
}
