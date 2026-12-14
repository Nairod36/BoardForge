import { useEffect, useState } from 'react'
import { Coins, Crown, Lock, LockOpen, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import {
  cosmeticCatalog,
  type Grade,
  type ShopItem,
  type ShopSettings,
  type ProgressSettings,
  levelOf,
} from '@tableverse/game-schema'
import { Button } from './controls'
import { CosmeticArt } from './CosmeticArt'
import { tryOn, cosmeticName, labels } from './cosmetics'
import { GradeBadge } from './Shop'
import { call } from './adminApi'

type Flash = (text: string) => void
type GradeRow = Grade & { _count: { users: number } }
type ItemRow = ShopItem & { grade: { name: string; color: string } | null }
const kindLabel = { grade: 'Grade', cosmetic: 'Skin', points: 'Pack de points' } as const
const date = (value: string) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })

function useLoad<T>(route: string) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const load = () =>
    call<T>(route)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e: Error) => setError(e.message))
  useEffect(() => void load(), [route])
  return { data, error, load }
}
async function run(flash: Flash, fn: () => Promise<unknown>, done: string, after?: () => unknown) {
  try {
    await fn()
    flash(done)
    await after?.()
  } catch (e) {
    flash((e as Error).message)
  }
}
export function CosmeticPreview({ value }: { value: string }) {
  return (
    <CosmeticArt person={tryOn({ name: '', animal: 'fox' }, value)} slot={value.split(':')[0]} />
  )
}

// ——— Shop: opening, daily bonus and catalogue ———

const emptyItem: Omit<ShopItem, 'id'> = {
  kind: 'cosmetic',
  name: '',
  description: '',
  pricePoints: 100,
  priceCents: null,
  currency: 'EUR',
  gradeId: null,
  durationDays: null,
  cosmeticKey: null,
  points: null,
  active: false,
  sort: 0,
}

export function ShopTab({ flash }: { flash: Flash }) {
  const settings = useLoad<ShopSettings & { payments: boolean }>('shop/settings')
  const items = useLoad<ItemRow[]>('shop/items')
  const grades = useLoad<GradeRow[]>('grades')
  const [edit, setEdit] = useState<Partial<ShopItem> & Omit<ShopItem, 'id'>>()
  const [daily, setDaily] = useState('')
  useEffect(() => {
    if (settings.data) setDaily(String(settings.data.dailyPoints))
  }, [settings.data])
  const s = settings.data
  const saveSettings = (next: ShopSettings) =>
    run(flash, () => call('shop/settings', next), 'Réglages enregistrés.', settings.load)
  return (
    <>
      <header>
        <h1>Boutique</h1>
      </header>
      {(settings.error || items.error) && (
        <p className="admin-error">{settings.error || items.error}</p>
      )}
      {s && (
        <div className="admin-panel">
          <div className="admin-switch">
            <div>
              <strong>{s.enabled ? 'Boutique ouverte' : 'Boutique fermée'}</strong>
              <small>
                {s.enabled
                  ? 'Les joueurs connectés voient la boutique et peuvent acheter.'
                  : 'Seuls les administrateurs voient la boutique (aperçu).'}
              </small>
            </div>
            <Button
              variant={s.enabled ? 'danger' : 'default'}
              onClick={() => {
                if (
                  confirm(s.enabled ? 'Fermer la boutique ?' : 'Ouvrir la boutique aux joueurs ?')
                )
                  void saveSettings({ enabled: !s.enabled, dailyPoints: s.dailyPoints })
              }}
            >
              {s.enabled ? 'Fermer' : 'Ouvrir'}
            </Button>
          </div>
          <label className="admin-inline">
            Bonus quotidien (points / jour, 0 = désactivé)
            <input type="number" min={0} value={daily} onChange={(e) => setDaily(e.target.value)} />
            <Button
              variant="outline"
              size="small"
              onClick={() =>
                void saveSettings({
                  enabled: s.enabled,
                  dailyPoints: Math.max(0, Number(daily) || 0),
                })
              }
            >
              <Save /> Enregistrer
            </Button>
          </label>
          <small className="admin-note">
            Paiement en argent réel : {s.payments ? 'actif' : 'non configuré'}. Les packs de points
            restent affichés « Bientôt » tant qu’aucun moyen de paiement n’est branché.
          </small>
        </div>
      )}
      <header>
        <h2>Articles</h2>
        <Button variant="default" onClick={() => setEdit({ ...emptyItem })}>
          <Plus /> Nouvel article
        </Button>
      </header>
      {edit && (
        <ItemForm
          value={edit}
          grades={grades.data ?? []}
          cancel={() => setEdit(undefined)}
          save={(item) =>
            run(
              flash,
              () => call('shop/items', item),
              'Article enregistré.',
              async () => {
                setEdit(undefined)
                await items.load()
              },
            )
          }
        />
      )}
      <table className="admin-table">
        <thead>
          <tr>
            <th />
            <th>Article</th>
            <th>Type</th>
            <th>Contenu</th>
            <th>Prix</th>
            <th>État</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.data?.length === 0 && (
            <tr>
              <td colSpan={7}>Aucun article. Créez des grades et choisissez des skins d’abord.</td>
            </tr>
          )}
          {items.data?.map((item) => (
            <tr key={item.id} className={item.active ? '' : 'muted'}>
              <td className="admin-thumb">
                {item.cosmeticKey ? (
                  <CosmeticPreview value={item.cosmeticKey} />
                ) : item.grade ? (
                  <Crown />
                ) : (
                  <Coins />
                )}
              </td>
              <td>
                <strong>{item.name}</strong>
                {item.description && <small>{item.description}</small>}
              </td>
              <td>{kindLabel[item.kind]}</td>
              <td>
                {item.kind === 'grade' && item.grade ? (
                  <>
                    <GradeBadge grade={item.grade} />{' '}
                    <small>{item.durationDays ? item.durationDays + ' jours' : 'permanent'}</small>
                  </>
                ) : item.kind === 'cosmetic' ? (
                  <code>{item.cosmeticKey}</code>
                ) : (
                  (item.points?.toLocaleString() ?? 0) + ' points'
                )}
              </td>
              <td>
                {item.kind === 'points'
                  ? ((item.priceCents ?? 0) / 100).toLocaleString(undefined, {
                      style: 'currency',
                      currency: item.currency,
                    })
                  : (item.pricePoints ?? 0).toLocaleString() + ' pts'}
              </td>
              <td>{item.active ? 'En vente' : 'Brouillon'}</td>
              <td className="admin-actions">
                <Button
                  size="small"
                  variant="outline"
                  title="Modifier"
                  onClick={() => setEdit(item)}
                >
                  <Pencil />
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  title="Supprimer"
                  onClick={() =>
                    confirm('Supprimer « ' + item.name + ' » ?') &&
                    void run(
                      flash,
                      () => call(`shop/items/${item.id}/delete`, {}),
                      'Article supprimé.',
                      items.load,
                    )
                  }
                >
                  <Trash2 />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function ItemForm({
  value,
  grades,
  cancel,
  save,
}: {
  value: Partial<ShopItem> & Omit<ShopItem, 'id'>
  grades: GradeRow[]
  cancel: () => void
  save: (item: Partial<ShopItem> & Omit<ShopItem, 'id'>) => void
}) {
  const [item, setItem] = useState(value)
  const set = (patch: Partial<ShopItem>) => setItem((i) => ({ ...i, ...patch }))
  const num = (v: string) => (v === '' ? null : Math.max(0, Math.round(Number(v)) || 0))
  return (
    <form
      className="admin-form"
      onSubmit={(e) => {
        e.preventDefault()
        save(item)
      }}
    >
      <label>
        Type
        <select
          value={item.kind}
          onChange={(e) => set({ kind: e.target.value as ShopItem['kind'] })}
        >
          <option value="cosmetic">Skin (payé en points)</option>
          <option value="grade">Grade (payé en points)</option>
          <option value="points">Pack de points (argent réel)</option>
        </select>
      </label>
      <label>
        Nom
        <input
          required
          maxLength={60}
          value={item.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </label>
      <label className="wide">
        Description
        <input
          maxLength={400}
          value={item.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </label>
      {item.kind === 'cosmetic' && item.cosmeticKey && (
        <div className="shop-visual">
          <CosmeticPreview value={item.cosmeticKey} />
        </div>
      )}
      {item.kind === 'cosmetic' && (
        <label>
          Skin
          <select
            required
            value={item.cosmeticKey ?? ''}
            onChange={(e) => set({ cosmeticKey: e.target.value || null })}
          >
            <option value="">— choisir —</option>
            {cosmeticCatalog.map((k) => (
              <option key={k} value={k}>
                {cosmeticName(k)} · {k}
              </option>
            ))}
          </select>
        </label>
      )}
      {item.kind === 'grade' && (
        <>
          <label>
            Grade
            <select
              required
              value={item.gradeId ?? ''}
              onChange={(e) => set({ gradeId: e.target.value || null })}
            >
              <option value="">— choisir —</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Durée en jours (vide = permanent)
            <input
              type="number"
              min={1}
              value={item.durationDays ?? ''}
              onChange={(e) => set({ durationDays: num(e.target.value) || null })}
            />
          </label>
        </>
      )}
      {item.kind === 'points' ? (
        <>
          <label>
            Points crédités
            <input
              required
              type="number"
              min={1}
              value={item.points ?? ''}
              onChange={(e) => set({ points: num(e.target.value) })}
            />
          </label>
          <label>
            Prix (centimes)
            <input
              required
              type="number"
              min={1}
              value={item.priceCents ?? ''}
              onChange={(e) => set({ priceCents: num(e.target.value) })}
            />
          </label>
          <label>
            Devise
            <select
              value={item.currency}
              onChange={(e) => set({ currency: e.target.value as ShopItem['currency'] })}
            >
              <option>EUR</option>
              <option>USD</option>
            </select>
          </label>
        </>
      ) : (
        <label>
          Prix en points
          <input
            required
            type="number"
            min={0}
            value={item.pricePoints ?? ''}
            onChange={(e) => set({ pricePoints: num(e.target.value) })}
          />
        </label>
      )}
      <label>
        Ordre d’affichage
        <input
          type="number"
          min={0}
          value={item.sort}
          onChange={(e) => set({ sort: num(e.target.value) ?? 0 })}
        />
      </label>
      <label className="admin-check">
        <input
          type="checkbox"
          checked={item.active}
          onChange={(e) => set({ active: e.target.checked })}
        />
        En vente
      </label>
      <div className="admin-actions wide">
        <Button type="button" variant="ghost" onClick={cancel}>
          Annuler
        </Button>
        <Button type="submit" variant="default">
          <Save /> Enregistrer
        </Button>
      </div>
    </form>
  )
}

// ——— Grades ———

const emptyGrade: Grade = {
  id: '',
  name: '',
  color: '#f5b400',
  rank: 10,
  bonusPercent: 0,
  dailyBonus: 0,
}
export function GradesTab({ flash }: { flash: Flash }) {
  const grades = useLoad<GradeRow[]>('grades')
  const [edit, setEdit] = useState<Grade & { isNew?: boolean }>()
  return (
    <>
      <header>
        <h1>Grades</h1>
        <Button variant="default" onClick={() => setEdit({ ...emptyGrade, isNew: true })}>
          <Plus /> Nouveau grade
        </Button>
      </header>
      <p className="admin-note">
        Un grade affiche un badge coloré à côté du pseudo et donne des avantages : un bonus en % sur
        les points gagnés et des points en plus chaque jour. Le rang décide du grade le plus élevé :
        un joueur ne peut pas acheter un grade de rang inférieur au sien.
      </p>
      {grades.error && <p className="admin-error">{grades.error}</p>}
      {edit && (
        <form
          className="admin-form"
          onSubmit={(e) => {
            e.preventDefault()
            const { isNew: _, ...grade } = edit
            void run(
              flash,
              () => call('grades', grade),
              'Grade enregistré.',
              async () => {
                setEdit(undefined)
                await grades.load()
              },
            )
          }}
        >
          <label>
            Identifiant (a-z, 0-9, -)
            <input
              required
              pattern="[a-z0-9\-]{2,32}"
              disabled={!edit.isNew}
              value={edit.id}
              onChange={(e) => setEdit({ ...edit, id: e.target.value.toLowerCase() })}
            />
          </label>
          <label>
            Nom affiché
            <input
              required
              maxLength={24}
              value={edit.name}
              onChange={(e) => setEdit({ ...edit, name: e.target.value })}
            />
          </label>
          <label>
            Couleur
            <input
              type="color"
              value={edit.color}
              onChange={(e) => setEdit({ ...edit, color: e.target.value })}
            />
          </label>
          <label>
            Rang
            <input
              type="number"
              min={0}
              max={1000}
              value={edit.rank}
              onChange={(e) => setEdit({ ...edit, rank: Number(e.target.value) || 0 })}
            />
          </label>
          <label>
            Bonus de points (%)
            <input
              type="number"
              min={0}
              max={1000}
              value={edit.bonusPercent}
              onChange={(e) => setEdit({ ...edit, bonusPercent: Number(e.target.value) || 0 })}
            />
          </label>
          <label>
            Points en plus par jour
            <input
              type="number"
              min={0}
              value={edit.dailyBonus}
              onChange={(e) => setEdit({ ...edit, dailyBonus: Number(e.target.value) || 0 })}
            />
          </label>
          <div className="admin-actions wide">
            <span>
              Aperçu : <GradeBadge grade={{ name: edit.name || 'Grade', color: edit.color }} />
            </span>
            <Button type="button" variant="ghost" onClick={() => setEdit(undefined)}>
              Annuler
            </Button>
            <Button type="submit" variant="default">
              <Save /> Enregistrer
            </Button>
          </div>
        </form>
      )}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Grade</th>
            <th>Identifiant</th>
            <th>Rang</th>
            <th>Bonus</th>
            <th>Bonus / jour</th>
            <th>Membres</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {grades.data?.length === 0 && (
            <tr>
              <td colSpan={7}>Aucun grade pour l’instant.</td>
            </tr>
          )}
          {grades.data?.map((g) => (
            <tr key={g.id}>
              <td>
                <GradeBadge grade={g} />
              </td>
              <td>
                <code>{g.id}</code>
              </td>
              <td>{g.rank}</td>
              <td>+{g.bonusPercent} %</td>
              <td>+{g.dailyBonus}</td>
              <td>{g._count.users}</td>
              <td className="admin-actions">
                <Button size="small" variant="outline" title="Modifier" onClick={() => setEdit(g)}>
                  <Pencil />
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  title="Supprimer"
                  onClick={() =>
                    confirm(
                      'Supprimer le grade « ' +
                        g.name +
                        ' » ? Les membres le perdent et ses articles sont retirés.',
                    ) &&
                    void run(
                      flash,
                      () => call(`grades/${g.id}/delete`, {}),
                      'Grade supprimé.',
                      grades.load,
                    )
                  }
                >
                  <Trash2 />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

// ——— Skins: which cosmetics are free, sold or reserved to grades ———

type SkinRow = { key: string; locked: boolean; gradeIds: string[]; owners: number }
export function SkinsTab({ flash }: { flash: Flash }) {
  const [category, setCategory] = useState('Tout')
  const skins = useLoad<SkinRow[]>('cosmetics')
  const grades = useLoad<GradeRow[]>('grades')
  const save = (row: SkinRow, patch: Partial<SkinRow>) => {
    const next = { ...row, ...patch }
    void run(
      flash,
      () => call('cosmetics', { key: next.key, locked: next.locked, gradeIds: next.gradeIds }),
      next.locked ? 'Skin verrouillé.' : 'Skin gratuit.',
      skins.load,
    )
  }
  const visible = skins.data?.filter(
    (s) => category === 'Tout' || s.locked === (category === 'Verrouillés'),
  )
  const slots = [...new Set(visible?.map((s) => s.key.split(':')[0]))]
  return (
    <>
      <header>
        <h1>Skins</h1>
        <select
          aria-label="Accès aux skins"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {['Tout', 'Gratuits', 'Verrouillés'].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </header>
      <p className="admin-note">
        Un skin libre est disponible pour tout le monde. Un skin verrouillé s’obtient en l’achetant
        (créez un article dans Boutique), s’il est offert depuis la fiche d’un joueur, ou s’il est
        inclus dans un grade coché ici. Les nouveaux skins devront d’abord être dessinés dans le
        rendu 3D avant d’apparaître dans cette liste.
      </p>
      {skins.error && <p className="admin-error">{skins.error}</p>}
      {slots.map((slot) => (
        <div key={slot}>
          <h2>{labels[slot as keyof typeof labels] ?? slot}</h2>
          <div className="admin-skins">
            {visible
              ?.filter((s) => s.key.startsWith(slot + ':'))
              .map((s) => (
                <article key={s.key} className={s.locked ? 'locked' : ''}>
                  <CosmeticPreview value={s.key} />
                  <div>
                    <strong title={s.key}>{cosmeticName(s.key)}</strong>
                    <small>
                      {s.locked ? 'Verrouillé' : 'Libre'}
                      {s.owners ? ' · ' + s.owners + ' possesseur(s)' : ''}
                    </small>
                    {s.locked && !!grades.data?.length && (
                      <div className="admin-grades">
                        {grades.data.map((g) => (
                          <label key={g.id} title="Inclus avec ce grade">
                            <input
                              type="checkbox"
                              checked={s.gradeIds.includes(g.id)}
                              onChange={(e) =>
                                save(s, {
                                  gradeIds: e.target.checked
                                    ? [...s.gradeIds, g.id]
                                    : s.gradeIds.filter((id) => id !== g.id),
                                })
                              }
                            />
                            {g.name}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    size="small"
                    variant={s.locked ? 'active' : 'outline'}
                    title={s.locked ? 'Rendre libre' : 'Verrouiller'}
                    onClick={() => save(s, { locked: !s.locked })}
                  >
                    {s.locked ? <Lock /> : <LockOpen />}
                  </Button>
                </article>
              ))}
          </div>
        </div>
      ))}
    </>
  )
}

// ——— One account ———

type Detail = {
  id: string
  name: string
  email: string
  role: string
  points: number
  xp: number
  progress: { gameKey: string; name: string; xp: number; played: number; won: number }[]
  gradeId: string | null
  gradeExpires: string | null
  activeGrade: boolean
  grade: { id: string; name: string; color: string } | null
  cosmetics: { key: string; source: string; createdAt: string }[]
  pointsLog: {
    id: string
    delta: number
    balance: number
    reason: string
    note: string
    createdAt: string
  }[]
}
const reasons: Record<string, string> = {
  admin: 'Admin',
  daily: 'Bonus du jour',
  play: 'Partie',
  purchase: 'Achat',
  shop: 'Boutique',
  refund: 'Remboursement',
}
export function UserPanel({
  id,
  display,
  close,
  flash,
}: {
  id: string
  display: string
  close: () => void
  flash: Flash
}) {
  const user = useLoad<Detail>('users/' + encodeURIComponent(id))
  const grades = useLoad<GradeRow[]>('grades')
  const [delta, setDelta] = useState('')
  const [note, setNote] = useState('')
  const [grade, setGrade] = useState('')
  const [days, setDays] = useState('')
  const [skin, setSkin] = useState('')
  const u = user.data
  useEffect(() => {
    if (u) setGrade(u.activeGrade ? (u.gradeId ?? '') : '')
  }, [u])
  const base = 'users/' + encodeURIComponent(id)
  return (
    <div className="admin-overlay" onClick={close}>
      <aside className="admin-drawer" onClick={(e) => e.stopPropagation()}>
        <header>
          <div>
            <h2>{display}</h2>
            {u && <small>{u.email}</small>}
          </div>
          <Button variant="ghost" size="icon" title="Fermer" onClick={close}>
            <X />
          </Button>
        </header>
        {user.error && <p className="admin-error">{user.error}</p>}
        {u && (
          <>
            <section>
              <h3>
                <Coins /> {u.points.toLocaleString()} points
              </h3>
              <form
                className="admin-inline"
                onSubmit={(e) => {
                  e.preventDefault()
                  const n = Math.round(Number(delta))
                  if (!n) return
                  void run(
                    flash,
                    () => call(base + '/points', { delta: n, note }),
                    'Points mis à jour.',
                    () => {
                      setDelta('')
                      setNote('')
                      return user.load()
                    },
                  )
                }}
              >
                <input
                  type="number"
                  placeholder="+100 ou -50"
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                />
                <input
                  placeholder="Motif (optionnel)"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <Button type="submit" size="small" variant="default">
                  Appliquer
                </Button>
              </form>
            </section>
            <section>
              <h3>
                <Crown /> Grade{' '}
                {u.grade && u.activeGrade ? (
                  <>
                    <GradeBadge grade={u.grade} />{' '}
                    <small>
                      {u.gradeExpires
                        ? 'jusqu’au ' + new Date(u.gradeExpires).toLocaleDateString()
                        : 'permanent'}
                    </small>
                  </>
                ) : (
                  <small>aucun</small>
                )}
              </h3>
              <form
                className="admin-inline"
                onSubmit={(e) => {
                  e.preventDefault()
                  void run(
                    flash,
                    () =>
                      call(base + '/grade', {
                        gradeId: grade || null,
                        days: grade && Number(days) > 0 ? Math.round(Number(days)) : null,
                      }),
                    'Grade mis à jour.',
                    user.load,
                  )
                }}
              >
                <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                  <option value="">Aucun grade</option>
                  {grades.data?.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Jours (vide = permanent)"
                  value={days}
                  disabled={!grade}
                  onChange={(e) => setDays(e.target.value)}
                />
                <Button type="submit" size="small" variant="default">
                  Appliquer
                </Button>
              </form>
            </section>
            <section>
              <h3>
                Niveau {levelOf(u.xp).level} <small>{u.xp.toLocaleString()} XP</small>
              </h3>
              <div className="admin-owned">
                {u.progress.map((g) => (
                  <span key={g.gameKey} title={g.played + ' parties · ' + g.won + ' victoires'}>
                    <span className="admin-level">{levelOf(g.xp).level}</span>
                    {g.name}
                  </span>
                ))}
                {!u.progress.length && <small>Aucune partie récompensée.</small>}
              </div>
            </section>
            <section>
              <h3>Skins possédés ({u.cosmetics.length})</h3>
              <div className="admin-owned">
                {u.cosmetics.map((c) => (
                  <span key={c.key} title={'Source : ' + c.source + ' · ' + date(c.createdAt)}>
                    <CosmeticPreview value={c.key} />
                    {c.key}
                    <button
                      title="Retirer"
                      onClick={() =>
                        void run(
                          flash,
                          () => call(base + '/cosmetics', { key: c.key, owned: false }),
                          'Skin retiré.',
                          user.load,
                        )
                      }
                    >
                      <X />
                    </button>
                  </span>
                ))}
                {!u.cosmetics.length && <small>Aucun.</small>}
              </div>
              <form
                className="admin-inline"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (skin)
                    void run(
                      flash,
                      () => call(base + '/cosmetics', { key: skin, owned: true }),
                      'Skin offert.',
                      user.load,
                    )
                }}
              >
                <select value={skin} onChange={(e) => setSkin(e.target.value)}>
                  <option value="">— offrir un skin —</option>
                  {cosmeticCatalog
                    .filter((k) => !u.cosmetics.some((c) => c.key === k))
                    .map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                </select>
                <Button type="submit" size="small" variant="outline" disabled={!skin}>
                  Offrir
                </Button>
              </form>
            </section>
            <section>
              <h3>Historique des points</h3>
              <table className="admin-table">
                <tbody>
                  {u.pointsLog.map((l) => (
                    <tr key={l.id}>
                      <td>{date(l.createdAt)}</td>
                      <td className={l.delta < 0 ? 'admin-alert' : 'admin-gain'}>
                        {l.delta > 0 ? '+' : ''}
                        {l.delta}
                      </td>
                      <td>{l.balance}</td>
                      <td>
                        {reasons[l.reason] ?? l.reason}
                        {l.note && <small>{l.note}</small>}
                      </td>
                    </tr>
                  ))}
                  {!u.pointsLog.length && (
                    <tr>
                      <td>Aucun mouvement.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          </>
        )}
      </aside>
    </div>
  )
}

// ——— Progression: rewards and leaderboards ———

type Board = {
  rows: {
    id: string
    name: string
    alias: string | null
    xp: number
    level: number
    played?: number
    won?: number
  }[]
  games: { gameKey: string; name: string; players: number; played: number }[]
}
const settingFields: [keyof ProgressSettings, string][] = [
  ['playXp', 'XP par partie terminée'],
  ['winXp', 'XP en plus par victoire'],
  ['playPoints', 'Points par partie terminée'],
  ['winPoints', 'Points en plus par victoire'],
  ['dailyGames', 'Parties récompensées max. par jour'],
  ['minPlayers', 'Joueurs minimum (robots compris)'],
  ['botPercent', '% des gains contre des robots (0 = aucun)'],
]
export function ProgressTab({ flash }: { flash: Flash }) {
  const settings = useLoad<ProgressSettings>('progress/settings')
  const [game, setGame] = useState('')
  const board = useLoad<Board>(
    'progress/leaderboard' + (game ? '?game=' + encodeURIComponent(game) : ''),
  )
  const [form, setForm] = useState<ProgressSettings>()
  useEffect(() => {
    if (settings.data) setForm(settings.data)
  }, [settings.data])
  return (
    <>
      <header>
        <h1>Progression</h1>
      </header>
      <p className="admin-note">
        Chaque compte a un niveau global et un niveau par jeu, gagnés à la fin des parties en ligne.
        Seuls les jeux publiés (catalogue ou communauté publique) comptent, avec un nombre minimum
        de joueurs connectés, pour éviter les parties jouées seul. Les points gagnés profitent du
        bonus de grade. Un niveau coûte 100 XP, puis 50 XP de plus à chaque niveau.
      </p>
      {settings.error && <p className="admin-error">{settings.error}</p>}
      {form && (
        <form
          className="admin-form"
          onSubmit={(e) => {
            e.preventDefault()
            void run(
              flash,
              () => call('progress/settings', form),
              'Réglages enregistrés.',
              settings.load,
            )
          }}
        >
          <label className="admin-check wide">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            />
            Récompenser les parties (XP, niveaux et points)
          </label>
          {settingFields.map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={key === 'minPlayers' ? 1 : 0}
                value={form[key] as number}
                onChange={(e) =>
                  setForm({ ...form, [key]: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                }
              />
            </label>
          ))}
          <div className="admin-actions wide">
            <Button type="submit" variant="default">
              <Save /> Enregistrer
            </Button>
          </div>
        </form>
      )}
      <header>
        <h2>Classement</h2>
        <select value={game} onChange={(e) => setGame(e.target.value)}>
          <option value="">Niveau global</option>
          {board.data?.games.map((g) => (
            <option key={g.gameKey} value={g.gameKey}>
              {g.name} ({g.played} parties)
            </option>
          ))}
        </select>
      </header>
      <table className="admin-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Joueur</th>
            <th>Niveau</th>
            <th>XP</th>
            {game && (
              <>
                <th>Parties</th>
                <th>Victoires</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {board.data?.rows.length === 0 && (
            <tr>
              <td colSpan={6}>Personne n’a encore gagné d’expérience.</td>
            </tr>
          )}
          {board.data?.rows.map((r, i) => (
            <tr key={r.id}>
              <td>{i + 1}</td>
              <td>{r.alias || r.name}</td>
              <td>
                <span className="admin-level">{r.level}</span>
              </td>
              <td>{r.xp.toLocaleString()}</td>
              {game && (
                <>
                  <td>{r.played}</td>
                  <td>{r.won}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
