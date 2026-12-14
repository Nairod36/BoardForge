import { describe, expect, it } from 'vitest'
import {
  cosmeticCatalog,
  defaultLook,
  Profile,
  wornCosmetics,
  type ShopState,
} from '../packages/game-schema/src'
import { access, cosmeticName, focusFor, tryOn } from '../apps/web/src/cosmetics'

const key = 'hat:halo'
const locks = [{ key, gradeIds: ['gold'] }]
const current: Profile = {
  name: 'Iris',
  animal: 'penguin',
  look: { ...defaultLook, fur: '#333344', shoes: 'hightops' },
}
const state: ShopState = {
  enabled: true,
  preview: false,
  admin: false,
  points: 300,
  grade: null,
  owned: [],
  locked: locks,
  daily: { points: 0, available: false },
  payments: false,
  items: [
    {
      id: '4faadae9-4c2e-41d5-8b74-234dcb522602',
      kind: 'cosmetic',
      cosmeticKey: key,
      name: 'Auréole',
      pricePoints: 250,
      active: true,
      sort: 0,
      description: '',
      priceCents: null,
      currency: 'EUR',
      gradeId: null,
      durationDays: null,
      points: null,
    },
  ],
}
describe('wardrobe', () => {
  it('accepts every preview without mutating the saved look', () => {
    expect(new Set(cosmeticCatalog).size).toBe(cosmeticCatalog.length)
    for (const cosmetic of cosmeticCatalog) {
      const preview = Profile.parse(tryOn(current, cosmetic))
      expect(wornCosmetics(preview)).toContain(cosmetic)
      expect(cosmeticName(cosmetic)).toBeTruthy()
    }
    expect(tryOn(current, 'animal:tiger').look?.fur).toBeUndefined()
    expect(current.look).toEqual({ ...defaultLook, fur: '#333344', shoes: 'hightops' })
    expect(tryOn(current, 'hat:unknown')).toBe(current)
  })
  it('distinguishes a preview, a free item and a permanent purchase', () => {
    expect(access(key, { locks })).toMatchObject({ premium: true, blocked: true })
    expect(access(key, { locks, state })).toMatchObject({ price: 250, blocked: true })
    expect(access(key, { locks: [], state })).toMatchObject({
      premium: false,
      blocked: false,
      offer: undefined,
    })
    expect(access(key, { locks, state: { ...state, owned: [key] } })).toMatchObject({
      premium: true,
      blocked: false,
      owned: true,
    })
    expect(access(key, { locks, state: { ...state, admin: true } })).toMatchObject({
      premium: true,
      blocked: false,
      owned: false,
    })
  })
  it('keeps grade access separate from ownership and respects a free claim', () => {
    const grade = {
      id: 'gold',
      name: 'Gold',
      color: '#ffd700',
      rank: 2,
      bonusPercent: 0,
      dailyBonus: 0,
      expires: null,
    }
    expect(access(key, { locks, state: { ...state, grade } })).toMatchObject({
      grade: true,
      blocked: false,
      owned: false,
    })
    expect(
      access(key, { locks, state: { ...state, items: [{ ...state.items[0], pricePoints: 0 }] } }),
    ).toMatchObject({ premium: false, blocked: true, price: 0 })
    expect(access(key, { locks, state: { ...state, items: [] } })).toMatchObject({
      offer: undefined,
      blocked: true,
    })
  })
  it('frames the relevant body part', () => {
    expect(['animal', 'hat', 'eyewear', 'neck', 'outfit', 'shoes'].map(focusFor)).toEqual([
      'full',
      'head',
      'head',
      'body',
      'body',
      'feet',
    ])
  })
})
