import { useEffect, useState } from 'react'
import { Globe, Plus, Save, Trash2 } from 'lucide-react'
import { UiCard } from '../../components/ui/primitives'
import { useAppStore } from '../../store/useAppStore'
import {
  DEFAULT_HOMEPAGE_SETTINGS,
  useHomepageSettings,
  type HomepageSettings,
} from '../../store/useHomepageSettings'
import { HomepageSettingsPage } from '../settings/HomepageSettingsPage'

const SECTION_LABELS: { key: keyof HomepageSettings['sections']; label: string }[] = [
  { key: 'hero', label: 'Hero Banner' },
  { key: 'showcase', label: 'Student Showcase Photos' },
  { key: 'proofBar', label: 'Connected Experience Strip' },
  { key: 'pillars', label: 'Learning Pillars' },
  { key: 'journey', label: 'How It Works / Journey' },
  { key: 'solutions', label: 'Role Solutions Grid' },
  { key: 'responsible', label: 'Security & DPDP Section' },
  { key: 'faqs', label: 'FAQs Section' },
  { key: 'finalCta', label: 'Final CTA Banner' },
  { key: 'floatingNotices', label: 'Floating Notices Icon' },
  { key: 'floatingSupport', label: 'Floating WhatsApp & Helpdesk' },
]

export function LandingConfigMasterPanel() {
  const settings = useHomepageSettings((s) => s.settings)
  const loadFromServer = useHomepageSettings((s) => s.loadFromServer)
  const saveSettingsToServer = useHomepageSettings((s) => s.saveSettingsToServer)
  const notify = useAppStore((s) => s.notify)

  const [draft, setDraft] = useState<HomepageSettings>(settings)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void loadFromServer()
  }, [loadFromServer])

  useEffect(() => {
    setDraft(settings)
  }, [settings])

  const updateCard = (index: number, field: 'title' | 'subtitle' | 'metric', value: string) => {
    setDraft((prev) => ({
      ...prev,
      highlightCards: prev.highlightCards.map((c, i) => (i === index ? { ...c, [field]: value } : c)),
    }))
  }

  const updateNotice = (index: number, field: 'badge' | 'title' | 'date', value: string) => {
    setDraft((prev) => ({
      ...prev,
      notices: prev.notices.map((n, i) => (i === index ? { ...n, [field]: value } : n)),
    }))
  }

  const addNotice = () => {
    setDraft((prev) => ({
      ...prev,
      notices: [
        ...prev.notices,
        { id: `notice-${Date.now()}`, badge: 'UPDATE', title: 'New SIOS Odisha notice', date: '2026-27' },
      ],
    }))
  }

  const removeNotice = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      notices: prev.notices.filter((_, i) => i !== index),
    }))
  }

  const updateFaq = (index: number, field: 'question' | 'answer', value: string) => {
    setDraft((prev) => ({
      ...prev,
      faqs: prev.faqs.map((f, i) => (i === index ? { ...f, [field]: value } : f)),
    }))
  }

  const addFaq = () => {
    setDraft((prev) => ({
      ...prev,
      faqs: [
        ...prev.faqs,
        { id: `faq-${Date.now()}`, question: 'New question', answer: 'Answer details' },
      ],
    }))
  }

  const removeFaq = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((_, i) => i !== index),
    }))
  }

  const toggleSection = (key: keyof HomepageSettings['sections']) => {
    setDraft((prev) => ({
      ...prev,
      sections: { ...prev.sections, [key]: !prev.sections[key] },
    }))
  }

  const toggleNavLink = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      navLinks: prev.navLinks.map((n, i) => (i === index ? { ...n, active: !n.active } : n)),
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    const res = await saveSettingsToServer(draft)
    setSaving(false)
    if (!res.ok) {
      notify(res.error ?? 'Failed to save landing page configuration')
      return
    }
    notify('Landing page configuration saved to PostgreSQL & live on portal')
  }

  return (
    <div className="space-y-4">
      <UiCard>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaf1ef] pb-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#173f4a]">
              <Globe size={16} className="text-[#087ea4]" />
              Landing Page &amp; Public Portal Configuration
            </div>
            <p className="mt-0.5 text-xs text-[#647d80]">
              Changes saved here persist in PostgreSQL and immediately update the live public landing page.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="button-outline"
              onClick={() => setDraft(DEFAULT_HOMEPAGE_SETTINGS)}
            >
              Reset Defaults
            </button>
            <button
              type="button"
              className="button-primary"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              <Save size={14} /> {saving ? 'Saving...' : 'Save to Live Portal'}
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Portal Name (English)</span>
            <input
              value={draft.nameEnglish}
              onChange={(e) => setDraft({ ...draft, nameEnglish: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Portal Name (Odia)</span>
            <input
              value={draft.nameOdia}
              onChange={(e) => setDraft({ ...draft, nameOdia: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Hero Kicker</span>
            <input
              value={draft.heroKicker}
              onChange={(e) => setDraft({ ...draft, heroKicker: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Hero Heading</span>
            <input
              value={draft.heroHeading}
              onChange={(e) => setDraft({ ...draft, heroHeading: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Hero Tagline</span>
            <input
              value={draft.heroTagline}
              onChange={(e) => setDraft({ ...draft, heroTagline: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Showcase Mode</span>
            <select
              value={draft.mode}
              onChange={(e) => setDraft({ ...draft, mode: e.target.value as 'carousel' | 'static' })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] bg-white px-3"
            >
              <option value="carousel">Carousel</option>
              <option value="static">Static Photo</option>
            </select>
          </label>
          <label className="block text-xs md:col-span-2">
            <span className="font-semibold text-[#3f5f63]">Hero Description</span>
            <textarea
              rows={2}
              value={draft.heroDescription}
              onChange={(e) => setDraft({ ...draft, heroDescription: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#dce8e4] p-2.5"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Primary CTA Label</span>
            <input
              value={draft.primaryCtaLabel}
              onChange={(e) => setDraft({ ...draft, primaryCtaLabel: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Primary CTA Route</span>
            <input
              value={draft.primaryCtaPath}
              onChange={(e) => setDraft({ ...draft, primaryCtaPath: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Secondary CTA Label</span>
            <input
              value={draft.secondaryCtaLabel}
              onChange={(e) => setDraft({ ...draft, secondaryCtaLabel: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Secondary CTA Route</span>
            <input
              value={draft.secondaryCtaPath}
              onChange={(e) => setDraft({ ...draft, secondaryCtaPath: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">WhatsApp Bot Number</span>
            <input
              value={draft.whatsappNumber}
              onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Helpdesk Phone</span>
            <input
              value={draft.helpdeskPhone}
              onChange={(e) => setDraft({ ...draft, helpdeskPhone: e.target.value })}
              className="mt-1 h-9 w-full rounded-lg border border-[#dce8e4] px-3"
            />
          </label>
        </div>
      </UiCard>

      <UiCard>
        <h3 className="text-xs font-bold tracking-wider text-[#173f4a] uppercase">Hero Highlight Cards (3)</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {draft.highlightCards.map((card, i) => (
            <div key={i} className="space-y-2 rounded-lg border border-[#e3ece9] p-3 text-xs">
              <input
                value={card.title}
                onChange={(e) => updateCard(i, 'title', e.target.value)}
                placeholder="Title"
                className="h-8 w-full rounded border border-[#dce8e4] px-2 font-semibold"
              />
              <input
                value={card.subtitle}
                onChange={(e) => updateCard(i, 'subtitle', e.target.value)}
                placeholder="Subtitle"
                className="h-8 w-full rounded border border-[#dce8e4] px-2"
              />
              <input
                value={card.metric ?? ''}
                onChange={(e) => updateCard(i, 'metric', e.target.value)}
                placeholder="Metric (optional)"
                className="h-8 w-full rounded border border-[#dce8e4] px-2"
              />
            </div>
          ))}
        </div>
      </UiCard>

      <UiCard>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wider text-[#173f4a] uppercase">Live Public Notices</h3>
          <button type="button" className="button-outline" onClick={addNotice}>
            <Plus size={13} /> Add Notice
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {draft.notices.map((n, i) => (
            <div key={n.id} className="flex flex-wrap items-center gap-2 text-xs">
              <input
                value={n.badge}
                onChange={(e) => updateNotice(i, 'badge', e.target.value)}
                className="h-8 w-28 rounded border border-[#dce8e4] px-2 font-bold"
                placeholder="BADGE"
              />
              <input
                value={n.title}
                onChange={(e) => updateNotice(i, 'title', e.target.value)}
                className="h-8 flex-1 rounded border border-[#dce8e4] px-2"
                placeholder="Notice text"
              />
              <input
                value={n.date}
                onChange={(e) => updateNotice(i, 'date', e.target.value)}
                className="h-8 w-24 rounded border border-[#dce8e4] px-2"
                placeholder="Date"
              />
              <button
                type="button"
                className="rounded border border-[#f5c7b8] p-1.5 text-[#a14627] hover:bg-[#fff5f1]"
                onClick={() => removeNotice(i)}
                aria-label="Remove notice"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </UiCard>

      <UiCard>
        <h3 className="text-xs font-bold tracking-wider text-[#173f4a] uppercase">
          Pillars, Solutions &amp; Privacy Sections
        </h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Pillars Heading</span>
            <input
              value={draft.pillarsHeading}
              onChange={(e) => setDraft({ ...draft, pillarsHeading: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Pillars Subheading</span>
            <input
              value={draft.pillarsSubheading}
              onChange={(e) => setDraft({ ...draft, pillarsSubheading: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs md:col-span-2">
            <span className="font-semibold text-[#3f5f63]">Pillars Description</span>
            <input
              value={draft.pillarsDescription}
              onChange={(e) => setDraft({ ...draft, pillarsDescription: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Solutions Heading</span>
            <input
              value={draft.solutionsHeading}
              onChange={(e) => setDraft({ ...draft, solutionsHeading: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Solutions Description</span>
            <input
              value={draft.solutionsDescription}
              onChange={(e) => setDraft({ ...draft, solutionsDescription: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Security / DPDP Heading</span>
            <input
              value={draft.responsibleHeading}
              onChange={(e) => setDraft({ ...draft, responsibleHeading: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Security / DPDP Description</span>
            <input
              value={draft.responsibleDescription}
              onChange={(e) => setDraft({ ...draft, responsibleDescription: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
        </div>
      </UiCard>

      <UiCard>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wider text-[#173f4a] uppercase">FAQs</h3>
          <button type="button" className="button-outline" onClick={addFaq}>
            <Plus size={13} /> Add FAQ
          </button>
        </div>
        <div className="mt-3 space-y-3">
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">FAQ Section Heading</span>
            <input
              value={draft.faqHeading}
              onChange={(e) => setDraft({ ...draft, faqHeading: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          {draft.faqs.map((f, i) => (
            <div key={f.id} className="space-y-2 rounded-lg border border-[#e3ece9] p-3 text-xs">
              <div className="flex items-center gap-2">
                <input
                  value={f.question}
                  onChange={(e) => updateFaq(i, 'question', e.target.value)}
                  placeholder="Question"
                  className="h-8 flex-1 rounded border border-[#dce8e4] px-2 font-semibold"
                />
                <button
                  type="button"
                  className="rounded border border-[#f5c7b8] p-1.5 text-[#a14627] hover:bg-[#fff5f1]"
                  onClick={() => removeFaq(i)}
                  aria-label="Remove FAQ"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <textarea
                rows={2}
                value={f.answer}
                onChange={(e) => updateFaq(i, 'answer', e.target.value)}
                placeholder="Answer"
                className="w-full rounded border border-[#dce8e4] p-2"
              />
            </div>
          ))}
        </div>
      </UiCard>

      <UiCard>
        <h3 className="text-xs font-bold tracking-wider text-[#173f4a] uppercase">Final CTA &amp; Footer</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Final CTA Heading</span>
            <input
              value={draft.finalCtaHeading}
              onChange={(e) => setDraft({ ...draft, finalCtaHeading: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Final CTA Tagline</span>
            <input
              value={draft.finalCtaTagline}
              onChange={(e) => setDraft({ ...draft, finalCtaTagline: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs md:col-span-2">
            <span className="font-semibold text-[#3f5f63]">Final CTA Description</span>
            <input
              value={draft.finalCtaDescription}
              onChange={(e) => setDraft({ ...draft, finalCtaDescription: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Footer Description</span>
            <input
              value={draft.footerDescription}
              onChange={(e) => setDraft({ ...draft, footerDescription: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#3f5f63]">Copyright Text</span>
            <input
              value={draft.copyrightText}
              onChange={(e) => setDraft({ ...draft, copyrightText: e.target.value })}
              className="mt-1 h-8 w-full rounded border border-[#dce8e4] px-2"
            />
          </label>
        </div>
      </UiCard>

      <UiCard>
        <h3 className="text-xs font-bold tracking-wider text-[#173f4a] uppercase">
          Top Navigation &amp; Featured Sections (Active / Inactive)
        </h3>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#3f5f63]">Header Navigation Links</div>
            {draft.navLinks.map((link, i) => (
              <div
                key={link.path}
                className="flex items-center justify-between rounded-lg border border-[#e3ece9] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#173f4a]">
                  {link.label} <small className="text-[#7d9597]">({link.path})</small>
                </span>
                <button
                  type="button"
                  onClick={() => toggleNavLink(i)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    link.active ? 'bg-[#e6f7ef] text-[#177854]' : 'bg-[#f3f5f4] text-[#6d8285]'
                  }`}
                >
                  {link.active ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#3f5f63]">Landing Page Sections</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {SECTION_LABELS.map((sec) => {
                const active = draft.sections[sec.key]
                return (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => toggleSection(sec.key)}
                    className="flex items-center justify-between rounded-lg border border-[#e3ece9] px-2.5 py-1.5 text-left text-xs hover:bg-[#f7fbfa]"
                  >
                    <span className="truncate font-medium text-[#173f4a]">{sec.label}</span>
                    <span
                      className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active ? 'bg-[#e6f7ef] text-[#177854]' : 'bg-[#f3f5f4] text-[#6d8285]'
                      }`}
                    >
                      {active ? 'Active' : 'Inactive'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </UiCard>

      <HomepageSettingsPage />
    </div>
  )
}
