import type { LanguageCode } from '../types/gov'
import en from './locales/en.json'
import hi from './locales/hi.json'
import or from './locales/or.json'
import screenEn from './locales/screen.en.json'
import screenHi from './locales/screen.hi.json'
import screenOr from './locales/screen.or.json'

export const LANGUAGES = ['en', 'hi', 'or'] as const
export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: en.languageName,
  hi: hi.languageName,
  or: or.languageName,
}

const dictionaries: Record<LanguageCode, Record<string, string>> = {
  en: { ...screenEn, ...en },
  hi: { ...screenHi, ...hi },
  or: { ...screenOr, ...or },
}

const keyBySource = new Map(
  Object.entries({ ...screenEn, ...en }).filter(([key]) => key !== 'languageName').map(([key, value]) => [value.trim().replace(/\s+/g, ' '), key]),
)

export function languageCode(value: unknown): LanguageCode {
  return value === 'hi' || value === 'or' || value === 'en' ? value : 'en'
}

export function t(lang: LanguageCode, key: string, values?: Record<string, string | number | null | undefined>): string {
  const message = dictionaries[lang][key] ?? dictionaries.en[key] ?? key
  return values ? message.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match)) : message
}

export function navText(lang: LanguageCode, label: string) {
  return dictionaries[lang][`nav.${label}`] ?? translatedCopy(lang, label)
}

export function demoProfile(lang: LanguageCode, roleId: string) {
  const key = `demo.profile.${roleId}`
  const englishName = dictionaries.en[key] ?? en['demo.profile.student']
  const name = dictionaries[lang][key] ?? englishName
  const [firstName, ...lastNames] = name.split(' ')
  const initials = englishName.split(' ').map((part) => part[0]).join('')
  return { name, firstName, lastName: lastNames.join(' '), initials }
}

export function translatedCopy<T>(lang: LanguageCode, value: T): T {
  if (typeof value !== 'string' || lang === 'en') return value
  const key = keyBySource.get(value.trim().replace(/\s+/g, ' '))
  return key ? (t(lang, key) as T) : value
}
