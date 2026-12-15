import { translate, locale } from './i18n'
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
  new Date(value).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })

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
    run(flash, () => call('shop/settings', next), translate('Réglages enregistrés.'), settings.load)
  return (
    <>
      <header>
        <h1>{translate('Boutique')}</h1>
      </header>
      {(settings.error || items.error) && (
        <p className="admin-error">{settings.error || items.error}</p>
      )}
      {s && (
        <div className="admin-panel">
          <div className="admin-switch">
            <div>
              <strong>
                {s.enabled ? translate('Boutique ouverte') : translate('Boutique fermée')}
              </strong>
              <small>
                {s.enabled
                  ? translate('Les joueurs connectés voient la boutique et peuvent acheter.')
                  : translate('Seuls les administrateurs voient la boutique (aperçu).')}
              </small>
            </div>
            <Button
              variant={s.enabled ? 'danger' : 'default'}
              onClick={() => {
                if (
                  confirm(
                    s.enabled
                      ? translate('Fermer la boutique ?')
                      : translate('Ouvrir la boutique aux joueurs ?'),
                  )
                )
                  void saveSettings({ enabled: !s.enabled, dailyPoints: s.dailyPoints })
              }}
            >
              {s.enabled ? translate('Fermer') : translate('Ouvrir')}
            </Button>
          </div>
          <label className="admin-inline">
            {translate('Bonus quotidien (points / jour, 0 = désactivé)')}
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
              <Save /> {translate('Enregistrer')}
            </Button>
          </label>
          <small className="admin-note">
            {translate('Paiement en argent réel :')}{' '}
            {s.payments ? translate('actif') : translate('non configuré')}
            {translate(
              '. Les packs de points restent affichés « Bientôt » tant qu’aucun moyen de paiement n’est branché.',
            )}
          </small>
        </div>
      )}
      <header>
        <h2>{translate('Articles')}</h2>
        <Button variant="default" onClick={() => setEdit({ ...emptyItem })}>
          <Plus /> {translate('Nouvel article')}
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
              translate('Article enregistré.'),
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
            <th>{translate('Article')}</th>
            <th>Type</th>
            <th>{translate('Contenu')}</th>
            <th>{translate('Prix')}</th>
            <th>{translate('État')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.data?.length === 0 && (
            <tr>
              <td colSpan={7}>
                {translate('Aucun article. Créez des grades et choisissez des skins d’abord.')}
              </td>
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
              <td>{translate(kindLabel[item.kind])}</td>
              <td>
                {item.kind === 'grade' && item.grade ? (
                  <>
                    <GradeBadge grade={item.grade} />{' '}
                    <small>
                      {item.durationDays
                        ? item.durationDays + ' ' + translate('jours')
                        : 'permanent'}
                    </small>
                  </>
                ) : item.kind === 'cosmetic' ? (
                  <code>{item.cosmeticKey}</code>
                ) : (
                  (item.points?.toLocaleString(locale) ?? 0) + ' points'
                )}
              </td>
              <td>
                {item.kind === 'points'
                  ? ((item.priceCents ?? 0) / 100).toLocaleString(locale, {
                      style: 'currency',
                      currency: item.currency,
                    })
                  : (item.pricePoints ?? 0).toLocaleString(locale) + ' pts'}
              </td>
              <td>{item.active ? translate('En vente') : translate('Brouillon')}</td>
              <td className="admin-actions">
                <Button
                  size="small"
                  variant="outline"
                  title={translate('Modifier')}
                  onClick={() => setEdit(item)}
                >
                  <Pencil />
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  title={translate('Supprimer')}
                  onClick={() =>
                    confirm(translate('Supprimer «') + ' ' + item.name + ' ' + translate('» ?')) &&
                    void run(
                      flash,
                      () => call(`shop/items/${item.id}/delete`, {}),
                      translate('Article supprimé.'),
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
          <option value="cosmetic">{translate('Skin (payé en points)')}</option>
          <option value="grade">{translate('Grade (payé en points)')}</option>
          <option value="points">{translate('Pack de points (argent réel)')}</option>
        </select>
      </label>
      <label>
        {translate('Nom')}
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
          {translate('Skin')}
          <select
            required
            value={item.cosmeticKey ?? ''}
            onChange={(e) => set({ cosmeticKey: e.target.value || null })}
          >
            <option value="">{translate('— choisir —')}</option>
            {cosmeticCatalog.map((k) => (
              <option key={k} value={k}>
                {translate(cosmeticName(k))} · {k}
              </option>
            ))}
          </select>
        </label>
      )}
      {item.kind === 'grade' && (
        <>
          <label>
            {translate('Grade')}
            <select
              required
              value={item.gradeId ?? ''}
              onChange={(e) => set({ gradeId: e.target.value || null })}
            >
              <option value="">{translate('— choisir —')}</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {translate('Durée en jours (vide = permanent)')}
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
            {translate('Points crédités')}
            <input
              required
              type="number"
              min={1}
              value={item.points ?? ''}
              onChange={(e) => set({ points: num(e.target.value) })}
            />
          </label>
          <label>
            {translate('Prix (centimes)')}
            <input
              required
              type="number"
              min={1}
              value={item.priceCents ?? ''}
              onChange={(e) => set({ priceCents: num(e.target.value) })}
            />
          </label>
          <label>
            {translate('Devise')}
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
          {translate('Prix en points')}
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
        {translate('Ordre d’affichage')}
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
        {translate('En vente')}
      </label>
      <div className="admin-actions wide">
        <Button type="button" variant="ghost" onClick={cancel}>
          {translate('Annuler')}
        </Button>
        <Button type="submit" variant="default">
          <Save /> {translate('Enregistrer')}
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
        <h1>{translate('Grades')}</h1>
        <Button variant="default" onClick={() => setEdit({ ...emptyGrade, isNew: true })}>
          <Plus /> {translate('Nouveau grade')}
        </Button>
      </header>
      <p className="admin-note">
        {translate(
          'Un grade affiche un badge coloré à côté du pseudo et donne des avantages : un bonus en % sur les points gagnés et des points en plus chaque jour. Le rang décide du grade le plus élevé : un joueur ne peut pas acheter un grade de rang inférieur au sien.',
        )}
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
              translate('Grade enregistré.'),
              async () => {
                setEdit(undefined)
                await grades.load()
              },
            )
          }}
        >
          <label>
            {translate('Identifiant (a-z, 0-9, -)')}
            <input
              required
              pattern="[a-z0-9\-]{2,32}"
              disabled={!edit.isNew}
              value={edit.id}
              onChange={(e) => setEdit({ ...edit, id: e.target.value.toLowerCase() })}
            />
          </label>
          <label>
            {translate('Nom affiché')}
            <input
              required
              maxLength={24}
              value={edit.name}
              onChange={(e) => setEdit({ ...edit, name: e.target.value })}
            />
          </label>
          <label>
            {translate('Couleur')}
            <input
              type="color"
              value={edit.color}
              onChange={(e) => setEdit({ ...edit, color: e.target.value })}
            />
          </label>
          <label>
            {translate('Rang')}
            <input
              type="number"
              min={0}
              max={1000}
              value={edit.rank}
              onChange={(e) => setEdit({ ...edit, rank: Number(e.target.value) || 0 })}
            />
          </label>
          <label>
            {translate('Bonus de points (%)')}
            <input
              type="number"
              min={0}
              max={1000}
              value={edit.bonusPercent}
              onChange={(e) => setEdit({ ...edit, bonusPercent: Number(e.target.value) || 0 })}
            />
          </label>
          <label>
            {translate('Points en plus par jour')}
            <input
              type="number"
              min={0}
              value={edit.dailyBonus}
              onChange={(e) => setEdit({ ...edit, dailyBonus: Number(e.target.value) || 0 })}
            />
          </label>
          <div className="admin-actions wide">
            <span>
              {translate('Aperçu :')}{' '}
              <GradeBadge grade={{ name: edit.name || 'Grade', color: edit.color }} />
            </span>
            <Button type="button" variant="ghost" onClick={() => setEdit(undefined)}>
              {translate('Annuler')}
            </Button>
            <Button type="submit" variant="default">
              <Save /> {translate('Enregistrer')}
            </Button>
          </div>
        </form>
      )}
      <table className="admin-table">
        <thead>
          <tr>
            <th>{translate('Grade')}</th>
            <th>{translate('Identifiant')}</th>
            <th>{translate('Rang')}</th>
            <th>Bonus</th>
            <th>{translate('Bonus / jour')}</th>
            <th>{translate('Membres')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {grades.data?.length === 0 && (
            <tr>
              <td colSpan={7}>{translate('Aucun grade pour l’instant.')}</td>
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
                <Button
                  size="small"
                  variant="outline"
                  title={translate('Modifier')}
                  onClick={() => setEdit(g)}
                >
                  <Pencil />
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  title={translate('Supprimer')}
                  onClick={() =>
                    confirm(
                      translate('Supprimer le grade «') +
                        ' ' +
                        g.name +
                        ' ' +
                        translate('» ? Les membres le perdent et ses articles sont retirés.'),
                    ) &&
                    void run(
                      flash,
                      () => call(`grades/${g.id}/delete`, {}),
                      translate('Grade supprimé.'),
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
      next.locked ? translate('Skin verrouillé.') : translate('Skin gratuit.'),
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
        <h1>{translate('Skins')}</h1>
        <select
          aria-label={translate('Accès aux skins')}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {['Tout', 'Gratuits', 'Verrouillés'].map((c) => (
            <option key={c} value={c}>
              {translate(c)}
            </option>
          ))}
        </select>
      </header>
      <p className="admin-note">
        {translate(
          'Un skin libre est disponible pour tout le monde. Un skin verrouillé s’obtient en l’achetant (créez un article dans Boutique), s’il est offert depuis la fiche d’un joueur, ou s’il est inclus dans un grade coché ici. Les nouveaux skins devront d’abord être dessinés dans le rendu 3D avant d’apparaître dans cette liste.',
        )}
      </p>
      {skins.error && <p className="admin-error">{skins.error}</p>}
      {slots.map((slot) => (
        <div key={slot}>
          <h2>{translate(labels[slot as keyof typeof labels] ?? slot)}</h2>
          <div className="admin-skins">
            {visible
              ?.filter((s) => s.key.startsWith(slot + ':'))
              .map((s) => (
                <article key={s.key} className={s.locked ? 'locked' : ''}>
                  <CosmeticPreview value={s.key} />
                  <div>
                    <strong title={s.key}>{translate(cosmeticName(s.key))}</strong>
                    <small>
                      {s.locked ? translate('Verrouillé') : translate('Libre')}
                      {s.owners ? ' · ' + s.owners + ' ' + translate('possesseur(s)') : ''}
                    </small>
                    {s.locked && !!grades.data?.length && (
                      <div className="admin-grades">
                        {grades.data.map((g) => (
                          <label key={g.id} title={translate('Inclus avec ce grade')}>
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
                    title={s.locked ? translate('Rendre libre') : translate('Verrouiller')}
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
          <Button variant="ghost" size="icon" title={translate('Fermer')} onClick={close}>
            <X />
          </Button>
        </header>
        {user.error && <p className="admin-error">{user.error}</p>}
        {u && (
          <>
            <section>
              <h3>
                <Coins /> {u.points.toLocaleString(locale)} points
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
                    translate('Points mis à jour.'),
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
                  placeholder={translate('+100 ou -50')}
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                />
                <input
                  placeholder={translate('Motif (optionnel)')}
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <Button type="submit" size="small" variant="default">
                  {translate('Appliquer')}
                </Button>
              </form>
            </section>
            <section>
              <h3>
                <Crown /> {translate('Grade')}{' '}
                {u.grade && u.activeGrade ? (
                  <>
                    <GradeBadge grade={u.grade} />{' '}
                    <small>
                      {u.gradeExpires
                        ? translate('jusqu’au') +
                          ' ' +
                          new Date(u.gradeExpires).toLocaleDateString(locale)
                        : 'permanent'}
                    </small>
                  </>
                ) : (
                  <small>{translate('aucun')}</small>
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
                    translate('Grade mis à jour.'),
                    user.load,
                  )
                }}
              >
                <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                  <option value="">{translate('Aucun grade')}</option>
                  {grades.data?.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder={translate('Jours (vide = permanent)')}
                  value={days}
                  disabled={!grade}
                  onChange={(e) => setDays(e.target.value)}
                />
                <Button type="submit" size="small" variant="default">
                  {translate('Appliquer')}
                </Button>
              </form>
            </section>
            <section>
              <h3>
                {translate('Niveau')} {levelOf(u.xp).level}{' '}
                <small>{u.xp.toLocaleString(locale)} XP</small>
              </h3>
              <div className="admin-owned">
                {u.progress.map((g) => (
                  <span
                    key={g.gameKey}
                    title={
                      g.played +
                      ' ' +
                      translate('parties ·') +
                      ' ' +
                      g.won +
                      ' ' +
                      translate('victoires')
                    }
                  >
                    <span className="admin-level">{levelOf(g.xp).level}</span>
                    {g.name}
                  </span>
                ))}
                {!u.progress.length && <small>{translate('Aucune partie récompensée.')}</small>}
              </div>
            </section>
            <section>
              <h3>
                {translate('Skins possédés (')}
                {u.cosmetics.length})
              </h3>
              <div className="admin-owned">
                {u.cosmetics.map((c) => (
                  <span
                    key={c.key}
                    title={translate('Source :') + ' ' + c.source + ' · ' + date(c.createdAt)}
                  >
                    <CosmeticPreview value={c.key} />
                    {c.key}
                    <button
                      title={translate('Retirer')}
                      onClick={() =>
                        void run(
                          flash,
                          () => call(base + '/cosmetics', { key: c.key, owned: false }),
                          translate('Skin retiré.'),
                          user.load,
                        )
                      }
                    >
                      <X />
                    </button>
                  </span>
                ))}
                {!u.cosmetics.length && <small>{translate('Aucun.')}</small>}
              </div>
              <form
                className="admin-inline"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (skin)
                    void run(
                      flash,
                      () => call(base + '/cosmetics', { key: skin, owned: true }),
                      translate('Skin offert.'),
                      user.load,
                    )
                }}
              >
                <select value={skin} onChange={(e) => setSkin(e.target.value)}>
                  <option value="">{translate('— offrir un skin —')}</option>
                  {cosmeticCatalog
                    .filter((k) => !u.cosmetics.some((c) => c.key === k))
                    .map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                </select>
                <Button type="submit" size="small" variant="outline" disabled={!skin}>
                  {translate('Offrir')}
                </Button>
              </form>
            </section>
            <section>
              <h3>{translate('Historique des points')}</h3>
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
                        {translate(reasons[l.reason] ?? l.reason)}
                        {l.note && <small>{l.note}</small>}
                      </td>
                    </tr>
                  ))}
                  {!u.pointsLog.length && (
                    <tr>
                      <td>{translate('Aucun mouvement.')}</td>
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
        <h1>{translate('Progression')}</h1>
      </header>
      <p className="admin-note">
        {translate(
          'Chaque compte a un niveau global et un niveau par jeu, gagnés à la fin des parties en ligne. Seuls les jeux publiés (catalogue ou communauté publique) comptent, avec un nombre minimum de joueurs connectés, pour éviter les parties jouées seul. Les points gagnés profitent du bonus de grade. Un niveau coûte 100 XP, puis 50 XP de plus à chaque niveau.',
        )}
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
              translate('Réglages enregistrés.'),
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
            {translate('Récompenser les parties (XP, niveaux et points)')}
          </label>
          {settingFields.map(([key, label]) => (
            <label key={key}>
              {translate(label)}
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
              <Save /> {translate('Enregistrer')}
            </Button>
          </div>
        </form>
      )}
      <header>
        <h2>{translate('Classement')}</h2>
        <select value={game} onChange={(e) => setGame(e.target.value)}>
          <option value="">{translate('Niveau global')}</option>
          {board.data?.games.map((g) => (
            <option key={g.gameKey} value={g.gameKey}>
              {g.name} ({g.played} {translate('parties')})
            </option>
          ))}
        </select>
      </header>
      <table className="admin-table">
        <thead>
          <tr>
            <th>#</th>
            <th>{translate('Joueur')}</th>
            <th>{translate('Niveau')}</th>
            <th>XP</th>
            {game && (
              <>
                <th>{translate('Parties')}</th>
                <th>{translate('Victoires')}</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {board.data?.rows.length === 0 && (
            <tr>
              <td colSpan={6}>{translate('Personne n’a encore gagné d’expérience.')}</td>
            </tr>
          )}
          {board.data?.rows.map((r, i) => (
            <tr key={r.id}>
              <td>{i + 1}</td>
              <td>{r.alias || r.name}</td>
              <td>
                <span className="admin-level">{r.level}</span>
              </td>
              <td>{r.xp.toLocaleString(locale)}</td>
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
