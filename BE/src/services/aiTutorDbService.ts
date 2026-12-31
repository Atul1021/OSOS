import { prisma } from '../lib/prisma.js'
import { TeachingPlanSchema, type TeachingPlan } from '../schemas/teachingSceneSchema.js'
import { getActiveAiRuntimeConfig } from './aiConfigService.js'
import { retrieveRelevantPdfChunks, type PdfSourceRef } from './pdfRagService.js'
import {
  buildFallbackPlan,
  type ChatMessage,
  type TutorSession,
  type WhiteboardState,
} from './tutorCurriculum.js'

export interface DbChapterContext {
  id: string
  subjectId: string
  subjectName: string
  subjectCode: string
  title: string
  description: string | null
  displayOrder: number
  topics: Array<{ id: string; title: string; description: string | null; displayOrder: number }>
  learningOutcomes: Array<{ id: string; code: string; description: string }>
  materials: Array<{
    id: string
    code: string
    title: string
    description: string | null
    mimeType: string
    fileName: string
    fileUrl: string
  }>
  quizQuestions: Array<{ prompt: string; options: string[]; correctIndex: number; explanation: string | null }>
}

export interface DbCatalogChapter {
  id: string
  subjectId: string
  subject: string
  subjectCode: string
  chapter: string
  description: string | null
  defaultTopic: string
  defaultProgress: number
  topics: Array<{ id: string; title: string; status: 'Done' | 'Learning' | 'Upcoming' }>
  materialsCount: number
  videosCount: number
  audioCount: number
}

function normalizeLang(lang?: string): 'EN' | 'HI' | 'OR' {
  const up = (lang || 'EN').toUpperCase()
  if (up === 'HI' || up.startsWith('HI')) return 'HI'
  if (up === 'OR' || up.startsWith('OR')) return 'OR'
  return 'EN'
}

export async function getDbChaptersCatalog(userId?: string): Promise<DbCatalogChapter[]> {
  let enrolledSubjectIds: string[] = []
  if (userId) {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId },
      select: { subjectMappings: { select: { subjectId: true } } },
    })
    enrolledSubjectIds = (profile?.subjectMappings ?? []).map((m) => m.subjectId).filter(Boolean)
  }

  const subjectFilter = enrolledSubjectIds.length > 0 ? { id: { in: enrolledSubjectIds } } : {}
  const chapterSubjectFilter = enrolledSubjectIds.length > 0 ? { subjectId: { in: enrolledSubjectIds } } : {}

  const [subjects, chapters] = await Promise.all([
    prisma.subject.findMany({
      where: {
        status: 'ACTIVE',
        classMappings: { some: { gradeId: 'grade-10' } },
        ...subjectFilter,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        contentItems: {
          where: { deletedAt: null, status: 'ACTIVE' },
          select: { id: true, fileName: true, mimeType: true },
        },
      },
    }),
    prisma.syllabusChapter.findMany({
      where: { deletedAt: null, status: 'ACTIVE', ...chapterSubjectFilter },
      orderBy: [{ subject: { name: 'asc' } }, { displayOrder: 'asc' }],
      include: {
        subject: { select: { id: true, name: true, code: true } },
        topics: {
          where: { deletedAt: null, status: 'ACTIVE' },
          orderBy: { displayOrder: 'asc' },
          select: { id: true, title: true },
        },
        contentItems: {
          where: { deletedAt: null, status: 'ACTIVE' },
          select: { id: true, fileName: true, mimeType: true },
        },
      },
    }),
  ])

  const subjectMaterialCount = new Map<string, number>()
  for (const s of subjects) {
    subjectMaterialCount.set(s.id, s.contentItems.length)
  }

  const mappedChapters = chapters.map((ch) => {
    const videosCount = ch.contentItems.filter(
      (m) => m.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(m.fileName),
    ).length
    const audioCount = ch.contentItems.filter(
      (m) => m.mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(m.fileName),
    ).length
    return {
      id: ch.id,
      subjectId: ch.subject.id,
      subject: ch.subject.name,
      subjectCode: ch.subject.code,
      chapter: ch.title,
      description: ch.description,
      defaultTopic: ch.topics[0]?.title ?? ch.title,
      defaultProgress: 0,
      topics: ch.topics.map((t, idx) => ({
        id: t.id,
        title: t.title,
        status: idx === 0 ? ('Learning' as const) : ('Upcoming' as const),
      })),
      materialsCount: ch.contentItems.length > 0 ? ch.contentItems.length : (subjectMaterialCount.get(ch.subject.id) ?? 0),
      videosCount,
      audioCount,
    }
  })

  // Deduplicate identical (subject, chapter) rows, keeping the richest entry
  const deduped = new Map<string, DbCatalogChapter>()
  for (const item of mappedChapters) {
    const key = `${item.subject.trim().toLowerCase()}::${item.chapter.trim().toLowerCase()}`
    const prev = deduped.get(key)
    const score = (c: DbCatalogChapter) => c.materialsCount * 10 + c.topics.length
    if (!prev || score(item) > score(prev)) {
      deduped.set(key, item)
    }
  }

  const coveredSubjectIds = new Set(Array.from(deduped.values()).map((c) => c.subjectId))

  // Also include every active subject that doesn't have chapters yet
  const subjectEntries: DbCatalogChapter[] = subjects
    .filter((s) => !coveredSubjectIds.has(s.id))
    .map((s) => ({
      id: `subject:${s.id}`,
      subjectId: s.id,
      subject: s.name,
      subjectCode: s.code,
      chapter: 'General',
      description: `General AI tutoring for ${s.name} (Class X).`,
      defaultTopic: s.name,
      defaultProgress: 0,
      topics: [{ id: `subject-topic-${s.id}`, title: s.name, status: 'Learning' as const }],
      materialsCount: s.contentItems.length,
      videosCount: s.contentItems.filter(
        (m) => m.mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(m.fileName),
      ).length,
      audioCount: s.contentItems.filter(
        (m) => m.mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(m.fileName),
      ).length,
    }))

  return [...Array.from(deduped.values()), ...subjectEntries].sort((a, b) =>
    a.subject.localeCompare(b.subject) || a.chapter.localeCompare(b.chapter),
  )
}

export async function loadDbChapterContext(chapterId: string): Promise<DbChapterContext | null> {
  if (chapterId.startsWith('subject:')) {
    const subjectId = chapterId.slice('subject:'.length)
    const subj = await prisma.subject.findFirst({
      where: { id: subjectId, status: 'ACTIVE' },
      include: {
        contentItems: {
          where: { deletedAt: null, status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            code: true,
            title: true,
            description: true,
            mimeType: true,
            fileName: true,
            fileUrl: true,
          },
        },
      },
    })
    if (!subj) return null
    return {
      id: chapterId,
      subjectId: subj.id,
      subjectName: subj.name,
      subjectCode: subj.code,
      title: 'General',
      description: `Class X ${subj.name} general study & doubt-solving.`,
      displayOrder: 1,
      topics: [{ id: `subject-topic-${subj.id}`, title: subj.name, description: null, displayOrder: 1 }],
      learningOutcomes: [],
      materials: subj.contentItems,
      quizQuestions: [],
    }
  }
  const ch = await prisma.syllabusChapter.findFirst({
    where: { id: chapterId, deletedAt: null },
    include: {
      subject: { select: { id: true, name: true, code: true } },
      topics: {
        where: { deletedAt: null, status: 'ACTIVE' },
        orderBy: { displayOrder: 'asc' },
        select: { id: true, title: true, description: true, displayOrder: true },
      },
      learningOutcomes: {
        where: { deletedAt: null },
        orderBy: { code: 'asc' },
        select: { id: true, code: true, description: true },
      },
      contentItems: {
        where: { deletedAt: null, status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          code: true,
          title: true,
          description: true,
          mimeType: true,
          fileName: true,
          fileUrl: true,
        },
      },
    },
  })
  if (!ch) return null

  // If this chapter row has no PDFs attached (e.g. legacy duplicate chapter), also load active subject materials
  let materials = ch.contentItems
  if (materials.length === 0) {
    materials = await prisma.contentItem.findMany({
      where: { subjectId: ch.subject.id, deletedAt: null, status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        code: true,
        title: true,
        description: true,
        mimeType: true,
        fileName: true,
        fileUrl: true,
      },
    })
  }

  const chapterQuizzes = await prisma.studentQuiz.findMany({
    where: { chapterId: ch.id, status: 'PUBLISHED' },
    include: {
      questions: {
        orderBy: { displayOrder: 'asc' },
        take: 5,
        select: { prompt: true, options: true, correctIndex: true, explanation: true },
      },
    },
    take: 2,
  })

  const quizQuestions = chapterQuizzes.flatMap((q) =>
    q.questions.map((qn) => ({
      prompt: qn.prompt,
      options: Array.isArray(qn.options) ? qn.options.map(String) : [],
      correctIndex: qn.correctIndex,
      explanation: qn.explanation,
    })),
  )

  return {
    id: ch.id,
    subjectId: ch.subject.id,
    subjectName: ch.subject.name,
    subjectCode: ch.subject.code,
    title: ch.title,
    description: ch.description,
    displayOrder: ch.displayOrder,
    topics: ch.topics,
    learningOutcomes: ch.learningOutcomes,
    materials,
    quizQuestions,
  }
}

function buildContextAwareFallbackPlan(
  ctx: DbChapterContext,
  topicTitle: string,
  userMessage: string,
): TeachingPlan {
  const topics = ctx.topics.length > 0 ? ctx.topics : [{ id: ctx.id, title: ctx.title, description: ctx.description, displayOrder: 1 }]
  const activeTopic =
    topics.find((t) => t.title.toLowerCase() === topicTitle.toLowerCase()) ??
    topics.find((t) => userMessage.toLowerCase().includes(t.title.toLowerCase())) ??
    topics[0]

  const isMath = /math/i.test(ctx.subjectName) || /equation|algebra|progression|quadratic/i.test(ctx.title)
  const isScience = /science|physics|chem/i.test(ctx.subjectName) || /electric|reaction|ohm/i.test(ctx.title)
  const isQuadratic = /quadratic/i.test(ctx.title) || /quadratic/i.test(userMessage)
  const isAP = /arithmetic|progression/i.test(ctx.title) || /\bap\b|arithmetic/i.test(userMessage)
  const isOhms = /electric|ohm|circuit/i.test(ctx.title) || /ohm|circuit|resistor|voltage/i.test(userMessage)
  const isReactions = /reaction|equation|chemical/i.test(ctx.title) || /reaction|balance|oxidation|corrosion/i.test(userMessage)

  const matTitles = ctx.materials.map((m) => m.title).slice(0, 3)
  const loTexts = ctx.learningOutcomes.map((lo) => `${lo.code}: ${lo.description}`).slice(0, 3)

  const scene1: TeachingPlan['scenes'][number] = isQuadratic
    ? {
        id: 'scene-1',
        sceneTitle: 'Quadratic Formula & Standard Form',
        learningObjective: `Understand ${activeTopic.title} step by step`,
        renderer: 'equation-workspace',
        narration: `Let's study ${activeTopic.title} from ${ctx.title}. A quadratic equation has standard form a x squared plus b x plus c equals zero, where a is not zero. Use the discriminant D = b squared minus 4 a c to determine the nature of roots.`,
        shortExplanation: 'Standard form: ax² + bx + c = 0 · Formula: x = (−b ± √(b² − 4ac)) / 2a',
        highlightTarget: { id: 'formula', label: 'Discriminant D = b² − 4ac', xPct: 50, yPct: 45 },
        visualData: {
          equation: 'ax² + bx + c = 0',
          steps: [
            { id: 's1', expression: 'D = b² − 4ac', note: 'D > 0: 2 distinct real roots · D = 0: equal roots · D < 0: no real roots' },
            { id: 's2', expression: 'x = (−b ± √D) / 2a', note: 'Substitute a, b, and c from standard form' },
            { id: 's3', expression: 'Ex: x² − 5x + 6 = 0 → (x−2)(x−3) = 0', note: 'Roots are x = 2 and x = 3' },
          ],
        },
      }
    : isAP
      ? {
          id: 'scene-1',
          sceneTitle: 'Arithmetic Progression Formulas',
          learningObjective: `Apply nth term and sum formulas in ${ctx.title}`,
          renderer: 'equation-workspace',
          narration: `In an Arithmetic Progression, each term increases by a constant common difference d. Use a_n equals a plus (n minus 1) d to find any term, and S_n equals n by 2 times [2a plus (n minus 1) d] for the sum.`,
          shortExplanation: 'General term: aₙ = a + (n − 1)d · Sum: Sₙ = (n/2)[2a + (n − 1)d]',
          highlightTarget: { id: 'ap-term', label: 'Common difference d', xPct: 50, yPct: 45 },
          visualData: {
            equation: 'a, a+d, a+2d, a+3d, …',
            steps: [
              { id: 's1', expression: 'aₙ = a + (n − 1)d', note: 'Find the nth term when first term a and difference d are known' },
              { id: 's2', expression: 'Sₙ = (n / 2) × [2a + (n − 1)d]', note: 'Sum of the first n terms' },
              { id: 's3', expression: 'Ex: 2, 7, 12, 17… → a₁₀ = 2 + 9×5 = 47', note: 'Here a = 2 and d = 5' },
            ],
          },
        }
      : isOhms
        ? {
            id: 'scene-1',
            sceneTitle: "Ohm's Law & Circuit Combinations",
            learningObjective: `Master voltage, current, and resistance in ${ctx.title}`,
            renderer: 'comparison-board',
            narration: `Ohm's Law states V equals I times R at constant temperature. In a series circuit, current stays the same and total resistance adds up. In a parallel circuit, voltage stays the same across every branch.`,
            shortExplanation: 'V = I × R · Series: Rₛ = R₁ + R₂ · Parallel: 1/Rₚ = 1/R₁ + 1/R₂',
            highlightTarget: { id: 'ohms', label: 'V = I × R', xPct: 50, yPct: 40 },
            visualData: {
              leftTitle: 'Series Circuit',
              rightTitle: 'Parallel Circuit',
              rows: [
                { id: 'r1', aspect: 'Formula', left: 'Rₛ = R₁ + R₂', right: '1/Rₚ = 1/R₁ + 1/R₂' },
                { id: 'r2', aspect: 'Current (I)', left: 'Same in every resistor', right: 'Divides across branches' },
                { id: 'r3', aspect: 'Voltage (V)', left: 'Divides: V = V₁ + V₂', right: 'Same across each branch' },
              ],
            },
          }
        : isReactions
          ? {
              id: 'scene-1',
              sceneTitle: 'Types of Chemical Reactions',
              learningObjective: `Classify and balance equations in ${ctx.title}`,
              renderer: 'scientific-process',
              narration: `Chemical equations must be balanced so atoms on both sides are equal, following the Law of Conservation of Mass. Let's review the key reaction types: combination, decomposition, displacement, and redox.`,
              shortExplanation: 'Balance atoms on both sides · Law of Conservation of Mass',
              highlightTarget: { id: 'balance', label: 'Conservation of Mass', xPct: 50, yPct: 40 },
              visualData: {
                stages: [
                  { id: 'p1', title: 'Combination', detail: 'CaO + H₂O → Ca(OH)₂ + Heat', badge: '2 → 1' },
                  { id: 'p2', title: 'Decomposition', detail: '2FeSO₄ → Fe₂O₃ + SO₂ + SO₃', badge: '1 → many' },
                  { id: 'p3', title: 'Displacement', detail: 'Fe + CuSO₄ → FeSO₄ + Cu', badge: 'Swap' },
                  { id: 'p4', title: 'Redox', detail: 'Oxidation & reduction occur together', badge: 'e⁻' },
                ],
              },
            }
          : {
              id: 'scene-1',
              sceneTitle: `${ctx.title}: Key Concepts`,
              learningObjective: `Build a clear mental map of ${activeTopic.title}`,
              renderer: 'concept-map',
              narration: `Welcome to ${ctx.subjectName}, chapter ${ctx.title}. Today we are focusing on ${activeTopic.title}. ${activeTopic.description ?? ctx.description ?? ''}`,
              shortExplanation: ctx.description || `Core topics inside ${ctx.title}`,
              highlightTarget: { id: 'core', label: activeTopic.title, xPct: 50, yPct: 50 },
              visualData: {
                center: ctx.title,
                branches: topics.slice(0, 4).map((t, i) => ({
                  id: `b-${i}`,
                  label: t.title,
                  detail: t.description || `Part of ${ctx.subjectName} Class X syllabus`,
                })),
              },
            }

  const scene2: TeachingPlan['scenes'][number] = {
    id: 'scene-2',
    sceneTitle: matTitles.length > 0 ? 'Linked Study Materials & Outcomes' : 'Chapter Roadmap',
    learningObjective: 'Connect concepts to your Class X syllabus materials',
    renderer: 'handwritten-board',
    narration:
      matTitles.length > 0
        ? `For ${ctx.title}, you also have ${matTitles.length} study materials available in your library, including ${matTitles[0]}.`
        : `Review each topic in ${ctx.title} step by step and try the quick check below.`,
    shortExplanation: `${ctx.subjectName} · ${ctx.title}`,
    highlightTarget: { id: 'notes', label: 'Key Takeaway', xPct: 50, yPct: 50 },
    visualData: {
      heading: `${ctx.title} — Study Summary`,
      lines: [
        ...(ctx.description ? [{ id: 'l0', text: ctx.description, highlight: true }] : []),
        ...topics.slice(0, 3).map((t, i) => ({ id: `lt-${i}`, text: `${i + 1}. ${t.title}${t.description ? ` — ${t.description}` : ''}` })),
        ...loTexts.slice(0, 2).map((lo, i) => ({ id: `lo-${i}`, text: `Outcome ${lo}` })),
        ...matTitles.slice(0, 2).map((mt, i) => ({ id: `lm-${i}`, text: `Material: ${mt}`, highlight: i === 0 })),
      ],
    },
  }

  const realQuiz = ctx.quizQuestions.find((q) => q.options.length >= 3)
  const understandingCheck = realQuiz
    ? {
        question: realQuiz.prompt,
        options: realQuiz.options.slice(0, 3),
        correctIndex: Math.min(2, Math.max(0, realQuiz.correctIndex)),
        explanation: realQuiz.explanation || `Review ${activeTopic.title} in your chapter notes.`,
      }
    : isQuadratic
      ? {
          question: 'When does ax² + bx + c = 0 have two equal real roots?',
          options: ['When D > 0', 'When D = 0', 'When D < 0'],
          correctIndex: 1,
          explanation: 'If the discriminant D = b² − 4ac equals zero, both roots equal −b / 2a.',
        }
      : isOhms
        ? {
            question: 'According to Ohm’s Law, V equals:',
            options: ['I / R', 'I × R', 'R / I'],
            correctIndex: 1,
            explanation: 'Voltage (V) = Current (I) × Resistance (R) at constant temperature.',
          }
        : isReactions
          ? {
              question: 'Why must every chemical equation be balanced?',
              options: ['Law of Conservation of Mass', 'To make it look neat', 'To double the reaction speed'],
              correctIndex: 0,
              explanation: 'Atoms are neither created nor destroyed in a chemical reaction.',
            }
          : {
              question: `Which topic belongs to "${ctx.title}" (${ctx.subjectName})?`,
              options: [
                activeTopic.title,
                isMath ? 'Photosynthesis' : isScience ? 'Medieval Trade Routes' : 'Quadratic Formula',
                'Tectonic Plate Drift',
              ],
              correctIndex: 0,
              explanation: `${activeTopic.title} is a core topic in ${ctx.title}.`,
            }

  const replyLines = [
    `Great question about **${activeTopic.title}** (*${ctx.subjectName} · ${ctx.title}*).`,
    ctx.description ? ctx.description : '',
    isQuadratic
      ? 'Use the standard form `ax² + bx + c = 0` and compute the discriminant `D = b² − 4ac` first before plugging into `x = (−b ± √D) / 2a`.'
      : isAP
        ? 'Start by finding the first term `a` and common difference `d = a₂ − a₁`, then apply `aₙ = a + (n − 1)d` or `Sₙ = (n/2)[2a + (n − 1)d]`.'
        : isOhms
          ? 'Remember `V = I × R`. In **series**, add resistances directly (`R₁ + R₂`); in **parallel**, add reciprocals (`1/R₁ + 1/R₂`).'
          : isReactions
            ? 'Balance one element at a time so atom counts match on both sides, then identify whether it is combination, decomposition, displacement, or redox.'
            : `I have updated the whiteboard with the key points from **${ctx.title}**.`,
    matTitles.length > 0 ? `Linked study material: **${matTitles[0]}** (open Study Materials to read/watch/listen).` : '',
  ]
    .filter(Boolean)
    .join(' ')

  return {
    reply: replyLines,
    boardTitle: `${ctx.subjectName}: ${ctx.title}`,
    currentConcept: activeTopic.title,
    scenes: [scene1, scene2],
    understandingCheck,
    miniGame: {
      type: 'order-steps',
      title: `Quick Check: ${ctx.title}`,
      prompt: `Arrange these steps to revise ${activeTopic.title}:`,
      data: {
        steps:
          topics.length >= 3
            ? topics.slice(0, 3).map((t) => t.title)
            : ['Read chapter overview', `Practice ${activeTopic.title}`, 'Attempt quick quiz'],
      },
    },
    suggestedTab: ctx.materials.some((m) => m.mimeType.startsWith('video/') || /\.mp4$/i.test(m.fileName))
      ? 'videos'
      : 'flashcards',
  }
}

function toWhiteboardState(plan: TeachingPlan): WhiteboardState {
  return {
    title: plan.boardTitle,
    currentConcept: plan.currentConcept,
    scenes: plan.scenes,
    understandingCheck: plan.understandingCheck,
    miniGame: plan.miniGame,
    updatedAt: new Date().toISOString(),
  }
}

function serializeDbSession(
  row: {
    id: string
    chapterId: string
    subjectName: string
    chapterTitle: string
    currentTopic: string
    progress: number
    language: string
    whiteboard: unknown
    messages: Array<{ id: string; role: string; text: string; sources?: unknown; flagged: boolean; createdAt: Date }>
  },
): TutorSession {
  return {
    chapterId: row.chapterId,
    subject: row.subjectName,
    chapter: row.chapterTitle,
    currentTopic: row.currentTopic,
    progress: row.progress,
    language: row.language,
    messages: row.messages.map((m) => ({
      id: m.id,
      role: (m.role === 'student' ? 'student' : 'ai') as ChatMessage['role'],
      text: m.text,
      flagged: m.flagged,
      sources: Array.isArray(m.sources) ? (m.sources as PdfSourceRef[]) : undefined,
      createdAt: m.createdAt.toISOString(),
    })),
    whiteboard: (row.whiteboard as WhiteboardState | null) ?? null,
  }
}

export async function getOrCreateDbTutorSession(
  userId: string,
  chapterId: string,
  language = 'EN',
  topic?: string,
): Promise<{ session: TutorSession; provider: string; context: DbChapterContext | null }> {
  const lang = normalizeLang(language)
  const ctx = await loadDbChapterContext(chapterId)
  const subjectName = ctx?.subjectName ?? 'General Studies'
  const chapterTitle = ctx?.title ?? chapterId
  const currentTopic = topic?.trim() || ctx?.topics[0]?.title || chapterTitle

  const existing = await prisma.aiTutorSession.findUnique({
    where: {
      userId_chapterId_language_currentTopic: {
        userId,
        chapterId,
        language: lang,
        currentTopic,
      },
    },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  })

  const runtime = await getActiveAiRuntimeConfig('TUTOR_LLM')
  const provider: string = runtime ? `${runtime.provider.toLowerCase()} (${runtime.model})` : 'unconfigured'

  if (existing) {
    const hasStudentMessage = existing.messages.some((m) => m.role === 'student')
    if (!hasStudentMessage) {
      return {
        session: {
          ...serializeDbSession(existing),
          progress: 0,
          messages: [],
          whiteboard: null,
        },
        provider,
        context: ctx,
      }
    }
    return { session: serializeDbSession(existing), provider, context: ctx }
  }

  return {
    session: {
      chapterId,
      subject: subjectName,
      chapter: chapterTitle,
      currentTopic,
      progress: 0,
      language: lang,
      messages: [],
      whiteboard: null,
    },
    provider,
    context: ctx,
  }
}

async function callGroundedLlm(
  ctx: DbChapterContext | null,
  session: TutorSession,
  userMessage: string,
  language: string,
  pdfExcerptsBlock: string,
): Promise<{ plan?: TeachingPlan; provider: string; error?: string } | null> {
  const runtime = await getActiveAiRuntimeConfig('TUTOR_LLM')
  if (!runtime) return null

  const contextBlock = ctx
    ? [
        `Subject: ${ctx.subjectName} (${ctx.subjectCode})`,
        `Chapter: ${ctx.title}`,
      ]
        .filter(Boolean)
        .join('\n')
    : `Subject: ${session.subject}\nChapter: ${session.chapter}`

  const prompt = [
    `STRICT PDF-ONLY GROUNDING MODE (NON-NEGOTIABLE):
- You are the SIOS Odisha Class X AI Tutor — warm, clear, encouraging, like a great classroom teacher.
- You MUST answer ONLY using facts, definitions, quotes, formulas, and details explicitly present in <PDF_EXCERPTS> below.
- DO NOT use any outside knowledge, internet facts, or textbook memory that is NOT written inside <PDF_EXCERPTS>.
- DIRECT ANSWER RULE (CRITICAL): The "reply" field MUST directly and completely answer the student's exact question in 2–4 crisp sentences including the concrete facts, terms, names, numbers, or quotes from <PDF_EXCERPTS>. NEVER write a vague intro like "Great question! In this story he uses a metaphor..." without actually stating the answer itself.
- If <PDF_EXCERPTS> does not contain enough information to answer the student's question, reply ONLY with: "This information is not found in your uploaded study material PDFs for this chapter."
- Never invent quotes, numbers, examples, or page references that are not inside <PDF_EXCERPTS>.`,
    contextBlock,
    `<PDF_EXCERPTS>\n${pdfExcerptsBlock}\n</PDF_EXCERPTS>`,
    `Active Language: ${language} (EN=English, HI=Hindi Unicode, OR=Odia Unicode).`,
    `TEACHING SCENE STRUCTURE (IMPORTANT — always generate EXACTLY 2 or 3 rich, informative, exam-ready scenes unless answering "not found"):
- Scene 1 (Visual Concept Diagram): Pick the BEST diagram renderer ("concept-map", "scientific-process", "comparison-board", "equation-workspace", "historical-timeline", "sentence-builder", or "reading-passage"). Give crisp 1–4 word headings and INFORMATIVE details (12–22 words each, packed with real facts/formulas/terms strictly from <PDF_EXCERPTS>).
- Scene 2 (Detailed Study Notes / PDF Proof): Use "reading-passage" (quoting a key exact excerpt from <PDF_EXCERPTS> with 2 highlighted phrases and concise explanatory notes) OR "handwritten-board" (4–5 clear, exam-ready bullet takeaways with exact definitions, symbols, units, or key points strictly from <PDF_EXCERPTS>).
- Scene 3 (Worked Example / Quick Revision — include whenever <PDF_EXCERPTS> supports it): use "equation-workspace", "comparison-board", or "handwritten-board" summarizing an example, contrast, or board-exam tip from the text.
- Each scene's "narration" MUST explicitly walk through what is written on THAT whiteboard scene (naming its heading and each card/bullet/step in natural spoken order), like a real teacher pointing at the board and explaining clearly (2–4 crisp sentences).
- Each scene's "shortExplanation" should be 1 crisp takeaway sentence (under 20 words).
- Set "reaction" on each scene from: "explaining", "pointing", "encouraging", "curious".`,
    `Required visualData shapes:
- "concept-map": { "center": string, "branches": [{ "id": string, "label": string, "detail": string }] } (use 2 or 3 branches — never 1)
- "handwritten-board": { "heading": string, "lines": [{ "id": string, "text": string, "highlight"?: boolean }] }
- "equation-workspace": { "equation": string, "steps": [{ "id": string, "expression": string, "note": string }] }
- "comparison-board": { "leftTitle": string, "rightTitle": string, "rows": [{ "id": string, "aspect": string, "left": string, "right": string }] }
- "scientific-process": { "stages": [{ "id": string, "title": string, "detail": string, "badge": string }] }
- "sentence-builder": { "sentence": string, "tokens": [{ "id": string, "word": string, "role": string, "color": string }] }
- "reading-passage": { "title": string, "passage": string, "highlights": [{ "id": string, "phrase": string, "note": string }] }`,
    `Return ONLY valid JSON (no markdown fences) matching: { "reply": string, "boardTitle": string, "currentConcept": string, "scenes": [ { "id": string, "sceneTitle": string, "learningObjective": string, "renderer": string, "reaction": string, "narration": string, "shortExplanation": string, "highlightTarget": { "id": string, "label": string, "xPct": 50, "yPct": 50 }, "visualData": object } ], "understandingCheck": { "question": string, "options": [3 strings], "correctIndex": 0|1|2, "explanation": string } }.`,
    `Recent messages:\n${session.messages.slice(-6).map((m) => `${m.role}: ${m.text}`).join('\n')}`,
    `Student question: ${userMessage}`,
  ].join('\n\n')

  const providerLabel = `${runtime.provider.toLowerCase()} (${runtime.model})`
  const cleanAndParsePlan = (raw: string): TeachingPlan | null => {
    try {
      let cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
      const first = cleaned.indexOf('{')
      const last = cleaned.lastIndexOf('}')
      if (first !== -1 && last > first) cleaned = cleaned.slice(first, last + 1)
      cleaned = cleaned.replace(/,\s*([}\]])/g, '$1')
      const obj = JSON.parse(cleaned) as Record<string, unknown>
      const direct = TeachingPlanSchema.safeParse(obj)
      if (direct.success) return direct.data
      // Normalize minor shape drift while preserving the real live LLM content
      const reply = typeof obj.reply === 'string' && obj.reply.trim() ? obj.reply.trim() : null
      if (!reply) return null
      const allowed = new Set([
        'illustrated-scene', 'scientific-process', 'fraction-builder', 'number-line',
        'geometry-canvas', 'equation-workspace', 'comparison-board', 'historical-timeline',
        'geography-map', 'sentence-builder', 'reading-passage', 'concept-map', 'handwritten-board', 'safe-svg',
      ])
      const rawScenes = Array.isArray(obj.scenes) ? obj.scenes : []
      const scenes = rawScenes.slice(0, 4).map((sc, i) => {
        const s = (sc && typeof sc === 'object' ? sc : {}) as Record<string, unknown>
        const renderer = typeof s.renderer === 'string' && allowed.has(s.renderer) ? s.renderer : 'handwritten-board'
        const ht = (s.highlightTarget && typeof s.highlightTarget === 'object' ? s.highlightTarget : {}) as Record<string, unknown>
        return {
          id: typeof s.id === 'string' && s.id ? s.id : `scene-${i + 1}`,
          sceneTitle: typeof s.sceneTitle === 'string' && s.sceneTitle ? s.sceneTitle : session.currentTopic,
          learningObjective: typeof s.learningObjective === 'string' && s.learningObjective ? s.learningObjective : `Understand ${session.currentTopic}`,
          renderer,
          narration: typeof s.narration === 'string' && s.narration ? s.narration : reply.slice(0, 240),
          shortExplanation: typeof s.shortExplanation === 'string' && s.shortExplanation ? s.shortExplanation : reply.slice(0, 180),
          highlightTarget: {
            id: typeof ht.id === 'string' && ht.id ? ht.id : `hl-${i + 1}`,
            label: typeof ht.label === 'string' && ht.label ? ht.label : session.currentTopic,
            xPct: typeof ht.xPct === 'number' ? Math.min(95, Math.max(5, ht.xPct)) : 50,
            yPct: typeof ht.yPct === 'number' ? Math.min(95, Math.max(5, ht.yPct)) : 50,
          },
          visualData: s.visualData && typeof s.visualData === 'object' ? (s.visualData as Record<string, unknown>) : { heading: session.currentTopic, lines: [{ id: 'l1', text: reply }] },
        }
      })
      if (scenes.length === 0) {
        scenes.push({
          id: 'scene-1',
          sceneTitle: session.currentTopic,
          learningObjective: `Understand ${session.currentTopic}`,
          renderer: 'handwritten-board',
          narration: reply,
          shortExplanation: reply.slice(0, 180),
          highlightTarget: { id: 'hl-1', label: session.currentTopic, xPct: 50, yPct: 50 },
          visualData: { heading: session.currentTopic, lines: reply.split(/\n+/).slice(0, 5).map((t, i) => ({ id: `l-${i}`, text: t })) },
        })
      }
      const uc = (obj.understandingCheck && typeof obj.understandingCheck === 'object' ? obj.understandingCheck : {}) as Record<string, unknown>
      const opts = Array.isArray(uc.options) && uc.options.length >= 2 ? uc.options.slice(0, 4).map(String) : ['Review concept', 'Ask an example', 'Next topic']
      const normalized = {
        reply,
        boardTitle: typeof obj.boardTitle === 'string' && obj.boardTitle ? obj.boardTitle : `${session.subject}: ${session.chapter}`,
        currentConcept: typeof obj.currentConcept === 'string' && obj.currentConcept ? obj.currentConcept : session.currentTopic,
        scenes,
        understandingCheck: {
          question: typeof uc.question === 'string' && uc.question ? uc.question : `Quick check on ${session.currentTopic}?`,
          options: opts,
          correctIndex: typeof uc.correctIndex === 'number' ? Math.min(opts.length - 1, Math.max(0, Math.floor(uc.correctIndex))) : 0,
          explanation: typeof uc.explanation === 'string' && uc.explanation ? uc.explanation : reply.slice(0, 180),
        },
      }
      const finalCheck = TeachingPlanSchema.safeParse(normalized)
      return finalCheck.success ? finalCheck.data : null
    } catch {
      return null
    }
  }

  if (runtime.provider === 'GEMINI') {
    try {
      const res = await fetch(
        `${runtime.baseUrl}/models/${encodeURIComponent(runtime.model)}:generateContent?key=${encodeURIComponent(runtime.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: runtime.temperature,
              maxOutputTokens: runtime.maxTokens,
            },
          }),
        },
      )
      if (!res.ok) return { provider: providerLabel, error: `Gemini API ${res.status}` }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text
      if (raw) {
        const plan = cleanAndParsePlan(raw)
        if (plan) return { plan, provider: providerLabel }
      }
    } catch (err) {
      return { provider: providerLabel, error: err instanceof Error ? err.message : 'Gemini failed' }
    }
  } else if (runtime.provider === 'ANTHROPIC') {
    try {
      const res = await fetch(`${runtime.baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': runtime.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: runtime.model,
          max_tokens: runtime.maxTokens,
          temperature: runtime.temperature,
          messages: [{ role: 'user', content: prompt }],
        }),
      })
      if (!res.ok) return { provider: providerLabel, error: `Anthropic API ${res.status}` }
      const data = (await res.json()) as { content?: Array<{ text?: string }> }
      const raw = data.content?.[0]?.text
      if (raw) {
        const plan = cleanAndParsePlan(raw)
        if (plan) return { plan, provider: providerLabel }
      }
    } catch (err) {
      return { provider: providerLabel, error: err instanceof Error ? err.message : 'Anthropic failed' }
    }
  } else {
    // OpenAI, OpenRouter, Ollama, Custom (OpenAI-compatible)
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (runtime.apiKey) headers.Authorization = `Bearer ${runtime.apiKey}`
      const res = await fetch(`${runtime.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: runtime.model,
          temperature: runtime.temperature,
          max_tokens: runtime.maxTokens,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
      })
      if (!res.ok) return { provider: providerLabel, error: `${runtime.provider} API ${res.status}` }
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
      const raw = data.choices?.[0]?.message?.content
      if (raw) {
        const plan = cleanAndParsePlan(raw)
        if (plan) return { plan, provider: providerLabel }
      }
    } catch (err) {
      return { provider: providerLabel, error: err instanceof Error ? err.message : `${runtime.provider} failed` }
    }
  }

  return null
}

export async function processDbTutorTurn(
  userId: string,
  chapterId: string,
  message: string,
  language = 'EN',
  topic?: string,
) {
  const runtime = await getActiveAiRuntimeConfig('TUTOR_LLM')
  if (!runtime) {
    const err = new Error(
      'No AI provider is configured. Please ask an administrator to add and activate an API key in AI Management.',
    ) as Error & { statusCode?: number; code?: string }
    err.statusCode = 400
    err.code = 'AI_NOT_CONFIGURED'
    throw err
  }

  const { session, context } = await getOrCreateDbTutorSession(userId, chapterId, language, topic)
  const lang = normalizeLang(language)
  const currentTopic = topic?.trim() || session.currentTopic

  // Strict PDF-Only Retrieval (never answers from outside/internet knowledge)
  const retrieval = await retrieveRelevantPdfChunks(context?.materials ?? [], message, 6)
  if (retrieval.status === 'no_pdfs' || retrieval.status === 'no_match') {
    const refusalText =
      retrieval.status === 'no_pdfs'
        ? `No study material PDFs are uploaded for ${context?.subjectName ?? session.subject} — ${context?.title ?? session.chapter} yet. I only answer from your approved PDF study materials, not from the internet.`
        : `I could not find this information in your uploaded PDF(s) for ${context?.subjectName ?? session.subject} (${retrieval.availableFiles.join(', ')}). I only answer strictly from your study material PDFs.`
    const refusalProvider = `${runtime.provider.toLowerCase()} (${runtime.model}) · pdf-only`
    const savedRefusal = await prisma.aiTutorSession.upsert({
      where: {
        userId_chapterId_language_currentTopic: {
          userId,
          chapterId,
          language: lang,
          currentTopic,
        },
      },
      create: {
        userId,
        chapterId,
        subjectName: context?.subjectName ?? session.subject,
        chapterTitle: context?.title ?? session.chapter,
        currentTopic,
        language: lang,
        progress: session.progress,
        createdBy: userId,
        updatedBy: userId,
        messages: {
          create: [
            { role: 'student', text: message, createdBy: userId },
            { role: 'ai', text: refusalText, createdBy: userId },
          ],
        },
      },
      update: {
        updatedBy: userId,
        messages: {
          create: [
            { role: 'student', text: message, createdBy: userId },
            { role: 'ai', text: refusalText, createdBy: userId },
          ],
        },
      },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    })
    return {
      session: serializeDbSession(savedRefusal),
      provider: refusalProvider,
      suggestedTab: undefined,
    }
  }

  const pdfExcerptsBlock = retrieval.chunks
    .map(
      (c, i) =>
        `[Excerpt ${i + 1} | File: ${c.fileName} | Title: ${c.title} | Page: ${c.pageNumber}]\n${c.content}`,
    )
    .join('\n\n---\n\n')

  // Deduplicate source badges (same file + page)
  const sourceKeySet = new Set<string>()
  const uniqueSources: PdfSourceRef[] = []
  for (const c of retrieval.chunks) {
    const k = `${c.fileName}::${c.pageNumber}`
    if (!sourceKeySet.has(k)) {
      sourceKeySet.add(k)
      uniqueSources.push({
        contentItemId: c.contentItemId,
        title: c.title,
        fileName: c.fileName,
        pageNumber: c.pageNumber,
      })
    }
  }

  const llm = await callGroundedLlm(context, session, message, lang, pdfExcerptsBlock)
  if (!llm?.plan) {
    const err = new Error(
      llm?.error
        ? `AI provider failed (${llm.error}). Please verify your API key and model in AI Management.`
        : 'AI provider did not return a valid teaching response. Please try again.',
    ) as Error & { statusCode?: number; code?: string }
    err.statusCode = 502
    err.code = 'AI_PROVIDER_ERROR'
    throw err
  }

  const plan: TeachingPlan = llm.plan
  const notFoundReply = /not found in your uploaded study material pdf/i.test(plan.reply)
  const attachedSources = notFoundReply ? [] : uniqueSources
  const provider = `${llm.provider} · pdf-only`

  const savedSession = await prisma.aiTutorSession.upsert({
    where: {
      userId_chapterId_language_currentTopic: {
        userId,
        chapterId,
        language: lang,
        currentTopic,
      },
    },
    create: {
      userId,
      chapterId,
      subjectName: context?.subjectName ?? session.subject,
      chapterTitle: context?.title ?? session.chapter,
      currentTopic,
      language: lang,
      progress: 10,
      whiteboard: (notFoundReply ? null : (toWhiteboardState(plan) as unknown as object)) ?? undefined,
      createdBy: userId,
      updatedBy: userId,
      messages: {
        create: [
          { role: 'student', text: message, createdBy: userId },
          { role: 'ai', text: plan.reply, sources: attachedSources as unknown as object, createdBy: userId },
        ],
      },
    },
    update: {
      progress: notFoundReply ? undefined : { increment: 10 },
      whiteboard: notFoundReply ? undefined : (toWhiteboardState(plan) as unknown as object),
      updatedBy: userId,
      messages: {
        create: [
          { role: 'student', text: message, createdBy: userId },
          { role: 'ai', text: plan.reply, sources: attachedSources as unknown as object, createdBy: userId },
        ],
      },
    },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  })
  const updated =
    savedSession.progress > 100
      ? await prisma.aiTutorSession.update({
          where: { id: savedSession.id },
          data: { progress: 100 },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        })
      : savedSession

  return {
    session: serializeDbSession(updated),
    provider,
    suggestedTab: plan.suggestedTab,
  }
}

export async function flagDbTutorMessage(
  userId: string,
  chapterId: string,
  messageId: string,
  reason = 'Student flagged response',
) {
  const msg = await prisma.aiTutorMessage.findFirst({
    where: { id: messageId, session: { userId, chapterId } },
    select: { id: true, sessionId: true },
  })
  if (msg) {
    await prisma.aiTutorMessage.update({
      where: { id: msg.id },
      data: { flagged: true },
    })
  }
  const session = msg
    ? { id: msg.sessionId }
    : await prisma.aiTutorSession.findFirst({
        where: { userId, chapterId },
        orderBy: { updatedAt: 'desc' },
        select: { id: true },
      })
  if (!session) return null

  return prisma.aiTutorFlag.create({
    data: {
      sessionId: session.id,
      messageId: msg?.id ?? null,
      userId,
      chapterId,
      reason,
      createdBy: userId,
    },
  })
}

export async function resetDbTutorSession(
  userId: string,
  chapterId: string,
  language = 'EN',
  topic?: string,
) {
  const lang = normalizeLang(language)
  const whereClause = topic?.trim()
    ? { userId, chapterId, language: lang, currentTopic: topic.trim() }
    : { userId, chapterId, language: lang }
  await prisma.aiTutorSession.deleteMany({ where: whereClause })
  return getOrCreateDbTutorSession(userId, chapterId, lang, topic)
}
