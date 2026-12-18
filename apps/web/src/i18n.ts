import { useSyncExternalStore } from 'react'
import parlor from './parlorLabels.json'
import catalog from './en.json'
import french from './fr.json'

import japanese from './ja.json'

const catalogs: Record<string, Record<string, string>> = {
  en: { ...catalog, ...parlor.en },
  fr: french,
  ja: { ...japanese, ...parlor.ja },
}
type Language = 'en' | 'fr' | 'ja'
function isLanguage(value: string | null): value is Language {
  return value !== null && Object.hasOwn(catalogs, value)
}
const setting = 'tableverse.locale'
function saved(): Language {
  try {
    const value = localStorage.getItem(setting)
    if (isLanguage(value)) return value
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
    : 'BoardForge · ' + localized('Studio 3D', '3D Studio')
}
export function translate(key: string) {
  const dictionary = catalogs[locale]
  return Object.hasOwn(dictionary, key) ? dictionary[key] : key
}
// Some workshop controls provide both original labels inline.
export function localized(fr: string, en: string) {
  return locale === 'fr' ? fr : locale === 'ja' ? translate(en) : en
}
// Only translate built-in display strings. IDs, custom names and saved data stay canonical.
export function sideLabel(name: string) {
  return name.replace(
    /^(?:Player|Joueur) (\d+)$/,
    locale === 'ja' ? 'プレイヤー$1' : localized('Joueur $1', 'Player $1'),
  )
}
export function templateLabel(name: string) {
  if (name === 'Nouveau plateau') return translate(name)
  if (locale !== 'en' && Object.hasOwn(french, name)) return translate(name)
  return sideLabel(name)
}
export function useLocale() {
  return useSyncExternalStore(subscribe, () => locale)
}
export function changeLanguage(language: string) {
  if (!isLanguage(language) || language === locale) return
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
      if (locale === 'ja' && counter)
        return 'カウンターラファール！ プレイヤー' + counter[1] + 'が' + counter[2] + '枚引く'
      if (counter)
        return (
          'Counter-Rafale! P' +
          counter[1] +
          ' draws ' +
          counter[2] +
          (counter[2] === '1' ? ' card' : ' cards')
        )
      if (locale === 'ja') {
        part = part
          .replace(/^renvoi \+(\d+) à J(\d+)$/, 'プレイヤー$2に＋$1を返す')
          .replace(/^pioche (\d+) et passe$/, '$1枚引いて手番を飛ばす')
          .replace(/^Budget de (\d+) points$/, '予算：$1ポイント')
          .replace(/(\d+) carte\(s\)/g, '$1枚')
          .replace(/(\d+) pas\b/g, '$1歩')
          .replace(/(\d+) PV\b/g, 'HP $1')
          .replace(/(\d+) énergie\b/g, 'エネルギー $1')
          .replace(/(\d+) PC\b/g, 'CP $1')
          .replace(/(\d+) restants?$/, '残り$1')
          .replace(/^J(\d+)\b/, 'プレイヤー$1')
      }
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
