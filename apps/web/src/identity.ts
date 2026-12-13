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
type Identity = {
  personalId?: string | null
  authenticated: boolean
  profile?: Profile
  unavailable?: boolean
}
export const useIdentity = create<Identity>(() => ({
  authenticated: false,
  profile: guestProfile(),
}))
// This key only grants access to the avatar for the current activity.
// Never persist it, include it in an invite or send it to a room.
let activityToken: string | undefined
let generation = 0
export async function redeemAccountCode(code: string) {
  const current = ++generation
  const account = await request<{ token: string; profile: Profile }>('activity-profile', {
    kind: 'redeem',
    code,
  })
  const profile = Profile.parse(account.profile)
  if (current !== generation || !/^[a-f0-9]{48}$/.test(account.token)) throw Error()
  activityToken = account.token
  useIdentity.setState({ authenticated: true, personalId: null, profile, unavailable: false })
  return profile
}
export async function disconnectActivity() {
  const token = activityToken
  generation++
  activityToken = undefined
  useIdentity.setState({
    authenticated: false,
    personalId: null,
    profile: guestProfile(),
    unavailable: false,
  })
  if (token) await request('activity-profile', { kind: 'disconnect', token }).catch(() => {})
}
export async function readIdentity() {
  const current = ++generation
  try {
    const account = activityToken
      ? await request<Identity>('activity-profile', { kind: 'read', token: activityToken })
      : await request<Identity>('avatar')
    if (current === generation)
      useIdentity.setState({
        authenticated: account.authenticated,
        personalId: account.personalId ?? null,
        profile: account.authenticated ? Profile.parse(account.profile) : guestProfile(),
        unavailable: false,
      })
  } catch {
    if (current === generation)
      useIdentity.setState({
        unavailable: true,
        personalId: null,
        authenticated: false,
        profile: guestProfile(),
      })
  }
  return useIdentity.getState()
}

export async function saveAppearance(profile: Profile) {
  const { authenticated } = useIdentity.getState()
  if (authenticated && activityToken)
    await request('activity-profile', { kind: 'save', token: activityToken, profile })
  else if (authenticated) await request('avatar', profile)
  else localStorage.setItem(guestKey, JSON.stringify(profile))
  generation++
  useIdentity.setState({ profile })
}
