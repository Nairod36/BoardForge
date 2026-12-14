import { playerOnly } from './platform'
import { LegalLinks } from './LegalLinks'
import { Portrait } from './Portrait'
import { useEffect, useState, type CSSProperties } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  RotateCcw,
  LogOut,
  Shirt,
  Shield,
} from 'lucide-react'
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
} from '@tableverse/game-schema'
import { loadShop, lockOf, useShop } from './shopStore'
import { ProgressCard } from './Progress'
import './shop.css'
import { AvatarPreview } from '@tableverse/renderer'
import { useEditor } from '@tableverse/editor'
import { Modal, Button, Icon } from './controls'
import { leave, useRoom, updateProfile, saved, forget } from './Rooms'
import { request } from './Projects'
import { readIdentity, useIdentity, saveAppearance } from './identity'
import { translate as t } from './i18n'

const portraits = {
  fox: 'Renard',
  panda: 'Panda',
  rabbit: 'Lapin',
  cat: 'Chat',
  bear: 'Ours',
  koala: 'Koala',
  raccoon: 'Raton',
  deer: 'Faon',
  boy: 'Garçon',
  girl: 'Fille',
}
const labels = {
  eyes: 'Yeux',
  marking: 'Joues',
  hat: 'Couvre-chef',
  eyewear: 'Lunettes',
  outfit: 'Haut',
  neck: 'Accessoire',
  shoes: 'Chaussures',
  fur: 'Pelage',
  skin: 'Peau',
  hair: 'Cheveux',
  iris: 'Iris',
  top: 'Tissu',
  accent: 'Détails',
  hatColor: 'Couleur du chapeau',
  pants: 'Pantalon',
  sole: 'Couleur des chaussures',
}
const choices = {
  round: 'Ronds',
  happy: 'Joyeux',
  sleepy: 'Endormis',
  star: 'Étoiles',
  blush: 'Rosées',
  freckles: 'Taches de rousseur',
  stripes: 'Rayures',
  plain: 'Uni',
  none: 'Aucun',
  beanie: 'Bonnet',
  cap: 'Casquette',
  crown: 'Couronne',
  wizard: 'Chapeau de mage',
  flower: 'Fleur',
  shades: 'Solaires',
  visor: 'Visière',
  sweater: 'Pull',
  hoodie: 'Sweat à capuche',
  varsity: 'Blouson',
  royal: 'Cape royale',
  sailor: 'Marinière',
  scarf: 'Écharpe',
  bow: 'Nœud papillon',
  medal: 'Médaille',
  sneakers: 'Baskets',
  boots: 'Bottes',
}
const ensembles: [string, Partial<Look>][] = [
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

export function PortraitEditor({ current, close }: { current: Profile; close: () => void }) {
  const { authenticated } = useIdentity()
  const [name, rename] = useState(current.name),
    [animal, choose] = useState(current.animal)
  const [look, wear] = useState<Look>(current.look ?? defaultLook)
  const [tab, change] = useState(0),
    [angle, turn] = useState(0.16)
  const [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  const result = Profile.safeParse({ name, animal, look })
  const store = useShop()
  useEffect(() => {
    void loadShop(authenticated)
  }, [authenticated])
  // Locked cosmetics can be tried on; saving them requires the item or the grade.
  const locked = (key: string) => !!lockOf(key, store)
  const lockTitle = (key: string) =>
    locked(key) ? t('À débloquer dans la boutique ou avec un grade') : undefined
  const tones = isHuman(animal) ? humanColors(animal, look) : undefined
  const palette = tones ? (['skin', 'hair', ...dyes] as const) : (['fur', ...dyes] as const)
  function shuffle() {
    const free = <T extends string>(slot: string, list: readonly T[]) => {
      const open = list.filter((o) => !locked(slot + ':' + o))
      return random(open.length ? open : list)
    }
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
    if (!result.success || busy) return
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
        <div className="mirror">
          <AvatarPreview profile={{ animal, name, look }} angle={angle} />
          <div className="mirror-controls">
            <Icon title={t('Tourner à gauche')} onClick={() => turn(angle - 0.45)}>
              <ChevronLeft />
            </Icon>
            <Button onClick={shuffle}>
              <Shuffle />
              {t('Au hasard')}
            </Button>
            <Icon title={t('Tourner à droite')} onClick={() => turn(angle + 0.45)}>
              <ChevronRight />
            </Icon>
          </div>
        </div>
        <div className="customize">
          <label>
            {t('Pseudo de jeu')}
            <input
              maxLength={20}
              value={name}
              placeholder={t('Nom du siège')}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <div className="subnav">
            {groups.map((g, i) => (
              <button key={g} aria-pressed={i === tab} onClick={() => change(i)}>
                {t(g)}
              </button>
            ))}
          </div>
          {tab === 0 && (
            <div className="animals">
              {avatars.map((a) => (
                <button
                  key={a}
                  className={locked('animal:' + a) ? 'cosmetic-lock' : undefined}
                  title={lockTitle('animal:' + a)}
                  aria-pressed={a === animal}
                  onClick={() => {
                    choose(a)
                    wear({ ...look, fur: a === animal ? look.fur : undefined })
                  }}
                >
                  <Portrait person={{ animal: a }} />
                  {t(portraits[a])}
                </button>
              ))}
            </div>
          )}
          {tab === 1 && (
            <fieldset className="looks">
              <legend>{t('Styles complets')}</legend>
              {ensembles.map(([title, v]) => (
                <button
                  key={title}
                  onClick={() =>
                    wear({ ...defaultLook, fur: look.fur, skin: look.skin, hair: look.hair, ...v })
                  }
                >
                  <Portrait
                    person={{
                      animal,
                      look: {
                        ...defaultLook,
                        fur: look.fur,
                        skin: look.skin,
                        hair: look.hair,
                        ...v,
                      },
                    }}
                  />
                  {t(title)}
                </button>
              ))}
            </fieldset>
          )}
          {slots[tab].map((slot) => (
            <fieldset key={slot}>
              <legend>{t(labels[slot])}</legend>
              {cosmetics[slot].map((option) => (
                <button
                  key={option}
                  className={locked(slot + ':' + option) ? 'cosmetic-lock' : undefined}
                  title={lockTitle(slot + ':' + option)}
                  aria-pressed={look[slot] === option}
                  onClick={() => wear({ ...look, [slot]: option })}
                >
                  {t(slot === 'eyewear' && option === 'round' ? 'Rondes' : choices[option])}
                </button>
              ))}
            </fieldset>
          ))}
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
                      onClick={() => wear({ ...look, [key]: c })}
                    >
                      {selected === c && <Check />}
                    </button>
                  ))}
                  <input
                    type="color"
                    value={selected}
                    aria-label={t(labels[key])}
                    onChange={(e) => wear({ ...look, [key]: e.target.value })}
                  />
                </div>
              )
            })}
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
            choose('fox')
            wear(defaultLook)
            turn(0.16)
          }}
        >
          <RotateCcw />
          {t('Réinitialiser')}
        </Button>
        <Button variant="default" disabled={busy || !result.success} onClick={save}>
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
