import { create } from 'zustand'
import type { ShopState } from '@tableverse/game-schema'
import { request } from './Projects'

type Locks = ShopState['locked']
type Store = { state?: ShopState; locks: Locks; loaded: boolean }
// Offline clients cannot fetch the administrator's changes. Mirror the initial collection.
const initialLocks: Locks = [
  'animal:tiger',
  'hat:halo',
  'eyewear:goggles',
  'outfit:orbit',
  'neck:crystal',
  'shoes:wings',
].map((key) => ({ key, gradeIds: [] }))
export const useShop = create<Store>(() => ({ locks: initialLocks, loaded: false }))

let generation = 0
/** Don't let an older request restore the previous account's purchases after logout. */
export async function loadShop(authenticated: boolean) {
  const token = ++generation
  useShop.setState({ state: undefined, locks: initialLocks, loaded: false })
  try {
    const state = authenticated
      ? await request<ShopState>('shop').catch(() => undefined)
      : undefined
    const locks = state?.locked ?? (await request<Locks>('shop/locks'))
    if (token === generation) useShop.setState({ state, locks, loaded: true })
  } catch {
    if (token === generation) useShop.setState({ loaded: true })
  }
}
export function setShop(state: ShopState) {
  generation++
  useShop.setState({ state, locks: state.locked, loaded: true })
}
