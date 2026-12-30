import { useUiCopy } from '../../i18n/useUiCopy'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flag,
  History,
  Maximize2,
  Mic,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  RotateCw,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { LANGUAGES, LANGUAGE_LABELS, languageCode, t } from '../../i18n/translations'
import { tutorRequest } from '../../services/tutorClient'
import { fetchStudentWorkspaceApi, type StudentWorkspaceSubject } from '../../services/studentClient'
import { InteractiveWhiteboardStage, type WhiteboardData } from '../../components/student/InteractiveWhiteboardStage'
import { SelectDropdown } from '../../components/ui/SelectDropdown'

type TabId = 'tutor' | 'playground' | 'videos' | 'flashcards' | 'mindmap' | 'comic' | 'quizzes' | 'chapters'

interface ChapterPack {
  id: string
  subject: string
  chapter: string
  accuracy: number
  learnMeter: number
  retention: number
  topics: { title: string; status: 'Done' | 'Learning' | 'Upcoming' }[]
  flashcards: { front: string; back: string }[]
  quiz: { q: string; options: string[]; answer: number }[]
  videos: { title: string; duration: string; note: string }[]
  whiteboardTitle: string
  whiteboardPoints: string[]
  comparisonRows: { label: string; a: string; b: string }[]
}

const CHAPTERS: Record<string, ChapterPack> = {
  'earths-movement': {
    id: 'earths-movement',
    subject: 'Science',
    chapter: "Earth's movement",
    accuracy: 27,
    learnMeter: 20,
    retention: 58,
    topics: [
      { title: 'The Sun, Earth, and Moon', status: 'Done' },
      { title: "Earth's Axis and Rotation", status: 'Learning' },
      { title: 'The Apparent Movement of the Sun', status: 'Upcoming' },
      { title: 'Day and Night Cycle', status: 'Upcoming' },
      { title: 'Sunrise and Sunset', status: 'Upcoming' },
    ],
    flashcards: [
      { front: 'Rotation', back: 'The spinning of Earth on its own tilted axis (takes ~24 hours and causes Day & Night).' },
      { front: 'Revolution', back: 'The orbital movement of Earth around the Sun (takes ~365.25 days and causes Seasons).' },
      { front: 'Axial Tilt', back: "Earth's axis is tilted at 23.5°, causing uneven sunlight across hemispheres." },
      { front: 'Apparent Motion of Sun', back: 'The Sun appears to move East to West because Earth rotates West to East.' },
      { front: 'New Moon', back: 'Phase when the Moon sits between Earth and the Sun, so its lit side faces away from us.' },
    ],
    quiz: [
      {
        q: 'What causes day and night on Earth?',
        options: ["Earth's revolution around the Sun", "Earth's rotation on its axis", 'Moon blocking the Sun', 'Ocean tides'],
        answer: 1,
      },
      {
        q: 'In which direction does Earth rotate?',
        options: ['East to West', 'North to South', 'West to East', 'South to North'],
        answer: 2,
      },
      {
        q: 'Why can we not see the New Moon clearly at night?',
        options: ['It disappears', 'Its illuminated side faces away from Earth', 'Clouds always cover it', 'It moves behind Mars'],
        answer: 1,
      },
    ],
    videos: [
      { title: 'Phases of Moon explained using an orrery', duration: '04:12', note: 'Visualizes New Moon to Full Moon' },
      { title: 'The Sun, Earth, and Moon — Solar System for Kids', duration: '05:38', note: 'Orbit & rotation basics' },
      { title: 'Day and Night Cycle & Axial Tilt', duration: '03:45', note: 'Why sunrise happens in the East' },
    ],
    whiteboardTitle: "Earth's Rotation & Moon Phases",
    whiteboardPoints: [
      'Earth spins once every 24 hours on a 23.5° tilted axis (West → East).',
      'The half facing the Sun experiences Day; the opposite half experiences Night.',
      'As the Moon orbits Earth (~29.5 days), we see different fractions of its sunlit half.',
    ],
    comparisonRows: [
      { label: 'Motion', a: 'Rotation (Spin)', b: 'Revolution (Orbit)' },
      { label: 'Duration', a: '24 hours (1 day)', b: '365.25 days (1 year)' },
      { label: 'Main Effect', a: 'Day & Night cycle', b: 'Seasons & Year' },
    ],
  },
  fractions: {
    id: 'fractions',
    subject: 'Mathematics',
    chapter: 'Fractions & Decimals',
    accuracy: 74,
    learnMeter: 72,
    retention: 84,
    topics: [
      { title: 'Parts of a Whole', status: 'Done' },
      { title: 'Equivalent Fractions', status: 'Done' },
      { title: 'Comparing Unlike Fractions', status: 'Learning' },
      { title: 'Decimals on a Number Line', status: 'Upcoming' },
    ],
    flashcards: [
      { front: 'Numerator', back: 'Top number showing how many equal parts are counted.' },
      { front: 'Denominator', back: 'Bottom number showing total equal parts in one whole.' },
      { front: 'Equivalent Fractions', back: 'Fractions with different numbers that represent the same value (e.g. 1/2 = 2/4).' },
    ],
    quiz: [
      { q: 'Which fraction is equivalent to 1/2?', options: ['2/3', '3/6', '3/5', '4/6'], answer: 1 },
      { q: 'In 3/4, what does 4 represent?', options: ['Parts shaded', 'Total equal parts in the whole', 'Whole numbers', 'Remainder'], answer: 1 },
    ],
    videos: [
      { title: 'Fractions Made Visual with Area Models', duration: '04:05', note: 'Equivalent slices & number lines' },
      { title: 'Comparing Fractions Quickly', duration: '03:50', note: 'Common denominator strategy' },
    ],
    whiteboardTitle: 'Visualizing Equivalent Fractions',
    whiteboardPoints: [
      'Multiplying both numerator and denominator by the same number keeps value unchanged.',
      '1/2 = 2/4 = 4/8 — the whole stays the same size, only the slices get finer.',
    ],
    comparisonRows: [
      { label: 'Example', a: '1/2 (Half)', b: '2/4 (Two Quarters)' },
      { label: 'Decimal', a: '0.5', b: '0.50' },
      { label: 'Value', a: 'Equal', b: 'Equal' },
    ],
  },
}

interface ApiMessage {
  id: string
  role: 'ai' | 'student'
  text: string
  flagged?: boolean
  sources?: Array<{
    contentItemId: string
    title: string
    fileName: string
    pageNumber: number
  }>
}

interface ApiChapterCatalogItem {
  id: string
  subjectId?: string
  subject: string
  chapter: string
  defaultTopic: string
  topics: { title: string; status: 'Done' | 'Learning' | 'Upcoming' }[]
}

export function LearningBoardPage({ initialTab = 'tutor' }: { initialTab?: TabId }) {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const notify = useAppStore((s) => s.notify)

  const [studentSubjects, setStudentSubjects] = useState<StudentWorkspaceSubject[]>([])
  const [catalog, setCatalog] = useState<ApiChapterCatalogItem[]>([])
  const firstDbChapterId =
    studentSubjects.find((s) => s.chapters.length > 0)?.chapters[0]?.id ?? catalog[0]?.id ?? ''
  const chapterKey = params.get('chapter') || firstDbChapterId || 'earths-movement'
  const pack = CHAPTERS[chapterKey] ?? CHAPTERS['earths-movement']
  const liveChapterMatch = studentSubjects
    .flatMap((s) =>
      s.chapters.map((c) => ({
        subjectId: s.id,
        subjectName: s.name,
        chapter: c,
        materials: s.materials.filter((m) => m.chapterId === c.id),
      })),
    )
    .find((entry) => entry.chapter.id === chapterKey || entry.chapter.code === chapterKey)
  const activeCatalogItem = catalog.find((c) => c.id === chapterKey)
  const activeChapterTitle =
    liveChapterMatch?.chapter.title ?? activeCatalogItem?.chapter ?? studentSubjects[0]?.chapters[0]?.title ?? pack.chapter
  const activeTopics =
    liveChapterMatch?.chapter.topics.map((t, idx) => ({
      title: t.title,
      status: (idx === 0 ? 'Learning' : 'Upcoming') as 'Done' | 'Learning' | 'Upcoming',
      description: t.subtopics.length > 0 ? t.subtopics.map((st) => st.title).join(', ') : null,
    })) ??
    activeCatalogItem?.topics.map((t) => ({ ...t, description: null as string | null })) ??
    pack.topics.map((t) => ({ ...t, description: null as string | null }))

  const activeFlashcards = liveChapterMatch
    ? [
        {
          front: liveChapterMatch.chapter.title,
          back:
            liveChapterMatch.chapter.description ||
            `Core chapter in ${liveChapterMatch.subjectName} covering ${activeTopics.map((t) => t.title).join(', ')}.`,
        },
        ...liveChapterMatch.chapter.topics.map((t) => ({
          front: t.title,
          back:
            t.subtopics.length > 0
              ? `Subtopics: ${t.subtopics.map((st) => st.title).join(', ')}`
              : `Key concept in ${liveChapterMatch.chapter.title} (${liveChapterMatch.subjectName}).`,
        })),
        ...liveChapterMatch.materials.slice(0, 3).map((m) => ({
          front: m.title,
          back: m.description || `Linked study resource (${m.fileName}) in Study Materials.`,
        })),
      ]
    : pack.flashcards

  const activeVideos = liveChapterMatch
    ? liveChapterMatch.materials.map((m) => ({
        id: m.id,
        title: m.title,
        duration:
          m.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(m.fileName)
            ? 'VIDEO'
            : m.mimeType.startsWith('audio/') || /\.(wav|mp3|ogg|m4a)$/i.test(m.fileName)
              ? 'AUDIO'
              : m.mimeType.startsWith('image/') || /\.(png|jpg|jpeg|svg|webp)$/i.test(m.fileName)
                ? 'IMAGE'
                : 'PDF',
        note: m.description || m.fileName,
      }))
    : pack.videos.map((v, i) => ({ ...v, id: `demo-${i}` }))

  const activeComicPanels = liveChapterMatch
    ? [
        {
          ep: 'Panel 1',
          line: `Teacher: "Welcome to ${liveChapterMatch.chapter.title}! Let's explore how it fits into ${liveChapterMatch.subjectName}."`,
        },
        {
          ep: 'Panel 2',
          line: `Student: "What should I learn first?" — Teacher: "Start with ${activeTopics[0]?.title ?? liveChapterMatch.chapter.title}."`,
        },
        {
          ep: 'Panel 3',
          line: `Key Idea: ${liveChapterMatch.chapter.description || activeTopics[1]?.description || `Break ${activeTopics[0]?.title ?? liveChapterMatch.chapter.title} into small examples.`}`,
        },
        {
          ep: 'Panel 4',
          line:
            liveChapterMatch.materials.length > 0
              ? `Next Step: Review "${liveChapterMatch.materials[0].title}" in Study Materials and test yourself!`
              : `Next Step: Ask the AI Tutor a practice question and take the chapter quiz!`,
        },
      ]
    : [
        { ep: 'Panel 1', line: 'Zara: "Why does the Sun seem to travel across the sky?"' },
        { ep: 'Panel 2', line: 'Leo: "It is actually Earth spinning West to East!"' },
        { ep: 'Panel 3', line: 'Capt. Stella: "Half of Earth faces sunlight — that is Day!"' },
        { ep: 'Panel 4', line: 'Zara: "And when our side turns away, night falls!"' },
      ]

  const [tab, setTab] = useState<TabId>(initialTab)
  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])
  const [accuracy, setAccuracy] = useState(pack.accuracy)
  const topicParam = params.get('topic') || undefined
  const [currentTopic, setCurrentTopic] = useState(topicParam ?? (pack.topics[1]?.title ?? pack.topics[0].title))
  const [leftCollapsed, setLeftCollapsed] = useState(false)
  const [boardFullscreen, setBoardFullscreen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyItems, setHistoryItems] = useState<
    Array<{
      id: string
      chapterId: string
      subject: string
      chapter: string
      topic: string
      language: string
      messageCount: number
      lastQuestion: string
      updatedAt: string
    }>
  >([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [mobilePane, setMobilePane] = useState<'tutor' | 'whiteboard'>('tutor')

  const openHistory = async () => {
    const next = !historyOpen
    setHistoryOpen(next)
    if (!next) return
    setHistoryLoading(true)
    try {
      const res = await tutorRequest('/api/ai/tutor/history')
      if (res.ok) {
        const data = (await res.json()) as { items?: typeof historyItems }
        setHistoryItems(data.items ?? [])
      }
    } finally {
      setHistoryLoading(false)
    }
  }
  const language = useAppStore((state) => state.language)
  const setLanguage = useAppStore((state) => state.setLanguage)
  const boardLang = language.toUpperCase()
  const [messages, setMessages] = useState<ApiMessage[]>([])
  const chatEndRef = useRef<HTMLDivElement | null>(null)
  const [whiteboard, setWhiteboard] = useState<WhiteboardData | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, sending])
  const [listening, setListening] = useState(false)
  const [providerLabel, setProviderLabel] = useState('unconfigured')
  const [input, setInput] = useState('')
  const [cardIdx, setCardIdx] = useState(0)
  const safeCardIdx = activeFlashcards.length > 0 ? cardIdx % activeFlashcards.length : 0
  const [flipped, setFlipped] = useState(false)
  const [rotationDeg, setRotationDeg] = useState(45)
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({})
  const [quizSubmitted, setQuizSubmitted] = useState(false)
  const [pinnedNote, setPinnedNote] = useState<ChapterPack['videos'][number] | null>(null)

  useEffect(() => {
    fetchStudentWorkspaceApi()
      .then((res) => setStudentSubjects(res.subjects))
      .catch(() => {})
    tutorRequest('/api/ai/tutor/chapters')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.chapters)) setCatalog(d.chapters)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    setLoadingSession(true)
    setApiError(null)
    const topicQuery = topicParam ? `&topic=${encodeURIComponent(topicParam)}` : ''
    tutorRequest(`/api/ai/tutor/session/${encodeURIComponent(chapterKey)}?lang=${encodeURIComponent(boardLang)}${topicQuery}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((data) => {
        if (!active || !data?.ok || !data.session) return
        setMessages(data.session.messages)
        setWhiteboard(data.session.whiteboard)
        setCurrentTopic(data.session.currentTopic)
        setAccuracy(data.session.progress)
        if (data.provider) setProviderLabel(data.provider)
      })
      .catch(() => {
        if (!active) return
        setApiError('Unable to reach AI Tutor API on port 4000.')
        notify(ui('ui.backend-offline-start-backend-server-on-port-4000'))
      })
      .finally(() => {
        if (active) setLoadingSession(false)
      })
    return () => {
      active = false
    }
  }, [chapterKey, topicParam, boardLang, notify])

  const switchChapter = (id: string) => {
    setParams({ chapter: id })
    setCardIdx(0)
    setFlipped(false)
    setQuizAnswers({})
    setQuizSubmitted(false)
    setPinnedNote(null)
  }

  const sendMessage = async (text = input) => {
    const q = text.trim()
    if (!q || sending) return
    setInput('')
    setSending(true)
    const optimisticId = `temp-${Date.now()}`
    setMessages((prev) => [...prev, { id: optimisticId, role: 'student', text: q }])
    try {
      const res = await tutorRequest('/api/ai/tutor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chapterId: chapterKey, topic: currentTopic, message: q, language: boardLang }),
      })
      const data = await res.json()
      if (data?.ok && data.session) {
        setMessages(data.session.messages)
        setWhiteboard(data.session.whiteboard)
        setCurrentTopic(data.session.currentTopic)
        setAccuracy(data.session.progress)
        if (data.provider) setProviderLabel(data.provider)
        setApiError(null)
        if (data.suggestedTab) setTab(data.suggestedTab)
      }
    } catch {
      notify(ui('ui.could-not-reach-ai-tutor-api'))
    } finally {
      setSending(false)
    }
  }

  const handleFlag = async (messageId: string) => {
    try {
      await tutorRequest('/api/ai/tutor/flag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chapterId: chapterKey, topic: currentTopic, language: boardLang, messageId, reason: 'Student flagged response' }),
      })
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, flagged: true } : m)))
      notify(import.meta.env.VITE_TUTOR_MODE === 'curriculum-demo' ? ui('ui.response-flagged-in-this-browser') : ui('ui.response-flagged-for-academic-review'))
    } catch {
      notify(ui('ui.failed-to-flag-response'))
    }
  }

  const handleResetChat = async () => {
    try {
      const res = await tutorRequest(`/api/ai/tutor/reset/${encodeURIComponent(chapterKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: boardLang, topic: currentTopic }),
      })
      const data = await res.json()
      if (data?.ok && data.session) {
        setMessages(data.session.messages)
        setWhiteboard(data.session.whiteboard)
        setCurrentTopic(data.session.currentTopic)
        setAccuracy(data.session.progress)
        if (data.provider) setProviderLabel(data.provider)
        notify(ui('ui.started-fresh-ai-tutor-session'))
      }
    } catch {
      notify(ui('ui.could-not-reset-session'))
    }
  }

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) {
      notify(ui('ui.read-aloud-is-not-supported-in-this-browser'))
      return
    }
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = `${language}-IN`
    window.speechSynthesis.speak(utter)
  }

  const startVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition
    if (!SpeechRec) {
      notify(ui('ui.voice-input-is-not-supported-in-this-browser'))
      return
    }
    const rec = new SpeechRec() as {
      lang: string
      onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void
      onerror: () => void
      onend: () => void
      start: () => void
    }
    rec.lang = `${language}-IN`
    setListening(true)
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript))
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    rec.start()
  }

  const submitQuiz = () => {
    const correct = pack.quiz.filter((item, idx) => quizAnswers[idx] === item.answer).length
    const pct = Math.round((correct / pack.quiz.length) * 100)
    setQuizSubmitted(true)
    setAccuracy(Math.max(accuracy, pct))
    notify(ui('ui.quiz-scored-value1-value2-value3', { value1: correct, value2: pack.quiz.length, value3: pct }))
  }

  return (
    <div
      className={
        boardFullscreen
          ? 'fixed inset-0 z-50 flex flex-col overflow-hidden bg-white'
          : 'flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white'
      }
    >
      {/* Slim 1-Row Learning Toolbar */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-[#e5eeec] bg-white px-3 py-1.5 lg:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => navigate('/app/student/dashboard')}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-[#5b7477] hover:bg-[#f2faf7] hover:text-[#087ea4]"
            title={ui('ui.back')}
          >
            <ArrowLeft size={13} />
          </button>
          <span className="h-3.5 w-px shrink-0 bg-[#e5eeec]" />
          <div className="w-[210px] shrink-0">
            <SelectDropdown
              size="sm"
              searchable
              searchPlaceholder={t(language, 'board.searchSubject')}
              value={
                activeCatalogItem?.subject ??
                liveChapterMatch?.subjectName ??
                (catalog.find((c) => c.id === chapterKey)?.subject || '')
              }
              placeholder={t(language, 'board.selectSubject')}
              options={Array.from(
                (catalog.length > 0 ? catalog : Object.values(CHAPTERS)).reduce((acc, c) => {
                  const mats = 'materialsCount' in c ? Number((c as { materialsCount?: number }).materialsCount ?? 0) : 0
                  const prev = acc.get(c.subject)
                  if (!prev) {
                    acc.set(c.subject, {
                      value: c.subject,
                      label: displayCopy(c.subject),
                      hasDot: mats > 0,
                    })
                  } else if (mats > 0) {
                    prev.hasDot = true
                  }
                  return acc
                }, new Map<string, { value: string; label: string; hasDot?: boolean }>()).values(),
              )}
              onChange={(subjName) => {
                const match = (catalog.length > 0 ? catalog : Object.values(CHAPTERS)).find(
                  (c) => c.subject === subjName,
                )
                if (match) switchChapter(match.id)
              }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <select
            aria-label={t(language, 'selectLanguage')}
            value={language}
            onChange={(e) => setLanguage(languageCode(e.target.value))}
            className="rounded-md border border-[#e5eeec] bg-white px-1.5 py-1 text-[11px] font-semibold text-[#173f4a] outline-none"
          >
            {LANGUAGES.map((code) => <option key={code} value={code} lang={code}>{LANGUAGE_LABELS[code]}</option>)}
          </select>
          <button
            type="button"
            onClick={() => void openHistory()}
            title={t(language, 'board.chatHistory')}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition ${
              historyOpen
                ? 'border-[#0B7A75] bg-[#eef8f6] text-[#0B7A75]'
                : 'border-[#e5eeec] text-[#5b7477] hover:bg-[#f4f9f7] hover:text-[#0B7A75]'
            }`}
          >
            <History size={13} />
          </button>
          <button
            type="button"
            onClick={handleResetChat}
            title={t(language, 'board.newSession')}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#dcebe6] bg-[#f4faf9] px-2 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#e5f5f1]"
          >
            <Plus size={13} />
            <span className="hidden sm:inline">{t(language, 'board.newSession')}</span>
          </button>
          <button
            type="button"
            onClick={() => setBoardFullscreen((v) => !v)}
            title={t(language, boardFullscreen ? 'board.exitFullscreenWorkspace' : 'board.fullscreenWorkspace')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#e5eeec] text-[#5b7477] hover:bg-[#f4f9f7] hover:text-[#0B7A75]"
          >
            {boardFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
          <button
            type="button"
            onClick={() => setLeftCollapsed(!leftCollapsed)}
            title={leftCollapsed ? ui('ui.expand-tutor-panel') : ui('ui.collapse-tutor-panel')}
            className="hidden h-7 w-7 items-center justify-center rounded-md border border-[#e5eeec] text-[#5b7477] hover:bg-[#f4f9f7] lg:inline-flex"
          >
            {leftCollapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
          </button>
        </div>

        {/* History Popover */}
        {historyOpen && (
          <div className="absolute top-full right-3 z-50 mt-1 w-80 overflow-hidden rounded-xl border border-[#dce8e4] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#edf2ef] bg-[#f7fbfa] px-3 py-2">
              <span className="text-[11px] font-bold text-[#173f4a]">{t(language, 'board.recentSessions')}</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="text-[10.5px] font-semibold text-[#6f8689] hover:text-[#0B7A75]"
              >
                Close
              </button>
            </div>
            <div className="tutor-scroll max-h-72 divide-y divide-[#f1f6f4] overflow-y-auto">
              {historyLoading ? (
                <div className="px-3 py-6 text-center text-xs text-[#6f8689]">Loading history…</div>
              ) : historyItems.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-[#6f8689]">{t(language, 'board.noSavedSessions')}</div>
              ) : (
                historyItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setHistoryOpen(false)
                      setCurrentTopic(item.topic)
                      switchChapter(item.chapterId)
                    }}
                    className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-[#f4faf9]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-bold text-[#173f4a]">
                        {item.subject} · {item.topic}
                      </span>
                      <span className="shrink-0 text-[9.5px] text-[#7f979a]">
                        {new Date(item.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    {item.lastQuestion && (
                      <span className="truncate text-[10.5px] text-[#5b7477]">{item.lastQuestion}</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Tutor / Whiteboard Switcher */}
      <div className="flex gap-1 border-b border-[#e5eeec] bg-[#f8fbfa] px-3 py-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('tutor')}
          className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold ${
            mobilePane === 'tutor' ? 'bg-[#087ea4] text-white' : 'text-[#5b7477]'
          }`}
        >
          {ui('ui.ai-tutor-tools')}
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('whiteboard')}
          className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold ${
            mobilePane === 'whiteboard' ? 'bg-[#087ea4] text-white' : 'text-[#5b7477]'
          }`}
        >
          {ui('ui.interactive-whiteboard')}
        </button>
      </div>

      {/* Full-Screen Borderless Split Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Left Panel: Side Rail + Active Learning Tool */}
        {!leftCollapsed && (
        <div className={`${mobilePane === 'tutor' ? 'flex' : 'hidden lg:flex'} min-h-0 flex-col overflow-hidden border-b border-[#e5eeec] bg-white lg:col-span-5 lg:border-r lg:border-b-0`}>
          <div className={`flex min-h-0 min-w-0 flex-1 flex-col p-4 ${tab === 'tutor' ? 'overflow-hidden' : 'tutor-scroll overflow-y-auto'}`}>
            {tab === 'tutor' && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="mb-1.5 flex shrink-0 items-center justify-between border-b border-[#edf2ef] pb-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#5b7477]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        providerLabel === 'unconfigured' || providerLabel === 'curriculum-engine'
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                    />
                    {providerLabel === 'unconfigured' || providerLabel === 'curriculum-engine'
                      ? 'AI Key Not Configured'
                      : providerLabel}
                  </span>
                </div>

                <div className="tutor-scroll min-h-0 flex-1 space-y-3 overflow-y-auto pr-1.5">
                  {loadingSession && (
                    <div className="text-xs text-[#6f8689]">{ui('ui.loading-saved-learning-session')}</div>
                  )}
                  {!loadingSession && providerLabel === 'unconfigured' && messages.length === 0 && (
                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs leading-relaxed text-amber-900">
                      <div className="font-bold">AI Tutor is not configured yet</div>
                      <p className="mt-1 text-amber-800">
                        Add and activate an API key in <strong>AI Management</strong> (Google Gemini, OpenAI, OpenRouter, Claude, or Ollama) to start live AI tutoring.
                      </p>
                    </div>
                  )}
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.role === 'student' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          m.role === 'student'
                            ? 'bg-[#087ea4] text-white'
                            : 'border border-[#e6efec] bg-[#f7fbfa] text-[#173f4a]'
                        }`}
                      >
                        {displayCopy(m.text)
                          .split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
                          .map((part, idx) => {
                            if (part.startsWith('**') && part.endsWith('**')) {
                              return <strong key={idx} className="font-semibold">{part.slice(2, -2)}</strong>
                            }
                            if (part.startsWith('*') && part.endsWith('*')) {
                              return <em key={idx}>{part.slice(1, -1)}</em>
                            }
                            if (part.startsWith('`') && part.endsWith('`')) {
                              return (
                                <code key={idx} className="rounded bg-black/5 px-1 py-0.5 font-mono text-[11px]">
                                  {part.slice(1, -1)}
                                </code>
                              )
                            }
                            return <span key={idx}>{part}</span>
                          })}
                      </div>
                      {m.role === 'ai' && (
                        <div className="mt-1 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => speakText(m.text)}
                            className="inline-flex items-center gap-1 text-[10px] text-[#8aa0a2] hover:text-[#087ea4]"
                          >
                            <Volume2 size={10} /> {' '}{ui('ui.listen')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFlag(m.id)}
                            className={`inline-flex items-center gap-1 text-[10px] ${
                              m.flagged ? 'font-semibold text-[#c25e1a]' : 'text-[#8aa0a2] hover:text-[#087ea4]'
                            }`}
                          >
                            <Flag size={10} /> {m.flagged ? ui('ui.flagged') : ui('ui.flag')}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {sending && (
                    <div className="text-[11px] font-medium text-[#087ea4]">{ui('ui.shikshiva-ai-tutor-is-thinking')}</div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="mt-2 flex shrink-0 items-center gap-1.5 overflow-x-auto pb-2">
                  {['Explain simply', 'Example', 'Practice', 'Quiz me'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => sendMessage(chip)}
                      className="shrink-0 rounded-full border border-[#dcebe6] bg-[#f6fbf9] px-2.5 py-1 text-[10.5px] font-medium text-[#0B7A75] hover:bg-[#e7f6f1]"
                    >
                      {displayCopy(chip)}
                    </button>
                  ))}
                </div>

                <form
                  className="flex shrink-0 gap-2 border-t border-[#edf2ef] bg-white pt-2.5"
                  onSubmit={(e) => {
                    e.preventDefault()
                    sendMessage()
                  }}
                >
                  <button
                    type="button"
                    onClick={startVoiceInput}
                    title={ui('ui.voice-input')}
                    className={`rounded-xl border px-2.5 py-2 text-xs ${
                      listening
                        ? 'border-[#c25e1a] bg-[#fff2e6] text-[#c25e1a]'
                        : 'border-[#dce8e5] bg-[#f8fbfa] text-[#5b7477] hover:text-[#087ea4]'
                    }`}
                  >
                    <Mic size={14} />
                  </button>
                  <input
                    value={input}
                    disabled={providerLabel === 'unconfigured'}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      providerLabel === 'unconfigured'
                        ? 'Configure an AI key in AI Management to chat'
                        : ui('ui.ask-shikshiva-ai-tutor-about-value1', { value1: displayCopy(activeChapterTitle) })
                    }
                    className="flex-1 rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs outline-none focus:border-[#087ea4] disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#087ea4] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Send size={13} /> {' '}{ui('ui.send')}
                  </button>
                </form>
              </div>
            )}

            {tab === 'playground' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                    {ui('ui.interactive-playground-sun-earth-day-night')}
                  </h3>
                  <p className="text-xs text-[#6f8689]">
                    {ui('ui.drag-the-rotation-angle-to-observe-how-sunlight-hits')}
                  </p>
                </div>
                <div className="flex flex-col items-center rounded-2xl bg-[#0f2f3b] p-6 text-white">
                  <svg viewBox="0 0 260 120" className="h-36 w-full max-w-xs">
                    <circle cx="42" cy="60" r="24" fill="#fbbf24" />
                    <line x1="72" y1="45" x2="130" y2="45" stroke="#fde68a" strokeDasharray="3 3" />
                    <line x1="72" y1="60" x2="130" y2="60" stroke="#fde68a" strokeDasharray="3 3" />
                    <line x1="72" y1="75" x2="130" y2="75" stroke="#fde68a" strokeDasharray="3 3" />
                    <g transform={`translate(175,60) rotate(${rotationDeg})`}>
                      <circle r="26" fill="#087ea4" />
                      <path d="M 0 -26 A 26 26 0 0 1 0 26 Z" fill="#102e3a" opacity="0.72" />
                      <line x1="0" y1="-32" x2="0" y2="32" stroke="#5eead4" strokeWidth="1.5" />
                    </g>
                  </svg>
                  <div className="mt-3 flex w-full max-w-xs items-center gap-3">
                    <RotateCw size={14} className="text-[#5eead4]" />
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={rotationDeg}
                      onChange={(e) => setRotationDeg(Number(e.target.value))}
                      className="flex-1 accent-[#00bfa6]"
                    />
                    <span className="text-xs font-bold">{displayCopy(rotationDeg)}°</span>
                  </div>
                </div>
              </div>
            )}

            {tab === 'videos' && (
              <div className="space-y-2.5">
                <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">{ui('ui.chapter-videos')}</h3>
                {activeVideos.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#dce8e5] bg-[#f8fbfa] p-6 text-center text-xs text-[#5c7376]">
                    No study materials uploaded for this chapter yet.
                  </div>
                ) : (
                  activeVideos.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#e7eeec] p-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#eaf7f2] text-[#087ea4]">
                          <Play size={15} />
                        </span>
                        <div>
                          <div className="text-xs font-bold text-[#173f4a]">{displayCopy(v.title)}</div>
                          <div className="text-[11px] text-[#758d90]">
                            {displayCopy(v.duration)} · {displayCopy(v.note)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPinnedNote(v)
                          notify(ui('ui.pinned-video-to-whiteboard'))
                        }}
                        className="rounded-lg border border-[#d6ece5] bg-[#f4fbf8] px-2.5 py-1 text-[11px] font-semibold text-[#087ea4]"
                      >
                        {ui('ui.pin-to-board')}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'flashcards' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                    {ui('ui.active-flashcards')}{safeCardIdx + 1}/{displayCopy(activeFlashcards.length)})
                  </h3>
                  <span className="text-[11px] text-[#758d90]">{ui('ui.click-card-to-flip')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFlipped(!flipped)}
                  className="flex min-h-[190px] w-full flex-col items-center justify-center rounded-2xl border border-[#d6ece5] bg-gradient-to-br from-[#f5fbf9] to-[#eaf7f2] p-6 text-center transition hover:shadow-sm"
                >
                  <span className="mb-2 text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
                    {flipped ? ui('ui.definition') : ui('ui.concept')}
                  </span>
                  <div className="font-[Manrope] text-base font-bold text-[#173f4a]">
                    {flipped ? activeFlashcards[safeCardIdx]?.back : activeFlashcards[safeCardIdx]?.front}
                  </div>
                </button>
                <div className="flex justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false)
                      setCardIdx((i) => (i - 1 + activeFlashcards.length) % Math.max(1, activeFlashcards.length))
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#dce8e5] px-3 py-1.5 text-xs font-semibold text-[#173f4a]"
                  >
                    <ChevronLeft size={14} /> {' '}{ui('board.previous')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false)
                      setCardIdx((i) => (i + 1) % Math.max(1, activeFlashcards.length))
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#087ea4] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {ui('ui.next')}{' '} <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {tab === 'mindmap' && (
              <div className="space-y-3">
                <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                  {ui('ui.chapter-mindmap')}{' '} {displayCopy(activeChapterTitle)}
                </h3>
                <div className="rounded-2xl border border-[#e7eeec] bg-[#f8fbfa] p-4">
                  <div className="mx-auto w-fit rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white">
                    {displayCopy(activeChapterTitle)}
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activeTopics.map((t, i) => (
                      <div key={t.title} className="rounded-xl border border-[#dcebe6] bg-white p-3">
                        <div className="text-[10px] font-bold text-[#087ea4]">{ui('ui.branch')}{' '} {i + 1}</div>
                        <div className="text-xs font-bold text-[#173f4a]">{displayCopy(t.title)}</div>
                        {t.description && (
                          <div className="mt-1 text-[11px] text-[#5c7376]">{t.description}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'comic' && (
              <div className="space-y-3">
                <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                  Story Mode · {displayCopy(activeChapterTitle)}
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {activeComicPanels.map((p) => (
                    <div key={p.ep} className="rounded-xl border border-[#e6efec] bg-[#f7fbfa] p-3">
                      <div className="text-[10px] font-bold text-[#087ea4] uppercase">{displayCopy(p.ep)}</div>
                      <p className="mt-1 text-xs text-[#173f4a]">{displayCopy(p.line)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'quizzes' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                    {ui('learning.quizProgress', { answered: Object.keys(quizAnswers).length, total: pack.quiz.length })}
                  </h3>
                  {quizSubmitted && (
                    <span className="rounded-full bg-[#eaf7ef] px-2.5 py-0.5 text-[11px] font-bold text-[#1f8a65]">
                      {ui('ui.submitted')}
                    </span>
                  )}
                </div>
                {pack.quiz.map((item, qi) => (
                  <div key={qi} className="rounded-xl border border-[#e7eeec] p-3">
                    <div className="text-xs font-bold text-[#173f4a]">
                      {qi + 1}. {displayCopy(item.q)}
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-1.5">
                      {item.options.map((opt, oi) => {
                        const selected = quizAnswers[qi] === oi
                        const isRight = quizSubmitted && item.answer === oi
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => !quizSubmitted && setQuizAnswers((prev) => ({ ...prev, [qi]: oi }))}
                            className={`rounded-lg border px-3 py-1.5 text-left text-xs transition ${
                              isRight
                                ? 'border-[#1f8a65] bg-[#eaf7ef] font-semibold text-[#1f8a65]'
                                : selected
                                  ? 'border-[#087ea4] bg-[#eaf7f2] font-semibold text-[#087ea4]'
                                  : 'border-[#e8efed] text-[#45676a] hover:bg-[#f7fbfa]'
                            }`}
                          >
                            {displayCopy(opt)}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={submitQuiz}
                  className="rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-semibold text-white"
                >
                  {ui('ui.submit-quiz')}
                </button>
              </div>
            )}

            {tab === 'chapters' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#e7eeec] bg-[#f7fbfa] p-3">
                    <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.learn-meter')}</div>
                    <div className="mt-1 font-[Manrope] text-lg font-extrabold text-[#087ea4]">
                      {displayCopy(pack.learnMeter)}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#e7eeec] bg-[#f7fbfa] p-3">
                    <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.retention-2')}</div>
                    <div className="mt-1 font-[Manrope] text-lg font-extrabold text-[#1f8a65]">
                      {displayCopy(pack.retention)}%
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  {activeTopics.map((t, idx) => (
                    <div
                      key={t.title}
                      className="flex items-center justify-between rounded-xl border border-[#e7eeec] px-3 py-2.5"
                    >
                      <span className="text-xs font-semibold text-[#173f4a]">
                        {idx + 1}. {displayCopy(t.title)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          t.status === 'Done'
                            ? 'bg-[#eaf7ef] text-[#1f8a65]'
                            : t.status === 'Learning'
                              ? 'bg-[#eaf7f2] text-[#087ea4]'
                              : 'bg-[#f3f6f5] text-[#7c9496]'
                        }`}
                      >
                        {displayCopy(t.status)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        )}

        {/* Right Panel: Persistent Interactive Whiteboard */}
        <div className={`${mobilePane === 'whiteboard' ? 'flex' : 'hidden lg:flex'} tutor-scroll min-h-0 flex-col gap-2 overflow-y-auto bg-[#fbfdfc] p-3 ${leftCollapsed ? 'lg:col-span-12' : 'lg:col-span-7'}`}>
          {!whiteboard && (
            <div className="text-xs font-semibold text-[#5b7477]">
              {loadingSession ? ui('ui.loading-whiteboard') : ui('ui.ready-for-your-question')}
            </div>
          )}

          {apiError && (
            <div className="rounded-xl border border-[#f5d0c5] bg-[#fff5f2] px-3 py-2 text-xs text-[#b43c3c]">
              {displayCopy(apiError)}
            </div>
          )}

          {pinnedNote && (
            <div className="flex items-center justify-between rounded-xl border border-[#cce9df] bg-[#effaf6] px-3 py-2 text-xs font-medium text-[#0d6c6d]">
              <span>{ui('learning.pinnedVideo', { title: displayCopy(pinnedNote.title), duration: pinnedNote.duration, note: displayCopy(pinnedNote.note) })}</span>
              <button type="button" onClick={() => setPinnedNote(null)} className="text-[11px] underline">
                {ui('ui.clear')}
              </button>
            </div>
          )}

          {whiteboard ? (
            <InteractiveWhiteboardStage
              whiteboard={whiteboard}
              lang={boardLang}
              onOpenQuiz={() => {
                const sid =
                  activeCatalogItem?.subjectId ??
                  liveChapterMatch?.subjectId ??
                  (chapterKey.startsWith('subject:') ? chapterKey.slice('subject:'.length) : '')
                navigate(sid ? `/app/student/quizzes?subjectId=${encodeURIComponent(sid)}` : '/app/student/quizzes')
              }}
              onReward={(msg) => {
                setAccuracy((a) => Math.min(100, a + 5))
                notify(msg)
              }}
            />
          ) : (
            !loadingSession && (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#cfe5df] bg-[#f7fbfa] p-8 text-center">
                <Sparkles size={26} className="mb-2 text-[#087ea4]" />
                <div className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                  {ui('ui.question-driven-interactive-whiteboard')}
                </div>
                <p className="mt-1 max-w-sm text-xs text-[#6f8689]">
                  {ui('ui.ask-a-question-about')}{' '} <b>{displayCopy(currentTopic)}</b> {' '}{ui('ui.in-the-ai-tutor-chat-on-the-left-i')}
                </p>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}
