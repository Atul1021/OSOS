import {
  buildFallbackPlan,
  createTutorSession,
  getChaptersCatalog,
  localizeTutorWelcome,
  resolveTutorTopic,
  tutorLanguage,
  type TutorSession,
} from './tutorCurriculum'

const sessionCache = new Map<string, TutorSession>()
const provider = 'curriculum-engine'

function readSession(chapterId: string, language?: string, topic?: string) {
  const key = `learniq.demo.tutor.${resolveTutorTopic(chapterId, topic, language).sessionKey}`
  let session = sessionCache.get(key)
  try {
    const saved = localStorage.getItem(key)
    if (saved) session = JSON.parse(saved)
  } catch {
    // The demo can still run when browser storage is unavailable.
  }
  return { key, session: session ? localizeTutorWelcome(session) : createTutorSession(chapterId, language, topic) }
}

function saveSession(key: string, session: TutorSession) {
  sessionCache.set(key, session)
  try {
    localStorage.setItem(key, JSON.stringify(session))
  } catch {
    // Keep this session in memory if storage is unavailable or full.
  }
}

export function demoTutorRequest(url: string, options?: RequestInit): Response {
  const request = new URL(url, location.origin)
  const [action, chapter] = request.pathname.slice('/api/ai/tutor/'.length).split('/')
  if (action === 'chapters') return Response.json({ ok: true, chapters: getChaptersCatalog() })

  const body = typeof options?.body === 'string' ? JSON.parse(options.body) : {}
  const chapterId = chapter ? decodeURIComponent(chapter) : body.chapterId
  const language = tutorLanguage(body.language ?? request.searchParams.get('lang') ?? 'EN')
  const topic = body.topic ?? request.searchParams.get('topic') ?? undefined
  const { key, session } = readSession(chapterId, language, topic)

  if (action === 'reset') {
    const fresh = createTutorSession(chapterId, language, topic)
    saveSession(key, fresh)
    return Response.json({ ok: true, session: fresh, provider })
  }

  if (action === 'chat') {
    const message = typeof body.message === 'string' ? body.message.trim() : ''
    if (!message || message.length > 2000) {
      return Response.json({ ok: false, error: 'Enter a question of up to 2,000 characters.' }, { status: 400 })
    }
    const plan = buildFallbackPlan(session, message)
    const now = new Date().toISOString()
    session.language = language
    session.progress = Math.min(100, session.progress + 4)
    session.whiteboard = {
      title: plan.boardTitle,
      currentConcept: plan.currentConcept,
      scenes: plan.scenes,
      understandingCheck: plan.understandingCheck,
      miniGame: plan.miniGame,
      updatedAt: now,
    }
    session.messages.push(
      { id: crypto.randomUUID(), role: 'student', text: message, createdAt: now },
      { id: crypto.randomUUID(), role: 'ai', text: plan.reply, createdAt: now },
    )
    saveSession(key, session)
    return Response.json({ ok: true, session, provider, suggestedTab: plan.suggestedTab })
  }

  if (action === 'flag') {
    const message = session.messages.find(({ id }) => id === body.messageId)
    if (message) message.flagged = true
    saveSession(key, session)
  } else if (action === 'session') {
    saveSession(key, session)
  } else {
    return Response.json({ ok: false, error: 'Tutor endpoint not found.' }, { status: 404 })
  }
  return Response.json({ ok: true, session, provider })
}
