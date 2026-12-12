import { modelTriangles } from '@tableverse/asset-library'
import { translate as t } from './i18n'

const limit = 2_000_000
function size(n: number) {
  if (n > limit) throw Error(t('Modèle supérieur à 2 Mo'))
}
function parse(name: string, bytes: ArrayBuffer) {
  const label = name
    .replace(/\.(?:gltf|glb|obj|stl)$/i, '')
    .trim()
    .slice(0, 70)
  return { name: label || t('Modèle'), triangles: modelTriangles(name, bytes) }
}
export async function fileModel(file: File) {
  size(file.size)
  return parse(file.name, await file.arrayBuffer())
}

// User-initiated requests only. Never resolve a URL in an uploaded project or on the server.
export async function githubModel(value: string, signal: AbortSignal) {
  const bad = t('Collez le lien brut HTTPS d’un fichier GitHub public compatible.')
  const url = URL.canParse(value) ? new URL(value) : null
  if (
    !url ||
    url.origin !== 'https://raw.githubusercontent.com' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^\/[^/]+\/[^/]+\/[^/]+\/.+\.(obj|stl|glb|gltf)$/i.test(url.pathname)
  )
    throw Error(bad)
  const response = await fetch(url, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  })
  if (!response.ok || !response.body) throw Error(t('Fichier inaccessible'))
  const announced = Number(response.headers.get('content-length'))
  if (announced > limit) await response.body.cancel()
  size(announced)
  const reader = response.body.getReader(),
    bytes = new Uint8Array(limit)
  let offset = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size(offset + value.byteLength)
      bytes.set(value, offset)
      offset += value.byteLength
    }
  } finally {
    await reader.cancel()
  }
  return parse(decodeURIComponent(url.pathname.split('/').pop()!), bytes.buffer.slice(0, offset))
}
