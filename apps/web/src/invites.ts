// Links use the table number shown in the room. Never forward a seat token.
export function inviteLink(origin: string, id: string, index?: number) {
  const url = new URL('/', origin)
  url.searchParams.set('room', id)
  if (index !== undefined) url.searchParams.set('table', String(index + 1))
  return url.href
}
export function readInvite(text: string) {
  try {
    const params = new URL(text).searchParams
    const number = params.get('table') ?? ''
    return {
      id: params.get('room')?.trim() ?? '',
      inviteTable: /^[1-3]$/.test(number) ? Number(number) - 1 : undefined,
    }
  } catch {
    return { id: text.trim(), inviteTable: undefined }
  }
}
export function incomingInvite() {
  const { id, inviteTable } = readInvite(location.href)
  return id && inviteTable !== undefined ? inviteLink(location.origin, id, inviteTable) : id
}
