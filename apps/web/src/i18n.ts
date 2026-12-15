import { useSyncExternalStore } from 'react'
import catalog from './en.json'
import french from './fr.json'

type Language = 'en' | 'fr'
const setting = 'tableverse.locale'
function saved(): Language {
  try {
    if (localStorage.getItem(setting) === 'fr') return 'fr'
  } catch {
    // Embedded browsers may deny storage. Keep the in-memory preference usable.
  }
  return 'en'
}
export let locale = saved()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function updateDocument() {
  document.documentElement.lang = locale
  document.title = document.querySelector('#root[data-player]')
    ? 'BoardForge · ' + translate('Jeux')
    : 'BoardForge · ' + (locale === 'en' ? '3D Studio' : 'Studio 3D')
}
export function translate(key: string) {
  const dictionary: Record<string, string> = locale === 'en' ? catalog : french
  return Object.hasOwn(dictionary, key) ? dictionary[key] : key
}
// Only translate built-in display strings. IDs, custom names and saved data stay canonical.
export function sideLabel(name: string) {
  return name.replace(/^(?:Player|Joueur) (\d+)$/, locale === 'fr' ? 'Joueur $1' : 'Player $1')
}
export function templateLabel(name: string) {
  if (name === 'Nouveau plateau') return translate(name)
  if (locale === 'fr' && Object.hasOwn(french, name)) return french[name as keyof typeof french]
  return sideLabel(name)
}
export function useLocale() {
  return useSyncExternalStore(subscribe, () => locale)
}
export function changeLanguage(language: Language = locale === 'en' ? 'fr' : 'en') {
  if (language === locale) return
  locale = language
  try {
    localStorage.setItem(setting, locale)
  } catch {
    // A language change must not interrupt the session, even in private mode.
  }
  updateDocument()
  listeners.forEach((listener) => listener())
}
updateDocument()

// Engine choices and events stay canonical over the network. Format individual
// action fragments here, never chat, account names, or creator-authored prose.
export function gameText(message: string): string {
  const full = translate(message)
  if (full !== message || locale === 'fr') return full
  return message
    .split(' · ')
    .map((part) => {
      const literal = translate(part)
      if (literal !== part) return literal
      const counter = /^Contre-Rafale ! J(\d+) pioche (\d+) cartes?$/.exec(part)
      if (counter)
        return (
          'Counter-Rafale! P' +
          counter[1] +
          ' draws ' +
          counter[2] +
          (counter[2] === '1' ? ' card' : ' cards')
        )
      return sideLabel(part)
        .replace(/^renvoi \+(\d+) à J(\d+)$/, 'send +$1 back to P$2')
        .replace(/^Rafale · pioche (\d+) et passe$/, 'Rafale · draw $1 and skip')
        .replace(/^pioche (\d+) et passe$/, 'draw $1 and skip')
        .replace(/^Budget de (\d+) points$/, 'Budget of $1 points')
        .replace(
          /^(Carte|Banque|Colonne|Retourner|Annonce|Joue|Mise|Changer|Pioche|Encaisser|Bouclier à|Bouclier|Contrat|Activer|Accusation|Éclair|Soigner|Relais à|Défier|Aller en|Couronne|Objectif|Tempête ligne|Indices|Sceaux|Soupçon|Menace|Ouvre avec) (.+)$/,
          (_, verb: string, target: string) => translate(verb) + ' ' + translate(target),
        )
        .replace(/(\d+) carte\(s\)/, '$1 card(s)')
        .replace(/(\d+) pas\b/g, '$1 steps')
        .replace(/(\d+) PV\b/g, '$1 HP')
        .replace(/(\d+) énergie\b/g, '$1 energy')
        .replace(/(\d+) PC\b/g, '$1 CP')
        .replace(/(\d+) restants?$/, '$1 left')
        .replace(/^J(\d+)\b/, 'P$1')
    })
    .join(' · ')
}
