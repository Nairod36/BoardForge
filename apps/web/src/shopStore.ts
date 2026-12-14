import { create } from 'zustand'
import type { ShopState } from '@tableverse/game-schema'
import { request } from './Projects'

type Locks = ShopState['locked']
type Store = { state?: ShopState; locks: Locks; loaded: boolean }
export const useShop = create<Store>(() => ({ locks: [], loaded: false }))

let pending: Promise<void> | undefined
/** Loads the account's shop state, or only the public locks for guests. */
export function loadShop(authenticated: boolean) {
  pending ??= (async () => {
    try {
      if (authenticated) {
        const state = await request<ShopState>('shop')
        useShop.setState({ state, locks: state.locked, loaded: true })
      } else {
        const locks = await request<Locks>('shop/locks')
        useShop.setState({ state: undefined, locks, loaded: true })
      }
    } catch {
      useShop.setState({ loaded: true })
    } finally {
      pending = undefined
    }
  })()
  return pending
}
export const setShop = (state: ShopState) => useShop.setState({ state, locks: state.locked })

/** Why a cosmetic is unavailable, or undefined when the player may wear it. */
export function lockOf(key: string, store: Store) {
  if (store.state?.admin) return undefined
  const lock = store.locks.find((l) => l.key === key)
  if (!lock) return undefined
  const s = store.state
  if (s?.owned.includes(key)) return undefined
  if (s?.grade && lock.gradeIds.includes(s.grade.id)) return undefined
  return lock
}
