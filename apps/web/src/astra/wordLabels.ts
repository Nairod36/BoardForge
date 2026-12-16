import { keywordNames } from '@tableverse/game-schema'
import { localized, templateLabel } from '../i18n'
export const w = (key: string): string => {
  const pairs: Record<string, readonly string[]> = keywordNames
  if (key === 'STR04') return localized('PHASE · n°', 'PHASE · no.')
  if (key.startsWith('area@'))
    return localized('DEDANS · ', 'INSIDE · ') + templateLabel(key.slice(5))
  if (key.startsWith('@')) return templateLabel(key.slice(1))
  if (key.startsWith('done.')) return localized('A FAIT', 'DID') + ' [' + w(key.slice(5)) + ']'
  if (key.startsWith('phase.'))
    return localized('ACTION RÉALISÉE', 'DONE THIS PHASE') + ' [' + w(key.slice(6)) + ']'
  const terms: Record<string, string[]> = {
    ability: ['CAPACITÉ', 'ABILITY'],
    half: ['À DEMI-PORTÉE', 'WITHIN HALF RANGE'],
    afterShot: ['APRÈS TIR', 'AFTER SHOOTING'],
    afterMove: ['APRÈS DÉPLACEMENT', 'AFTER MOVE'],
    afterOpen: ['APRÈS INTERACTION', 'AFTER INTERACTION'],
    afterAbility: ['APRÈS CAPACITÉ', 'AFTER ABILITY'],
  }
  const pair = Object.hasOwn(pairs, key)
    ? pairs[key]
    : Object.hasOwn(terms, key)
      ? terms[key]
      : undefined
  return pair ? localized(pair[0], pair[1]) : key
}
export const describeWords = (v: string) => v.replace(/\b[A-Z]{3}\d{2}\b/g, w)
