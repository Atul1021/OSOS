import { z } from 'zod'

export const RendererTypeSchema = z.enum([
  'illustrated-scene',
  'scientific-process',
  'fraction-builder',
  'number-line',
  'geometry-canvas',
  'equation-workspace',
  'comparison-board',
  'historical-timeline',
  'geography-map',
  'sentence-builder',
  'reading-passage',
  'concept-map',
  'handwritten-board',
  'safe-svg',
])

export type RendererType = z.infer<typeof RendererTypeSchema>

export const MiniGameTypeSchema = z.enum([
  'match-pairs',
  'order-steps',
  'fill-gap',
  'sort-objects',
  'fraction-builder',
  'correct-mistake',
  'sentence-builder',
])

export type MiniGameType = z.infer<typeof MiniGameTypeSchema>

export const HighlightAnchorSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  xPct: z.number().min(5).max(95).optional().default(50),
  yPct: z.number().min(5).max(95).optional().default(50),
})

export const TeachingSceneSchema = z.object({
  id: z.string().min(1),
  sceneTitle: z.string().min(1),
  learningObjective: z.string().min(1),
  renderer: RendererTypeSchema,
  narration: z.string().min(1),
  shortExplanation: z.string().min(1),
  highlightTarget: HighlightAnchorSchema,
  visualData: z.record(z.string(), z.unknown()),
})

export type TeachingScene = z.infer<typeof TeachingSceneSchema>

export const UnderstandingCheckSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
})

export type UnderstandingCheck = z.infer<typeof UnderstandingCheckSchema>

export const MiniGameSpecSchema = z.object({
  type: MiniGameTypeSchema,
  title: z.string().min(1),
  prompt: z.string().min(1),
  data: z.record(z.string(), z.unknown()),
})

export type MiniGameSpec = z.infer<typeof MiniGameSpecSchema>

export const TeachingPlanSchema = z.object({
  reply: z.string().min(1),
  boardTitle: z.string().min(1),
  currentConcept: z.string().min(1),
  scenes: z.array(TeachingSceneSchema).min(1).max(4),
  understandingCheck: UnderstandingCheckSchema,
  miniGame: MiniGameSpecSchema.optional(),
  suggestedTab: z.enum(['playground', 'videos', 'quizzes', 'flashcards']).optional(),
})

export type TeachingPlan = z.infer<typeof TeachingPlanSchema>

export function sanitizeSvgMarkup(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '')
    .trim()
}
