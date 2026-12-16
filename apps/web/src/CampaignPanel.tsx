import { gameText, translate } from './i18n'
import { useState } from 'react'
import {
  abilities,
  gifts,
  campaignOptions,
  plausible,
  address,
  cellDistance,
  collection,
  isAdventure,
  prizes,
  sheet,
  skillNames,
  squads,
  clues,
  suspect,
  tactics,
  type Match,
  type Move,
  type Sheet,
} from '@tableverse/game-schema'
import { thumbnail } from '@tableverse/renderer'
import { Button, Modal } from './controls'
import './campaign.css'

const powers = {
  guard: 'Protège les alliés à deux cases ou moins.',
  heal: 'Rend 4 PV à un allié à portée 3.',
  dash: 'Ajoute deux pas au prochain déplacement.',
  arc: 'Inflige 2 dégâts à tous les adversaires visibles à portée 3.',
  focus: 'Touche sur 3+ si immobile.',
  fear: 'Une blessure ralentit la cible et gêne ses tests.',
}
export function Profile({
  unit,
  party,
  tint = '#cdb4ff',
}: {
  unit: Sheet
  party: boolean
  tint?: string
}) {
  return (
    <div className="quest-profile">
      <img width="67" height="62" alt="" src={thumbnail(unit.model, tint)} />
      <div>
        <strong>{translate(unit.name)}</strong> · {translate(abilities[unit.ability])}
        <small>
          {unit.hp} {translate('PV ·')} {unit.speed} {translate('pas · Portée')} {unit.range} ·{' '}
          {unit.dice}
          {translate('d6 · Sauv.')} {unit.armor}+
        </small>
        <small>
          {party
            ? skillNames.map((name, i) => translate(name) + ' +' + unit.skills[i]).join(' · ')
            : unit.cost + ' pts · ' + translate('Contrôle') + ' ' + unit.control}
        </small>
        <small>{translate(powers[unit.ability])}</small>
      </div>
    </div>
  )
}
export function objective(m: Match) {
  return gameText(objectiveText(m))
}
function objectiveText(m: Match) {
  const c = m.mission!,
    b = c.book
  if (c.reason) return c.reason
  if (c.phase === 'draft')
    return isAdventure(b.mode) ? 'Choisissez votre héros' : 'Budget de ' + b.budget + ' points'
  if (b.mode === 'citadels')
    return 'Couronne ' + address(b.sites[c.weather], 9) + ' · Objectif ' + b.goal + ' pts'
  if (b.mode === 'rift')
    return 'Tempête ligne ' + (c.weather + 1) + ' · Objectif ' + b.goal + ' pts'
  return (
    (b.mode === 'masque' ? 'Indices ' : 'Sceaux ') +
    c.cleared.length +
    '/3 · ' +
    (b.mode === 'masque' ? 'Soupçon ' : 'Menace ') +
    c.threat +
    '/' +
    b.goal
  )
}
export function instruction(m: Match) {
  return gameText(instructionText(m) ?? '')
}
function instructionText(m: Match) {
  const c = m.mission!,
    f = m.figures[c.selected]
  switch (c.phase) {
    case 'draft':
      return c.book.intro
    case 'orders':
      return m.choices.some((o) => o.cell === undefined)
        ? 'Touchez une unité ou ouvrez Actions pour un contrat.'
        : 'Touchez une unité cerclée pour l’activer.'
    case 'director':
      return 'Le meneur choisit un événement.'
    case 'level':
      return 'Choisissez votre nouveau talent.'
    case 'accuse':
      return 'Désignez le coupable.'
    case 'end':
      return c.reason
    default:
      return (
        sheet(c.book, f).name +
        ' · ' +
        f.hp +
        ' PV · ' +
        (isAdventure(c.book.mode)
          ? c.left +
            ' action' +
            (c.left > 1 ? 's' : '') +
            ' · ' +
            c.traits[c.selected].energy +
            ' énergie'
          : c.moved
            ? 'Agissez ou terminez le tour'
            : 'Déplacez-vous ou agissez')
      )
  }
}
function Evidence({ m }: { m: Match }) {
  const { book, cleared, clues: found } = m.mission!
  const [marked, mark] = useState<number[]>([])
  const candidates = plausible(m.mission!)
  return (
    <section className="casebook">
      <h3>{translate('Registre des invités')}</h3>
      <p>
        {translate(
          'Comparez les témoignages, puis touchez un nom pour le rayer de vos hypothèses. Ces marques restent ici jusqu’à la fermeture du registre.',
        )}
      </p>
      <p className="quest-note">
        {translate('Pistes compatibles')} · {candidates.map((i) => book.suspects[i]).join(' / ')}
      </p>
      <div className="case-heading">
        <b>{translate('Indice')}</b>
        {clues.map((label, i) => {
          const clue = found[cleared.indexOf(i)]
          return (
            <div key={label}>
              {translate(label)}
              <strong>{translate(clue?.split(' · ')[1] ?? '?')}</strong>
            </div>
          )
        })}
      </div>
      {book.suspects.map((name, i) => (
        <button
          key={i}
          type="button"
          aria-label={translate('Écarter') + ' ' + name}
          aria-pressed={marked.includes(i)}
          onClick={() =>
            mark((old) => (old.includes(i) ? old.filter((v) => v !== i) : [...old, i]))
          }
        >
          <b>
            {name}
            {m.mission!.alibis?.includes(i)
              ? ' · ' + translate('Alibi confirmé')
              : !candidates.includes(i)
                ? ' ×'
                : ''}
          </b>
          {suspect(i, book.suspects.length).map((value) => (
            <span key={value}>{translate(value)}</span>
          ))}
        </button>
      ))}
    </section>
  )
}
function Dossier({ m }: { m: Match }) {
  const c = m.mission!,
    b = c.book,
    rpg = isAdventure(b.mode)
  return (
    <div className="quest-paper">
      {b.advanced && <p className="quest-note">{translate(campaignOptions[b.mode])}</p>}
      {c.flags?.map(
        (cell, i) =>
          cell >= 0 && (
            <p key={i}>
              {translate('Bannière')} · {translate('J')}
              {i + 1} · {address(cell, 9)}
            </p>
          ),
      )}
      {c.shielded?.map((i) => (
        <p key={i}>
          {translate('Coque de phase')} · {address(m.figures[i].cell, 9)}
        </p>
      ))}
      <p>{translate(b.intro)}</p>
      <h3>{objective(m)}</h3>
      <p>
        {translate('Manche')} {m.round} / {m.limit} · Initiative{' '}
        {c.order
          .map(
            (i) =>
              translate('J') + (i + 1) + (c.initiative.length ? ' (' + c.initiative[i] + ')' : ''),
          )
          .join(' → ')}
      </p>
      {!rpg && b.contracts && (
        <>
          <h3>{translate('Contrats tactiques')}</h3>
          <p>
            {translate(
              'Avant votre première activation, vous pouvez dépenser 1 PC pour annoncer un contrat. Il vaut 2 points si vous le remplissez en fin de manche.',
            )}
          </p>
          {tactics.map((t, i) => (
            <p key={i}>
              <strong>{translate(t.name)}</strong> · {translate(t.text)}{' '}
              {c.contracts
                .flatMap((k, j) => (k === i ? [translate('J') + (j + 1)] : []))
                .join(', ')}
            </p>
          ))}
        </>
      )}
      {!rpg && (
        <p>
          {b.sites
            .map(
              (cell, i) =>
                (b.mode === 'rift' ? 'Source ' : 'Bastion ') + (i + 1) + ' · ' + address(cell, 9),
            )
            .join(' / ')}
          <br />
          {c.order
            .map(
              (i) =>
                translate('J') +
                (i + 1) +
                ' · ' +
                address(b.bases[i], 9) +
                ' · ' +
                m.tokens[i] +
                ' ' +
                translate('PC'),
            )
            .join(' / ')}
        </p>
      )}
      {b.notes && (
        <p className="quest-note">
          {translate('Notes du meneur ·')} {translate(b.notes)}
        </p>
      )}
      {rpg && (
        <>
          {b.scenes.map((scene, k) => (
            <p key={k}>
              <strong>
                {address(b.sites[k], 9)} · {translate(scene.name)}
              </strong>{' '}
              {c.cleared.includes(k)
                ? '✓ ' + translate(scene.success || scene.resolution)
                : translate(scene.text || 'Approchez pour découvrir la rencontre.')}
              {b.mode === 'briar' && b.advanced && c.paths[k] >= 0 && (
                <strong> · {translate(gifts[k][c.paths[k]])}</strong>
              )}
            </p>
          ))}
          <p>
            {address(b.throne, 9)} ·{' '}
            {b.mode === 'masque' ? translate('Scène des accusations') : translate(b.boss.name)}
          </p>
          {b.mode === 'masque' ? (
            <Evidence m={m} />
          ) : (
            c.clues.length > 0 && <h3>{c.clues.map(translate).join(' / ')}</h3>
          )}
        </>
      )}
      <h3>{translate('Journal de la table')}</h3>
      {c.log.map((line, i) => (
        <p key={i}>{gameText(line)}</p>
      ))}
      <h3>{translate('Figurines')}</h3>
      <div className="quest-list">
        {m.figures.map((f, i) => {
          const t = c.traits[i]
          return (
            <article key={i}>
              <b>
                {f.owner < 0 ? translate('Adversaire') : translate('J') + (f.owner + 1)} ·{' '}
                {address(f.cell, 9)} · {f.hp}/{f.max} {translate('PV')}{' '}
                {f.cargo >= 0 ? ' ' + translate('· Noyau') : ''}{' '}
                {t.guard ? ' ' + translate('· En garde') : ''}{' '}
                {t.boost ? ' ' + translate('· Avantage') : ''}{' '}
                {t.slow ? ' ' + translate('· Entrave') : ''}{' '}
                {f.spent ? ' ' + translate('· Activé') : ''}
              </b>
              <Profile unit={sheet(b, f)} party={rpg} tint={f.owner < 0 ? '#ff847c' : undefined} />
              {rpg && f.owner >= 0 && (
                <p>
                  {translate('Niv.')} {t.level} · {t.xp} XP · {t.energy} {translate('énergie')}
                  <br />
                  {skillNames
                    .map(
                      (name, k) =>
                        translate(name) +
                        ' +' +
                        (sheet(b, f).skills[k] + t.rank[k] + Number(t.gear === 1)),
                    )
                    .join(' · ')}
                  <br />
                  {translate('Sac ·')}{' '}
                  {t.items.map((i) => translate(prizes[i])).join(', ') || translate('Vide')}
                  {t.gear >= 0 ? ' · ' + translate(prizes[t.gear]) + ' ' + translate('équipé') : ''}
                </p>
              )}
            </article>
          )
        })}
      </div>
      <h3>{translate('Repères')}</h3>
      <p>
        {translate(
          'Points turquoise pour marcher, cercle rouge pour défier, vert pour soigner. On peut traverser une case alliée sans s’y arrêter. Une ruine bloque le passage et la vue. Les bois coûtent deux pas et améliorent la sauvegarde. Les braises retirent 1 PV à l’arrivée. La source rend 2 PV au début de la manche. Deux vortex sont reliés par un pas.',
        )}
      </p>
      <p>
        {translate(
          'Un dé de combat touche sur 4+. Deux 6 ajoutent une blessure qui ignore la sauvegarde. Chaque sauvegarde réussie annule une touche. La garde dure jusqu’à la fin de la manche.',
        )}
      </p>
      {rpg && (
        <p>
          {translate('Chaque héros dispose de')} {b.actions}{' '}
          {translate(
            'action(s) par tour. À 3 XP, gagnez 2 PV et améliorez un talent. Le second choix d’une rencontre coûte 1 énergie et donne l’avantage. Sans énergie, son échec ajoute 2 à la menace. Le 20 naturel réussit toujours, le 1 naturel échoue.',
          )}
        </p>
      )}
      {collection[b.mode].rules.map((line) => (
        <p key={line}>{translate(line)}</p>
      ))}
    </div>
  )
}
export function MissionActions({
  m,
  can,
  choose,
}: {
  m: Match
  can: boolean
  choose: (move: Move) => void
}) {
  const c = m.mission!,
    b = c.book,
    party = isAdventure(b.mode)
  const special = can && ['draft', 'director', 'level', 'accuse'].includes(c.phase)
  const draft = c.phase === 'draft'
  const [panel, set] = useState<'book' | 'options' | null>(special ? 'options' : null)
  const title = draft
    ? party
      ? 'Choisir un héros'
      : 'Composer une escouade'
    : c.phase === 'director'
      ? 'Décision du meneur'
      : c.phase === 'level'
        ? 'Passage de niveau'
        : c.phase === 'accuse'
          ? 'Accusation'
          : 'Actions'
  const teams = party ? b.roster.map((_, i) => [i]) : squads(b.roster, b.budget)
  const available = m.choices.filter(
    (o) => o.cell === undefined || o.kind === 'push' || o.kind === 'heal' || c.phase === 'orders',
  )
  const current = m.figures[c.selected]
  const scene =
    party && current
      ? b.scenes.find(
          (_, k) => !c.cleared.includes(k) && cellDistance(current.cell, b.sites[k]) <= 1,
        )
      : undefined
  function go(o: Move) {
    set(null)
    choose(o)
  }
  return (
    <>
      <div className="quest-actions">
        <Button onClick={() => set('book')}>{translate('Dossier')}</Button>
        {b.mode === 'masque' && c.cleared.length > 0 && (
          <b>
            {plausible(c).length} / {b.suspects.length}
          </b>
        )}
        {can && (
          <Button variant="default" onClick={() => set('options')}>
            {special ? translate(title) : scene ? translate('Rencontre') : 'Actions'}
          </Button>
        )}
        {can &&
          !special &&
          available
            .filter(
              (o) =>
                !o.label.startsWith('Contrat ·') &&
                !(
                  scene &&
                  b.advanced &&
                  b.mode === 'briar' &&
                  [scene.action, scene.alternative].includes(o.label)
                ),
            )
            .map((o, k) => (
              <Button key={k} title={o.detail && gameText(o.detail)} onClick={() => go(o)}>
                {gameText(o.label)}
              </Button>
            ))}
      </div>
      {panel && (
        <Modal
          title={panel === 'book' ? translate('Dossier de mission') : translate(title)}
          close={() => set(null)}
        >
          {panel === 'book' ? (
            <Dossier m={m} />
          ) : (
            <div className="quest-paper">
              <p>{draft ? translate(b.intro) : instruction(m)}</p>
              {draft && <h3>{objective(m)}</h3>}
              {c.phase === 'director' && b.notes && (
                <p className="quest-note">{translate(b.notes)}</p>
              )}
              {c.phase === 'accuse' && (
                <>
                  <Evidence m={m} />
                  <h3>{translate('Accusation définitive')}</h3>
                  <p>
                    {translate(
                      'Le choix d’une personne met fin à la partie. Si le doute persiste, poursuivez l’enquête pour une action.',
                    )}
                  </p>
                </>
              )}
              {c.phase === 'orders' && (
                <p>
                  {translate('Activez une unité pour jouer.')}{' '}
                  {b.contracts &&
                    translate(
                      'Un contrat facultatif engage votre escouade jusqu’à la fin de la manche.',
                    )}
                </p>
              )}
              {scene && (
                <p className="quest-note">
                  <b>{translate(scene.name)}</b> · {translate(scene.text)}
                </p>
              )}
              {c.phase === 'accuse' && <Evidence m={m} />}
              <div className="quest-list">
                {available.map((o, k) => (
                  <button
                    type="button"
                    key={k}
                    onClick={() => go(o)}
                    aria-label={gameText(o.label)}
                  >
                    {draft ? (
                      teams[k].map((j) => <Profile key={j} unit={b.roster[j]} party={party} />)
                    ) : (
                      <strong>{gameText(o.label)}</strong>
                    )}
                    <em>
                      {draft ? translate('Choisir ·') + ' ' : ''}
                      {o.detail && gameText(o.detail)}
                      {o.cell !== undefined ? ' · ' + address(o.cell, 9) : ''}
                    </em>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  )
}
