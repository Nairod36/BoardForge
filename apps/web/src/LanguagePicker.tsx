import { Globe2, ChevronDown } from 'lucide-react'
import { changeLanguage, translate, useLocale } from './i18n'
import './language.css'

export function LanguagePicker() {
  const language = useLocale()
  const title = translate('Langue')
  return (
    <label className="language-picker" title={title}>
      <Globe2 aria-hidden />
      <span aria-hidden>{language.toUpperCase()}</span>
      <ChevronDown aria-hidden />
      <select
        aria-label={title}
        value={language}
        onChange={(event) => changeLanguage(event.currentTarget.value)}
      >
        <option value="en" lang="en">
          English
        </option>
        <option value="fr" lang="fr">
          Français
        </option>
        <option value="ja" lang="ja">
          日本語
        </option>
      </select>
    </label>
  )
}
