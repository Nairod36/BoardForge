import { playerOnly } from './platform'
import { LegalLinks } from './LegalLinks'
import { useEffect, useState, type CSSProperties } from 'react'
import { Check, Eye, Coins, Shuffle, RotateCcw, LogOut, Shirt, Shield } from 'lucide-react'
import {
  Profile,
  cosmetics,
  avatars,
  hairTones,
  humanColors,
  isHuman,
  skinTones,
  defaultLook,
  naturalFur,
  wornCosmetics,
  type Look,
  type ShopState,
} from '@tableverse/game-schema'
import { loadShop, setShop, useShop } from './shopStore'
import { ProgressCard } from './Progress'
import './shop.css'
import './wardrobe.css'
import { useEditor } from '@tableverse/editor'
import { Modal, Button } from './controls'
import { leave, useRoom, updateProfile, saved, forget } from './Rooms'
import { request } from './Projects'
import { readIdentity, useIdentity, saveAppearance } from './identity'
import { translate as t } from './i18n'

import { access, labels, cosmeticName, tryOn, focusFor } from './cosmetics'
import { CosmeticArt, Mirror } from './CosmeticArt'
const ensembles: [string, Partial<Look>][] = [
  [
    'Jazz',
    {
      hat: 'beret',
      outfit: 'tuxedo',
      neck: 'tie',
      eyewear: 'monocle',
      top: '#27243a',
      accent: '#eabe75',
      hatColor: '#b22d58',
      shoes: 'plain',
      sole: '#32213e',
    },
  ],
  [
    'Studio',
    {
      hat: 'headphones',
      outfit: 'hoodie',
      eyes: 'wink',
      shoes: 'hightops',
      top: '#328172',
      accent: '#ffe591',
      hatColor: '#212844',
      pants: '#32364b',
    },
  ],
  [
    'Éclipse',
    {
      outfit: 'orbit',
      hat: 'halo',
      marking: 'diamonds',
      shoes: 'wings',
      top: '#2b245f',
      accent: '#72e0fa',
      pants: '#423083',
      sole: '#efdcff',
    },
  ],
  [
    'Aviateur',
    {
      hat: 'cap',
      eyewear: 'goggles',
      outfit: 'varsity',
      neck: 'scarf',
      shoes: 'boots',
      top: '#653538',
      accent: '#ffc454',
      hatColor: '#884944',
      sole: '#462535',
    },
  ],
  [
    'Explorateur',
    {
      outfit: 'varsity',
      hat: 'cap',
      hatColor: '#317b77',
      top: '#21515c',
      accent: '#efba5b',
      pants: '#343656',
      neck: 'medal',
    },
  ],
  [
    'Astral',
    {
      outfit: 'royal',
      neck: 'medal',
      hat: 'wizard',
      hatColor: '#5733b4',
      top: '#39407e',
      accent: '#b77cee',
      eyes: 'star',
    },
  ],
  [
    'Douceur',
    {
      outfit: 'hoodie',
      hat: 'flower',
      hatColor: '#ff8e99',
      top: '#da668b',
      accent: '#ffce96',
      iris: '#654054',
      neck: 'bow',
    },
  ],
  [
    'Glacier',
    {
      outfit: 'sweater',
      hat: 'beanie',
      hatColor: '#38c1c8',
      top: '#4165be',
      accent: '#91ecff',
      neck: 'scarf',
      shoes: 'boots',
    },
  ],
  [
    'Marin',
    {
      outfit: 'sailor',
      neck: 'bow',
      hat: 'cap',
      top: '#2d4377',
      hatColor: '#fff0ca',
      accent: '#f2805e',
      pants: '#263554',
    },
  ],
]
const filters = ['Tout', 'Gratuits', 'Premium', 'Acquis'] as const
const groups = ['Visage', 'Tenue', 'Accessoires', 'Couleurs']
const slots: (keyof typeof cosmetics)[][] = [
  ['eyes', 'marking'],
  ['outfit', 'shoes'],
  ['hat', 'eyewear', 'neck'],
  [],
]
const dyes = ['iris', 'top', 'accent', 'hatColor', 'pants', 'sole'] as const
const colors = [
  '#302944',
  '#faf3dd',
  '#e08056',
  '#ffa5bd',
  '#ffbe4b',
  '#51cba6',
  '#63b6ff',
  '#845cf4',
]
const random = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

export function PortraitEditor({
  current,
  close,
  initialKey,
}: {
  current: Profile
  close: () => void
  initialKey?: string
}) {
  const initial = initialKey ? tryOn(current, initialKey) : current
  const initialSlot = initialKey?.split(':')[0] ?? 'animal'
  const { authenticated } = useIdentity()
  const [name, rename] = useState(current.name),
    [animal, choose] = useState(initial.animal)
  const [look, wear] = useState<Look>(initial.look ?? defaultLook)
  const [tab, change] = useState(
    Math.max(
      0,
      slots.findIndex((list) => list.some((slot) => slot === initialSlot)),
    ),
  )
  const [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  const profile = { name, animal, look }
  const result = Profile.safeParse(profile)
  const store = useShop()
  useEffect(() => {
    void loadShop(authenticated)
  }, [authenticated])
  const [filter, filterBy] = useState<(typeof filters)[number]>('Tout')
  const [focus, setFocus] = useState<ReturnType<typeof focusFor>>(focusFor(initialSlot))
  const [compare, setCompare] = useState(false)
  const locked = (key: string) => access(key, store).blocked
  const blocked = wornCosmetics(profile).filter(locked)
  const first = blocked[0]
  const offer = first ? access(first, store).offer : undefined
  const points = store.state?.points ?? 0
  const matches = (keys: string[]) => {
    if (filter === 'Tout') return true
    const entries = keys.map((k) => access(k, store))
    if (filter === 'Gratuits') return entries.every((e) => !e.premium)
    if (filter === 'Premium') return entries.some((e) => e.premium)
    return entries.some((e) => e.owned || e.grade) && entries.every((e) => !e.blocked)
  }
  function select(next: Profile, slot: string) {
    choose(next.animal)
    wear(next.look ?? defaultLook)
    setCompare(false)
    setFocus(slot === 'style' ? 'full' : focusFor(slot))
    fail('')
  }
  function clearLocked() {
    let next: Profile = profile
    for (const key of blocked) {
      const slot = key.split(':')[0] as 'animal' | keyof typeof cosmetics
      const options = slot === 'animal' ? avatars : cosmetics[slot]
      const preferred = slot === 'animal' ? current.animal : (current.look ?? defaultLook)[slot]
      const fallback = [preferred, ...options].find((o) => !locked(slot + ':' + o))
      if (fallback) next = tryOn(next, slot + ':' + fallback)
    }
    select(next, 'animal')
  }
  async function unlock() {
    if (
      busy ||
      !offer ||
      !confirm(
        t('Acheter') + ' « ' + t(offer.name) + ' » — ' + offer.pricePoints + ' ' + t('pts') + ' ?',
      )
    )
      return
    setBusy(true)
    fail('')
    try {
      setShop(await request<ShopState>('shop/buy', { itemId: offer.id }))
    } catch {
      fail(t('Achat impossible pour le moment.'))
      await loadShop(authenticated)
    } finally {
      setBusy(false)
    }
  }
  function renderOptions(slot: 'animal' | keyof typeof cosmetics) {
    const options = slot === 'animal' ? avatars : cosmetics[slot]
    const keys = options.map((option) => slot + ':' + option).filter((key) => matches([key]))
    if (!keys.length) return null
    return (
      <section className="rack" data-slot={slot} key={slot}>
        <h3>{t(labels[slot])}</h3>
        <div className="rack-grid">
          {keys.map((key) => {
            const { premium, price, owned, grade, blocked } = access(key, store)
            const option = key.split(':')[1]
            const selected = (slot === 'animal' ? animal : look[slot]) === option
            const next = tryOn(profile, key)
            const status = owned
              ? t('Possédé')
              : grade
                ? t('Inclus')
                : price === 0 && blocked
                  ? t('À obtenir')
                  : premium
                    ? price
                      ? price + ' ' + t('pts')
                      : t('Réservé')
                    : t('Gratuit')
            const title = t(cosmeticName(key))
            return (
              <button
                disabled={busy}
                key={key}
                className="sample"
                data-premium={premium}
                data-status={status}
                aria-label={title}
                aria-description={status}
                aria-pressed={selected}
                title={title + ' · ' + status}
                onClick={() => select(next, slot)}
              >
                <CosmeticArt person={next} slot={slot} />
                {title}
                {selected && <Check />}
              </button>
            )
          })}
        </div>
      </section>
    )
  }
  const styles =
    tab !== 1
      ? []
      : ensembles
          .map(([title, values]) => {
            const next = {
              ...profile,
              look: { ...defaultLook, fur: look.fur, skin: look.skin, hair: look.hair, ...values },
            }
            const keys = wornCosmetics(next).slice(1)
            return { title, next, keys, premium: keys.some((k) => access(k, store).premium) }
          })
          .filter((style) => matches(style.keys))
  const rows = [...(tab === 0 ? ['animal' as const] : []), ...slots[tab]]
    .map(renderOptions)
    .filter(Boolean)
  const tones = isHuman(animal) ? humanColors(animal, look) : undefined
  const palette = tones ? (['skin', 'hair', ...dyes] as const) : (['fur', ...dyes] as const)
  function shuffle() {
    const free = <T extends string>(slot: string, list: readonly T[]) => {
      const open = list.filter((o) => !locked(slot + ':' + o))
      return random(open.length ? open : list)
    }
    setCompare(false)
    fail('')
    setFocus('full')
    choose(free('animal', avatars))
    wear({
      ...defaultLook,
      ...Object.fromEntries(
        Object.entries(cosmetics).map(([key, values]) => [key, free<string>(key, values)]),
      ),
      top: random(colors),
      accent: random(colors),
      hatColor: random(colors),
      sole: random(colors),
    })
  }
  async function save() {
    if (!result.success || busy || !store.loaded) return
    if (wornCosmetics(result.data).some(locked)) {
      fail(t('Certains éléments sont à débloquer dans la boutique ou avec un grade.'))
      return
    }
    setBusy(true)
    try {
      await saveAppearance(result.data)
      updateProfile(result.data)
      useEditor
        .getState()
        .notify(
          t(
            authenticated
              ? 'Avatar enregistré sur votre compte.'
              : 'Avatar enregistré sur cet appareil.',
          ),
        )
      close()
    } catch (e) {
      fail(
        (e as Error).message.includes('403')
          ? t('Certains éléments sont à débloquer dans la boutique ou avec un grade.')
          : t('Enregistrement impossible. Vérifiez votre connexion et votre session.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={t('Mon avatar')}
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="wardrobe">
        <div className="atelier-preview">
          <Mirror profile={compare ? current : profile} focus={focus} onFocus={setFocus}>
            <Button
              title={t('Comparer')}
              aria-label={t('Comparer')}
              aria-pressed={compare}
              onClick={() => setCompare(!compare)}
            >
              <Eye />
              <span>{t(compare ? 'Revenir' : 'Comparer')}</span>
            </Button>
            <Button
              title={t('Au hasard')}
              aria-label={t('Au hasard')}
              onClick={shuffle}
              disabled={!store.loaded || busy}
            >
              <Shuffle />
              <span>{t('Au hasard')}</span>
            </Button>
          </Mirror>
          {first && (
            <div className="trial">
              <strong role="status">
                {t('Essai')} · {t(cosmeticName(first))}
                {blocked.length > 1 ? ' +' + (blocked.length - 1) : ''}
              </strong>
              {offer ? (
                <Button
                  variant="outline"
                  onClick={unlock}
                  disabled={busy || points < (offer.pricePoints ?? 0)}
                >
                  {points < (offer.pricePoints ?? 0)
                    ? t('Manque') + ' ' + ((offer.pricePoints ?? 0) - points)
                    : offer.pricePoints
                      ? t('Acheter') + ' ' + offer.pricePoints
                      : t('Obtenir')}
                  {!!offer.pricePoints && ' ' + t('pts')}
                </Button>
              ) : (
                <span>{t(!authenticated ? 'Connexion requise' : 'Réservé')}</span>
              )}
              <button disabled={busy} onClick={clearLocked}>
                {t(blocked.length > 1 ? 'Tout retirer' : 'Retirer')}
              </button>
            </div>
          )}
        </div>
        <div className="customize">
          <div className="wardrobe-name">
            <label>
              {t('Pseudo de jeu')}
              <input
                maxLength={20}
                value={name}
                placeholder={t('Nom du siège')}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            {store.state && (
              <strong>
                <Coins />
                {points.toLocaleString()} {t('pts')}
              </strong>
            )}
          </div>
          <div className="wardrobe-nav">
            {groups.map((g, i) => (
              <button
                key={g}
                aria-pressed={i === tab}
                onClick={() => {
                  change(i)
                  setCompare(false)
                  setFocus('full')
                }}
              >
                {t(g)}
              </button>
            ))}
          </div>
          {tab !== 3 && (
            <div className="wardrobe-filters">
              {filters.map((f) => (
                <button key={f} aria-pressed={filter === f} onClick={() => filterBy(f)}>
                  {t(f)}
                </button>
              ))}
            </div>
          )}
          <div className="racks" key={tab + filter}>
            {tab === 1 && styles.length > 0 && (
              <section className="rack" data-slot="style">
                <h3>{t('Styles complets')}</h3>
                <div className="rack-grid">
                  {styles.map(({ title, next, premium, keys }) => (
                    <button
                      disabled={busy}
                      key={title}
                      className="sample"
                      data-premium={premium}
                      data-status={t(
                        premium ? 'Premium' : keys.some(locked) ? 'À obtenir' : 'Gratuit',
                      )}
                      aria-label={t(title)}
                      onClick={() => select(next, 'style')}
                    >
                      <CosmeticArt person={next} slot="style" />
                      {t(title)}
                    </button>
                  ))}
                </div>
              </section>
            )}
            {rows}
            {tab !== 3 && !rows.length && !(tab === 1 && styles.length) && (
              <div className="rack-empty">
                {t('Aucun élément dans cette catégorie.')}{' '}
                <button onClick={() => filterBy('Tout')}>{t('Tout afficher')}</button>
              </div>
            )}
            {tab === 3 &&
              palette.map((key) => {
                const swatches = key === 'skin' ? skinTones : key === 'hair' ? hairTones : colors
                const selected =
                  key === 'skin' || key === 'hair'
                    ? tones![key]
                    : key === 'fur' && !isHuman(animal)
                      ? (look.fur ?? naturalFur[animal])
                      : look[key]
                return (
                  <div key={key} className="dye-row">
                    <span>{t(labels[key])}</span>
                    {swatches.map((c) => (
                      <button
                        key={c}
                        type="button"
                        style={{ '--dye': c } as CSSProperties}
                        aria-label={t(labels[key]) + ' ' + c}
                        aria-pressed={selected === c}
                        onClick={() => {
                          setCompare(false)
                          wear({ ...look, [key]: c })
                        }}
                      >
                        {selected === c && <Check />}
                      </button>
                    ))}
                    <input
                      type="color"
                      value={selected}
                      aria-label={t(labels[key])}
                      onChange={(e) => {
                        setCompare(false)
                        wear({ ...look, [key]: e.target.value })
                      }}
                    />
                  </div>
                )
              })}
          </div>
          {error && <p role="alert">{error}</p>}
          <p>
            {t(
              authenticated
                ? 'Votre avatar vous suit dans tous les salons avec ce compte.'
                : 'Mode invité. Cet avatar reste sur cet appareil.',
            )}
          </p>
        </div>
      </div>
      <div className="outfit-actions">
        <Button
          onClick={() => {
            select(current, 'animal')
            rename(current.name)
            filterBy('Tout')
          }}
        >
          <RotateCcw />
          {t('Réinitialiser')}
        </Button>
        <Button
          variant="default"
          disabled={busy || !store.loaded || !!first || !result.success || compare}
          onClick={save}
        >
          <Check />
          {t('Appliquer')}
        </Button>
      </div>
    </Modal>
  )
}

export function MemberDialog({
  close,
  dress,
  workshop,
}: {
  close: () => void
  dress: () => void
  workshop?: () => void
}) {
  const { authenticated: member, profile, personalId } = useIdentity()
  const authenticated = !workshop && member
  const [create, setCreate] = useState(false),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState('')
  const [busy, start] = useState(false),
    [error, fail] = useState('')
  const [deleting, confirmDelete] = useState(false)
  async function remove() {
    if (busy || !password) return
    start(true)
    try {
      await request('account/delete', { password })
      if (useRoom.getState().room) leave()
      for (const seat of saved()) forget(seat.id)
      await readIdentity()
      close()
    } catch {
      fail(t('Suppression impossible. Vérifiez votre mot de passe.'))
    } finally {
      start(false)
    }
  }
  if (authenticated && deleting)
    return (
      <Modal title={t('Supprimer mon compte')} close={close}>
        <form
          className="member-form"
          onSubmit={(e) => {
            e.preventDefault()
            void remove()
          }}
        >
          <p>
            {t(
              'Cette action est définitive. Votre profil, vos projets, vos publications et votre salon personnel seront supprimés sur tous vos appareils.',
            )}
          </p>
          <label>
            {t('Mot de passe actuel')}
            <input
              autoComplete="current-password"
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button
            type="button"
            disabled={busy}
            onClick={() => {
              confirmDelete(false)
              setPassword('')
              fail('')
            }}
          >
            {t('Annuler')}
          </Button>
          <Button type="submit" variant="danger" disabled={busy || !password}>
            {t('Confirmer la suppression')}
          </Button>
        </form>
      </Modal>
    )
  async function submit() {
    if (busy) return
    start(true)
    fail('')
    try {
      if (authenticated) {
        await request('auth/sign-out', {})
        // Do not leave the owner connection open on a shared computer.
        if (personalId && useRoom.getState().room?.roomId === personalId) leave()
      } else
        await request(create ? 'auth/sign-up/email' : 'auth/sign-in/email', {
          email,
          password,
          ...(create ? { name: profile?.name || 'Joueur' } : {}),
        })
      const next = await readIdentity()
      if (next.unavailable || next.authenticated === authenticated) throw Error()
      if (create && profile) await saveAppearance({ ...profile, look: profile.look ?? defaultLook })
      if (!create) updateProfile(next.profile ?? { name: '', animal: 'fox', look: defaultLook })
      else if (profile) updateProfile({ ...profile, look: profile.look ?? defaultLook })
      if (workshop) workshop()
      else if (create) dress()
      else close()
    } catch {
      fail(
        t(
          create
            ? 'Création impossible. Vérifiez l’adresse et le mot de passe.'
            : 'Connexion impossible. Vérifiez vos identifiants et le serveur.',
        ),
      )
    } finally {
      start(false)
    }
  }
  return (
    <Modal
      title={t(authenticated ? 'Mon compte' : create ? 'Créer un compte' : 'Se connecter')}
      close={close}
    >
      <form
        className="member-form"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        {workshop && (
          <p>
            {t('Connectez-vous ou créez un compte pour ouvrir l’atelier et retrouver vos projets.')}
          </p>
        )}
        {authenticated ? (
          <>
            <p>{profile?.name || t('Joueur')}</p>
            <Button type="button" variant="outline" onClick={dress}>
              <Shirt />
              {t('Mon avatar')}
            </Button>
            <ProgressCard close={close} />
            <AdminLink />
          </>
        ) : (
          <>
            <label>
              {t('Adresse e-mail')}
              <input
                autoComplete="email"
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              {t('Mot de passe')}
              <input
                required
                minLength={create ? 10 : 1}
                autoComplete={create ? 'new-password' : 'current-password'}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <p>
              {t(
                create
                  ? 'Utilisez au moins 10 caractères pour créer un compte.'
                  : 'Retrouvez votre avatar dans tous vos salons.',
              )}
            </p>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {(!authenticated || playerOnly) && <LegalLinks compact />}
        <Button variant="default" type="submit" disabled={busy}>
          {authenticated && <LogOut />}
          {t(authenticated ? 'Déconnexion' : create ? 'Créer mon compte' : 'Se connecter')}
        </Button>
        {authenticated && (
          <Button
            variant="ghost"
            type="button"
            disabled={busy}
            onClick={() => {
              setPassword('')
              fail('')
              confirmDelete(true)
            }}
          >
            {t('Supprimer mon compte')}
          </Button>
        )}
        {!authenticated && (
          <Button
            type="button"
            disabled={busy}
            onClick={() => {
              setCreate(!create)
              fail('')
            }}
          >
            {t(create ? 'J’ai déjà un compte' : 'Créer un compte')}
          </Button>
        )}
      </form>
    </Modal>
  )
}

// Only shown to administrators. The server checks the role again on every admin request.
function AdminLink() {
  const [admin, setAdmin] = useState(false)
  useEffect(() => {
    if (playerOnly) return
    let live = true
    fetch('/api/admin/me', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { admin: false }))
      .then((r: { admin?: boolean }) => live && setAdmin(!!r.admin))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  if (!admin) return null
  return (
    <Button type="button" variant="outline" onClick={() => window.open('/#/admin', '_blank')}>
      <Shield />
      Administration
    </Button>
  )
}
