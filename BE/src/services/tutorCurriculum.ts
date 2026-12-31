import en from './locales/en.json' with { type: 'json' }
import hi from './locales/hi.json' with { type: 'json' }
import or from './locales/or.json' with { type: 'json' }

import type {
  MiniGameSpec,
  TeachingPlan,
  TeachingScene,
  UnderstandingCheck,
} from '../schemas/teachingSceneSchema.js'

export interface ChatMessage {
  id: string
  role: 'ai' | 'student'
  text: string
  createdAt: string
  flagged?: boolean
  sources?: Array<{
    contentItemId: string
    title: string
    fileName: string
    pageNumber: number
  }>
}

export interface WhiteboardState {
  title: string
  currentConcept: string
  scenes: TeachingScene[]
  understandingCheck: UnderstandingCheck
  miniGame?: MiniGameSpec
  updatedAt: string
}

export interface TutorSession {
  chapterId: string
  subject: string
  chapter: string
  currentTopic: string
  progress: number
  language: string
  messages: ChatMessage[]
  whiteboard: WhiteboardState | null
}

export interface ChapterMeta {
  subject: string
  chapter: string
  defaultTopic: string
  defaultProgress: number
  topics: { title: string; status: 'Done' | 'Learning' | 'Upcoming' }[]
}

const CHAPTER_META: Record<string, ChapterMeta> = {
  'earths-movement': {
    subject: 'Science',
    chapter: "Earth's movement",
    defaultTopic: "Earth's Axis and Rotation",
    defaultProgress: 27,
    topics: [
      { title: 'The Sun, Earth, and Moon', status: 'Done' },
      { title: "Earth's Axis and Rotation", status: 'Learning' },
      { title: 'The Apparent Movement of the Sun', status: 'Upcoming' },
      { title: 'Day and Night Cycle', status: 'Upcoming' },
      { title: 'Sunrise and Sunset', status: 'Upcoming' },
    ],
  },
  'water-cycle': {
    subject: 'Science',
    chapter: 'Water Cycle & Weather',
    defaultTopic: 'Water Cycle',
    defaultProgress: 40,
    topics: [
      { title: 'Water Cycle', status: 'Learning' },
      { title: 'Evaporation & Condensation', status: 'Upcoming' },
      { title: 'Precipitation & Collection', status: 'Upcoming' },
    ],
  },
  fractions: {
    subject: 'Mathematics',
    chapter: 'Fractions & Decimals',
    defaultTopic: 'Equivalent Fractions',
    defaultProgress: 74,
    topics: [
      { title: 'Parts of a Whole', status: 'Done' },
      { title: 'Equivalent Fractions', status: 'Learning' },
      { title: 'Decimals on a Number Line', status: 'Upcoming' },
    ],
  },
  'linear-equations': {
    subject: 'Mathematics',
    chapter: 'Linear Equations & Geometry',
    defaultTopic: 'Solving Linear Equations',
    defaultProgress: 50,
    topics: [
      { title: 'Solving Linear Equations', status: 'Learning' },
      { title: 'Triangles & Angles', status: 'Upcoming' },
    ],
  },
  'english-grammar': {
    subject: 'English',
    chapter: 'Grammar & Reading',
    defaultTopic: 'Parts of Speech',
    defaultProgress: 60,
    topics: [
      { title: 'Parts of Speech', status: 'Learning' },
      { title: 'Reading Comprehension', status: 'Upcoming' },
    ],
  },
  'hindi-vyakaran': {
    subject: 'Hindi',
    chapter: 'हिंदी व्याकरण',
    defaultTopic: 'संज्ञा और सर्वनाम',
    defaultProgress: 55,
    topics: [
      { title: 'संज्ञा और सर्वनाम', status: 'Learning' },
      { title: 'वाक्य रचना', status: 'Upcoming' },
    ],
  },
  'social-freedom': {
    subject: 'Social Science',
    chapter: 'Modern Indian History',
    defaultTopic: 'Indian Freedom Movement',
    defaultProgress: 45,
    topics: [
      { title: 'Indian Freedom Movement', status: 'Learning' },
      { title: 'Key Leaders & Milestones', status: 'Upcoming' },
    ],
  },
  'india-rivers': {
    subject: 'Geography',
    chapter: 'Physical Geography of India',
    defaultTopic: 'Rivers of India',
    defaultProgress: 50,
    topics: [
      { title: 'Rivers of India', status: 'Learning' },
      { title: 'Himalayan vs Peninsular Rivers', status: 'Upcoming' },
    ],
  },
}

export function getChaptersCatalog() {
  return Object.entries(CHAPTER_META).map(([id, meta]) => ({
    id,
    subject: meta.subject,
    chapter: meta.chapter,
    defaultTopic: meta.defaultTopic,
    topics: meta.topics,
  }))
}

export function tutorLanguage(value: string = 'EN'): 'EN' | 'HI' | 'OR' {
  const language = value.toUpperCase()
  return language === 'HI' || language === 'OR' ? language : 'EN'
}

const topicKeys = new Map(
  (Object.keys(en) as (keyof typeof en)[])
    .filter((key) => key.startsWith('topic.'))
    .map((key) => [en[key], key]),
)

function topicLabel(language: string, value: string) {
  const key = topicKeys.get(value)
  return key ? tutorMessage(language, key) : value
}

function welcomeMessage(session: Pick<TutorSession, 'language' | 'subject' | 'chapter' | 'currentTopic'>) {
  const { language, subject, chapter, currentTopic } = session
  return tutorMessage(language, 'welcome', {
    subject: topicLabel(language, subject),
    chapter: topicLabel(language, chapter),
    topic: topicLabel(language, currentTopic),
  })
}

export function localizeTutorWelcome(session: TutorSession) {
  const greeting = session.messages[0]
  if (greeting?.role === 'ai' && /^msg-\d+$/.test(greeting.id)) {
    greeting.text = welcomeMessage(session)
  }
  return session
}

function tutorMessage(language: string, key: keyof typeof en, values: Record<string, string> = {}) {
  const dictionary = { EN: en, HI: hi, OR: or }[tutorLanguage(language)]
  return dictionary[key].replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match)
}

export function resolveTutorTopic(chapterId: string, topic?: string, language = 'EN') {
  const key = Object.hasOwn(CHAPTER_META, chapterId) ? chapterId : 'earths-movement'
  const meta = CHAPTER_META[key]
  const title = topic && meta.topics.some((item) => item.title === topic) ? topic : meta.defaultTopic
  const locale = tutorLanguage(language)
  const suffix = locale === 'EN' ? '' : `::${locale}`
  return { key, meta, title, sessionKey: `${key}::${title}${suffix}` }
}

export function createTutorSession(chapterId: string, language = 'EN', topic?: string): TutorSession {
  const { key, meta, title } = resolveTutorTopic(chapterId, topic)
  return {
    chapterId: key,
    subject: meta.subject,
    chapter: meta.chapter,
    currentTopic: title,
    progress: meta.defaultProgress,
    language: tutorLanguage(language),
    messages: [
      {
        id: `msg-${Date.now()}`,
        role: 'ai',
        text: welcomeMessage({ language, subject: meta.subject, chapter: meta.chapter, currentTopic: title }),
        createdAt: new Date().toISOString(),
      },
    ],
    whiteboard: null,
  }
}

export function buildFallbackPlan(session: TutorSession, userMessage: string): TeachingPlan {
  const q = userMessage.toLowerCase()
  const topic = topicLabel(session.language, session.currentTopic)
  const subject = topicLabel(session.language, session.subject)
  const copy = (key: keyof typeof en) => tutorMessage(session.language, key, { question: userMessage, topic, subject })
  if (session.subject === 'Mathematics') {
    if (session.chapterId === 'linear-equations' || q.includes('equation') || q.includes('x')) {
      return {
        reply: copy('equationReply'),
        boardTitle: copy('equationTitle'),
        currentConcept: topic,
        scenes: [
          {
            id: 'sc-eq-1',
            sceneTitle: copy('equationScene'),
            learningObjective: copy('equationObjective'),
            renderer: 'equation-workspace',
            narration: copy('equationNarration'),
            shortExplanation: copy('equationExplanation'),
            highlightTarget: { id: 'step-1', label: copy('equationAnchor'), xPct: 45, yPct: 40 },
            visualData: {
              equation: '2x + 4 = 12',
              steps: [
                { id: 'step-1', expression: '2x + 4 - 4 = 12 - 4', note: copy('subtract') },
                { id: 'step-2', expression: '2x = 8', note: copy('simplify') },
                { id: 'step-3', expression: 'x = 4', note: copy('divide') },
              ],
            },
          },
        ],
        understandingCheck: {
          question: copy('equationCheck'),
          options: ['2', '5', '8'],
          correctIndex: 1,
          explanation: copy('equationFeedback'),
        },
        miniGame: {
          type: 'order-steps',
          title: copy('equationGame'),
          prompt: copy('equationPrompt'),
          data: { steps: [copy('equationStart'), `${copy('subtract')} → 2x = 8`, `${copy('divide')} → x = 4`] },
        },
      }
    }
    return {
      reply: copy('fractionReply'),
      boardTitle: topic,
      currentConcept: topic,
      scenes: [
        {
          id: 'sc-frac-1',
          sceneTitle: copy('fractionScene'),
          learningObjective: copy('fractionObjective'),
          renderer: 'fraction-builder',
          narration: copy('fractionNarration'),
          shortExplanation: copy('fractionExplanation'),
          highlightTarget: { id: 'frac-bar', label: copy('fractionAnchor'), xPct: 50, yPct: 45 },
          visualData: {
            numerator: 1,
            denominator: 2,
            compareNumerator: 2,
            compareDenominator: 4,
            note: copy('fractionNote'),
          },
        },
      ],
      understandingCheck: {
        question: copy('fractionCheck'),
        options: ['2/4', '2/3', '3/5'],
        correctIndex: 0,
        explanation: copy('fractionFeedback'),
      },
      miniGame: {
        type: 'fraction-builder',
        title: copy('fractionGame'),
        prompt: copy('fractionPrompt'),
        data: { numerator: 2, denominator: 4 },
      },
    }
  }

  return {
    reply: copy('generalReply'),
    boardTitle: topic,
    currentConcept: topic,
    scenes: [
      {
        id: 'sc-1',
        sceneTitle: topic,
        learningObjective: copy('generalObjective'),
        renderer: 'handwritten-board',
        narration: copy('generalNarration'),
        shortExplanation: copy('generalExplanation'),
        highlightTarget: { id: 'line-1', label: copy('generalAnchor'), xPct: 45, yPct: 40 },
        visualData: {
          heading: topic,
          lines: [
            { id: 'line-1', text: copy('topic'), highlight: true },
            { id: 'line-2', text: copy('generalQuestionHint') },
          ],
        },
      },
    ],
    understandingCheck: {
      question: copy('generalCheck'),
      options: [subject, copy('art'), copy('music')],
      correctIndex: 0,
      explanation: copy('generalFeedback'),
    },
  }
}
