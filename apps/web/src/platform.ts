// This is a compile-time choice. Neither links nor local storage can switch it.
export const playerOnly = import.meta.env.MODE === 'player'
export function nativeInvite(code: string) {
  if (!playerOnly || !/^[A-Za-z0-9_-]{4,64}$/.test(code)) return false
  if (!/BoardForgeApp\//.test(navigator.userAgent)) return false
  location.href = 'boardforge-action://share/' + code
  return true
}
