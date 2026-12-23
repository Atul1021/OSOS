export type RendererType =
  | 'illustrated-scene'
  | 'scientific-process'
  | 'fraction-builder'
  | 'number-line'
  | 'geometry-canvas'
  | 'equation-workspace'
  | 'comparison-board'
  | 'historical-timeline'
  | 'geography-map'
  | 'sentence-builder'
  | 'reading-passage'
  | 'concept-map'
  | 'handwritten-board'
  | 'safe-svg'

export type MiniGameType =
  | 'match-pairs'
  | 'order-steps'
  | 'fill-gap'
  | 'sort-objects'
  | 'fraction-builder'
  | 'correct-mistake'
  | 'sentence-builder'

export interface HighlightAnchor {
  id: string
  label: string
  xPct?: number
  yPct?: number
}

export interface TeachingScene {
  id: string
  sceneTitle: string
  learningObjective: string
  renderer: RendererType
  narration: string
  shortExplanation: string
  highlightTarget: HighlightAnchor
  visualData: Record<string, unknown>
}

export interface UnderstandingCheck {
  question: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface MiniGameSpec {
  type: MiniGameType
  title: string
  prompt: string
  data: Record<string, unknown>
}

export interface WhiteboardState {
  title: string
  currentConcept: string
  scenes: TeachingScene[]
  understandingCheck: UnderstandingCheck
  miniGame?: MiniGameSpec
  updatedAt?: string
}
