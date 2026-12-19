import {
  mapSize,
  mapChannels,
  TerrainSwatch,
  type TerrainChannel,
  type TerrainFinish,
} from '@tableverse/game-schema'

export const baseFinish = (name: string): TerrainFinish => ({
  name: name.slice(0, 80).trim() || 'PBR',
  metalness: 0,
  roughness: 0.75,
  strength: 1,
})
const basename = (path: string) =>
  path.trim().replace(/^"|"$/g, '').split(/[\\/]/).at(-1)!.toLowerCase()
const unit = (s: string) => Math.min(1, Math.max(0, Number(s)))

export function parseMTL(source: string) {
  const materials: {
    finish: TerrainFinish
    tint: string
    files: Partial<Record<TerrainChannel, string>>
  }[] = []
  const keys = new Map<string, TerrainChannel>([
    ['map_kd', 'albedo'],
    ['norm', 'normal'],
    ['map_kn', 'normal'],
    ['map_pr', 'rough'],
    ['map_pm', 'metal'],
  ])
  for (const line of source.split(/\r?\n/)) {
    const [raw, ...parts] = line.split('#')[0].trim().split(/\s+/)
    const key = raw.toLowerCase(),
      value = parts.join(' ')
    if (key === 'newmtl') {
      if (materials.length === 64) throw Error()
      materials.push({ finish: baseFinish(value), tint: '#ffffff', files: {} })
      continue
    }
    const item = materials.at(-1)
    if (!item) continue
    const slot = keys.get(key)
    if (slot) {
      // Resolve only user-selected files. Never fetch references in an MTL.
      item.files[slot] = basename(value.replace(/^(?:-\w+\s+(?:-?[\d.]+\s+){1,3})+/, ''))
      if (slot === 'rough') item.finish.roughness = 1
      if (slot === 'metal') item.finish.metalness = 1
    } else if (key === 'kd' && parts.length === 3) {
      item.tint =
        '#' +
        parts
          .map((v) =>
            Math.round(255 * unit(v))
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')
    } else if (key === 'pr') item.finish.roughness = unit(value)
    else if (key === 'pm') item.finish.metalness = unit(value)
    else if (key === 'ns') item.finish.roughness = Math.sqrt(2 / (Math.max(0, Number(value)) + 2))
  }
  if (!materials.length) throw Error()
  return materials
}

export async function rasterize(file: File, slot: TerrainChannel) {
  if (file.size > 16 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(file.type)) throw Error()
  const image = await createImageBitmap(file)
  try {
    const side = mapSize(slot),
      canvas = document.createElement('canvas')
    canvas.width = canvas.height = side
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, side, side)
    const pixels = ctx.getImageData(0, 0, side, side).data
    let bytes = ''
    for (let i = 0; i < pixels.length; i += 4)
      bytes +=
        mapChannels(slot) === 3
          ? String.fromCharCode(pixels[i], pixels[i + 1], pixels[i + 2])
          : String.fromCharCode(pixels[i])
    return btoa(bytes)
  } finally {
    image.close()
  }
}
export async function importFinish(files: File[], choice = 0) {
  const material = files.find((f) => /\.(mtl|json)$/i.test(f.name))
  if (material && material.size > 500000) throw Error()
  if (material?.name.toLowerCase().endsWith('.json'))
    return TerrainSwatch.parse(JSON.parse(await material.text()))
  const item = material ? parseMTL(await material.text())[choice] : undefined
  const finish = item?.finish ?? baseFinish(files[0].name)
  const images = new Map(files.map((f) => [basename(f.name), f]))
  if (item) {
    for (const slot of Object.keys(item.files) as TerrainChannel[]) {
      const file = images.get(item.files[slot]!)
      if (!file) throw Error(item.files[slot])
      finish[slot] = await rasterize(file, slot)
    }
  } else {
    if (files.length > 4) throw Error()
    for (const file of files) {
      const path = file.name.toLowerCase()
      const slot: TerrainChannel =
        files.length === 1
          ? 'albedo'
          : /normal|nrm/.test(path)
            ? 'normal'
            : /rough/.test(path)
              ? 'rough'
              : /metal/.test(path)
                ? 'metal'
                : 'albedo'
      if (finish[slot]) throw Error()
      finish[slot] = await rasterize(file, slot)
      if (slot === 'rough') finish.roughness = 1
      if (slot === 'metal') finish.metalness = 1
    }
  }
  return TerrainSwatch.parse({ finish, tint: item?.tint ?? '#ffffff', repeat: 1 })
}
