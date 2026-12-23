import en from './locales/en.json' with { type: 'json' }
import hi from './locales/hi.json' with { type: 'json' }
import or from './locales/or.json' with { type: 'json' }

export const pilotIds = {
  organization: 'sios-pilot-od',
  session: 'sios-pilot-2026',
  grade: 'sios-pilot-grade10',
  course: 'sios-pilot-math10',
  lesson: 'sios-pilot-linear-equations',
  assessment: 'sios-pilot-equations-check',
  centreA: 'sios-pilot-centre-a',
  centreB: 'sios-pilot-centre-b',
} as const

const messages = { en, hi, or }
export type PilotLocale = keyof typeof messages

export function pilotLocale(value: unknown): PilotLocale {
  return value === 'en' || value === 'hi' || value === 'or' ? value : 'or'
}

export function pilotText(locale: PilotLocale, key: keyof typeof en) {
  return messages[locale][key]
}

export function localizedUnit(locale: PilotLocale) {
  const copy = messages[locale]
  return {
    title: copy.title, objective: copy.objective, introduction: copy.introduction,
    steps: [
      { equation: 'x + 5 = 12', caption: copy.step1 },
      { equation: 'x + 5 − 5 = 12 − 5', caption: copy.step2 },
      { equation: 'x = 7', caption: copy.step3 },
      { equation: '7 + 5 = 12', caption: copy.step4 },
    ],
    understandingCheck: {
      question: copy.checkPrompt,
      options: [copy.checkOption1, copy.checkOption2],
      correctIndex: 1,
      explanation: copy.checkExplanation,
    },
  }
}

export const unit = localizedUnit('or')

export function localizedQuestions(locale: PilotLocale) {
  const copy = messages[locale]
  return [
    { id: 'q1', prompt: copy.q1, options: ['5', '7', '12'], correct: 1, explanation: copy.q1Feedback },
    { id: 'q2', prompt: copy.q2, options: [copy.q2Option1, copy.q2Option2, copy.q2Option3], correct: 2, explanation: copy.q2Feedback },
  ] as const
}

export function offlineLessonHtml(locale: PilotLocale) {
  const unit = localizedUnit(locale)
  const steps = unit.steps.map(({ equation, caption }) =>
    `<figure><p dir="ltr">${equation}</p><figcaption>${caption}</figcaption></figure>`).join('')
  return `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${unit.title}</title><style>body{max-width:42rem;margin:2rem auto;padding:0 1rem;font:1.1rem/1.7 system-ui,sans-serif;color:#173a3a}figure{margin:1rem 0;padding:1rem;background:#eef7f4;border-radius:.5rem}figure p{font-family:monospace;font-weight:700}</style><main><h1>${unit.title}</h1><p>${unit.objective}</p><p>${unit.introduction}</p>${steps}</main></html>`
}
