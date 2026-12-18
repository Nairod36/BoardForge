import { ActionRecap } from './ActionRecap'
import { LanguagePicker } from './LanguagePicker'
import { gameText, translate } from './i18n'
import { MechanicActions } from './MechanicActions'
import { Mechanics } from './Mechanics'
import { Knobs, Triggers, TeamSettings } from './VariantRules'
import { useRef, useState } from 'react'
import { useEditor } from '@tableverse/editor'
import { project } from '@tableverse/engine'
import { assets, blank, edition } from '@tableverse/asset-library'
import { thumbnail } from '@tableverse/renderer'
import {
  abilities,
  campaignOptions,
  address,
  collection,
  fromJSON,
  grounds,
  isAdventure,
  models,
  prizes,
  sheet,
  skillNames,
  squads,
  type Campaign,
  type GameDefinition,
  type Kind,
  type Match,
  type Move,
  type Sheet,
} from '@tableverse/game-schema'
import {
  ArrowLeft,
  Play,
  Undo2,
  Redo2,
  UsersRound,
  Folder,
  Plus,
  Download,
  Upload,
} from 'lucide-react'
import { Button, Icon, Modal, NumberBox } from './controls'
import { Projects } from './Projects'
import { Gallery } from './Gallery'
import { RoomDialog, hosted } from './Rooms'
import { CampaignTemplates } from './CampaignTemplates'
import { MissionActions, Profile, instruction, objective } from './CampaignPanel'
import { CoverArt } from './CoverArt'

type Update = (f: (book: Campaign) => void) => void
function TextField({
  label,
  value,
  change,
  max = 42,
}: {
  label: string
  value: string
  change: (s: string) => void
  max?: number
}) {
  const [draft, set] = useState<string>()
  const props = {
    'aria-label': label,
    value: draft ?? translate(value),
    maxLength: max,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(e.target.value),
    onBlur: () => {
      if (draft !== undefined && draft.trim() !== translate(value)) change(draft.trim())
      set(undefined)
    },
  }
  return (
    <label>
      {label}
      {max > 70 ? (
        <textarea rows={3} {...props} />
      ) : (
        <input
          {...props}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      )}
    </label>
  )
}
function Num({
  label,
  value,
  min,
  max,
  change,
}: {
  label: string
  value: number
  min: number
  max: number
  change: (n: number) => void
}) {
  return (
    <label>
      {label}
      <NumberBox {...{ label, value, min, max }} step={1} onChange={(v) => change(Math.round(v))} />
    </label>
  )
}
function Select({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: number
  options: readonly string[]
  change: (n: number) => void
}) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => change(+e.target.value)}>
        {options.map((name, i) => (
          <option key={i} value={i}>
            {translate(name)}
          </option>
        ))}
      </select>
    </label>
  )
}
function Cast({ b, update }: { b: Campaign; update: Update }) {
  const [index, select] = useState(0)
  const party = isAdventure(b.mode)
  const actor = (book: Campaign) =>
    index === 5 ? book.enemy : index === 6 ? book.boss : book.roster[index]
  const a = actor(b)
  const names = b.roster.map((u) => u.name)
  if (party) names.push('Adversaire · ' + b.enemy.name)
  if (b.mode === 'briar') names.push('Gardien · ' + b.boss.name)
  const powers = Object.keys(abilities) as Sheet['ability'][]
  const stat = (
    key: 'hp' | 'speed' | 'range' | 'dice' | 'armor' | 'cost' | 'control',
    label: string,
    max: number,
    min = 1,
  ) => (
    <Num
      label={translate(label)}
      min={min}
      max={max}
      value={a[key]}
      change={(v) => update((c) => (actor(c)[key] = v))}
    />
  )
  return (
    <>
      <Select
        label={party ? translate('Héros et adversaires') : translate('Unité')}
        value={index}
        options={names}
        change={select}
      />
      <Profile unit={a} party={party} />
      <TextField
        label={translate('Nom de la figurine')}
        value={a.name}
        change={(v) => update((c) => (actor(c).name = v))}
      />
      <Select
        label={translate('Modèle 3D')}
        value={models.indexOf(a.model)}
        options={models.map((k) => assets[k][0])}
        change={(v) => update((c) => (actor(c).model = models[v]))}
      />
      {index < 5 ? (
        <Select
          label="Talent"
          value={powers.indexOf(a.ability)}
          options={Object.values(abilities)}
          change={(v) => update((c) => (actor(c).ability = powers[v]))}
        />
      ) : (
        <p>
          {translate(
            'Les adversaires se déplacent et attaquent automatiquement. Entrave ralentit la cible après une blessure.',
          )}
        </p>
      )}
      <div className="atlas-fields">
        {stat('hp', 'Points de vie', 30, 2)}
        {stat('speed', 'Déplacement', 5)}
        {stat('range', 'Portée', 6)}
        {stat('dice', 'Dés de combat', 6)}
        {stat('armor', 'Sauvegarde', 6, 3)}
        {!party && stat('cost', 'Recrutement', 10)}
        {b.mode === 'citadels' && stat('control', 'Contrôle', 4)}
        {party &&
          index < 5 &&
          skillNames.map((label, k) => (
            <Num
              key={k}
              label={translate(label)}
              min={0}
              max={8}
              value={a.skills[k]}
              change={(v) => update((c) => (actor(c).skills[k] = v))}
            />
          ))}
      </div>
      <p>
        {translate('Une sauvegarde de 3 réussit sur 3 ou plus au d6.')}{' '}
        {party
          ? translate('Les talents s’ajoutent aux tests au d20.')
          : squads(b.roster, b.budget).length + ' escouades possibles dans ce budget.'}
      </p>
    </>
  )
}
function Scenes({ b, update }: { b: Campaign; update: Update }) {
  const [index, set] = useState(0)
  const s = b.scenes[index]
  function field(
    k: 'name' | 'text' | 'action' | 'alternative' | 'success' | 'resolution',
    label: string,
    max = 42,
  ) {
    return (
      <TextField
        value={s[k]}
        label={translate(label)}
        max={max}
        change={(v) => update((c) => (c.scenes[index][k] = v))}
      />
    )
  }
  return (
    <>
      <Select
        label={translate('Rencontre')}
        options={b.scenes.map((v, k) => address(b.sites[k], 9) + ' · ' + translate(v.name))}
        value={index}
        change={set}
      />
      {field('name', 'Lieu')}
      {field('text', 'Situation', 240)}
      {field('action', 'Premier choix')}
      <Select
        label="Talent"
        options={skillNames}
        value={s.skill}
        change={(v) => update((c) => (c.scenes[index].skill = v))}
      />
      {field('alternative', 'Autre approche')}
      <Select
        label={translate('Talent alternatif')}
        options={skillNames}
        value={s.other}
        change={(v) => update((c) => (c.scenes[index].other = v))}
      />
      <div className="atlas-fields">
        <Num
          min={5}
          max={22}
          label={translate('Difficulté')}
          value={s.dc}
          change={(v) => update((c) => (c.scenes[index].dc = v))}
        />
        <Select
          label={translate('Butin')}
          options={prizes}
          value={s.prize}
          change={(v) => update((c) => (c.scenes[index].prize = v))}
        />
      </div>
      {field('success', 'Réussite du premier choix', 160)}
      <Select
        label={translate('Butin alternatif')}
        options={prizes}
        value={s.alternatePrize}
        change={(v) => update((c) => (c.scenes[index].alternatePrize = v))}
      />
      {field('resolution', 'Réussite de l’autre approche', 160)}
      {b.mode === 'masque' && (
        <>
          <h3>Suspects</h3>
          <p>
            {translate(
              'Le serveur tire le coupable au sort. Chaque rencontre révèle un signe distinctif.',
            )}
          </p>
          {b.suspects.map((name, k) => (
            <TextField
              key={k}
              label={'Suspect ' + (k + 1)}
              value={translate(name)}
              change={(v) => update((c) => (c.suspects[k] = v))}
            />
          ))}
        </>
      )}
    </>
  )
}
const terrain: Kind[] = ['rune', 'ruin', 'clubPines', 'campfire', 'well', 'gate']
const paints = ['#384559', '#53485a', '#2c5d52', '#883c44', '#285d7b', '#573d84']
const color = ['#70dafa', '#ff977e', '#c6a0ff', '#93e595']
function MapGrid({
  b,
  m,
  brush,
  update,
  choose,
}: {
  b: Campaign
  m?: Match
  brush: number
  update: Update
  choose: (move: Move) => void
}) {
  const party = isAdventure(b.mode)
  function paint(i: number) {
    update((c) => {
      if (brush < 6) c.terrain[i] = brush
      else if (brush < 10) c.bases[brush - 6] = i
      else if (brush < 13) c.sites[brush - 10] = i
      else if (brush === 13) c.throne = i
      else if (c.foes.includes(i)) c.foes = c.foes.filter((x) => x !== i)
      else c.foes.push(i)
    })
  }
  return (
    <div className="atlas-map">
      {b.terrain.map((tile, i) => {
        const site = b.sites.indexOf(i),
          base = b.bases.indexOf(i),
          foe = party && b.foes.includes(i),
          end = party && b.throne === i
        const f = m?.figures.find((f) => f.cell === i && f.hp)
        const o = m?.choices.find((move) => move.cell === i)
        const objective =
          (site >= 0 && !m?.mission?.cleared.includes(site) && b.mode !== 'rift') ||
          (m ? m.market.includes(i) : site >= 0)
        const kind: Kind | undefined = f
          ? sheet(b, f).model
          : !m && foe
            ? b.enemy.model
            : end
              ? b.mode === 'briar'
                ? b.boss.model
                : 'torii'
              : objective
                ? b.mode === 'rift'
                  ? 'clubJewel'
                  : party
                    ? 'scroll'
                    : 'clubShrine'
                : tile
                  ? terrain[tile]
                  : undefined
        const tint = f
          ? (color[f.owner] ?? '#ff857a')
          : foe || end
            ? '#ff857a'
            : objective
              ? '#ffd585'
              : '#ade3cb'
        const spot = address(i, 9)
        return (
          <button
            type="button"
            key={i}
            style={{
              backgroundColor: paints[tile],
              borderColor: o
                ? o.kind === 'push'
                  ? '#ff817c'
                  : '#73fdda'
                : (color[base] ?? 'transparent'),
            }}
            aria-label={spot + ' · ' + gameText(o?.label ?? grounds[tile])}
            title={
              o
                ? gameText(o.label)
                : spot +
                  ' · ' +
                  translate(grounds[tile]) +
                  (site >= 0
                    ? ' · ' +
                      (party
                        ? translate(b.scenes[site].name)
                        : translate('Objectif') + ' ' + (site + 1))
                    : '')
            }
            disabled={!!m && !o}
            onClick={() => (m ? o && choose(o) : paint(i))}
          >
            {kind && <img src={thumbnail(kind, tint)} draggable={false} alt="" />}
            {base >= 0 && !f && (
              <strong style={{ color: color[base] }}>
                {translate('J')}
                {base + 1}
              </strong>
            )}
            {o && !kind && <strong>●</strong>}
            {site >= 0 && !f && <em>{site + 1}</em>}
            <small>{f ? f.hp + ' ' + translate('PV') : spot}</small>
          </button>
        )
      })}
    </div>
  )
}

export function CampaignWorkshop({
  download,
}: {
  download: (name: string, d: GameDefinition) => void
}) {
  const { doc, edit, load, play, game, send, notice, undo, past, future, status, timeline, seek } =
    useEditor()
  const b = doc.settings.campaign!,
    party = isAdventure(b.mode),
    meta = doc.metadata
  const [tab, select] = useState('Carte'),
    [brush, paint] = useState(1),
    [dialog, show] = useState(''),
    [version, setVersion] = useState<{ id: string; listed: boolean }>()
  const file = useRef<HTMLInputElement>(null)
  const close = () => show('')
  const update: Update = (f) => edit(tab, (d) => f(d.settings.campaign!))
  const projected = game ? project(game, game.active) : undefined
  const m = projected?.match
  function choose(move: Move) {
    if (m) send({ type: 'choose', index: m.choices.indexOf(move) })
  }
  const brushes = [
    ...grounds,
    ...color.map((_, i) => translate('Départ J') + (i + 1)),
    ...b.sites.map(
      (_, i) => translate(party ? 'Lieu' : b.mode === 'rift' ? 'Noyau' : 'Bastion') + ' ' + (i + 1),
    ),
  ]
  if (party) brushes.push(b.mode === 'briar' ? 'Gardien' : 'Scène', 'Adversaire')
  return (
    <main className="atlas">
      {projected && <ActionRecap game={projected} />}
      <header>
        {hosted && (
          <a href="/#/" aria-label={translate('Retour aux salons')}>
            <ArrowLeft size={18} />
          </a>
        )}
        <strong>
          {translate('Atelier ·')} {translate(collection[b.mode].category)}
        </strong>
        <LanguagePicker />
        {!game ? (
          <>
            <Icon title={translate('Nouveau projet')} onClick={() => show('new')}>
              <Plus />
            </Icon>
            <Icon title={translate('Annuler')} disabled={!past.length} onClick={() => undo()}>
              <Undo2 />
            </Icon>
            <Icon
              title={translate('Rétablir')}
              disabled={!future.length}
              onClick={() => undo(true)}
            >
              <Redo2 />
            </Icon>
            <Icon title={translate('Importer un projet')} onClick={() => file.current?.click()}>
              <Upload />
            </Icon>
            <input
              hidden
              ref={file}
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f)
                  try {
                    load(fromJSON(await f.text()))
                  } catch (error) {
                    useEditor.getState().notify((error as Error).message)
                  }
              }}
            />
            <Icon title={translate('Exporter le projet')} onClick={() => download(meta.name, doc)}>
              <Download />
            </Icon>
            {hosted && (
              <>
                <Button onClick={() => show('projects')}>
                  <Folder />
                  {translate('Mes projets')}
                </Button>
                <Button onClick={() => show('gallery')}>{translate('Publier')}</Button>
                <Button
                  onClick={() => {
                    setVersion(undefined)
                    show('room')
                  }}
                >
                  <UsersRound />
                  {translate('En ligne')}
                </Button>
              </>
            )}
            <Mechanics />
            <Button variant="default" onClick={() => play(true)}>
              <Play />
              {translate('Tester')}
            </Button>
          </>
        ) : (
          <>
            <Icon
              title={translate('Coup précédent')}
              disabled={!timeline?.cursor}
              onClick={() => seek(timeline!.cursor - 1)}
            >
              <Undo2 />
            </Icon>
            <Icon
              title={translate('Coup suivant')}
              disabled={!timeline || timeline.cursor === timeline.actions.length}
              onClick={() => seek(timeline!.cursor + 1)}
            >
              <Redo2 />
            </Icon>
            <Button onClick={() => play(false)}>{translate('Quitter le test')}</Button>
          </>
        )}
      </header>
      <div className="atlas-body">
        <section className="atlas-canvas">
          <div>
            <h2>{translate(meta.name)}</h2>
            <small>
              {m && game
                ? translate('Joueur') + ' ' + (game.active + 1) + ' · ' + objective(m)
                : doc.players.length +
                  ' ' +
                  translate('joueurs ·') +
                  ' ' +
                  b.rounds +
                  ' ' +
                  translate('manches') +
                  ' · ' +
                  translate(status)}
            </small>
          </div>
          <MapGrid {...{ b, m, brush, update, choose }} />
          <p role="status">
            {(notice && gameText(notice)) ||
              (m
                ? instruction(m)
                : tab === 'Carte'
                  ? translate('Outil actif') +
                    ' · ' +
                    translate(brushes[brush]) +
                    ' · ' +
                    translate('Sélectionnez une case')
                  : translate(collection[b.mode].summary))}
          </p>
        </section>
        <aside>
          {m && game ? (
            <>
              <h3>
                {translate('Test local · J')}
                {game.active + 1}
              </h3>
              <MechanicActions
                game={project(game, game.runtime?.pending?.seat ?? game.active)}
                seat={game.runtime?.pending?.seat ?? game.active}
                board={doc.board}
              />
              <MissionActions
                key={game.active + m.mission!.phase}
                m={m}
                choose={choose}
                can={game.winner === null}
              />
              <p>
                {translate(
                  'Jouez tous les rôles à tour de rôle. Les cases éclairées indiquent les choix possibles.',
                )}
              </p>
              {game.events[0] && <b>{gameText(game.events[0].message)}</b>}
              {m.mission!.log.map((line, i) => (
                <p key={i}>{gameText(line)}</p>
              ))}
            </>
          ) : (
            <>
              <nav>
                {['Carte', 'Règles', 'Figurines', ...(party ? ['Récit'] : [])].map((name) => (
                  <Button
                    variant={name === tab ? 'active' : 'ghost'}
                    key={translate(name)}
                    onClick={() => select(name)}
                  >
                    {translate(name)}
                  </Button>
                ))}
              </nav>
              {tab === 'Carte' ? (
                <>
                  <h3>{translate('Peindre le terrain')}</h3>
                  <div className="atlas-brushes">
                    {brushes.slice(0, 6).map((name, i) => (
                      <button
                        style={{ background: paints[i] }}
                        key={i}
                        aria-pressed={brush === i}
                        onClick={() => paint(i)}
                      >
                        <img src={thumbnail(terrain[i], '#c0e6d9')} alt="" />
                        {translate(name)}
                      </button>
                    ))}
                  </div>
                  <p>
                    {translate(
                      [
                        'Efface un terrain. Pour déplacer un repère, placez-le sur une autre plaine.',
                        'Bloque la marche et la vue.',
                        'Deux pas pour entrer, +1 en sauvegarde.',
                        'Retire 1 PV à l’arrivée.',
                        'Rend 2 PV au début de la manche.',
                        'Placez deux vortex pour relier ces cases en un pas.',
                      ][brush] ??
                        'Choisissez une plaine libre. Conservez un chemin entre les objectifs.',
                    )}
                  </p>
                  <h3>{translate('Déplacer les repères')}</h3>
                  <div className="atlas-brushes">
                    {brushes.slice(6).map((name, k) => (
                      <button key={k} aria-pressed={brush === k + 6} onClick={() => paint(k + 6)}>
                        {translate(name)}
                      </button>
                    ))}
                  </div>
                  <p>
                    {translate('Les départs J3 et J4 servent pour les groupes plus nombreux.')}{' '}
                    {party
                      ? translate(
                          'Recliquez sur un adversaire avec son outil pour le retirer. Six adversaires au maximum.',
                        )
                      : ''}
                  </p>
                </>
              ) : tab === 'Règles' ? (
                <>
                  <CoverArt id={b.mode} />
                  <TextField
                    label={translate('Nom du projet')}
                    max={70}
                    value={meta.name}
                    change={(v) => edit('Nom', (d) => (d.metadata.name = v))}
                  />
                  <TextField
                    label="Description"
                    max={1000}
                    value={meta.description}
                    change={(v) => edit('Résumé', (d) => (d.metadata.description = v))}
                  />
                  <div className="atlas-fields">
                    <Select
                      label={translate('Joueurs')}
                      options={['2', '3', '4']}
                      value={doc.players.length - 2}
                      change={(i) =>
                        edit('Joueurs', (d) => {
                          delete d.settings.teams
                          d.players = edition(b.mode, i + 2).players
                        })
                      }
                    />
                    <Num
                      min={3}
                      max={20}
                      label={translate('Manches')}
                      value={b.rounds}
                      change={(v) => update((c) => (c.rounds = v))}
                    />
                    <Num
                      min={4}
                      max={40}
                      label={
                        party
                          ? b.mode === 'briar'
                            ? translate('Menace maximale')
                            : translate('Soupçon maximal')
                          : translate('Points de victoire')
                      }
                      value={b.goal}
                      change={(v) => update((c) => (c.goal = v))}
                    />
                    <Num
                      min={1}
                      max={6}
                      label={party ? translate('Énergie') : translate('Commandement')}
                      value={b.energy}
                      change={(v) => update((c) => (c.energy = v))}
                    />
                    {party && (
                      <Num
                        min={1}
                        max={3}
                        label={translate('Actions par héros')}
                        value={b.actions}
                        change={(v) => update((c) => (c.actions = v))}
                      />
                    )}
                    {!party && (
                      <Num
                        min={3}
                        max={30}
                        label="Budget"
                        value={b.budget}
                        change={(v) => update((c) => (c.budget = v))}
                      />
                    )}
                  </div>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!b.advanced}
                      onChange={(e) => update((c) => (c.advanced = e.target.checked))}
                    />{' '}
                    {translate(campaignOptions[b.mode])}
                  </label>
                  {!party && (
                    <label>
                      <input
                        type="checkbox"
                        checked={b.contracts}
                        onChange={(e) => update((c) => (c.contracts = e.target.checked))}
                      />{' '}
                      {translate(
                        'Contrats tactiques · 1 PC pour viser 2 points supplémentaires par manche',
                      )}
                    </label>
                  )}
                  {party && (
                    <>
                      <label>
                        <input
                          type="checkbox"
                          checked={b.director}
                          onChange={(e) => update((c) => (c.director = e.target.checked))}
                        />{' '}
                        {translate('J1 mène le récit et joue son héros')}
                      </label>
                      {b.director && (
                        <>
                          <TextField
                            label={translate('Notes du meneur')}
                            max={400}
                            value={b.notes}
                            change={(v) => update((c) => (c.notes = v))}
                          />
                          <p>
                            {translate(
                              'Seul J1 lit ces notes en partie. Elles figurent dans le fichier du projet.',
                            )}
                          </p>
                        </>
                      )}
                    </>
                  )}
                  <TextField
                    label="Introduction"
                    max={300}
                    value={b.intro}
                    change={(v) => update((c) => (c.intro = v))}
                  />
                  <TextField
                    label={translate('Épilogue de victoire')}
                    max={240}
                    value={b.ending}
                    change={(v) => update((c) => (c.ending = v))}
                  />
                  <TeamSettings id={b.mode} />
                  <Knobs id={b.mode} />
                  <Triggers id={b.mode} />
                  {collection[b.mode].rules.map((r) => (
                    <p key={r}>{translate(r)}</p>
                  ))}
                </>
              ) : tab === 'Figurines' ? (
                <Cast {...{ b, update }} />
              ) : (
                <Scenes {...{ b, update }} />
              )}
            </>
          )}
        </aside>
      </div>
      {dialog === 'new' && (
        <Modal title={translate('Nouveau projet')} close={close}>
          <CampaignTemplates close={close} />
          <Button onClick={() => load(blank())}>{translate('Créer un plateau libre')}</Button>
        </Modal>
      )}
      {dialog === 'projects' && <Projects close={close} />}
      {dialog === 'gallery' && (
        <Gallery
          close={close}
          account={() => show('projects')}
          launch={(id, listed) => {
            setVersion({ id, listed })
            show('room')
          }}
        />
      )}
      {dialog === 'room' && (
        <RoomDialog close={close} versionId={version?.id} listed={version?.listed} />
      )}
    </main>
  )
}
