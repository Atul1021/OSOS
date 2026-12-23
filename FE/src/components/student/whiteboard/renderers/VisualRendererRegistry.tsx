import type { TeachingScene } from '../types'
import {
  ComparisonBoardRenderer,
  GeographyMapRenderer,
  HandwrittenBoardRenderer,
  HistoricalTimelineRenderer,
  ReadingPassageRenderer,
  SentenceBuilderRenderer,
} from './LanguageAndSocialRenderer'
import {
  EquationWorkspaceRenderer,
  FractionBuilderRenderer,
  GeometryCanvasRenderer,
  NumberLineRenderer,
} from './MathWorkspaceRenderer'
import {
  ConceptMapRenderer,
  IllustratedSceneRenderer,
  SafeSvgRenderer,
  ScientificProcessRenderer,
} from './ScienceSceneRenderer'

export function VisualRendererRegistry({ scene }: { scene: TeachingScene }) {
  switch (scene.renderer) {
    case 'illustrated-scene':
      return <IllustratedSceneRenderer scene={scene} />
    case 'scientific-process':
      return <ScientificProcessRenderer scene={scene} />
    case 'concept-map':
      return <ConceptMapRenderer scene={scene} />
    case 'safe-svg':
      return <SafeSvgRenderer scene={scene} />
    case 'fraction-builder':
      return <FractionBuilderRenderer scene={scene} />
    case 'number-line':
      return <NumberLineRenderer scene={scene} />
    case 'geometry-canvas':
      return <GeometryCanvasRenderer scene={scene} />
    case 'equation-workspace':
      return <EquationWorkspaceRenderer scene={scene} />
    case 'comparison-board':
      return <ComparisonBoardRenderer scene={scene} />
    case 'historical-timeline':
      return <HistoricalTimelineRenderer scene={scene} />
    case 'geography-map':
      return <GeographyMapRenderer scene={scene} />
    case 'sentence-builder':
      return <SentenceBuilderRenderer scene={scene} />
    case 'reading-passage':
      return <ReadingPassageRenderer scene={scene} />
    case 'handwritten-board':
    default:
      return <HandwrittenBoardRenderer scene={scene} />
  }
}
