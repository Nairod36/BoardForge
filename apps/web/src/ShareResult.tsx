import { useState } from 'react'
import { Check, Send, Share2, Trophy } from 'lucide-react'
import type { Contacts, SharedResult, SocialAction } from '@tableverse/game-schema'
import { request } from './Projects'
import { Button } from './controls'

export const outcomes = {
  victory: 'Victoire',
  defeat: 'Défaite',
  tie: 'Égalité',
  complete: 'Partie terminée',
}
export function Audience({ friends, change }: { friends: boolean; change: (f: boolean) => void }) {
  return (
    <select
      aria-label="Visibilité"
      value={friends ? 'friends' : 'public'}
      onChange={(e) => change(e.target.value === 'friends')}
    >
      <option value="friends">Mes amis</option>
      <option value="public">Tous les membres</option>
    </select>
  )
}
export function ShareResult({ result }: { result: SharedResult }) {
  const [viewer, select] = useState('')
  const [friends, access] = useState(true)
  const [body, type] = useState('')
  const [status, set] = useState<'ready' | 'sending' | 'sent' | 'failed'>('ready')
  if (status === 'sent')
    return (
      <p role="status">
        <Check size={15} /> Résultat partagé · {friends ? 'Mes amis' : 'Tous les membres'}
      </p>
    )
  if (!viewer)
    return (
      <>
        <Button
          onClick={async () => {
            try {
              select((await request<Contacts>('social')).me.id)
              set('ready')
            } catch {
              set('failed')
            }
          }}
        >
          <Share2 /> Partager le résultat
        </Button>
        {status === 'failed' && <small role="alert">Connexion requise.</small>}
      </>
    )
  return (
    <form
      className="share-result"
      onSubmit={async (e) => {
        e.preventDefault()
        set('sending')
        try {
          const action: SocialAction = { kind: 'post', friendsOnly: friends, body, result }
          await request('social', { viewer, action })
          set('sent')
        } catch {
          set('failed')
        }
      }}
    >
      <strong>
        <Trophy size={16} /> {outcomes[result.outcome]} · {result.game}
      </strong>
      <small>
        {result.players} joueurs · {result.turns} coups · Aucun nom d’adversaire
      </small>
      <textarea
        rows={2}
        maxLength={1600}
        aria-label="Votre commentaire"
        placeholder="Un mot sur la partie ?"
        value={body}
        onChange={(e) => type(e.target.value)}
      />
      <div>
        <Audience friends={friends} change={access} />
        <Button type="button" onClick={() => select('')}>
          Annuler
        </Button>
        <Button variant="default" disabled={status === 'sending'} type="submit">
          <Send /> Publier
        </Button>
      </div>
      {status === 'failed' && (
        <small role="alert">Publication impossible. Vérifiez votre connexion.</small>
      )}
    </form>
  )
}
