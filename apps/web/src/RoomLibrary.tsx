import { useEffect, useState } from 'react'
import { BookOpen, Hammer } from 'lucide-react'
import { Astra, type Astra as Books } from '@tableverse/game-schema'
import { Button, Modal } from './controls'
import { request } from './Projects'
import { label } from './astra/Play'
import { summary } from './astra/Keywords'
import { translate as t, templateLabel } from './i18n'
import { playerOnly } from './platform'
type RuleBook = Books['rules']
type Shelf = { books: RuleBook[]; manuals: { name: string; manual: string }[] }

function RuleText({ book: b }: { book: RuleBook }) {
  return (
    <div className="book-reader">
      <p>
        {t('Manches')} · {b.rounds || '∞'}　{t('Objectif')} · {b.goal || '—'}
      </p>
      <h4>{t('Déroulement du tour')}</h4>
      {b.phases.map((p, i) => (
        <p key={i}>
          <strong>
            {i + 1}. {templateLabel(p.name)}
          </strong>
          <br />
          {t('Déplacement')} · {p.move}　{t('Attaque')} · {p.attack}　{t('Interaction')} · {p.open}
          <br />
          {t('Actions disponibles')} · {p.individual} / {p.unit} / {p.squad} (
          {t('figurine, unité, escouade')})
        </p>
      ))}
      {b.rules.map((r, i) => (
        <p key={i}>
          <strong>{r.name}</strong>
          <br />
          {label(r.when)}
          {r.where && ' · ' + label(r.where)}
          {r.who && ' · ' + label(r.selector) + ' · ' + r.who} · {label(r.effect)} × {r.amount} ·{' '}
          {t('Durée')} {r.duration}
        </p>
      ))}
      {b.language?.rules
        .filter((r) => r.enabled)
        .map((r, i) => (
          <p key={'kw' + i}>
            <strong>{r.name}</strong>
            <br />
            {summary(r)}
          </p>
        ))}
    </div>
  )
}
export function RoomLibrary({
  id,
  workshop: requestedWorkshop,
  close,
}: {
  id: string
  workshop: boolean
  close: () => void
}) {
  const workshop = !playerOnly && requestedWorkshop
  const [shelf, set] = useState<Shelf>(),
    [local, items] = useState<RuleBook[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(false)
  useEffect(() => {
    let live = true
    request<Shelf>('shelf/' + id)
      .then((data) => {
        if (live) set(data)
      })
      .catch(() => {
        if (live) fail(true)
      })
    if (workshop)
      request<{ account: string }>('workshop')
        .then(({ account }) => {
          const saved: unknown = JSON.parse(localStorage.getItem('astra.books.' + account) ?? '[]')
          if (live && Array.isArray(saved))
            items(
              saved.flatMap((x) => {
                const parsed = Astra.shape.rules.safeParse(x?.content)
                return x?.kind === 'rules' && parsed.success ? [parsed.data] : []
              }),
            )
        })
        .catch(() => {
          if (live) fail(true)
        })
    return () => {
      live = false
    }
  }, [id, workshop])
  async function change(books: RuleBook[]) {
    if (!shelf || busy) return
    wait(true)
    fail(false)
    try {
      await request('shelf/' + id, books)
      set({ ...shelf, books })
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  return (
    <Modal title={t(workshop ? 'Mon atelier' : 'Bibliothèque du salon')} close={close}>
      <div className="room-shelf">
        {workshop && (
          <>
            {!playerOnly && (
              <a href="/#/studio" target="_blank" rel="noopener">
                <Hammer />
                {t('Ouvrir l’atelier')}
              </a>
            )}
            <p>
              {t(
                'Seules les copies exposées et les notices de vos jeux publics sont visibles par les visiteurs. Vos brouillons restent privés.',
              )}
            </p>
            <h4>{t('Livres de règles de cet appareil')}</h4>
            {!local.length && (
              <p>
                {t(
                  'Dans l’atelier, ouvrez Livres, choisissez Livre de règles puis Enregistrer une copie.',
                )}
              </p>
            )}
            {local.map((b, i) => (
              <article key={i}>
                <b>{templateLabel(b.name)}</b>
                <Button
                  disabled={
                    busy ||
                    !shelf ||
                    shelf.books.length >= 12 ||
                    shelf.books.some((x) => JSON.stringify(x) === JSON.stringify(b))
                  }
                  onClick={() => shelf && change([...shelf.books, b])}
                >
                  {t('Exposer')}
                </Button>
              </article>
            ))}
          </>
        )}
        <h4>
          <BookOpen /> {t('Sur les étagères')}
        </h4>
        {error && <p role="alert">{t('Bibliothèque indisponible ou livre trop volumineux.')}</p>}
        {!shelf && !error && <p>{t('Chargement…')}</p>}
        {shelf && !shelf.books.length && !shelf.manuals.length && (
          <p>{t('Aucun livre exposé pour le moment.')}</p>
        )}
        {shelf?.books.map((b, i) => (
          <details key={i}>
            <summary>{templateLabel(b.name)}</summary>
            <RuleText book={b} />
            {workshop && (
              <Button disabled={busy} onClick={() => change(shelf.books.filter((_, k) => k !== i))}>
                {t('Retirer de l’étagère')}
              </Button>
            )}
          </details>
        ))}
        {shelf?.manuals.map((m, i) => (
          <details key={'release' + i}>
            <summary>{m.name}</summary>
            <p>{m.manual}</p>
          </details>
        ))}
      </div>
    </Modal>
  )
}
