import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useUiCopy } from '../../i18n/useUiCopy'
import { DEFAULT_SHOWCASE_PHOTOS, useHomepageSettings } from '../../store/useHomepageSettings'
import './student-showcase.css'

export function StudentShowcase() {
  const { ui } = useUiCopy()
  const settings = useHomepageSettings((state) => state.settings)
  const [selectedIndex, setIndex] = useState(0)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const allPhotos = settings.showcasePhotos?.length ? settings.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS
  const activePhotos = allPhotos.filter((p) => p.active !== false)
  const carouselList = activePhotos.length > 0 ? activePhotos : allPhotos
  const staticMatch = allPhotos.find((p) => p.id === settings.staticPhotoId) ?? allPhotos[0]
  const slides = settings.mode === 'static' ? [staticMatch] : carouselList
  const canCycle = slides.length > 1
  const index = selectedIndex % slides.length
  const slide = slides[index]

  const move = (step: number) => {
    setIndex((current) => (current + step + slides.length) % slides.length)
  }

  return (
    <section
      className="student-showcase"
      aria-labelledby="student-showcase-title"
      onKeyDown={(event) => {
        if (canCycle && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
    >
      <h2 id="student-showcase-title" className="sr-only">{ui('settings.homepage.photos')}</h2>

      <div className="student-carousel">
        <div
          className="student-carousel-media"
          onTouchStart={(event) => {
            const touch = event.touches[0]
            touchStart.current = canCycle && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
          }}
          onTouchCancel={() => { touchStart.current = null }}
          onTouchEnd={(event) => {
            const start = touchStart.current
            touchStart.current = null
            if (!start) return
            const touch = event.changedTouches[0]
            const dx = touch.clientX - start.x
            const dy = touch.clientY - start.y
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.35) {
              move(dx > 0 ? -1 : 1)
            }
          }}
        >
          <img
            key={slide.id}
            src={slide.src}
            alt={slide.title}
            width={1120}
            height={747}
            loading={index === 0 ? 'lazy' : 'eager'}
            decoding="async"
            draggable={false}
          />
        </div>
        <div className="student-carousel-copy" aria-live="polite" aria-atomic="true">
          <h3>{slide.title}</h3>
          {slide.caption && <p>{slide.caption}</p>}
        </div>

        {canCycle && <div className="student-carousel-controls">
          <div className="student-carousel-dots">
            {slides.map((item, position) => (
              <button
                type="button"
                key={item.id}
                aria-label={item.title}
                aria-current={position === index ? 'true' : undefined}
                onClick={() => setIndex(position)}
              />
            ))}
          </div>
          <div className="student-carousel-arrows">
            <button type="button" aria-label={ui('public.students.previous')} onClick={() => move(-1)}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button type="button" aria-label={ui('public.students.next')} onClick={() => move(1)}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </div>}
      </div>
    </section>
  )
}
