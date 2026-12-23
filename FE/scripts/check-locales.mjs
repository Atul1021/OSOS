import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const languages = ['en', 'hi', 'or']
const groups = [
  'src/i18n/locales/{language}.json',
  'src/i18n/locales/screen.{language}.json',
  'src/i18n/locales/reading.{language}.json',
  '../BE/src/sios/locales/{language}.json',
  '../BE/src/services/locales/{language}.json',
]

function messages(value, prefix = '', result = new Map()) {
  if (typeof value === 'string') {
    result.set(prefix, value)
  } else {
    for (const [key, child] of Object.entries(value)) {
      messages(child, prefix ? `${prefix}.${key}` : key, result)
    }
  }
  return result
}

function load(pattern, language) {
  const file = new URL(`../${pattern.replace('{language}', language)}`, import.meta.url)
  return messages(JSON.parse(readFileSync(file, 'utf8')))
}

const slots = (message) => [...message.matchAll(/\{(\w+)\}/g)].map(([, slot]) => slot).sort()

for (const group of groups) {
  const source = load(group, 'en')
  for (const language of languages) {
    const localized = load(group, language)
    assert.deepEqual([...localized.keys()].sort(), [...source.keys()].sort(), `${group} is missing ${language} keys`)
    for (const [key, message] of localized) {
      assert.ok(message.trim(), `${language}.${key} is empty`)
      assert.deepEqual(slots(message), slots(source.get(key)), `${language}.${key} has different placeholders`)
    }
  }
}
console.log('English, Hindi and Odia catalogs have matching keys and placeholders.')
