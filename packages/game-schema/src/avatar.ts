import { z } from 'zod'

// Stable cosmetic IDs are shared by persistence, room presence and the renderer.
// Access is controlled by the shop. An outfit is not proof of ownership.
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
// Preserve the original eight automatic guest assignments and saved profile field.
export const people = ['boy', 'girl'] as const
export const avatars = [...animals, ...people, 'penguin', 'tiger'] as const
export function isHuman(id: string): id is (typeof people)[number] {
  return id === 'boy' || id === 'girl'
}
export const skinTones = [
  '#ffe2cc',
  '#ffcca5',
  '#eda071',
  '#ce8459',
  '#ad6442',
  '#884426',
  '#653628',
  '#48291e',
] as const
export const hairTones = [
  '#241c30',
  '#4e2b27',
  '#893d2e',
  '#cc6b35',
  '#f3bd69',
  '#e8dde6',
  '#915ada',
  '#307995',
] as const
export const humanColors = (id: (typeof people)[number], look: Look) => ({
  skin: look.skin ?? skinTones[1],
  hair: look.hair ?? hairTones[id === 'girl' ? 2 : 1],
})
export const cosmetics = {
  eyes: ['round', 'happy', 'sleepy', 'star', 'wink'],
  marking: ['blush', 'freckles', 'stripes', 'plain', 'diamonds'],
  hat: ['none', 'beanie', 'cap', 'crown', 'wizard', 'flower', 'beret', 'headphones', 'halo'],
  eyewear: ['none', 'round', 'shades', 'visor', 'monocle', 'goggles'],
  outfit: ['sweater', 'hoodie', 'varsity', 'royal', 'sailor', 'tuxedo', 'orbit'],
  neck: ['none', 'scarf', 'bow', 'medal', 'tie', 'crystal'],
  shoes: ['sneakers', 'boots', 'plain', 'hightops', 'wings'],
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
  hair: dye.optional(),
  skin: dye.optional(),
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
  penguin: '#343450',
  tiger: '#f89c45',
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
  animal: z.enum(avatars),
  name: z
    .string()
    .trim()
    .max(20)
    .regex(/^[^\p{C}]*$/u),
  look: Look.optional(),
})
export type Profile = z.infer<typeof Profile>
