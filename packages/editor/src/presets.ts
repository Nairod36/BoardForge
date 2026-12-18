import {
  ModelPreset,
  type Entity,
  type GameDefinition,
  type AstraProfile,
} from '@tableverse/game-schema'
import { placeAstra } from '@tableverse/asset-library'
import { cell, nearest, uid } from '@tableverse/shared'
import { detach, pin } from './objects'

export function saveModel(name: string, source?: Entity, armyProfile?: AstraProfile) {
  const id = uid()
  const profile = armyProfile && { ...structuredClone(armyProfile), id, name }
  const object = source && structuredClone(source)
  if (object) {
    Object.assign(object, { name, id: uid(), locked: false, hidden: false })
    detach(object)
    pin(object)
    const c = object.components
    if (c.CustomProperties) delete c.CustomProperties.bfGroup
    c.Transform.position = [0, 0, 0]
    if (c.Ownership !== undefined) c.Ownership = 0
    if (c.Astra && profile) {
      c.Astra = {
        profile: id,
        at: 0,
        unit: '',
        squad: '',
        level: 0,
        open: false,
        generated: false,
        span: c.Astra.span,
        traits: c.Astra.traits,
        layout: { scale: profile.scale, offset: [0, 0, 0] },
      }
    }
  }
  return ModelPreset.parse({ id, name, object, profile })
}

export function vacantCell(d: GameDefinition) {
  const b = d.board
  const used = new Set(
    d.entities.map((e) => {
      const { Transform: t, Astra: x } = e.components
      if (x) return x.at
      const { i, j } = nearest(b, t.position[0], t.position[2])
      return j * b.cols + i
    }),
  )
  const distance = (n: number) =>
    Math.hypot((n % b.cols) - (b.cols - 1) / 2, Math.floor(n / b.cols) - (b.rows - 1) / 2)
  return Array.from({ length: b.cols * b.rows }, (_, n) => n)
    .filter((n) => !used.has(n))
    .sort((a, b) => distance(a) - distance(b))[0] as number | undefined
}

// Mutate only the candidate document. One editor undo removes the piece and any imported profile.
export function placeSavedModel(d: GameDefinition, preset: ModelPreset, seat: number) {
  const { object, profile } = ModelPreset.parse(preset)
  const at = vacantCell(d)
  if (at === undefined || d.entities.length >= 250) throw Error('Board full')
  if (profile) {
    const a = d.settings.astra
    if (!a) throw Error('Missing books')
    // A standalone model can only offer replacements available in its new army.
    if (profile.wargear) {
      const available = new Set(a.army.arsenal?.map((e) => e.id))
      profile.wargear = profile.wargear
        .map((o) => ({ ...o, choices: o.choices.filter((id) => available.has(id)) }))
        .filter((o) => o.choices.length)
    }
    const existing = a.army.profiles.find((p) => p.id === profile.id)
    if (!existing || JSON.stringify(existing) !== JSON.stringify(profile)) {
      if (existing) profile.id = uid()
      a.army.profiles.push(profile)
      a.keywords = [
        ...new Set([
          ...a.keywords,
          ...profile.tags,
          ...profile.surfaces,
          ...profile.gear.flatMap((v) => (v.keyword ? [v.keyword] : [])),
        ]),
      ]
    }
    if (!object) return placeAstra(d, profile, at, seat)
    Object.assign(object.components.Astra!, { profile: profile.id, at })
  }
  if (!object) throw Error('Missing model')
  object.id = uid()
  const c = object.components
  if (c.Ownership !== undefined || c.Unit) c.Ownership = seat
  c.Transform.position = cell(d.board, at % d.board.cols, Math.floor(at / d.board.cols))
  d.entities.push(object)
  return object
}
