import { z } from 'zod'

// Stable cosmetic IDs are shared by persistence, room presence and the renderer.
// This catalog contains only free items. An outfit is not proof of ownership.
export const animals = [
  'fox',
  'panda',
  'rabbit',
  'cat',
  'bear',
  'koala',
  'raccoon',
  'deer',
] as const
export const cosmetics = {
  eyes: ['round', 'happy', 'sleepy', 'star'],
  marking: ['blush', 'freckles', 'stripes', 'plain'],
  hat: ['none', 'beanie', 'cap', 'crown', 'wizard', 'flower'],
  eyewear: ['none', 'round', 'shades', 'visor'],
  outfit: ['sweater', 'hoodie', 'varsity', 'royal', 'sailor'],
  neck: ['none', 'scarf', 'bow', 'medal'],
  shoes: ['sneakers', 'boots', 'plain'],
} as const
const dye = z.string().regex(/^#[a-f0-9]{6}$/i)
export const Look = z.strictObject({
  eyes: z.enum(cosmetics.eyes),
  marking: z.enum(cosmetics.marking),
  hat: z.enum(cosmetics.hat),
  eyewear: z.enum(cosmetics.eyewear),
  outfit: z.enum(cosmetics.outfit),
  neck: z.enum(cosmetics.neck),
  shoes: z.enum(cosmetics.shoes),
  fur: dye.optional(),
  iris: dye,
  top: dye,
  accent: dye,
  hatColor: dye,
  pants: dye,
  sole: dye,
})
export type Look = z.infer<typeof Look>
export const naturalFur = {
  fox: '#ed823c',
  panda: '#faf4e9',
  rabbit: '#ffe5eb',
  cat: '#ffbd54',
  bear: '#bf7443',
  koala: '#a9b6cc',
  raccoon: '#8d95b7',
  deer: '#ca7945',
}
export const defaultLook: Look = {
  eyes: 'round',
  marking: 'blush',
  hat: 'none',
  eyewear: 'none',
  outfit: 'sweater',
  neck: 'none',
  shoes: 'sneakers',
  iris: '#211c37',
  top: '#8255e9',
  accent: '#ffc15d',
  hatColor: '#f18150',
  pants: '#414055',
  sole: '#fff4d9',
}
export const Profile = z.strictObject({
  animal: z.enum(animals),
  name: z
    .string()
    .trim()
    .max(20)
    .regex(/^[^\p{C}]*$/u),
  look: Look.optional(),
})
export type Profile = z.infer<typeof Profile>
