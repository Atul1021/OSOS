import { useCallback, useEffect, useRef, useState } from 'react'
import type { TutorCue } from './tutorLesson'

type Playback = 'idle' | 'playing' | 'paused'

export function useTutorLesson(cues: TutorCue[], language: string) {
  const [playback, setPlayback] = useState<Playback>('idle')
  const [cueIndex, setCueIndex] = useState(0)
  const [audioUnavailable, setAudioUnavailable] = useState(false)
  const mouth = useRef({ word: '', beganAt: 0 })
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const cursor = useRef({ cue: 0, character: 0 })
  const generation = useRef(0)

  const cancel = useCallback(() => {
    generation.current += 1
    window.clearTimeout(timer.current)
    if (utterance.current) {
      utterance.current = null
      window.speechSynthesis.cancel()
    }
    mouth.current = { word: '', beganAt: 0 }
  }, [])

  const reset = useCallback(() => {
    cancel()
    cursor.current = { cue: 0, character: 0 }
    setCueIndex(0)
    setPlayback('idle')
    setAudioUnavailable(false)
  }, [cancel])

  useEffect(() => {
    reset()
    return cancel
  }, [cues, language, cancel, reset])

  function playCue(index: number, character: number, token: number) {
    if (token !== generation.current) return
    const cue = cues[index]
    if (!cue) {
      mouth.current = { word: '', beganAt: 0 }
      cursor.current = { cue: 0, character: 0 }
      setPlayback('idle')
      return
    }

    cursor.current = { cue: index, character }
    setCueIndex(index)
    const text = cue.text.slice(character)
    const fallback = () => {
      setAudioUnavailable(true)
      mouth.current = { word: '', beganAt: 0 }
      timer.current = window.setTimeout(() => playCue(index + 1, 0, token), Math.max(1800, text.length * 65))
    }
    if (!('speechSynthesis' in window)) {
      fallback()
      return
    }

    const speech = new SpeechSynthesisUtterance(text)
    speech.lang = language === 'HI' ? 'hi-IN' : language === 'OR' ? 'or-IN' : 'en-IN'
    const voices = window.speechSynthesis.getVoices()
    speech.voice = voices.find((voice) => voice.lang === speech.lang && voice.localService) ??
      voices.find((voice) => voice.lang.split('-')[0] === speech.lang.split('-')[0] && voice.localService) ??
      voices.find((voice) => voice.lang === speech.lang) ?? null
    speech.rate = 0.94
    speech.onstart = () => {
      if (token !== generation.current) return
      setAudioUnavailable(false)
      mouth.current = { word: text.split(/\s/)[0], beganAt: performance.now() }
    }
    speech.onboundary = (event) => {
      if (token !== generation.current || event.name === 'sentence') return
      cursor.current.character = character + event.charIndex
      mouth.current = {
        word: text.slice(event.charIndex).match(/^\S+/)?.[0] ?? '',
        beganAt: performance.now(),
      }
    }
    speech.onend = () => {
      if (token !== generation.current) return
      utterance.current = null
      playCue(index + 1, 0, token)
    }
    speech.onerror = (event) => {
      if (token !== generation.current) return
      utterance.current = null
      if (event.error === 'interrupted' || event.error === 'canceled') {
        mouth.current = { word: '', beganAt: 0 }
        setPlayback('paused')
      } else {
        fallback()
      }
    }
    if (index === 0 && character === 0) window.speechSynthesis.cancel()
    utterance.current = speech
    window.speechSynthesis.speak(speech)
  }

  function toggle() {
    cancel()
    if (playback === 'playing') {
      setPlayback('paused')
      return
    }
    const { cue, character } = cursor.current
    setPlayback('playing')
    playCue(cue, character, generation.current)
  }

  function replay() {
    reset()
    setPlayback('playing')
    playCue(0, 0, generation.current)
  }

  return {
    playback,
    cue: playback === 'idle' ? undefined : cues[cueIndex],
    audioUnavailable,
    mouth,
    toggle,
    reset,
    replay,
  }
}
