import { useEffect, useState } from 'react'
import { CalendarCheck, Coins, Crown, Eye, Lock, Shirt, ShoppingBag } from 'lucide-react'
import type { ShopState } from '@tableverse/game-schema'
import { Button } from './controls'
import { PortraitEditor } from './Wardrobe'
import { CosmeticArt } from './CosmeticArt'
import { access, tryOn } from './cosmetics'
import { request } from './Projects'
import { useIdentity } from './identity'
import { translate as t } from './i18n'
import { loadShop, setShop, useShop } from './shopStore'
import './shop.css'

type Item = ShopState['items'][number]
const points = (n: number) => n.toLocaleString() + ' ' + t('pts')
const money = (cents: number, currency: string) =>
  (cents / 100).toLocaleString(undefined, { style: 'currency', currency })

export function GradeBadge({ grade }: { grade: { name: string; color: string } }) {
  return (
    <span
      className="grade-badge"
      style={{ '--grade': grade.color } as React.CSSProperties}
      title={t('Grade') + ' ' + grade.name}
    >
      <Crown /> {grade.name}
    </span>
  )
}

export function ShopPage({ login }: { login: () => void }) {
  const { authenticated, profile } = useIdentity()
  const { state, loaded } = useShop()
  const [trial, setTrial] = useState<string>()
  const current = profile ?? { name: '', animal: 'fox' as const }
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    void loadShop(authenticated)
  }, [authenticated])
  if (!authenticated)
    return (
      <section className="shop-page">
        <h1>{t('Boutique')}</h1>
        <p>{t('Connectez-vous pour voir la boutique et vos points.')}</p>
        <Button variant="default" onClick={login}>
          {t('Se connecter')}
        </Button>
      </section>
    )
  if (trial)
    return <PortraitEditor current={current} initialKey={trial} close={() => setTrial(undefined)} />
  if (!state)
    return (
      <section className="shop-page">
        <h1>{t('Boutique')}</h1>
        <p>{loaded ? t('Boutique indisponible.') : t('Chargement…')}</p>
      </section>
    )
  if (!state.enabled && !state.preview)
    return (
      <section className="shop-page">
        <h1>{t('Boutique')}</h1>
        <p>{t('La boutique ouvrira bientôt.')}</p>
      </section>
    )
  async function act(id: string, route: string, payload: unknown) {
    if (busy) return
    setBusy(id)
    setMessage('')
    try {
      setShop(await request<ShopState>(route, payload))
      setMessage(t('C’est fait !'))
    } catch (e) {
      const text = (e as Error).message
      setMessage(
        text.includes('402')
          ? t('Points insuffisants.')
          : text.includes('409')
            ? t('Déjà obtenu ou grade supérieur déjà actif.')
            : text.includes('501')
              ? t('Le paiement en ligne n’est pas encore disponible.')
              : t('Achat impossible pour le moment.'),
      )
    } finally {
      setBusy('')
    }
  }
  const buy = (item: Item) => {
    const price =
      item.kind === 'points'
        ? money(item.priceCents ?? 0, item.currency)
        : points(item.pricePoints ?? 0)
    if (confirm(t('Acheter') + ' « ' + t(item.name) + ' » — ' + price + ' ?'))
      void act(item.id, 'shop/buy', { itemId: item.id })
  }
  const sections: [Item['kind'], string, typeof Crown, boolean?][] = [
    ['grade', 'Grades', Crown],
    ['cosmetic', 'Skins gratuits', Shirt, false],
    ['cosmetic', 'Skins premium', Shirt, true],
    ['points', 'Points', Coins],
  ]
  return (
    <section className="shop-page">
      {state.preview && (
        <p className="shop-preview">
          <Eye /> {t('Aperçu administrateur : la boutique est fermée aux joueurs.')}
        </p>
      )}
      <header className="shop-head">
        <div>
          <h1>
            <ShoppingBag /> {t('Boutique')}
          </h1>
          {state.grade && (
            <p>
              <GradeBadge grade={state.grade} />{' '}
              {state.grade.expires
                ? t('jusqu’au') + ' ' + new Date(state.grade.expires).toLocaleDateString()
                : t('permanent')}
            </p>
          )}
        </div>
        <div className="shop-wallet">
          <strong>
            <Coins /> {points(state.points)}
          </strong>
          {state.daily.points > 0 && (
            <Button
              variant="outline"
              disabled={!state.daily.available || !!busy}
              onClick={() => void act('daily', 'shop/daily', {})}
            >
              <CalendarCheck />
              {state.daily.available
                ? t('Bonus du jour') + ' +' + state.daily.points
                : t('Bonus récupéré')}
            </Button>
          )}
        </div>
      </header>
      {message && (
        <p role="status" className="shop-message">
          {message}
        </p>
      )}
      {!state.items.length && <p>{t('Aucun article pour le moment.')}</p>}
      {sections.map(([kind, title, Icon, paid]) => {
        const items = state.items.filter(
          (i) =>
            i.kind === kind &&
            (kind !== 'cosmetic' ||
              (!!i.cosmeticKey &&
                (state.locked.some((l) => l.key === i.cosmeticKey) && !!i.pricePoints) === paid)),
        )
        if (!items.length) return null
        return (
          <div key={title} className="shop-section">
            <h2>
              <Icon /> {t(title)}
            </h2>
            <div className="shop-grid">
              {items.map((item) => {
                const free =
                  item.kind === 'cosmetic' && !state.locked.some((l) => l.key === item.cosmeticKey)
                const included =
                  item.kind === 'cosmetic' &&
                  access(item.cosmeticKey ?? '', { state, locks: state.locked }).grade
                const owned =
                  (item.kind === 'cosmetic' && state.owned.includes(item.cosmeticKey ?? '')) ||
                  (item.kind === 'grade' &&
                    state.grade?.id === item.gradeId &&
                    !state.grade.expires)
                const payable = item.kind !== 'points' || state.payments
                return (
                  <article key={item.id} className="shop-card">
                    <div className="shop-visual">
                      {item.kind === 'cosmetic' && item.cosmeticKey ? (
                        <button
                          onClick={() => setTrial(item.cosmeticKey!)}
                          aria-label={t('Essayer') + ' ' + t(item.name)}
                        >
                          <CosmeticArt
                            person={tryOn(current, item.cosmeticKey)}
                            slot={item.cosmeticKey.split(':')[0]}
                          />
                          <span>
                            <Eye />
                            {t('Essayer')}
                          </span>
                        </button>
                      ) : item.kind === 'grade' && item.grade ? (
                        <GradeBadge grade={item.grade} />
                      ) : (
                        <span className="shop-coins">
                          <Coins /> {item.points?.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <h3>{t(item.name)}</h3>
                    {included && !owned && <small>{t('Inclus dans votre grade')}</small>}
                    {item.description && <p>{item.description}</p>}
                    {item.kind === 'grade' && (
                      <small>
                        {item.durationDays ? item.durationDays + ' ' + t('jours') : t('Permanent')}
                      </small>
                    )}
                    <Button
                      variant={owned ? 'ghost' : 'default'}
                      disabled={
                        free ||
                        included ||
                        owned ||
                        !payable ||
                        !!busy ||
                        (item.kind === 'cosmetic' && state.points < (item.pricePoints ?? 0))
                      }
                      onClick={() => buy(item)}
                    >
                      {free ? (
                        t('Gratuit')
                      ) : included && !owned ? (
                        t('Inclus')
                      ) : owned ? (
                        t('Possédé')
                      ) : !payable ? (
                        <>
                          <Lock /> {t('Bientôt')}
                        </>
                      ) : item.kind === 'points' ? (
                        money(item.priceCents ?? 0, item.currency)
                      ) : item.pricePoints ? (
                        points(item.pricePoints)
                      ) : (
                        t('Obtenir')
                      )}
                    </Button>
                  </article>
                )
              })}
            </div>
          </div>
        )
      })}
    </section>
  )
}
