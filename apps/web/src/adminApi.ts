export async function call<T>(route: string, body?: unknown): Promise<T> {
  const response = await fetch('/api/admin/' + route, {
    credentials: 'same-origin',
    ...(body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
  })
  if (!response.ok)
    throw Error(
      response.status === 409
        ? 'Action impossible sur ce compte.'
        : response.status === 403
          ? 'Accès refusé.'
          : 'Erreur serveur (' + response.status + ').',
    )
  return response.json()
}
