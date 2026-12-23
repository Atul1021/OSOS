import { useEffect, useState } from 'react'
import {
  AlignJustify,
  Contrast,
  EyeOff,
  Globe,
  Link2,
  MousePointer2,
  Palette,
  PauseCircle,
  PersonStanding,
  RotateCcw,
  Ruler,
  Sun,
  Type,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { LANGUAGES } from '../../i18n/translations'
import { useAppStore } from '../../store/useAppStore'

const A11Y_CSS = `
  body.sios-dyslexia, body.sios-dyslexia * {
    font-family: 'Arial', 'Helvetica', sans-serif !important;
    letter-spacing: 0.06em !important;
    word-spacing: 0.14em !important;
  }
  body.sios-line-height * {
    line-height: 1.95 !important;
  }
  body.sios-links a, body.sios-links [role="link"] {
    text-decoration: underline !important;
    outline: 2px solid #0c7a72 !important;
    outline-offset: 2px;
    border-radius: 2px;
  }
  body.sios-grayscale {
    filter: grayscale(100%) !important;
  }
  body.sios-pause-anim *, body.sios-pause-anim *::before, body.sios-pause-anim *::after {
    animation: none !important;
    transition: none !important;
  }
  body.sios-hide-images img, body.sios-hide-images svg.decorative {
    opacity: 0.08 !important;
  }
  body.sios-big-cursor, body.sios-big-cursor * {
    cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 24 24'%3E%3Cpath fill='%230c7a72' stroke='%23ffffff' stroke-width='1.8' d='M4 2l14 11-6 1.5 3.5 6.5-2.5 1.2L9.5 16 4 20z'/%3E%3C/svg%3E") 2 2, auto !important;
  }
  body.sios-high-contrast,
  body.sios-high-contrast div,
  body.sios-high-contrast section,
  body.sios-high-contrast header,
  body.sios-high-contrast footer,
  body.sios-high-contrast nav,
  body.sios-high-contrast main {
    background: #000 !important;
    background-image: none !important;
    background-color: #000 !important;
    color: #fff !important;
    border-color: #fff !important;
    box-shadow: none !important;
  }
  body.sios-high-contrast h1,
  body.sios-high-contrast h2,
  body.sios-high-contrast h3,
  body.sios-high-contrast h4,
  body.sios-high-contrast h5,
  body.sios-high-contrast h6 {
    color: #FFD700 !important;
  }
  body.sios-high-contrast a,
  body.sios-high-contrast button {
    color: #00FFFF !important;
    border-color: #00FFFF !important;
  }
`

const NATIVE_LANG_NAMES: Record<(typeof LANGUAGES)[number], string> = {
  en: 'English',
  hi: 'हिन्दी',
  or: 'ଓଡ଼ିଆ',
}

export function AccessibilityWidget() {
  const language = useAppStore((s) => s.language)
  const setLanguage = useAppStore((s) => s.setLanguage)

  const [open, setOpen] = useState(false)
  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem('sios_a11y_fs'))
    return Number.isFinite(saved) && saved >= 12 && saved <= 22 ? saved : 16
  })
  const [highContrast, setHighContrast] = useState(() => localStorage.getItem('sios_a11y_hc') === '1')
  const [grayscale, setGrayscale] = useState(() => localStorage.getItem('sios_a11y_gray') === '1')
  const [dyslexia, setDyslexia] = useState(() => localStorage.getItem('sios_a11y_dys') === '1')
  const [lineHeight, setLineHeight] = useState(() => localStorage.getItem('sios_a11y_lh') === '1')
  const [linkHighlight, setLinkHighlight] = useState(() => localStorage.getItem('sios_a11y_lnk') === '1')
  const [pauseAnim, setPauseAnim] = useState(() => localStorage.getItem('sios_a11y_pause') === '1')
  const [bigCursor, setBigCursor] = useState(() => localStorage.getItem('sios_a11y_cursor') === '1')
  const [hideImages, setHideImages] = useState(() => localStorage.getItem('sios_a11y_img') === '1')
  const [readingGuide, setReadingGuide] = useState(() => localStorage.getItem('sios_a11y_guide') === '1')
  const [guideY, setGuideY] = useState(200)
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    document.documentElement.style.fontSize = fontSize === 16 ? '' : `${fontSize}px`
    localStorage.setItem('sios_a11y_fs', String(fontSize))
  }, [fontSize])

  useEffect(() => {
    document.body.classList.toggle('sios-high-contrast', highContrast)
    localStorage.setItem('sios_a11y_hc', highContrast ? '1' : '0')
  }, [highContrast])

  useEffect(() => {
    document.body.classList.toggle('sios-grayscale', grayscale)
    localStorage.setItem('sios_a11y_gray', grayscale ? '1' : '0')
  }, [grayscale])

  useEffect(() => {
    document.body.classList.toggle('sios-dyslexia', dyslexia)
    localStorage.setItem('sios_a11y_dys', dyslexia ? '1' : '0')
  }, [dyslexia])

  useEffect(() => {
    document.body.classList.toggle('sios-line-height', lineHeight)
    localStorage.setItem('sios_a11y_lh', lineHeight ? '1' : '0')
  }, [lineHeight])

  useEffect(() => {
    document.body.classList.toggle('sios-links', linkHighlight)
    localStorage.setItem('sios_a11y_lnk', linkHighlight ? '1' : '0')
  }, [linkHighlight])

  useEffect(() => {
    document.body.classList.toggle('sios-pause-anim', pauseAnim)
    localStorage.setItem('sios_a11y_pause', pauseAnim ? '1' : '0')
  }, [pauseAnim])

  useEffect(() => {
    document.body.classList.toggle('sios-big-cursor', bigCursor)
    localStorage.setItem('sios_a11y_cursor', bigCursor ? '1' : '0')
  }, [bigCursor])

  useEffect(() => {
    document.body.classList.toggle('sios-hide-images', hideImages)
    localStorage.setItem('sios_a11y_img', hideImages ? '1' : '0')
  }, [hideImages])

  useEffect(() => {
    localStorage.setItem('sios_a11y_guide', readingGuide ? '1' : '0')
    if (!readingGuide) return
    const onMove = (e: MouseEvent) => setGuideY(e.clientY)
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [readingGuide])

  const toggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const mainEl = document.querySelector('main') || document.body
    const text = (mainEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 1200)
    if (!text) return
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = language === 'hi' ? 'hi-IN' : language === 'or' ? 'or-IN' : 'en-IN'
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utter)
  }

  const bumpFont = (delta: number) => {
    setFontSize((prev) => Math.min(22, Math.max(12, prev + delta)))
  }

  const resetAll = () => {
    setFontSize(16)
    setHighContrast(false)
    setGrayscale(false)
    setDyslexia(false)
    setLineHeight(false)
    setLinkHighlight(false)
    setPauseAnim(false)
    setBigCursor(false)
    setHideImages(false)
    setReadingGuide(false)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeaking(false)
  }

  const toggleBtnCls = (active: boolean) =>
    `flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
      active
        ? 'border-[#0c7a72] bg-[#0c7a72] text-white shadow-xs'
        : 'border-[#dce8e4] bg-[#f8fcfa] text-[#173f4a] hover:border-[#128c83] hover:bg-[#e7f6f1]'
    }`

  return (
    <>
      <style>{A11Y_CSS}</style>

      {/* Reading Guide Ruler */}
      {readingGuide && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            top: guideY - 14,
            height: 28,
            zIndex: 9990,
            pointerEvents: 'none',
            background: 'rgba(12, 122, 114, 0.12)',
            borderTop: '2px solid rgba(12, 122, 114, 0.6)',
            borderBottom: '2px solid rgba(12, 122, 114, 0.6)',
          }}
        />
      )}

      {/* Compact Side Accessibility Trigger Tab */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Accessibility Tools"
        title="Accessibility Tools"
        className="flex flex-col items-center gap-1 px-1.5 py-2 shadow-md transition-all duration-300 cursor-pointer"
        style={{
          position: 'fixed',
          right: open ? 276 : 0,
          top: '40%',
          zIndex: 9999,
          background: '#0c7a72',
          border: '1px solid rgba(255,255,255,0.3)',
          borderRight: 'none',
          borderRadius: '8px 0 0 8px',
          color: '#ffffff',
        }}
      >
        {open ? <X size={14} /> : <PersonStanding size={15} />}
        {!open && (
          <span
            className="hidden sm:inline"
            style={{
              writingMode: 'vertical-rl',
              fontSize: 8,
              fontWeight: 700,
              letterSpacing: '0.11em',
              textTransform: 'uppercase',
              opacity: 0.95,
            }}
          >
            Accessibility
          </span>
        )}
      </button>

      {/* Slide-in Accessibility Panel */}
      <div
        role="region"
        aria-label="Accessibility Settings"
        style={{
          position: 'fixed',
          right: open ? 0 : -286,
          top: '50%',
          transform: 'translateY(-50%)',
          zIndex: 9998,
          width: 276,
          maxHeight: '90vh',
          overflowY: 'auto',
          visibility: open ? 'visible' : 'hidden',
          pointerEvents: open ? 'auto' : 'none',
          transition: 'right 0.3s cubic-bezier(.4,0,.2,1), visibility 0.3s',
        }}
        className="flex flex-col gap-2.5 rounded-l-2xl border border-r-0 border-[#cfe2dd] bg-white p-3.5 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ebf2ef] pb-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#e7f6f1] text-[#0c7a72]">
              <PersonStanding size={14} />
            </span>
            <span className="text-xs font-bold tracking-wider text-[#173f4a] uppercase">
              Accessibility
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close accessibility panel"
            className="rounded-lg p-1 text-[#5c7376] hover:bg-[#f1f5f4] hover:text-[#173f4a] cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {/* Text Size */}
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#547376] uppercase">
            <Type size={11} /> Text Size ({fontSize}px)
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button type="button" onClick={() => bumpFont(2)} className={toggleBtnCls(false)}>
              <ZoomIn size={12} /> A+
            </button>
            <button type="button" onClick={() => setFontSize(16)} className={toggleBtnCls(fontSize === 16)}>
              <RotateCcw size={11} /> Reset
            </button>
            <button type="button" onClick={() => bumpFont(-2)} className={toggleBtnCls(false)}>
              <ZoomOut size={12} /> A-
            </button>
          </div>
        </div>

        {/* Vision & Display */}
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#547376] uppercase">
            <Sun size={11} /> Vision &amp; Display
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => setHighContrast((v) => !v)} className={toggleBtnCls(highContrast)}>
              <Contrast size={12} /> High Contrast
            </button>
            <button type="button" onClick={() => setGrayscale((v) => !v)} className={toggleBtnCls(grayscale)}>
              <Palette size={12} /> Grayscale
            </button>
            <button type="button" onClick={() => setBigCursor((v) => !v)} className={toggleBtnCls(bigCursor)}>
              <MousePointer2 size={12} /> Big Cursor
            </button>
            <button type="button" onClick={() => setHideImages((v) => !v)} className={toggleBtnCls(hideImages)}>
              <EyeOff size={12} /> Hide Images
            </button>
          </div>
        </div>

        {/* Reading & Assistive */}
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#547376] uppercase">
            <AlignJustify size={11} /> Reading &amp; Focus
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => setDyslexia((v) => !v)} className={toggleBtnCls(dyslexia)}>
              <Type size={12} /> Dyslexia
            </button>
            <button type="button" onClick={() => setLineHeight((v) => !v)} className={toggleBtnCls(lineHeight)}>
              <AlignJustify size={12} /> Spacing
            </button>
            <button type="button" onClick={() => setLinkHighlight((v) => !v)} className={toggleBtnCls(linkHighlight)}>
              <Link2 size={12} /> Links
            </button>
            <button type="button" onClick={() => setReadingGuide((v) => !v)} className={toggleBtnCls(readingGuide)}>
              <Ruler size={12} /> Guide Bar
            </button>
            <button type="button" onClick={() => setPauseAnim((v) => !v)} className={toggleBtnCls(pauseAnim)}>
              <PauseCircle size={12} /> Stop Motion
            </button>
            <button type="button" onClick={toggleSpeak} className={toggleBtnCls(speaking)}>
              {speaking ? <VolumeX size={12} /> : <Volume2 size={12} />}
              {speaking ? 'Stop Voice' : 'Read Page'}
            </button>
          </div>
        </div>

        {/* Language */}
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#547376] uppercase">
            <Globe size={11} /> Language
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {LANGUAGES.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                className={toggleBtnCls(language === code)}
              >
                {NATIVE_LANG_NAMES[code]}
              </button>
            ))}
          </div>
        </div>

        {/* Reset All */}
        <button
          type="button"
          onClick={resetAll}
          className="mt-0.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#d3e2de] bg-white py-1.5 text-[11px] font-semibold text-[#547376] hover:bg-[#f6fbf9] hover:text-[#173f4a] cursor-pointer"
        >
          <RotateCcw size={12} /> Reset All Settings
        </button>
      </div>
    </>
  )
}
