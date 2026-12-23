import { type FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  Check,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Layout,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react'
import {
  DEFAULT_HOMEPAGE_SETTINGS,
  DEFAULT_SHOWCASE_PHOTOS,
  type HomepageSettings,
  useHomepageSettings,
} from '../../store/useHomepageSettings'
import { useAppStore } from '../../store/useAppStore'

type PortalSubTab = 'branding' | 'layout' | 'content' | 'signup'

const SUB_TABS: Array<{ id: PortalSubTab; label: string; icon: typeof Globe }> = [
  { id: 'branding', label: 'Portal Branding & Contact', icon: Globe },
  { id: 'layout', label: 'Header, Buttons & Sections', icon: Layout },
  { id: 'content', label: 'Photos, Highlights & Notices', icon: ImageIcon },
  { id: 'signup', label: 'Sign Up', icon: UserPlus },
]

const SECTION_META: Array<{ key: keyof HomepageSettings['sections']; label: string; hint: string }> = [
  { key: 'hero', label: 'Hero Banner', hint: 'Top headline, tagline, and primary CTA buttons' },
  { key: 'showcase', label: 'Photo Showcase', hint: 'Right-side student photo carousel or static photo' },
  { key: 'proofBar', label: 'Proof & Metrics Bar', hint: 'Key Odisha SIOS statistics strip below hero' },
  { key: 'pillars', label: 'Platform Pillars', hint: 'Core open-schooling capabilities grid' },
  { key: 'journey', label: 'Learner Journey', hint: 'Step-by-step enrolment to certification flow' },
  { key: 'solutions', label: 'Role Solutions', hint: 'Tailored views for students, centres & officers' },
  { key: 'responsible', label: 'Governance & DPDP', hint: 'Data privacy and compliance assurance block' },
  { key: 'faqs', label: 'FAQs Accordion', hint: 'Frequently asked questions section' },
  { key: 'finalCta', label: 'Bottom Call-to-Action', hint: 'Final enrolment / login prompt above footer' },
  { key: 'floatingNotices', label: 'Floating Notices', hint: 'Bottom-right live SIOS notices widget' },
  { key: 'floatingSupport', label: 'Floating Helpdesk', hint: 'Bottom-right WhatsApp & helpdesk widget' },
]

const inputClass =
  'w-full rounded-lg border border-[#d6e4e0] bg-white px-3 py-2 text-sm text-[#123f4a] outline-none transition focus:border-[#0a7c73] focus:ring-2 focus:ring-[#0a7c73]/15'

const labelClass = 'grid gap-1 text-xs font-semibold text-[#123f4a]'

async function preparePhoto(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Unsupported image type. Use JPG, PNG, or WebP.')
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image exceeds 10 MB limit.')
  }
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Could not decode image.'))
      el.src = url
    })
    const maxDim = 1280
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable.')
    ctx.drawImage(img, 0, 0, width, height)
    let quality = 0.84
    let dataUrl = canvas.toDataURL('image/jpeg', quality)
    while (dataUrl.length > 340_000 && quality > 0.4) {
      quality -= 0.1
      dataUrl = canvas.toDataURL('image/jpeg', quality)
    }
    if (dataUrl.length > 350_000) {
      throw new Error('Image is still too large after compression.')
    }
    return dataUrl
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function HomepageSettingsPage() {
  const navigate = useNavigate()
  const notify = useAppStore((s) => s.notify)
  const { settings, loadedFromServer, loadFromServer, saveSettings, saveSettingsToServer } =
    useHomepageSettings()

  const [subTab, setSubTab] = useState<PortalSubTab>('branding')
  const [draft, setDraft] = useState<HomepageSettings>(settings)
  const [dirty, setDirty] = useState(false)
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error' | 'auth'
    message: string
  } | null>(null)

  useEffect(() => {
    if (!loadedFromServer) {
      void loadFromServer()
    }
  }, [loadedFromServer, loadFromServer])

  useEffect(() => {
    if (!dirty) {
      setDraft(settings)
    }
  }, [settings, dirty])

  const updateDraft = (updater: (prev: HomepageSettings) => HomepageSettings) => {
    setDirty(true)
    setFeedback(null)
    setDraft(updater)
  }

  const validate = (val: HomepageSettings): Record<string, string> => {
    const nextErrors: Record<string, string> = {}
    if (!val.nameEnglish.trim()) nextErrors.nameEnglish = 'English institution name is required.'
    if (!val.nameOdia.trim()) nextErrors.nameOdia = 'Odia institution name is required.'
    if (!val.heroHeading.trim()) nextErrors.heroHeading = 'Hero headline is required.'
    if (val.showHeaderSignIn && !val.headerSignInLabel.trim()) {
      nextErrors.headerSignInLabel = 'Sign in button label is required when visible.'
    }
    if (val.showHeaderGetStarted && !val.headerGetStartedLabel.trim()) {
      nextErrors.headerGetStartedLabel = 'Get started button label is required when visible.'
    }
    if (val.showHeroPrimaryCta && !val.primaryCtaLabel.trim()) {
      nextErrors.primaryCtaLabel = 'Primary CTA label is required when visible.'
    }
    if (val.showHeroSecondaryCta && !val.secondaryCtaLabel.trim()) {
      nextErrors.secondaryCtaLabel = 'Secondary CTA label is required when visible.'
    }
    const photos = val.showcasePhotos?.length ? val.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS
    if (val.mode === 'carousel' && photos.filter((p) => p.active !== false).length === 0) {
      nextErrors.carouselPhotos = 'Include at least 1 photo for carousel mode.'
    }
    return nextErrors
  }

  const showcaseList = draft.showcasePhotos?.length ? draft.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS

  const addNewPhoto = async (file: File) => {
    setPendingPhoto('__new__')
    setFeedback(null)
    try {
      const src = await preparePhoto(file)
      const baseTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'New Photo'
      const id = `photo-${Date.now()}`
      updateDraft((prev) => {
        const current = prev.showcasePhotos?.length ? prev.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS
        return {
          ...prev,
          showcasePhotos: [
            ...current,
            { id, src, title: baseTitle.slice(0, 80), caption: '', active: true },
          ],
        }
      })
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to process photo.',
      })
    } finally {
      setPendingPhoto(null)
    }
  }

  const replacePhoto = async (photoId: string, file: File) => {
    setPendingPhoto(photoId)
    setFeedback(null)
    try {
      const src = await preparePhoto(file)
      updateDraft((prev) => {
        const current = prev.showcasePhotos?.length ? prev.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS
        return {
          ...prev,
          showcasePhotos: current.map((p) => (p.id === photoId ? { ...p, src } : p)),
        }
      })
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Failed to process photo.',
      })
    } finally {
      setPendingPhoto(null)
    }
  }

  const handleSave = async (event?: FormEvent) => {
    event?.preventDefault()
    const validationErrors = validate(draft)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      setFeedback({
        tone: 'error',
        message: 'Please fix the highlighted fields before saving.',
      })
      return
    }

    setSaving(true)
    setFeedback(null)
    const result = await saveSettingsToServer(draft)
    setSaving(false)

    if (result.ok) {
      setDirty(false)
      notify('Portal configuration saved to SIOS database.')
      setFeedback({ tone: 'success', message: 'Portal configuration saved to SIOS database.' })
    } else {
      saveSettings(draft)
      const isAuthIssue = (result.error ?? '').toLowerCase().includes('authentication')
      setFeedback({
        tone: isAuthIssue ? 'auth' : 'error',
        message: isAuthIssue
          ? 'Saved in this browser. Sign in with a Super Admin session to sync changes to the SIOS database.'
          : `Saved locally, but server sync failed: ${result.error ?? 'Unknown error'}`,
      })
    }
  }

  const handleReset = () => {
    setDraft(DEFAULT_HOMEPAGE_SETTINGS)
    setDirty(true)
    setErrors({})
    setFeedback(null)
  }

  return (
    <form className="space-y-4" onSubmit={handleSave} noValidate>
      {/* Compact sub-tab strip + actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dceae5] bg-[#f7fbfa] p-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Portal configuration sections">
          {SUB_TABS.map((t) => {
            const Icon = t.icon
            const active = subTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0a7c73] text-white shadow-sm'
                    : 'text-[#395e66] hover:bg-white hover:text-[#123f4a]'
                }`}
              >
                <Icon size={14} />
                {t.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || pendingPhoto !== null}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#cfe2dc] bg-white px-3 py-1.5 text-xs font-semibold text-[#48686f] transition hover:bg-[#eef7f4] disabled:opacity-50"
          >
            <RotateCcw size={13} />
            Reset Defaults
          </button>
          <button
            type="submit"
            disabled={saving || pendingPhoto !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a7c73] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#08675f] disabled:opacity-50"
          >
            <Save size={13} />
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            feedback.tone === 'error'
              ? 'border-[#f1c4c0] bg-[#fdf3f2] text-[#9b2e27]'
              : feedback.tone === 'auth'
                ? 'border-[#f0d8a8] bg-[#fffaf0] text-[#8a5a00]'
                : 'border-[#bce3d6] bg-[#effaf5] text-[#0c6b58]'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.tone === 'success' && <Check size={14} />}
            <span>{feedback.message}</span>
          </div>
          {feedback.tone === 'auth' && (
            <button
              type="button"
              onClick={() => navigate('/auth/login')}
              className="rounded-lg border border-[#d8b467] bg-white px-2.5 py-1 text-xs font-semibold text-[#7a4f00] hover:bg-[#fdf3dc]"
            >
              Sign in to Sync
            </button>
          )}
        </div>
      )}

      {/* TAB 1: Portal Branding & Contact */}
      {subTab === 'branding' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#123f4a]">Institution Branding & Hero Copy</h2>
              <p className="text-xs text-[#59757c]">
                Displayed in the public header, hero banner, and browser title.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                <span>
                  Institution Name (English) <span className="text-[#c0392b]">*</span>
                </span>
                <input
                  className={inputClass}
                  maxLength={120}
                  value={draft.nameEnglish}
                  onChange={(e) => updateDraft((p) => ({ ...p, nameEnglish: e.target.value }))}
                />
                {errors.nameEnglish && <span className="text-[11px] text-[#b83227]">{errors.nameEnglish}</span>}
              </label>
              <label className={labelClass}>
                <span>
                  Institution Name (Odia) <span className="text-[#c0392b]">*</span>
                </span>
                <input
                  className={inputClass}
                  maxLength={120}
                  value={draft.nameOdia}
                  onChange={(e) => updateDraft((p) => ({ ...p, nameOdia: e.target.value }))}
                />
                {errors.nameOdia && <span className="text-[11px] text-[#b83227]">{errors.nameOdia}</span>}
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Hero Eyebrow Badge
                <input
                  className={inputClass}
                  maxLength={120}
                  value={draft.heroKicker}
                  onChange={(e) => updateDraft((p) => ({ ...p, heroKicker: e.target.value }))}
                />
              </label>
              <label className={labelClass}>
                Hero Tagline (Highlighted)
                <input
                  className={inputClass}
                  maxLength={140}
                  value={draft.heroTagline}
                  onChange={(e) => updateDraft((p) => ({ ...p, heroTagline: e.target.value }))}
                />
              </label>
            </div>

            <label className={labelClass}>
              <span>
                Hero Headline <span className="text-[#c0392b]">*</span>
              </span>
              <input
                className={inputClass}
                maxLength={140}
                value={draft.heroHeading}
                onChange={(e) => updateDraft((p) => ({ ...p, heroHeading: e.target.value }))}
              />
              {errors.heroHeading && <span className="text-[11px] text-[#b83227]">{errors.heroHeading}</span>}
            </label>

            <label className={labelClass}>
              Hero Description
              <textarea
                rows={3}
                className={inputClass}
                maxLength={360}
                value={draft.heroDescription}
                onChange={(e) => updateDraft((p) => ({ ...p, heroDescription: e.target.value }))}
              />
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#123f4a]">Helpdesk, Contact & Footer</h2>
              <p className="text-xs text-[#59757c]">
                Powers the floating support widget, contact page, and public footer.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Helpdesk Phone
                <input
                  className={inputClass}
                  maxLength={32}
                  value={draft.helpdeskPhone}
                  onChange={(e) => updateDraft((p) => ({ ...p, helpdeskPhone: e.target.value }))}
                />
              </label>
              <label className={labelClass}>
                WhatsApp Support Number
                <input
                  className={inputClass}
                  maxLength={32}
                  value={draft.whatsappNumber}
                  onChange={(e) => updateDraft((p) => ({ ...p, whatsappNumber: e.target.value }))}
                />
              </label>
            </div>

            <label className={labelClass}>
              Helpdesk Email
              <input
                type="email"
                className={inputClass}
                maxLength={80}
                value={draft.helpdeskEmail}
                onChange={(e) => updateDraft((p) => ({ ...p, helpdeskEmail: e.target.value }))}
              />
            </label>

            <label className={labelClass}>
              Footer Description
              <textarea
                rows={3}
                className={inputClass}
                maxLength={240}
                value={draft.footerDescription}
                onChange={(e) => updateDraft((p) => ({ ...p, footerDescription: e.target.value }))}
              />
            </label>

            <label className={labelClass}>
              Copyright Notice
              <input
                className={inputClass}
                maxLength={120}
                value={draft.copyrightText}
                onChange={(e) => updateDraft((p) => ({ ...p, copyrightText: e.target.value }))}
              />
            </label>
          </div>
        </div>
      )}

      {/* TAB 2: Header, Buttons & Sections */}
      {subTab === 'layout' && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Top Header Action Buttons */}
            <div className="space-y-3 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
              <div>
                <h2 className="text-sm font-bold text-[#123f4a]">Top Header Buttons</h2>
                <p className="text-xs text-[#59757c]">
                  Show or hide and rename the top-right action buttons on the public site.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e0ede9] bg-[#f9fcfb] p-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#123f4a]">
                    <input
                      type="checkbox"
                      checked={draft.showHeaderSignIn}
                      onChange={(e) => updateDraft((p) => ({ ...p, showHeaderSignIn: e.target.checked }))}
                    />
                    Show &ldquo;Sign in&rdquo; Header Button
                  </label>
                  <div className="w-44">
                    <input
                      className={inputClass}
                      disabled={!draft.showHeaderSignIn}
                      maxLength={32}
                      placeholder="Sign in"
                      value={draft.headerSignInLabel}
                      onChange={(e) => updateDraft((p) => ({ ...p, headerSignInLabel: e.target.value }))}
                    />
                    {errors.headerSignInLabel && (
                      <span className="text-[11px] text-[#b83227]">{errors.headerSignInLabel}</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e0ede9] bg-[#f9fcfb] p-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#123f4a]">
                    <input
                      type="checkbox"
                      checked={draft.showHeaderGetStarted}
                      onChange={(e) => updateDraft((p) => ({ ...p, showHeaderGetStarted: e.target.checked }))}
                    />
                    Show &ldquo;Get started&rdquo; Header Button
                  </label>
                  <div className="w-44">
                    <input
                      className={inputClass}
                      disabled={!draft.showHeaderGetStarted}
                      maxLength={32}
                      placeholder="Get started"
                      value={draft.headerGetStartedLabel}
                      onChange={(e) => updateDraft((p) => ({ ...p, headerGetStartedLabel: e.target.value }))}
                    />
                    {errors.headerGetStartedLabel && (
                      <span className="text-[11px] text-[#b83227]">{errors.headerGetStartedLabel}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Hero CTA Buttons */}
            <div className="space-y-3 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
              <div>
                <h2 className="text-sm font-bold text-[#123f4a]">Hero Call-to-Action Buttons</h2>
                <p className="text-xs text-[#59757c]">
                  Control visibility, label, and destination route for the main hero buttons.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="space-y-2 rounded-lg border border-[#e0ede9] bg-[#f9fcfb] p-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#123f4a]">
                    <input
                      type="checkbox"
                      checked={draft.showHeroPrimaryCta}
                      onChange={(e) => updateDraft((p) => ({ ...p, showHeroPrimaryCta: e.target.checked }))}
                    />
                    Show Primary Hero CTA
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <input
                        className={inputClass}
                        disabled={!draft.showHeroPrimaryCta}
                        maxLength={40}
                        placeholder="Button Label"
                        value={draft.primaryCtaLabel}
                        onChange={(e) => updateDraft((p) => ({ ...p, primaryCtaLabel: e.target.value }))}
                      />
                      {errors.primaryCtaLabel && (
                        <span className="text-[11px] text-[#b83227]">{errors.primaryCtaLabel}</span>
                      )}
                    </div>
                    <input
                      className={inputClass}
                      disabled={!draft.showHeroPrimaryCta}
                      maxLength={80}
                      placeholder="/auth/signup"
                      value={draft.primaryCtaPath}
                      onChange={(e) => updateDraft((p) => ({ ...p, primaryCtaPath: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="space-y-2 rounded-lg border border-[#e0ede9] bg-[#f9fcfb] p-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#123f4a]">
                    <input
                      type="checkbox"
                      checked={draft.showHeroSecondaryCta}
                      onChange={(e) => updateDraft((p) => ({ ...p, showHeroSecondaryCta: e.target.checked }))}
                    />
                    Show Secondary Hero CTA
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <input
                        className={inputClass}
                        disabled={!draft.showHeroSecondaryCta}
                        maxLength={40}
                        placeholder="Button Label"
                        value={draft.secondaryCtaLabel}
                        onChange={(e) => updateDraft((p) => ({ ...p, secondaryCtaLabel: e.target.value }))}
                      />
                      {errors.secondaryCtaLabel && (
                        <span className="text-[11px] text-[#b83227]">{errors.secondaryCtaLabel}</span>
                      )}
                    </div>
                    <input
                      className={inputClass}
                      disabled={!draft.showHeroSecondaryCta}
                      maxLength={80}
                      placeholder="/auth/login"
                      value={draft.secondaryCtaPath}
                      onChange={(e) => updateDraft((p) => ({ ...p, secondaryCtaPath: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="space-y-3 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#123f4a]">Top Navigation Menu</h2>
                <p className="text-xs text-[#59757c]">
                  Toggle visibility or customize labels for top header navigation links.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    navLinks: [...p.navLinks, { label: 'New Link', path: '/about', active: true }],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#cfe2dc] bg-white px-2.5 py-1 text-xs font-semibold text-[#123f4a] hover:bg-[#eef7f4]"
              >
                <Plus size={13} /> Add Nav Link
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {draft.navLinks.map((link, idx) => (
                <div
                  key={`${link.path}-${idx}`}
                  className="flex items-center gap-2 rounded-lg border border-[#e0ede9] bg-[#f9fcfb] p-2.5"
                >
                  <button
                    type="button"
                    title={link.active ? 'Visible — click to hide' : 'Hidden — click to show'}
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        navLinks: p.navLinks.map((item, i) =>
                          i === idx ? { ...item, active: !item.active } : item
                        ),
                      }))
                    }
                    className={`rounded-md p-1.5 transition ${
                      link.active ? 'bg-[#e2f5ef] text-[#0a7c73]' : 'bg-[#eef1f2] text-[#7a8b90]'
                    }`}
                  >
                    {link.active ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                  <div className="grid min-w-0 flex-1 gap-1">
                    <input
                      className="w-full rounded border border-[#d6e4e0] bg-white px-2 py-1 text-xs font-semibold text-[#123f4a]"
                      maxLength={32}
                      value={link.label}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          navLinks: p.navLinks.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <input
                      className="w-full rounded border border-[#d6e4e0] bg-white px-2 py-0.5 text-[11px] text-[#59757c]"
                      maxLength={80}
                      value={link.path}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          navLinks: p.navLinks.map((item, i) =>
                            i === idx ? { ...item, path: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                  {draft.navLinks.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remove nav link"
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          navLinks: p.navLinks.filter((_, i) => i !== idx),
                        }))
                      }
                      className="rounded p-1 text-[#9b2e27] hover:bg-[#fdf3f2]"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Page Sections Show/Hide */}
          <div className="space-y-3 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#123f4a]">Homepage Sections Visibility</h2>
              <p className="text-xs text-[#59757c]">
                Enable or disable individual landing page sections without losing content.
              </p>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {SECTION_META.map((sec) => {
                const enabled = draft.sections[sec.key]
                return (
                  <label
                    key={sec.key}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition ${
                      enabled
                        ? 'border-[#bde0d6] bg-[#f4fbf9]'
                        : 'border-[#e4e9eb] bg-[#f9fafa] opacity-75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={enabled}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          sections: { ...p.sections, [sec.key]: e.target.checked },
                        }))
                      }
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#123f4a]">{sec.label}</div>
                      <div className="text-[11px] text-[#59757c]">{sec.hint}</div>
                    </div>
                  </label>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Photos, Highlights & Notices */}
      {subTab === 'content' && (
        <div className="space-y-4">
          <div className="space-y-4 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#123f4a]">Hero Photo Showcase</h2>
                <p className="text-xs text-[#59757c]">
                  Add, edit, reorder or delete showcase photos (JPG/PNG/WebP up to 10 MB).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#123f4a]">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="homepage-mode"
                    checked={draft.mode === 'carousel'}
                    onChange={() => updateDraft((p) => ({ ...p, mode: 'carousel' }))}
                  />
                  Carousel
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="homepage-mode"
                    checked={draft.mode === 'static'}
                    onChange={() => updateDraft((p) => ({ ...p, mode: 'static' }))}
                  />
                  Single Static Photo
                </label>
                {showcaseList.length < 12 && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0a7c73] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#08675f]">
                    <Plus size={13} />
                    {pendingPhoto === '__new__' ? 'Uploading...' : 'Add Photo'}
                    <input
                      type="file"
                      className="sr-only"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={pendingPhoto !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        e.target.value = ''
                        if (file) void addNewPhoto(file)
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            {errors.carouselPhotos && (
              <p className="text-xs font-semibold text-[#b83227]">{errors.carouselPhotos}</p>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {showcaseList.map((photo) => {
                const isFeaturedStatic = draft.staticPhotoId === photo.id
                return (
                  <div key={photo.id} className="flex flex-col gap-2.5 rounded-xl border border-[#dcece7] bg-white p-3">
                    <img
                      className="aspect-video w-full rounded-md object-cover"
                      src={photo.src}
                      alt={photo.title}
                      loading="lazy"
                    />

                    <div className="grid gap-1.5">
                      <input
                        className={inputClass}
                        maxLength={80}
                        placeholder="Photo title"
                        value={photo.title}
                        onChange={(e) =>
                          updateDraft((p) => {
                            const current = p.showcasePhotos?.length ? p.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS
                            return {
                              ...p,
                              showcasePhotos: current.map((item) =>
                                item.id === photo.id ? { ...item, title: e.target.value } : item
                              ),
                            }
                          })
                        }
                      />
                      <input
                        className={inputClass}
                        maxLength={200}
                        placeholder="Short caption / description"
                        value={photo.caption}
                        onChange={(e) =>
                          updateDraft((p) => {
                            const current = p.showcasePhotos?.length ? p.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS
                            return {
                              ...p,
                              showcasePhotos: current.map((item) =>
                                item.id === photo.id ? { ...item, caption: e.target.value } : item
                              ),
                            }
                          })
                        }
                      />
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#eef4f2] pt-2">
                      {draft.mode === 'carousel' ? (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#395e66]">
                          <input
                            type="checkbox"
                            checked={photo.active !== false}
                            onChange={(e) =>
                              updateDraft((p) => {
                                const current = p.showcasePhotos?.length ? p.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS
                                return {
                                  ...p,
                                  showcasePhotos: current.map((item) =>
                                    item.id === photo.id ? { ...item, active: e.target.checked } : item
                                  ),
                                }
                              })
                            }
                          />
                          Include
                        </label>
                      ) : (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#395e66]">
                          <input
                            type="radio"
                            name="static-featured-photo"
                            checked={isFeaturedStatic}
                            onChange={() => updateDraft((p) => ({ ...p, staticPhotoId: photo.id }))}
                          />
                          Featured
                        </label>
                      )}

                      <div className="flex items-center gap-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#cfe2dc] bg-[#f7fbfa] px-2.5 py-1 text-[11px] font-semibold text-[#123f4a] transition hover:bg-[#eef7f4]">
                          <Upload size={12} />
                          {pendingPhoto === photo.id ? 'Uploading...' : 'Replace'}
                          <input
                            type="file"
                            className="sr-only"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={pendingPhoto !== null}
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              e.target.value = ''
                              if (file) void replacePhoto(photo.id, file)
                            }}
                          />
                        </label>
                        {showcaseList.length > 1 && (
                          <button
                            type="button"
                            aria-label="Delete photo"
                            title="Delete photo"
                            onClick={() =>
                              updateDraft((p) => {
                                const current = p.showcasePhotos?.length ? p.showcasePhotos : DEFAULT_SHOWCASE_PHOTOS
                                const next = current.filter((item) => item.id !== photo.id)
                                return {
                                  ...p,
                                  showcasePhotos: next,
                                  staticPhotoId:
                                    p.staticPhotoId === photo.id ? next[0]?.id ?? 'classroom' : p.staticPhotoId,
                                }
                              })
                            }
                            className="rounded-md p-1.5 text-[#9b2e27] transition hover:bg-[#fdf3f2]"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Highlight Cards */}
            <div className="space-y-3 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#123f4a]">Highlight Cards (max 3)</h2>
                  <p className="text-xs text-[#59757c]">Key platform highlights shown on the homepage.</p>
                </div>
                {draft.highlightCards.length < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        highlightCards: [
                          ...p.highlightCards,
                          { title: 'New Highlight', subtitle: 'Describe the capability.', metric: '' },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#cfe2dc] bg-white px-2.5 py-1 text-xs font-semibold text-[#123f4a] hover:bg-[#eef7f4]"
                  >
                    <Plus size={13} /> Add Card
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {draft.highlightCards.map((card, idx) => (
                  <div key={idx} className="space-y-2 rounded-lg border border-[#e0ede9] bg-[#f9fcfb] p-3">
                    <div className="flex items-center gap-2">
                      <input
                        className={inputClass}
                        maxLength={80}
                        placeholder="Card title"
                        value={card.title}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            highlightCards: p.highlightCards.map((c, i) =>
                              i === idx ? { ...c, title: e.target.value } : c
                            ),
                          }))
                        }
                      />
                      <input
                        className="w-28 rounded-lg border border-[#d6e4e0] bg-white px-2.5 py-2 text-xs text-[#123f4a] outline-none focus:border-[#0a7c73]"
                        maxLength={24}
                        placeholder="Metric"
                        value={card.metric}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            highlightCards: p.highlightCards.map((c, i) =>
                              i === idx ? { ...c, metric: e.target.value } : c
                            ),
                          }))
                        }
                      />
                      {draft.highlightCards.length > 1 && (
                        <button
                          type="button"
                          aria-label="Remove highlight card"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              highlightCards: p.highlightCards.filter((_, i) => i !== idx),
                            }))
                          }
                          className="rounded p-1.5 text-[#9b2e27] hover:bg-[#fdf3f2]"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <input
                      className={inputClass}
                      maxLength={120}
                      placeholder="Subtitle"
                      value={card.subtitle}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          highlightCards: p.highlightCards.map((c, i) =>
                            i === idx ? { ...c, subtitle: e.target.value } : c
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Live SIOS Notices */}
            <div className="space-y-3 rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#123f4a]">Live SIOS Notices (max 6)</h2>
                  <p className="text-xs text-[#59757c]">Shown in the floating Live Notices drawer.</p>
                </div>
                {draft.notices.length < 6 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        notices: [
                          ...p.notices,
                          {
                            id: `notice-${Date.now()}`,
                            title: 'New Announcement',
                            date: '2026-27',
                            badge: 'Notice',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#cfe2dc] bg-white px-2.5 py-1 text-xs font-semibold text-[#123f4a] hover:bg-[#eef7f4]"
                  >
                    <Plus size={13} /> Add Notice
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {draft.notices.map((notice, idx) => (
                  <div key={notice.id} className="space-y-2 rounded-lg border border-[#e0ede9] bg-[#f9fcfb] p-3">
                    <div className="flex items-center gap-2">
                      <input
                        className={inputClass}
                        maxLength={160}
                        placeholder="Notice title"
                        value={notice.title}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            notices: p.notices.map((n, i) =>
                              i === idx ? { ...n, title: e.target.value } : n
                            ),
                          }))
                        }
                      />
                      <button
                        type="button"
                        aria-label="Remove notice"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            notices: p.notices.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded p-1.5 text-[#9b2e27] hover:bg-[#fdf3f2]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        className={inputClass}
                        maxLength={32}
                        placeholder="Badge (e.g. Admissions)"
                        value={notice.badge}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            notices: p.notices.map((n, i) =>
                              i === idx ? { ...n, badge: e.target.value } : n
                            ),
                          }))
                        }
                      />
                      <input
                        className={inputClass}
                        maxLength={40}
                        placeholder="Date / Session"
                        value={notice.date}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            notices: p.notices.map((n, i) =>
                              i === idx ? { ...n, date: e.target.value } : n
                            ),
                          }))
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Sign Up */}
      {subTab === 'signup' && (
        <div className="rounded-xl border border-[#dceae5] bg-white p-4 shadow-sm">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-[#123f4a]">Public Sign Up Cards</h2>
            <p className="text-xs text-[#59757c]">
              Show or hide the registration option cards displayed on the public Sign Up page.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition ${
                draft.showStudentSignup
                  ? 'border-[#bde0d6] bg-[#f4fbf9]'
                  : 'border-[#e4e9eb] bg-[#f9fafa] opacity-75'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#e7f6f1] text-[#0c7a72]">
                  <GraduationCap size={20} />
                </span>
                <div>
                  <div className="text-sm font-bold text-[#123f4a]">Sign up as Student</div>
                  <p className="mt-0.5 text-xs text-[#59757c]">
                    Open schooling learner admission, bilingual lessons &amp; assessments.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                className="mt-1"
                checked={draft.showStudentSignup}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, showStudentSignup: e.target.checked }))
                }
              />
            </label>

            <label
              className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition ${
                draft.showCentreSignup
                  ? 'border-[#bde0d6] bg-[#f4fbf9]'
                  : 'border-[#e4e9eb] bg-[#f9fafa] opacity-75'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#e7f6f1] text-[#0c7a72]">
                  <Building2 size={20} />
                </span>
                <div>
                  <div className="text-sm font-bold text-[#123f4a]">Sign up as Centre</div>
                  <p className="mt-0.5 text-xs text-[#59757c]">
                    Register a recognised school as a SIOS Study Centre across Odisha.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                className="mt-1"
                checked={draft.showCentreSignup}
                onChange={(e) =>
                  updateDraft((p) => ({ ...p, showCentreSignup: e.target.checked }))
                }
              />
            </label>
          </div>
        </div>
      )}
    </form>
  )
}
