import { expect, it } from 'vitest'
import { collection, isCommunityEdition, titles, millLines } from '../packages/game-schema/src'
import { projectRules } from '../apps/web/src/projectRules'
import en from '../apps/web/src/en.json'

it('includes a goal, a turn, a key rule and an English translation for every built-in game', () => {
  const sheets = [
    ...titles.filter((id) => !isCommunityEdition(id)).map((id) => collection[id].rules),
    ...Object.values(projectRules),
  ]
  for (const lines of sheets) {
    expect(lines.length).toBeGreaterThanOrEqual(3)
    for (const line of lines) {
      expect(line.trim()).not.toBe('')
      expect(en, line).toHaveProperty([line])
    }
  }
})

it('defines a mill on the same straight lines that the game accepts', () => {
  const rules = collection.mills.rules.join(' ')
  expect(rules).toMatch(/moulin.*3 pions.*horizontal ou vertical/)
  expect(rules).toContain('hors moulin')
  expect(millLines[0]).toEqual([0, 3, 6])
  expect(
    millLines.every(
      ([a, b, c]) =>
        a !== c &&
        ((a % 7 === b % 7 && b % 7 === c % 7) || Math.floor(a / 7) === Math.floor(c / 7)),
    ),
  ).toBe(true)
})
