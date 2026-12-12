import { maxCards, type Card } from '@tableverse/game-schema'

export const packs = {
  classic: 'Classique · 52',
  jokers: 'Avec jokers · 54',
  double: 'Double jeu · 108',
  short: 'Jeu court · 32',
  numbered: 'Cartes numérotées',
  arcana: 'Alchimie · 60',
  colors: 'Cinq couleurs · 50',
}
export type Pack = keyof typeof packs
export function pack(kind: Pack, size = 50): Card[] {
  const plain = (name: string): Card => ({ name, effect: 'none', cost: 0, power: 0 })
  if (kind === 'numbered') {
    if (!Number.isInteger(size) || size < 1 || size > maxCards)
      throw Error('Taille de paquet invalide')
    return Array.from({ length: size }, (_, i) => plain(String(i + 1)))
  }
  if (kind === 'colors')
    return ['Rubis', 'Ambre', 'Soleil', 'Jade', 'Azur'].flatMap((family) =>
      Array.from({ length: 10 }, (_, i) => ({
        ...plain(family + ' ' + (i + 1)),
        family,
        rank: String(i + 1),
      })),
    )
  if (kind === 'arcana') {
    const families = ['Comète', 'Source', 'Ambre', 'Foudre', 'Rosée', 'Or']
    const effects = ['damage', 'heal', 'gain'] as const
    return families.flatMap((name, k) =>
      Array.from({ length: 10 }, (_, i) => ({
        name: name + ' ' + (i + 1),
        effect: effects[k % 3],
        cost: k % 3 === 2 ? 0 : Math.floor(i / 3),
        power: 1 + Math.floor(i / 2) + (k >= 3 ? 1 : 0),
      })),
    )
  }
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
  const deck: Card[] = ['♠', '♥', '♦', '♣'].flatMap((s) =>
    ranks.slice(kind === 'short' ? 5 : 0).map((r) => ({ ...plain(r + s), family: s, rank: r })),
  )
  if (kind === 'jokers' || kind === 'double') deck.push(plain('Joker ♥'), plain('Joker ♠'))
  return kind === 'double' ? deck.concat(structuredClone(deck)) : deck
}
