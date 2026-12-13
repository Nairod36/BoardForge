import { create } from 'zustand'
import { Profile } from '@tableverse/game-schema'
import { request } from './Projects'

const guestKey = 'boardforge.avatar'
export function guestProfile() {
  try {
    return Profile.safeParse(JSON.parse(localStorage.getItem(guestKey) ?? 'null')).data
  } catch {
    return undefined
  }
}
type Identity = { authenticated: boolean; profile?: Profile; unavailable?: boolean }
export const useIdentity = create<Identity>(() => ({
  authenticated: false,
  profile: guestProfile(),
}))
let generation = 0
export async function readIdentity() {
  const current = ++generation
  try {
    const account = await request<Identity>('avatar')
    if (current === generation)
      useIdentity.setState({
        authenticated: account.authenticated,
        profile: account.authenticated ? Profile.parse(account.profile) : guestProfile(),
        unavailable: false,
      })
  } catch {
    if (current === generation)
      useIdentity.setState({ unavailable: true, authenticated: false, profile: guestProfile() })
  }
  return useIdentity.getState()
}

export async function saveAppearance(profile: Profile) {
  const { authenticated } = useIdentity.getState()
  if (authenticated) await request('avatar', profile)
  else localStorage.setItem(guestKey, JSON.stringify(profile))
  generation++
  useIdentity.setState({ profile })
}
