import catalog from './en.json'
const setting = 'tableverse.locale'
function saved() {
  try {
    return localStorage.getItem(setting) === 'en' ? 'en' : 'fr'
  } catch {
    return 'fr'
  }
}
export const locale = saved()
document.documentElement.lang = locale
export function translate(key: string) {
  return locale === 'en' && Object.hasOwn(catalog, key) ? catalog[key as keyof typeof catalog] : key
}
export function changeLanguage() {
  localStorage.setItem(setting, locale === 'en' ? 'fr' : 'en')
  location.reload()
}
