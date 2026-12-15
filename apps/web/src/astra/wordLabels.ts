import { keywordNames } from '@tableverse/game-schema'
import { locale, templateLabel } from '../i18n'
export const w = (key: string): string => {
  const fr = locale === 'fr',
    pairs: Record<string, readonly string[]> = keywordNames
  if (key === 'STR04') return fr ? 'PHASE · n°' : 'PHASE · no.'
  if (key.startsWith('area@')) return (fr ? 'DEDANS · ' : 'INSIDE · ') + templateLabel(key.slice(5))
  if (key.startsWith('@')) return templateLabel(key.slice(1))
  if (key.startsWith('done.')) return (fr ? 'A FAIT' : 'DID') + ' [' + w(key.slice(5)) + ']'
  if (key.startsWith('phase.'))
    return (fr ? 'ACTION RÉALISÉE' : 'DONE THIS PHASE') + ' [' + w(key.slice(6)) + ']'
  const terms: Record<string, string[]> = {
    ability: ['CAPACITÉ', 'ABILITY'],
    half: ['À DEMI-PORTÉE', 'WITHIN HALF RANGE'],
    afterShot: ['APRÈS TIR', 'AFTER SHOOTING'],
    afterMove: ['APRÈS DÉPLACEMENT', 'AFTER MOVE'],
    afterOpen: ['APRÈS INTERACTION', 'AFTER INTERACTION'],
    afterAbility: ['APRÈS CAPACITÉ', 'AFTER ABILITY'],
  }
  return (
    (Object.hasOwn(pairs, key) ? pairs[key] : Object.hasOwn(terms, key) ? terms[key] : undefined)?.[
      fr ? 0 : 1
    ] ?? key
  )
}
export const describeWords = (v: string) => v.replace(/\b[A-Z]{3}\d{2}\b/g, w)
