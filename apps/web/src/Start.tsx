import { CampaignTemplates } from './CampaignTemplates'
import { DuelDemo } from './Duel'
import { entity, packs, pack, type Pack } from '@tableverse/asset-library'
import { uid } from '@tableverse/shared'
import { appendPattern } from '@tableverse/rules-engine'
import { useState } from 'react'
import { Copy, Play, ArrowRight, Check, ChevronLeft } from 'lucide-react'
import { assets, blank, palette } from '@tableverse/asset-library'
import { thumbnail } from '@tableverse/renderer'
import { parseProject, type Kind, type GameDefinition } from '@tableverse/game-schema'
import { useEditor } from '@tableverse/editor'
import { translate as t } from './i18n'
import { BoardFields } from './Inspector'
import { Button, Modal } from './controls'
import c2 from './examples/crystal-2.json'
import c3 from './examples/crystal-3.json'
import c4 from './examples/crystal-4.json'
import kingdom from './examples/kingdom.json'
import arcane from './examples/arcane.json'
import ether from './examples/ether.json'
export const demos = [c2, c3, c4, kingdom, arcane, ether]
const templates = [
  {
    kind: 'race',
    name: 'Parcours',
    text: 'Lancez le dé et faites la course.',
    art: ['flag', 'crystal', 'pawn'],
    demo: c2,
  },
  {
    kind: 'battle',
    name: 'Escarmouche',
    text: 'Déployez deux escouades rivales.',
    art: ['ember', 'gate', 'warden'],
    demo: ether,
  },
  {
    kind: 'land',
    name: 'Conquête',
    text: 'Récoltez de l’or et gagnez des régions.',
    art: ['oak', 'castle', 'coins'],
    demo: kingdom,
  },
  {
    kind: 'cards',
    name: 'Duel de cartes',
    text: 'Piochez des sorts et dépensez votre or.',
    art: ['potion', 'deck', 'wizard'],
    demo: arcane,
  },
  {
    kind: 'table',
    name: 'Table de cartes',
    text: 'Associez les familles ou les valeurs.',
    art: ['card', 'deck', 'token'],
    demo: undefined,
  },
  {
    kind: 'blank',
    name: 'Plateau libre',
    text: 'Choisissez la grille et inventez vos règles.',
    art: ['die', 'cube', 'fox'],
    demo: undefined,
  },
] as const
type Template = (typeof templates)[number]
export function Art({ items }: { items: readonly Kind[] }) {
  return (
    <div className="template-art">
      {items.map((k) => (
        <img key={k} src={thumbnail(k, assets[k][1])} alt="" />
      ))}
    </div>
  )
}
export function Start({
  close,
  examples,
  onlineDuel,
}: {
  close: () => void
  examples: boolean
  onlineDuel?: () => void
}) {
  const [choice, choose] = useState<Template>()
  const [name, rename] = useState('')
  const [packId, setPack] = useState<Pack>('colors')
  const [count, setCount] = useState(2)
  const [players, setPlayers] = useState<string[]>([])
  const [board, setBoard] = useState(blank().board)
  const [difficulty, setDifficulty] = useState(1)
  const { load, play } = useEditor()
  const kind = choice?.kind
  const presets =
    kind === 'battle'
      ? [3, 5, 8]
      : kind === 'land'
        ? [4, 6, 8]
        : kind === 'cards'
          ? [8, 12, 20]
          : [4, 6, 8]
  const goal = presets[difficulty]
  function change(template: Template) {
    choose(template)
    setCount(2)
    setDifficulty(1)
    setPlayers([])
  }
  function project(): GameDefinition {
    const d =
      kind === 'blank' || kind === 'table'
        ? blank()
        : parseProject(kind === 'race' ? [c2, c3, c4][count - 2] : choice?.demo)
    d.metadata.name = name.trim() || t('Mon jeu') + ' · ' + t(choice!.name)
    if (kind === 'blank' || kind === 'table') {
      d.board = board
      while (d.players.length < count)
        d.players.push({
          name: t('Joueur') + ' ' + (d.players.length + 1),
          health: 20,
          gold: 3,
          color: palette[d.players.length + 1],
        })
    }
    if (kind === 'table') {
      d.board = { ...d.board, grid: 'none', color: '#34796d', rows: 5, cols: 8 }
      d.metadata.description = t(
        'Jouez une carte de même famille ou valeur, ou piochez. Pioche vide, jouez librement. Terminez votre tour. Videz votre main pour gagner.',
      )
      const draw = entity('deck', [-1.05, 0, 0]),
        face = entity('card', [1.05, 0, 0])
      draw.components.Deck = { cards: pack(packId), opening: 5, shuffleOnStart: true }
      draw.components.Transform.scale = [1.7, 1.2, 1.7]
      face.name = t('Cartes jouées')
      face.components.Card = {
        data: { name: face.name, effect: 'none', cost: 0, power: 0 },
        faceUp: false,
        showPlayed: true,
      }
      face.components.Transform.scale = [1.7, 1.2, 1.7]
      face.locked = true
      d.entities = [draw, face]
      for (const k of ['freeEnd', 'singlePlay', 'singleDraw', 'noDeal', 'keep', 'empty'])
        appendPattern(d.rules, k, 1, uid)
    }
    d.players.forEach((p, i) => (p.name = players[i]?.trim() || p.name))
    if (kind === 'battle' || kind === 'land') {
      const condition = d.rules.nodes.find(
        (n) =>
          n.kind === 'condition' && n.source === (kind === 'battle' ? 'points' : 'territories'),
      )!
      condition.value = goal
      d.metadata.description = d.metadata.description.replace(
        kind === 'battle' ? '5 points' : '6 territoires',
        goal + (kind === 'battle' ? ' points' : ' territoires'),
      )
    } else if (kind === 'cards') d.players.forEach((p) => (p.health = goal))
    else if (kind === 'race') {
      const die = d.entities.find((e) => e.components.Dice)!.components.Dice!
      die.sides = goal
      die.value = 1
    }
    return d
  }
  return (
    <Modal title={examples ? t('Jeux de démonstration') : t('Créer un jeu')} close={close}>
      <div className="starter">
        {!choice ? (
          <>
            <p>
              {examples
                ? t('Jouez sans modifier votre projet ou ouvrez une copie dans l’éditeur.')
                : t(
                    'Choisissez un point de départ. Chaque modèle contient un plateau, des pièces et des règles modifiables.',
                  )}
            </p>
            {!examples && <CampaignTemplates close={close} />}
            {examples && <DuelDemo close={close} online={onlineDuel} />}
            <div className="template-list">
              {templates
                .filter((v) => !examples || v.demo)
                .map((v) => (
                  <div key={v.kind} className={'template ' + v.kind}>
                    <button
                      className="pick"
                      onClick={() => {
                        if (examples && v.demo) {
                          play(true, parseProject(v.demo))
                          close()
                        } else change(v)
                      }}
                    >
                      <Art items={v.art} />
                      <span>
                        <strong>{examples ? v.demo?.metadata.name : t(v.name)}</strong>
                        <small>{t(v.text)}</small>
                      </span>
                      {examples ? <Play /> : <ArrowRight />}
                    </button>
                    {examples && v.demo && (
                      <div className="row">
                        <Button
                          variant="outline"
                          onClick={() => {
                            load(parseProject(v.demo))
                            close()
                          }}
                        >
                          <Copy />
                          {t('Modifier une copie')}
                        </Button>
                        <Button
                          variant="default"
                          onClick={() => {
                            play(true, parseProject(v.demo))
                            close()
                          }}
                        >
                          <Play />
                          {t('Jouer')}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </>
        ) : (
          <>
            <div className="row">
              <Button onClick={() => choose(undefined)}>
                <ChevronLeft />
                {t('Modèles')}
              </Button>
              <strong>{t(choice.name)}</strong>
            </div>
            <label>
              {t('Nom du jeu')}
              <input
                value={name}
                maxLength={70}
                onChange={(e) => rename(e.target.value)}
                placeholder={t('Mon jeu')}
              />
            </label>
            {(kind === 'race' || kind === 'blank' || kind === 'table') && (
              <label>
                {t('Joueurs')}
                <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
                  {[2, 3, 4].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            )}
            {kind === 'table' ? (
              <label>
                {t('Jeu de cartes')}
                <select
                  aria-label={t('Jeu de cartes')}
                  value={packId}
                  onChange={(ev) => setPack(ev.target.value as Pack)}
                >
                  {(['colors', 'classic', 'jokers', 'short', 'double'] as const).map((k) => (
                    <option value={k} key={k}>
                      {t(packs[k])}
                    </option>
                  ))}
                </select>
              </label>
            ) : kind === 'blank' ? (
              <BoardFields board={board} set={setBoard} />
            ) : (
              <label>
                {t(
                  kind === 'battle'
                    ? 'Points de victoire'
                    : kind === 'land'
                      ? 'Régions à contrôler'
                      : kind === 'cards'
                        ? 'Vie de départ'
                        : 'Faces du dé',
                )}
                <select value={difficulty} onChange={(e) => setDifficulty(+e.target.value)}>
                  {presets.map((n, i) => (
                    <option key={n} value={i}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="players-grid">
              {Array.from({ length: count }, (_, i) => (
                <label key={i}>
                  {t('Joueur')} {i + 1}
                  <input
                    maxLength={70}
                    value={players[i] ?? ''}
                    placeholder={choice.demo?.players[i]?.name ?? t('Joueur') + ' ' + (i + 1)}
                    onChange={(e) => {
                      const list = [...players]
                      list[i] = e.target.value
                      setPlayers(list)
                    }}
                  />
                </label>
              ))}
            </div>
            <p>{t('Vous pourrez annuler la création pour revenir au brouillon précédent.')}</p>
            <Button
              variant="default"
              onClick={() => {
                load(project())
                close()
              }}
            >
              <Check />
              {t('Créer mon jeu')}
            </Button>
          </>
        )}
      </div>
    </Modal>
  )
}
