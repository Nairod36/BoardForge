import { defaultLook, cosmeticCatalog, type Profile, type ShopState } from '@tableverse/game-schema'
const portraits = {
  tiger: 'Tigre',
  penguin: 'Manchot',
  fox: 'Renard',
  panda: 'Panda',
  rabbit: 'Lapin',
  cat: 'Chat',
  bear: 'Ours',
  koala: 'Koala',
  raccoon: 'Raton',
  deer: 'Faon',
  boy: 'Garçon',
  girl: 'Fille',
}
export const labels = {
  animal: 'Personnage',
  eyes: 'Yeux',
  marking: 'Joues',
  hat: 'Couvre-chef',
  eyewear: 'Lunettes',
  outfit: 'Haut',
  neck: 'Accessoire',
  shoes: 'Chaussures',
  fur: 'Pelage',
  skin: 'Peau',
  hair: 'Cheveux',
  iris: 'Iris',
  top: 'Tissu',
  accent: 'Détails',
  hatColor: 'Couleur du chapeau',
  pants: 'Pantalon',
  sole: 'Couleur des chaussures',
}
const choices = {
  wink: 'Clin d’œil',
  diamonds: 'Losanges',
  beret: 'Béret',
  headphones: 'Casque audio',
  halo: 'Auréole',
  monocle: 'Monocle',
  goggles: 'Lunettes pilote',
  tuxedo: 'Smoking',
  orbit: 'Orbite',
  crystal: 'Cristal',
  tie: 'Cravate',
  hightops: 'Montantes',
  wings: 'Ailées',
  round: 'Ronds',
  happy: 'Joyeux',
  sleepy: 'Endormis',
  star: 'Étoiles',
  blush: 'Rosées',
  freckles: 'Taches de rousseur',
  stripes: 'Rayures',
  plain: 'Uni',
  none: 'Aucun',
  beanie: 'Bonnet',
  cap: 'Casquette',
  crown: 'Couronne',
  wizard: 'Chapeau de mage',
  flower: 'Fleur',
  shades: 'Solaires',
  visor: 'Visière',
  sweater: 'Pull',
  hoodie: 'Sweat à capuche',
  varsity: 'Blouson',
  royal: 'Cape royale',
  sailor: 'Marinière',
  scarf: 'Écharpe',
  bow: 'Nœud papillon',
  medal: 'Médaille',
  sneakers: 'Baskets',
  boots: 'Bottes',
}

export function cosmeticName(key: string) {
  const [slot, option] = key.split(':')
  if (slot === 'animal') return portraits[option as keyof typeof portraits] ?? option
  if (slot === 'eyewear' && option === 'round') return 'Rondes'
  return choices[option as keyof typeof choices] ?? option
}
export function tryOn(person: Profile, key: string): Profile {
  if (!cosmeticCatalog.includes(key)) return person
  const [slot, option] = key.split(':')
  const look = person.look ?? defaultLook
  if (slot === 'animal')
    return {
      ...person,
      animal: option as Profile['animal'],
      look: { ...look, fur: person.animal === option ? look.fur : undefined },
    }
  return { ...person, look: { ...look, [slot]: option } }
}
export const focusFor = (slot: string) =>
  slot === 'shoes'
    ? 'feet'
    : slot === 'outfit' || slot === 'neck'
      ? 'body'
      : slot === 'animal'
        ? 'full'
        : 'head'
export type Catalogue = { locks: ShopState['locked']; state?: ShopState }
export function access(key: string, { locks, state }: Catalogue) {
  const lock = locks.find((l) => l.key === key)
  const owned = !!state?.owned.includes(key)
  const grade = !!(state?.grade && lock?.gradeIds.includes(state.grade.id))
  const offer = lock
    ? state?.items
        .filter((i) => i.kind === 'cosmetic' && i.cosmeticKey === key && i.active)
        .sort((a, b) => (a.pricePoints ?? 0) - (b.pricePoints ?? 0))[0]
    : undefined
  const price = offer?.pricePoints ?? lock?.pricePoints
  return {
    owned,
    grade,
    offer,
    price,
    premium: !!lock && price !== 0,
    blocked: !!lock && !owned && !grade && !state?.admin,
  }
}
