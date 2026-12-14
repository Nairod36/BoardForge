import { useSyncExternalStore } from 'react'
import catalog from './en.json'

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
  return locale === 'en' && Object.hasOwn(catalog, key) ? catalog[key as keyof typeof catalog] : key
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
