import type { TeachingScene } from './types'

export interface TutorCue {
  anchorId: string
  text: string
}

export interface EquationStep {
  id: string
  expression: string
  note: string
}

export function readEquationSteps(visualData: Record<string, unknown>): EquationStep[] {
  const steps = visualData.steps
  return Array.isArray(steps) ? steps.filter((step): step is EquationStep =>
    typeof step?.id === 'string' && typeof step.expression === 'string' && typeof step.note === 'string') : []
}

export function getBalancedOperation(expression: string) {
  const sides = expression.split('=')
  if (sides.length !== 2) return
  const left = sides[0].match(/^(.*?)([+−-]\s*\d+(?:\.\d+)?)\s*$/)
  const right = sides[1].match(/^(.*?)([+−-]\s*\d+(?:\.\d+)?)\s*$/)
  if (!left || !right) return
  const operation = left[2].replace(/\s/g, '').replace('−', '-')
  if (operation !== right[2].replace(/\s/g, '').replace('−', '-')) return
  return {
    left: left[1],
    right: right[1],
    leftTerm: left[2],
    rightTerm: right[2],
    amount: operation.slice(1),
    adding: operation.startsWith('+'),
  }
}

export function getTutorCues(scene: TeachingScene): TutorCue[] {
  if (scene.renderer !== 'equation-workspace') {
    return [{ anchorId: scene.highlightTarget.id, text: scene.narration || scene.shortExplanation }]
  }

  const steps = readEquationSteps(scene.visualData)
  if (!steps.length) return [{ anchorId: scene.highlightTarget.id, text: scene.narration }]
  const cues = [{ anchorId: 'equation-start', text: scene.narration }]
  for (const step of steps) {
    const operation = getBalancedOperation(step.expression)
    if (operation) {
      const verb = operation.adding ? 'Add' : 'Subtract'
      const preposition = operation.adding ? 'to' : 'from'
      cues.push(
        { anchorId: `${step.id}-left`, text: `${verb} ${operation.amount} ${preposition} the left side.` },
        { anchorId: `${step.id}-right`, text: `Do the same on the right. ${verb} ${operation.amount} ${preposition} this side too.` },
      )
    } else {
      cues.push({ anchorId: step.id, text: `${step.note}. ${step.expression.replaceAll('=', ' equals ')}` })
    }
  }
  return cues.filter(({ text }) => text.trim())
}
