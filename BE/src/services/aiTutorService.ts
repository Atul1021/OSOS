import fs from 'node:fs'
import path from 'node:path'
import {
  sanitizeSvgMarkup,
  TeachingPlanSchema,
  type TeachingPlan,
} from '../schemas/teachingSceneSchema.js'
import { findApprovedAssets } from './assetLibraryService.js'
import { buildFallbackPlan, createTutorSession, localizeTutorWelcome, resolveTutorTopic, tutorLanguage, type TutorSession } from './tutorCurriculum.js'

export { getChaptersCatalog } from './tutorCurriculum.js'
export type { ChatMessage, ChapterMeta, TutorSession, WhiteboardState } from './tutorCurriculum.js'

export interface FlagRecord {
  id: string
  chapterId: string
  messageId: string
  reason: string
  createdAt: string
}

const LOCAL_DATA_DIR = path.resolve(process.cwd(), 'data')

function loadSessions(dataDir: string): Record<string, TutorSession> {
  try {
    return JSON.parse(fs.readFileSync(path.join(dataDir, 'tutor-sessions.json'), 'utf8')) as Record<string, TutorSession>
  } catch {
    return {}
  }
}

function saveSessions(dataDir: string, sessions: Record<string, TutorSession>) {
  fs.mkdirSync(dataDir, { recursive: true })
  fs.writeFileSync(path.join(dataDir, 'tutor-sessions.json'), JSON.stringify(sessions, null, 2))
}

export function getOrCreateSession(chapterId: string, language = 'EN', topic?: string, dataDir = LOCAL_DATA_DIR): TutorSession {
  const sessions = loadSessions(dataDir)
  const { sessionKey } = resolveTutorTopic(chapterId, topic, language)
  if (sessions[sessionKey]) return localizeTutorWelcome(sessions[sessionKey])

  const created = createTutorSession(chapterId, language, topic)
  sessions[sessionKey] = created
  saveSessions(dataDir, sessions)
  return created
}

export function resetSession(chapterId: string, language = 'EN', topic?: string, dataDir = LOCAL_DATA_DIR): TutorSession {
  const sessions = loadSessions(dataDir)
  const { sessionKey } = resolveTutorTopic(chapterId, topic, language)
  delete sessions[sessionKey]
  saveSessions(dataDir, sessions)
  return getOrCreateSession(chapterId, language, topic, dataDir)
}

export function flagMessage(chapterId: string, messageId: string, reason: string, dataDir = LOCAL_DATA_DIR): FlagRecord {
  const sessions = loadSessions(dataDir)
  for (const session of Object.values(sessions)) {
    if (session.chapterId === chapterId) {
      const msg = session.messages.find((m) => m.id === messageId)
      if (msg) msg.flagged = true
    }
  }
  saveSessions(dataDir, sessions)

  const flagsFile = path.join(dataDir, 'tutor-flags.json')
  let flags: FlagRecord[] = []
  if (fs.existsSync(flagsFile)) {
    try {
      flags = JSON.parse(fs.readFileSync(flagsFile, 'utf8')) as FlagRecord[]
    } catch {
      flags = []
    }
  }
  const record: FlagRecord = {
    id: `flag-${Date.now()}`,
    chapterId,
    messageId,
    reason: reason || 'Inaccurate or unclear explanation',
    createdAt: new Date().toISOString(),
  }
  flags.push(record)
  fs.writeFileSync(flagsFile, JSON.stringify(flags, null, 2))
  return record
}

export interface TutorTurnResult {
  session: TutorSession
  suggestedTab?: 'playground' | 'videos' | 'quizzes' | 'flashcards'
  provider: 'gemini' | 'openai' | 'curriculum-engine'
  llmError?: string
}

function parseLlmJson(raw: string) {
  let cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
  const firstBrace = cleaned.indexOf('{')
  const lastBrace = cleaned.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1)
  }
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1')
  return JSON.parse(cleaned)
}

async function callTeachingDirectorLlm(
  session: TutorSession,
  userMessage: string,
  language: string,
): Promise<{ plan?: TeachingPlan; provider: 'gemini' | 'openai'; error?: string } | null> {
  const approvedAssets = findApprovedAssets(session.subject, session.currentTopic)
    .map((a) => `${a.id}: ${a.title} (${a.urlOrKey})`)
    .join('; ')

  const systemPrompt = [
    `You are the SIOS Odisha AI Tutor, an intelligent classroom teacher and Lesson Director for ${session.subject} → Chapter: "${session.chapter}" → Active Topic: "${session.currentTopic}".`,
    `STRICT TOPIC SCOPE: Answer ONLY questions relevant to "${session.currentTopic}" / "${session.chapter}" (${session.subject}). If off-topic, politely redirect back to "${session.currentTopic}".`,
    `Language code: ${language} (EN=English, HI=Hindi Unicode, OR=Odia Unicode).`,
    approvedAssets ? `Approved assets available: ${approvedAssets}.` : '',
    'Select the BEST educational renderer per scene (DO NOT turn everything into a generic flowchart). Available renderers and their required visualData shapes:',
    '1. "illustrated-scene": { sceneKey: "earth-rotation"|"day-night"|"water-cycle"|"plant-cell"|"generic", caption: string, labels: [{ id, text, xPct, yPct }] }',
    '2. "scientific-process": { stages: [{ id, title, detail, badge }] }',
    '3. "fraction-builder": { numerator: number, denominator: number, compareNumerator?: number, compareDenominator?: number, note: string }',
    '4. "number-line": { min: number, max: number, step: number, highlightValue: number, label: string }',
    '5. "geometry-canvas": { shape: "triangle"|"rectangle"|"angle"|"circle", measurements: [{ label, value }], angleDeg?: number }',
    '6. "equation-workspace": { equation: string, steps: [{ id, expression, note }] }',
    '7. "comparison-board": { leftTitle: string, rightTitle: string, rows: [{ id, aspect, left, right }] }',
    '8. "historical-timeline": { events: [{ id, year, title, detail }] }',
    '9. "geography-map": { region: string, features: [{ id, name, category, detail, xPct, yPct }] }',
    '10. "sentence-builder": { sentence: string, tokens: [{ id, word, role, color }] }',
    '11. "reading-passage": { title: string, passage: string, highlights: [{ id, phrase, note }] }',
    '12. "concept-map": { center: string, branches: [{ id, label, detail }] }',
    '13. "handwritten-board": { heading: string, lines: [{ id, text, highlight? }] }',
    '14. "safe-svg": { svgMarkup: string } (only if none of 1-13 fit).',
    'Return ONLY strictly valid RFC-8259 JSON (double-quoted keys, no trailing commas, no markdown) matching:',
    '{ "reply": string, "boardTitle": string, "currentConcept": string, "scenes": [ { "id": string, "sceneTitle": string, "learningObjective": string, "renderer": RendererType, "narration": string, "shortExplanation": string, "highlightTarget": { "id": string, "label": string, "xPct": number, "yPct": number }, "visualData": object } ], "understandingCheck": { "question": string, "options": [3 strings], "correctIndex": 0|1|2, "explanation": string }, "miniGame": { "type": "match-pairs"|"order-steps"|"fill-gap"|"sort-objects"|"fraction-builder"|"correct-mistake"|"sentence-builder", "title": string, "prompt": string, "data": object } }',
    'For miniGame.data: match-pairs => { pairs: [{ left, right }] }; order-steps => { steps: [strings in correct order] }; fill-gap => { sentenceWithBlank: string, answer: string, choices: [3 strings] }; fraction-builder => { numerator: number, denominator: number }; sentence-builder => { words: [strings in correct order] }; correct-mistake => { statement: string, options: [3 strings], correctIndex: number }.',
  ]
    .filter(Boolean)
    .join('\n')

  const geminiKey = process.env.GEMINI_API_KEY?.trim()
  if (geminiKey) {
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite'
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${systemPrompt}${attempt > 0 ? '\nIMPORTANT: Ensure 100% valid JSON with no trailing commas.' : ''}\n\nRecent chat:\n${session.messages
                      .slice(-6)
                      .map((m) => `${m.role}: ${m.text}`)
                      .join('\n')}\nStudent Question: ${userMessage}`,
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
          }),
        },
      )
      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText)
        return { provider: 'gemini', error: `Gemini API ${res.status}: ${errText.slice(0, 140)}` }
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[]
      }
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text
      if (!raw) continue
      try {
        const parsed = parseLlmJson(raw)
        const validated = TeachingPlanSchema.safeParse(parsed)
        if (validated.success) {
          return { plan: validated.data, provider: 'gemini' }
        }
      } catch {
        // Retry once on malformed JSON
      }
    }
    return { provider: 'gemini', error: 'AI response needed a retry — using curriculum board.' }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim()
  if (openaiKey) {
    const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini'
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          ...session.messages.slice(-6).map((m) => ({
            role: m.role === 'ai' ? 'assistant' : 'user',
            content: m.text,
          })),
          { role: 'user', content: userMessage },
        ],
      }),
    })
    if (res.ok) {
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[]
      }
      const raw = data.choices?.[0]?.message?.content
      if (raw) {
        const parsed = parseLlmJson(raw)
        const validated = TeachingPlanSchema.safeParse(parsed)
        if (validated.success) {
          return { plan: validated.data, provider: 'openai' }
        }
      }
    } else {
      const errText = await res.text().catch(() => res.statusText)
      return { provider: 'openai', error: `OpenAI API ${res.status}: ${errText.slice(0, 140)}` }
    }
  }

  return null
}

export async function processTutorTurn(
  chapterId: string,
  userMessage: string,
  language = 'EN',
  topic?: string,
  dataDir = LOCAL_DATA_DIR,
): Promise<TutorTurnResult> {
  const session = getOrCreateSession(chapterId, language, topic, dataDir)
  session.language = tutorLanguage(language)

  session.messages.push({
    id: `msg-u-${Date.now()}`,
    role: 'student',
    text: userMessage.trim(),
    createdAt: new Date().toISOString(),
  })

  let plan: TeachingPlan | undefined
  let provider: 'gemini' | 'openai' | 'curriculum-engine' = 'curriculum-engine'
  let llmError: string | undefined

  try {
    const attempt = await callTeachingDirectorLlm(session, userMessage.trim(), session.language)
    if (attempt?.plan) {
      plan = attempt.plan
      provider = attempt.provider
    } else if (attempt?.error) {
      llmError = attempt.error
    }
  } catch (err) {
    llmError = err instanceof Error ? err.message : 'LLM call failed'
  }

  const finalPlan = plan ?? buildFallbackPlan(session, userMessage.trim())
  const sanitizedScenes = finalPlan.scenes.map((sc) => {
    if (sc.renderer === 'safe-svg' && typeof sc.visualData?.svgMarkup === 'string') {
      return {
        ...sc,
        visualData: { ...sc.visualData, svgMarkup: sanitizeSvgMarkup(sc.visualData.svgMarkup) },
      }
    }
    return sc
  })

  session.whiteboard = {
    title: finalPlan.boardTitle,
    currentConcept: finalPlan.currentConcept,
    scenes: sanitizedScenes,
    understandingCheck: finalPlan.understandingCheck,
    miniGame: finalPlan.miniGame,
    updatedAt: new Date().toISOString(),
  }
  session.progress = Math.min(100, session.progress + 4)

  session.messages.push({
    id: `msg-a-${Date.now() + 1}`,
    role: 'ai',
    text: finalPlan.reply,
    createdAt: new Date().toISOString(),
  })

  const sessions = loadSessions(dataDir)
  sessions[resolveTutorTopic(session.chapterId, session.currentTopic, language).sessionKey] = session
  saveSessions(dataDir, sessions)

  return {
    session,
    suggestedTab: finalPlan.suggestedTab,
    provider,
    llmError,
  }
}
