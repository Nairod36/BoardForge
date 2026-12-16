import { z } from 'zod'
import type { Profile } from './avatar'
import type { Title } from './collection'
export type Person = Profile & { id: string }
export type Contacts = {
  me: Person
  privateRoom?: boolean
  friends: (Person & {
    unread: number
    close?: boolean
    online?: boolean
    asks?: boolean
    room?: { name: string; canJoin: boolean; pending: boolean }
  })[]
  incoming: Person[]
  outgoing: Person[]
  blocked: Person[]
}
const result = z.strictObject({
  game: z.string().trim().min(1).max(80),
  outcome: z.enum(['victory', 'tie', 'defeat', 'complete']),
  turns: z.int().min(0).max(1000000),
  players: z.int().min(2).max(16),
})
export type SharedResult = z.infer<typeof result>
export type SharedGame = {
  id: string
  name: string
  players: number
  duration: number
  summary: string
  catalogEdition: Title | null
}
export type FeedItem = {
  id: string
  author: Person
  /** The author is a site administrator. */
  admin?: boolean
  /** The author's account level. */
  level?: number
  /** The author's active grade, if any. */
  grade?: { name: string; color: string }
  body: string
  friendsOnly: boolean
  createdAt: string
  result?: SharedResult | null
  release?: SharedGame | null
  liked: boolean
  likes: number
  replies: number
}
export type Message = { id: string; body: string; senderId: string; createdAt: string }
export type Page<T> = { items: T[]; next?: string }
const id = z.string().uuid()
const text = (max: number) => z.string().trim().min(1).max(max)
export const SocialAction = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('privacy'), privateRoom: z.boolean() }),
  z.strictObject({
    kind: z.literal('visit'),
    target: id,
    action: z.enum(['close', 'regular', 'ask', 'accept', 'deny', 'enter']),
  }),
  z.strictObject({
    kind: z.literal('contact'),
    target: id,
    action: z.enum(['invite', 'accept', 'remove', 'block', 'unblock']),
  }),
  z.strictObject({
    kind: z.literal('post'),
    body: z.string().trim().max(1600),
    friendsOnly: z.boolean(),
    releaseId: id.optional(),
    result: result.optional(),
  }),
  z.strictObject({ kind: z.literal('comment'), postId: id, body: text(600) }),
  z.strictObject({ kind: z.literal('like'), postId: id, active: z.boolean() }),
  z.strictObject({ kind: z.literal('message'), target: id, body: text(1200) }),
  z.strictObject({ kind: z.literal('read'), target: id, last: id }),
  z.strictObject({ kind: z.literal('delete'), type: z.enum(['post', 'message']), id }),
  z.strictObject({
    kind: z.literal('report'),
    type: z.enum(['post', 'message']),
    id,
    reason: text(400),
  }),
])
export type SocialAction = z.infer<typeof SocialAction>
