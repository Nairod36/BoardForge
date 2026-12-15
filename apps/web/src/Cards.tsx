import { spellText } from './SeriesPlay'
import { useRef, useState } from 'react'
import { Copy, Plus, Trash2, Upload, ChevronLeft, ChevronRight } from 'lucide-react'
import { deckFile, pack, packs, type Pack } from '@tableverse/asset-library'
import {
  cardPowers,
  maxCards,
  type Entity,
  type Card,
  type GameState,
} from '@tableverse/game-schema'
import { useEditor } from '@tableverse/editor'
import { translate as t } from './i18n'
import { Icon, Section, Button, NumberBox, Name, Toggle } from './controls'

export function Face({ name }: { name: string }) {
  return <span className={'card-face' + (/[♥♦]/.test(name) ? ' red' : '')}>{name}</span>
}

export function CardFields({ card, set }: { card: Card; set: (v: Card) => void }) {
  return (
    <div className="stack">
      <Name label={t('Titre')} value={card.name} save={(name) => set({ ...card, name })} />
      <select
        aria-label={t('Effet de la carte')}
        value={card.effect}
        onChange={(e) => {
          const effect = e.target.value as Card['effect']
          set(effect === 'none' ? { ...card, effect, cost: 0, power: 0 } : { ...card, effect })
        }}
      >
        <option value="none">{t('Sans effet')}</option>
        <option value="damage">{t('Dégâts')}</option>
        <option value="heal">{t('Soins')}</option>
        <option value="gain">{t('Gain de ressources')}</option>
      </select>
      {card.effect === 'none' && (
        <details>
          <summary>{t('Famille et valeur')}</summary>
          {(['family', 'rank'] as const).map((k) => (
            <label key={k}>
              {t(k === 'family' ? 'Famille' : 'Valeur')}
              <input
                key={card[k]}
                maxLength={70}
                defaultValue={card[k]}
                onBlur={(ev) => {
                  const v = ev.target.value.trim()
                  set({ ...card, [k]: v || undefined })
                }}
              />
            </label>
          ))}
        </details>
      )}
      {card.effect !== 'none' && (
        <div className="row">
          {(['power', 'cost'] as const).map((k) => (
            <label key={k}>
              {k === 'power' ? t('Valeur') : t('Coût')}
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
      )}
    </div>
  )
}
type Deck = NonNullable<Entity['components']['Deck']>
export function DeckFields({
  e,
  change,
}: {
  e: Entity
  change: (fn: (e: Entity) => void) => void
}) {
  const doc = useEditor((s) => s.doc)
  const file = useRef<HTMLInputElement>(null)
  const deck = e.components.Deck!,
    cards = deck.cards
  const [kind, choose] = useState<Pack>('classic')
  const [size, resize] = useState(50)
  const [index, pick] = useState(0)
  const [query, search] = useState('')
  const preset = pack(kind, size)
  const matches = cards
    .map((card, i) => ({ card, i }))
    .filter(({ card }) => card.name.toLowerCase().includes(query.trim().toLowerCase()))
  const current = matches.find((x) => x.i === index) ?? matches[0]
  const update = (fn: (d: Deck) => void) => change((x) => fn(x.components.Deck!))
  const owner = e.components.Ownership
  const opening = deck.opening ?? (owner === undefined ? 0 : doc.settings.startingHand)
  const seats = owner === undefined ? doc.players.length : 1
  function insert(list: Card[], replace = false, preset = false) {
    const start = replace ? 0 : cards.length
    if (start + list.length > maxCards) throw Error(t('Maximum 250 cartes par paquet'))
    update((d) => {
      d.cards = replace ? list : [...d.cards, ...list]
      if (preset) d.shuffleOnStart = true
    })
    pick(start)
    search('')
  }
  return (
    <Section name={t('Paquet ·') + ' ' + cards.length}>
      <div className="pack-builder">
        <div className="pack-fan" aria-hidden>
          {[0, 1, 2, 3, 4].map(
            (i) =>
              preset.length > i && (
                <Face key={i} name={preset[Math.floor((i * preset.length) / 5)].name} />
              ),
          )}
        </div>
        <select
          aria-label={t('Jeu de cartes')}
          value={kind}
          onChange={(ev) => choose(ev.target.value as Pack)}
        >
          {Object.entries(packs).map(([key, name]) => (
            <option value={key} key={key}>
              {t(name)}
            </option>
          ))}
        </select>
        {kind === 'numbered' && (
          <label>
            {t('Nombre de cartes')}
            <NumberBox
              label={t('Nombre de cartes')}
              min={1}
              max={maxCards}
              step={1}
              value={size}
              onChange={(v) => resize(Math.round(v))}
            />
          </label>
        )}
        <div className="row">
          <Button variant="default" onClick={() => insert(preset, true, true)}>
            {t('Remplacer par')} {preset.length}
          </Button>
          <Button
            variant="outline"
            disabled={cards.length + preset.length > maxCards}
            onClick={() => insert(preset, false, true)}
          >
            <Plus />
            {preset.length}
          </Button>
        </div>
      </div>
      <label>
        {t('Mélanger au départ')}
        <Toggle
          label={t('Mélanger au départ')}
          value={deck.shuffleOnStart ?? opening > 0}
          onChange={(v) => update((d) => (d.shuffleOnStart = v))}
        />
      </label>
      <label>
        {t('Main initiale')}
        <NumberBox
          label={t('Cartes au départ')}
          min={0}
          max={Math.min(20, Math.floor(cards.length / seats))}
          step={1}
          value={opening}
          onChange={(v) => update((d) => (d.opening = Math.round(v)))}
        />
      </label>
      <small>
        {owner === undefined ? t('Par joueur') : doc.players[owner].name} ·{' '}
        {Math.min(opening, Math.floor(cards.length / seats))} × {seats} · {t('Pioche')}{' '}
        {cards.length - Math.min(opening, Math.floor(cards.length / seats)) * seats}
      </small>
      <input
        type="search"
        aria-label={t('Chercher une carte')}
        placeholder={t('Chercher une carte')}
        value={query}
        onChange={(ev) => search(ev.target.value)}
      />
      {current ? (
        <>
          <div className="row card-selector">
            <Icon
              title={t('Carte précédente')}
              disabled={!current.i}
              onClick={() => {
                pick(current.i - 1)
                search('')
              }}
            >
              <ChevronLeft />
            </Icon>
            <select
              aria-label={t('Carte à modifier')}
              value={current.i}
              onChange={(ev) => pick(+ev.target.value)}
            >
              {matches.map(({ card, i }) => (
                <option key={i} value={i}>
                  {i + 1} · {card.name}
                </option>
              ))}
            </select>
            <Icon
              title={t('Carte suivante')}
              disabled={current.i === cards.length - 1}
              onClick={() => {
                pick(current.i + 1)
                search('')
              }}
            >
              <ChevronRight />
            </Icon>
          </div>
          <CardFields
            key={current.i}
            card={current.card}
            set={(v) => {
              pick(current.i)
              search('')
              update((d) => (d.cards[current.i] = v))
            }}
          />
          <div className="row">
            <Button
              variant="outline"
              disabled={cards.length >= maxCards}
              onClick={() => insert([{ ...current.card }])}
            >
              <Copy />
              {t('Copier la carte')}
            </Button>
            <Icon
              title={t('Retirer')}
              onClick={() => {
                update((d) => d.cards.splice(current.i, 1))
                pick(Math.max(0, current.i - 1))
              }}
            >
              <Trash2 />
            </Icon>
          </div>
        </>
      ) : (
        <small>{t('Aucune carte')}</small>
      )}
      <Button
        variant="outline"
        disabled={cards.length >= maxCards}
        onClick={() =>
          insert([
            { name: t('Carte') + ' ' + (cards.length + 1), cost: 0, power: 0, effect: 'none' },
          ])
        }
      >
        <Plus />
        {t('Ajouter une carte')}
      </Button>
      <input
        ref={file}
        type="file"
        aria-label={t('Importer des cartes')}
        hidden
        accept=".csv,.json"
        onChange={async (ev) => {
          const f = ev.target.files?.[0]
          ev.target.value = ''
          if (!f) return
          try {
            if (f.size > 100000) throw Error(t('Paquet supérieur à 100 ko'))
            const list = deckFile(await f.text())
            if (doc !== useEditor.getState().doc)
              throw Error(t('Projet modifié, relancez l’import'))
            insert(list)
          } catch (err) {
            useEditor.getState().notify((err as Error).message.slice(0, 160))
          }
        }}
      />
      <Button variant="outline" onClick={() => file.current?.click()}>
        <Upload />
        {t('Ajouter depuis CSV ou JSON')}
      </Button>
      <small>
        CSV · name,cost,power,effect
        <br />
        none, damage, heal, gain
      </small>
    </Section>
  )
}

export function rackFor(s: GameState, me: number) {
  const hand = s.players[me]?.hand
  if (
    hand?.length &&
    s.blockedActions?.includes('discard') &&
    hand.every((c) => c.effect === 'none' && !c.cost)
  )
    return hand
}
const ink: Record<string, string> = {
  '♦': '#bc2942',
  '♥': '#bc2942',
  Rubis: '#b83252',
  Soleil: '#9d6b04',
  Jade: '#11735a',
  Azur: '#2763b3',
  Ambre: '#ba520b',
}
export function CardRack({
  cards,
  can,
  gold,
  arcane,
}: {
  cards: Card[]
  can: boolean
  gold?: number
  arcane?: boolean
}) {
  const send = useEditor((s) => s.send)
  return (
    <div className="card-rack" aria-label={t('Ma main')}>
      {cards.map((card, index) => (
        <button
          key={index}
          className="hand-card"
          title={
            arcane
              ? spellText(card)
              : card.ability
                ? card.name + ' · ' + cardPowers[card.ability.kind]
                : t('Jouer') + ' · ' + card.name
          }
          disabled={
            !can ||
            ['counter', 'retaliate', 'shield'].includes(card.ability?.kind ?? '') ||
            (gold !== undefined && card.cost > gold)
          }
          aria-label={
            arcane
              ? [t('Jouer'), t(card.name), spellText(card), card.cost + ' ✦'].join(' · ')
              : [
                  t('Jouer'),
                  card.name,
                  card.effect !== 'none' &&
                    (card.effect === 'damage' ? '−' : '+') +
                      card.power +
                      ' ' +
                      t(card.effect === 'gain' ? 'or' : 'PV'),
                  card.cost > 0 && card.cost + ' ' + t('or'),
                ]
                  .filter(Boolean)
                  .join(' · ')
          }
          onClick={() => send({ type: 'play', index })}
        >
          {arcane ? (
            <span className="card-face arcane-face" data-spell={card.family}>
              <b>{t(card.name)}</b>
              <strong>{card.cost} ✦</strong>
              <small>{spellText(card)}</small>
            </span>
          ) : card.effect === 'none' ? (
            <span className="card-face" style={{ color: ink[card.family ?? ''] ?? '#302747' }}>
              <b>{card.name}</b>
              <strong>{card.rank ?? '★'}</strong>
              <i>
                {card.ability && card.ability.kind !== 'none'
                  ? cardPowers[card.ability.kind]
                  : (card.family ?? '✦')}
              </i>
            </span>
          ) : (
            <span className="card-face effect-card" data-effect={card.effect}>
              <b>{card.name}</b>
              <strong>
                {card.effect === 'damage' ? '−' : '+'}
                {card.power} <small>{t(card.effect === 'gain' ? 'or' : 'PV')}</small>
              </strong>
              <i>
                {t('Coût')} · {card.cost} {t('or')}
              </i>
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
