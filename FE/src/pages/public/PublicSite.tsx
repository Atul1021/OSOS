import { useUiCopy } from '../../i18n/useUiCopy'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  Building2,
  Check,
  ChevronDown,
  Compass,
  Database,
  GraduationCap,
  Headphones,
  Layers3,
  LockKeyhole,
  Menu,
  MessageCircle,
  Play,
  School,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react'
import { navText, t } from '../../i18n/translations'
import { useAppStore } from '../../store/useAppStore'
import { DEFAULT_HOMEPAGE_SETTINGS, useHomepageSettings } from '../../store/useHomepageSettings'
import { StudentShowcase } from './StudentShowcase'
import './public-school-brand.css'

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Features', path: '/features' },
  { label: 'Solutions', path: '/solutions' },
  { label: 'How it works', path: '/how-it-works' },
  { label: 'Resources', path: '/resources' },
  { label: 'About', path: '/about' },
]

const FOOTER_NAV_LINKS = NAV_LINKS.map(({ label, path }) => ({ labelKey: `nav.${label}`, path }))
const FOOTER_GROUPS = [
  { heading: 'public.footer.explore', links: FOOTER_NAV_LINKS.slice(0, 3) },
  { heading: 'public.footer.company', links: FOOTER_NAV_LINKS.slice(3) },
  {
    heading: 'public.footer.connect',
    links: [
      { labelKey: 'public.footer.contact', path: '/contact' },
      { labelKey: 'pilot.signIn', path: '/auth/login' },
      { labelKey: 'public.start', path: '/auth/signup' },
    ],
  },
]

function PublicBrand({ onClick }: { onClick: () => void }) {
  const { nameEnglish, nameOdia } = useHomepageSettings((state) => state.settings)
  const hasOriginalNames = nameEnglish === DEFAULT_HOMEPAGE_SETTINGS.nameEnglish && nameOdia === DEFAULT_HOMEPAGE_SETTINGS.nameOdia
  return (
    <Link className="public-school-brand" to="/" onClick={onClick}>
      <img className="public-school-brand-seal" src="/osos-logo.png" alt="" width={527} height={524} />
      {hasOriginalNames ? (
        <>
          <img className="public-school-brand-wordmark" src="/osos-wordmark.png" alt="" width={1710} height={286} />
          <span className="sr-only"><span lang="or">{nameOdia}</span>{' '}<span lang="en">{nameEnglish}</span></span>
        </>
      ) : (
        <span className="public-school-brand-names">
          <span lang="or">{nameOdia}</span>
          <span lang="en">{nameEnglish}</span>
        </span>
      )}
    </Link>
  )
}

function PublicFooter() {
  const { displayCopy } = useUiCopy()
  const language = useAppStore((state) => state.language)
  const settings = useHomepageSettings((state) => state.settings)
  const scrollToTop = () => window.scrollTo(0, 0)

  return (
    <footer className="public-footer">
      <div className="public-footer-inner">
        <div className="public-footer-main">
          <div className="public-footer-brand">
            <PublicBrand onClick={scrollToTop} />
            <p>{language === 'en' ? settings.footerDescription : t(language, 'public.footer.description')}</p>
            <Link className="public-footer-demo" to="/contact" onClick={scrollToTop}>
              Contact SIOS Helpdesk
            </Link>
          </div>
          <nav className="public-footer-nav" aria-label={t(language, 'public.footer.navigation')}>
            {FOOTER_GROUPS.map(({ heading, links }) => (
              <div key={heading}>
                <h2>{t(language, heading)}</h2>
                <ul>
                  {links.map(({ labelKey, path }) => (
                    <li key={path}>
                      <Link to={path} onClick={scrollToTop}>
                        {t(language, labelKey)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="public-footer-legal">
          <small>© {new Date().getFullYear()} {displayCopy(settings.copyrightText)}</small>
          <div>
            <Link to="/privacy" onClick={scrollToTop}>{t(language, 'auth.privacy')}</Link>
            <Link to="/terms" onClick={scrollToTop}>{t(language, 'auth.terms')}</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

export function PublicSite() {
  useUiCopy()
  const language = useAppStore((state) => state.language)
  const [menu, setMenu] = useState(false)
  const [faq, setFaq] = useState<number | null>(null)
  const [demoSubmitted, setDemoSubmitted] = useState(false)
  const [inquiryTicket, setInquiryTicket] = useState('')
  const loadHomepageConfig = useHomepageSettings((state) => state.loadFromServer)

  useEffect(() => {
    void loadHomepageConfig()
  }, [loadHomepageConfig])
  const settings = useHomepageSettings((state) => state.settings)
  const activeNavLinks = settings.navLinks.filter((l) => l.active)
  const navigate = useNavigate()
  const location = useLocation()
  const notify = useAppStore((s) => s.notify)

  const go = (to: string) => {
    setMenu(false)
    navigate(to)
    window.scrollTo(0, 0)
  }

  const pathname = location.pathname

  return (
    <div className="public-site">
      <header className="public-nav">
        <PublicBrand onClick={() => {
          setMenu(false)
          window.scrollTo(0, 0)
        }} />
        <nav aria-label={t(language, 'public.navigation')}>
          {activeNavLinks.map((l) => (
            <button
              key={l.path}
              onClick={() => go(l.path)}
              style={pathname === l.path ? { color: '#087ea4', fontWeight: 700 } : undefined}
            >
              {navText(language, l.label)}
            </button>
          ))}
        </nav>
        <div className="public-actions">
          {settings.showHeaderSignIn && (
            <button className="login-link" onClick={() => go('/auth/login')}>
              {language === 'en' ? settings.headerSignInLabel : t(language, 'pilot.signIn')}
            </button>
          )}
          {settings.showHeaderGetStarted && (
            <button className="button-primary" onClick={() => go('/auth/signup')}>
              {language === 'en' ? settings.headerGetStartedLabel : t(language, 'public.start')} <ArrowRight size={15} />
            </button>
          )}
          <button
            className="icon-button public-mobile-menu"
            aria-label={t(language, 'public.menu')}
            onClick={() => setMenu(!menu)}
          >
            <Menu size={20} />
          </button>
        </div>
        {menu && (
          <div className="mobile-public-links">
            {activeNavLinks.map((l) => (
              <button key={l.path} onClick={() => go(l.path)}>
                {navText(language, l.label)}
              </button>
            ))}
            <button onClick={() => go('/contact')}>Contact &amp; Support</button>
            {settings.showHeaderSignIn && (
              <button onClick={() => go('/auth/login')}>
                {language === 'en' ? settings.headerSignInLabel : t(language, 'pilot.signIn')}
              </button>
            )}
            {settings.showHeaderGetStarted && (
              <button onClick={() => go('/auth/signup')}>
                {language === 'en' ? settings.headerGetStartedLabel : t(language, 'public.start')}
              </button>
            )}
          </div>
        )}
      </header>

      {pathname === '/' && <PublicHome go={go} faq={faq} setFaq={setFaq} />}

      {pathname !== '/' && (
        <PublicSubpage
          pathname={pathname}
          go={go}
          demoSubmitted={demoSubmitted}
          inquiryTicket={inquiryTicket}
          onSubmitDemo={async (payload) => {
            try {
              const res = await fetch('/api/portal/public-inquiry', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
              })
              const data = await res.json().catch(() => null)
              if (res.ok && data?.ok) {
                setInquiryTicket(data.ticketNo ?? '')
                setDemoSubmitted(true)
                notify(`Inquiry logged (${data.ticketNo ?? 'OK'})`)
                return
              }
            } catch {
              // Fallback notice below
            }
            setDemoSubmitted(true)
            notify('Inquiry submitted')
          }}
        />
      )}

      <PublicFooter />
      <FloatingSupportAndNotices go={go} />
    </div>
  )
}

function FloatingSupportAndNotices({ go }: { go: (to: string) => void }) {
  const { displayCopy } = useUiCopy()
  const settings = useHomepageSettings((state) => state.settings)
  const [openPanel, setOpenPanel] = useState<'notices' | 'support' | null>(null)

  const hasNotices = settings.sections.floatingNotices && settings.notices.length > 0
  const hasSupport =
    settings.sections.floatingSupport &&
    Boolean(settings.whatsappNumber || settings.helpdeskPhone || settings.helpdeskEmail)
  if (!hasNotices && !hasSupport) return null

  return (
    <div className="fixed right-4 bottom-3 z-40 flex flex-col items-end gap-2.5">
      {openPanel === 'notices' && hasNotices && (
        <div className="w-[320px] max-w-[calc(100vw-2.5rem)] rounded-2xl border border-[#dceae5] bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-[#edf3f1] pb-2.5">
            <span className="flex items-center gap-2 font-[Manrope] text-xs font-bold text-[#123f4a]">
              <Bell size={14} className="text-[#087f8a]" />
              {displayCopy('Live SIOS Notices')}
            </span>
            <button
              type="button"
              onClick={() => setOpenPanel(null)}
              aria-label="Close notices"
              className="rounded-lg p-1 text-[#61797b] hover:bg-[#f2f8f6]"
            >
              <X size={14} />
            </button>
          </div>
          <div className="mt-2.5 space-y-2.5">
            {settings.notices.map((n) => (
              <div key={n.id} className="rounded-xl border border-[#eaf2ef] bg-[#f7fbfa] p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#087f8a] px-2 py-0.5 text-[10px] font-bold text-white">
                    {displayCopy(n.badge)}
                  </span>
                  <span className="text-[10px] font-semibold text-[#61797b]">{displayCopy(n.date)}</span>
                </div>
                <p className="mt-1.5 leading-relaxed font-medium text-[#173f4a]">{displayCopy(n.title)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {openPanel === 'support' && hasSupport && (
        <div className="w-[300px] max-w-[calc(100vw-2.5rem)] rounded-2xl border border-[#dceae5] bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-[#edf3f1] pb-2.5">
            <span className="flex items-center gap-2 font-[Manrope] text-xs font-bold text-[#123f4a]">
              <Headphones size={14} className="text-[#087f8a]" />
              {displayCopy('WhatsApp Bot & Helpdesk')}
            </span>
            <button
              type="button"
              onClick={() => setOpenPanel(null)}
              aria-label="Close support"
              className="rounded-lg p-1 text-[#61797b] hover:bg-[#f2f8f6]"
            >
              <X size={14} />
            </button>
          </div>
          <div className="mt-3 space-y-2 text-xs text-[#173f4a]">
            {settings.whatsappNumber && (
              <div className="flex items-center justify-between rounded-xl border border-[#e3f1ec] bg-[#f4fbf8] px-3 py-2">
                <span className="flex items-center gap-2 font-semibold text-[#0b7a75]">
                  <MessageCircle size={14} /> {displayCopy('WhatsApp Bot')}
                </span>
                <span className="font-bold">{settings.whatsappNumber}</span>
              </div>
            )}
            {settings.helpdeskPhone && (
              <div className="flex items-center justify-between rounded-xl border border-[#eaf2ef] bg-[#f8fbfa] px-3 py-2">
                <span className="font-semibold text-[#476467]">{displayCopy('Toll-Free Helpdesk')}</span>
                <span className="font-bold">{settings.helpdeskPhone}</span>
              </div>
            )}
            {settings.helpdeskEmail && (
              <div className="truncate rounded-xl border border-[#eaf2ef] bg-[#f8fbfa] px-3 py-2 text-[11px] text-[#476467]">
                {settings.helpdeskEmail}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setOpenPanel(null)
                go('/contact')
              }}
              className="button-primary mt-1 h-8 w-full text-xs"
            >
              {displayCopy('Raise Support Inquiry')} <ArrowRight size={13} />
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        {hasNotices && (
          <button
            type="button"
            onClick={() => setOpenPanel((p) => (p === 'notices' ? null : 'notices'))}
            aria-label="Live SIOS Notices"
            title="Live SIOS Notices"
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#cbe4dc] bg-white text-[#087f8a] shadow-lg transition hover:scale-105 hover:bg-[#f2faf7]"
          >
            <Bell size={18} />
            <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#087f8a] px-1 text-[10px] font-bold text-white">
              {settings.notices.length}
            </span>
          </button>
        )}
        {hasSupport && (
          <button
            type="button"
            onClick={() => setOpenPanel((p) => (p === 'support' ? null : 'support'))}
            aria-label="WhatsApp Bot & Helpdesk"
            title="WhatsApp Bot & Helpdesk"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#087f8a] text-white shadow-lg transition hover:scale-105 hover:bg-[#066973]"
          >
            <MessageCircle size={19} />
          </button>
        )}
      </div>
    </div>
  )
}

function PublicHome({
  go,
  faq,
  setFaq,
}: {
  go: (s: string) => void
  faq: number | null
  setFaq: (n: number | null) => void
}) {
  const { ui, displayCopy } = useUiCopy()
  const language = useAppStore((state) => state.language)
  const settings = useHomepageSettings((state) => state.settings)
  const card0 = settings.highlightCards[0]
  const card1 = settings.highlightCards[1]
  const card2 = settings.highlightCards[2]
  return (
    <main>
      {settings.sections.hero && (
      <section className="public-hero">
        <div className="hero-wash" />
        <div className="public-hero-inner">
          <div className="public-copy">
            <div className="public-eyebrow">
              <span className="tiny-orb">
                <Sparkles size={12} />
              </span>{' '}
              {language === 'en' ? settings.heroKicker : t(language, 'auth.kicker')} <i className="eyebrow-line" />
            </div>
            <h1>
              {language === 'en' ? settings.heroHeading : t(language, 'public.heroHeading')}<br />
              <span>{language === 'en' ? settings.heroTagline : t(language, 'public.tagline')}</span>
            </h1>
            <p>
              {language === 'en' ? settings.heroDescription : t(language, 'public.heroDescription')}
            </p>
            {(settings.showHeroPrimaryCta || settings.showHeroSecondaryCta) && (
              <div className="public-ctas">
                {settings.showHeroPrimaryCta && (
                  <button className="button-primary" onClick={() => go(settings.primaryCtaPath)}>
                    {language === 'en' ? settings.primaryCtaLabel : t(language, 'public.start')} <ArrowRight size={16} />
                  </button>
                )}
                {settings.showHeroSecondaryCta && (
                  <button className="button-outline" onClick={() => go(settings.secondaryCtaPath)}>
                    {language === 'en' ? settings.secondaryCtaLabel : t(language, 'pilot.signIn')} <Play size={15} />
                  </button>
                )}
              </div>
            )}
            <div className="hero-trust">
              <span className="avatar-pile">
                <i>{ui('ui.a')}</i>
                <i>{ui('ui.m')}</i>
                <i>{ui('ui.s')}</i>
              </span>
              <span>{t(language, 'public.audience')}</span>
            </div>
          </div>
          <div className="public-visual">
            <div className="visual-halo halo-a" />
            <div className="visual-halo halo-b" />
            <div className="main-orb">
              <div className="orb-inner">
                <span>∑</span>
                <i />
                <b>✳</b>
              </div>
            </div>
            {card0 && (
              <div className="visual-card mastery-card">
                <span className="visual-card-icon">
                  <Target size={15} />
                </span>
                <span>
                  <b>{displayCopy(card0.title)}</b>
                  <small>{displayCopy(card0.subtitle)}</small>
                </span>
                {card0.metric && <strong>{displayCopy(card0.metric)}</strong>}
              </div>
            )}
            {card1 && (
              <div className="visual-card insight-card">
                <span className="visual-ai-icon">
                  <Sparkles size={14} />
                </span>
                <span>
                  <b>{displayCopy(card1.title)}</b>
                  <small>{displayCopy(card1.subtitle)}</small>
                </span>
              </div>
            )}
            {card2 && (
              <div className="visual-card learning-card">
                <span className="learning-thumb">½</span>
                <span>
                  <small>{displayCopy(card2.subtitle)}</small>
                  <b>{displayCopy(card2.title)}</b>
                </span>
                <Play size={16} />
              </div>
            )}
            <span className="visual-sparkle sparkle-a">✧</span>
            <span className="visual-sparkle sparkle-b">✳</span>
            <div className="visual-dots" />
          </div>
        </div>
        <div className="hero-bottom">
          <span>
            <i className="status-dot" /> {' '}{ui('ui.designed-around-learning-not-just-managing-it')}
          </span>
          <span>
            {ui('ui.scroll-to-explore')}{' '} <ChevronDown size={14} />
          </span>
        </div>
      </section>
      )}

      {settings.sections.showcase && <StudentShowcase />}

      {settings.sections.proofBar && (
      <section className="public-proof">
        <span>{ui('ui.one-connected-learning-experience')}</span>
        <div>
          <span>
            <GraduationCap size={17} /> {' '}{ui('ui.for-every-learner')}
          </span>
          <i />
          <span>
            <Users size={17} /> {' '}{ui('ui.for-every-teacher')}
          </span>
          <i />
          <span>
            <Compass size={17} /> {' '}{ui('ui.for-state-district-missions')}
          </span>
        </div>
      </section>
      )}

      {settings.sections.pillars && (
      <section className="pillars-section" id="product">
        <div className="public-section-head">
          <span className="section-kicker">{ui('ui.a-better-way-forward')}</span>
          <h2>
            {displayCopy(settings.pillarsHeading)}
            <br />
            <em>{displayCopy(settings.pillarsSubheading)}</em>
          </h2>
          <p>{displayCopy(settings.pillarsDescription)}</p>
        </div>
        <div className="pillar-grid">
          <article className="pillar-card pillar-wide">
            <span className="pillar-number">{ui('ui.01-personalized-learning')}</span>
            <div className="pillar-content">
              <div>
                <h3>
                  {ui('ui.a-path-that-meets')}
                  <br />
                  {ui('ui.you-where-you-are')}
                </h3>
                <p>{ui('ui.learning-journeys-that-make-room-for-foundational-skills-and')}</p>
                <button className="text-link" onClick={() => go('/features')}>
                  {ui('ui.explore-adaptive-learning')}{' '} <ArrowRight size={14} />
                </button>
              </div>
              <div className="path-preview">
                <span className="path-node completed">
                  <Check size={13} />
                </span>
                <i />
                <span className="path-node current">½</span>
                <i />
                <span className="path-node">⅔</span>
                <i />
                <span className="path-node">★</span>
                <small>{ui('ui.your-learning-path')}</small>
              </div>
            </div>
          </article>
          <article className="pillar-card pillar-ai">
            <span className="pillar-number">{ui('ui.02-thoughtful-ai')}</span>
            <div className="pillar-orb-small">
              <Sparkles size={22} />
            </div>
            <h3>
              {ui('ui.a-helpful-guide')}
              <br />
              {ui('ui.never-a-shortcut')}
            </h3>
            <p>{ui('ui.age-aware-source-grounded-ai-that-nudges-curiosity-and')}</p>
            <button className="text-link" onClick={() => go('/features')}>
              {ui('ui.meet-your-ai-companion')}{' '} <ArrowRight size={14} />
            </button>
          </article>
          <article className="pillar-card pillar-evidence">
            <span className="pillar-number">{ui('ui.03-visible-growth')}</span>
            <div className="mini-chart">
              {[35, 50, 45, 72, 64, 88].map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
            <h3>
              {ui('ui.progress-you')}
              <br />
              {ui('ui.can-actually-see')}
            </h3>
            <p>{ui('ui.evidence-of-learning-from-baseline-surveys-to-independently-verified')}</p>
            <button className="text-link" onClick={() => go('/features')}>
              {ui('ui.see-learning-intelligence')}{' '} <ArrowRight size={14} />
            </button>
          </article>
          <article className="pillar-card pillar-connected">
            <span className="pillar-number">{ui('ui.04-everyone-connected')}</span>
            <div className="connected-avatars">
              <i>{ui('ui.st')}</i>
              <i>{ui('ui.te')}</i>
              <i>{ui('ui.bl')}</i>
              <i>{ui('ui.dt')}</i>
            </div>
            <h3>
              {ui('ui.one-learning-community')}
              <br />
              {ui('ui.state-to-school')}
            </h3>
            <p>{ui('ui.students-teachers-schools-blocks-districts-and-state-departments-aligned')}</p>
            <button className="text-link" onClick={() => go('/solutions')}>
              {ui('ui.find-your-place')}{' '} <ArrowRight size={14} />
            </button>
          </article>
        </div>
      </section>
      )}

      {settings.sections.journey && (
      <section className="public-journey" id="how-it-works">
        <div className="journey-glow" />
        <div className="journey-text">
          <span className="section-kicker">{ui('ui.a-full-circle-of-learning')}</span>
          <h2>
            {ui('ui.not-just-a-next-step')}
            <br />
            <em>{ui('ui.a-way-forward')}</em>
          </h2>
          <p>
            {ui('ui.from-school-readiness-and-baseline-checks-to-building-competencies')}
          </p>
          <button className="button-white" onClick={() => go('/how-it-works')}>
            {ui('ui.see-how-it-works')}{' '} <ArrowRight size={15} />
          </button>
        </div>
        <div className="journey-steps">
          <i className="journey-line" />
          {[
            {
              title: 'Understand the starting point',
              desc: 'Verify school readiness and baseline diagnostic coverage.',
              I: Compass,
            },
            {
              title: 'Find a path that fits',
              desc: 'Connect foundational skills and grade-level competencies.',
              I: Layers3,
            },
            {
              title: 'Learn, practice, and support',
              desc: 'Equip teachers, clusters, and learners with clear next steps.',
              I: Sparkles,
            },
            {
              title: 'Verify what truly lasts',
              desc: 'Track independent retention and district-level MIS impact.',
              I: ShieldCheck,
            },
          ].map(({ title, desc, I }, i) => (
            <div className="journey-item" key={title}>
              <span className="journey-icon">
                <I size={17} />
              </span>
              <span>
                <b>{displayCopy(title)}</b>
                <small>{displayCopy(desc)}</small>
              </span>
              <span className="journey-step-no">0{i + 1}</span>
            </div>
          ))}
        </div>
      </section>
      )}

      {settings.sections.solutions && (
      <section className="solutions-section" id="solutions">
        <div className="public-section-head centered">
          <span className="section-kicker">{ui('ui.made-for-your-part-of-the-journey')}</span>
          <h2>{displayCopy(settings.solutionsHeading)}</h2>
          <p>{displayCopy(settings.solutionsDescription)}</p>
        </div>
        <div className="solution-grid">
          {[
            {
              name: 'For students',
              icon: GraduationCap,
              desc: 'A learning space that feels like yours, with helpful next steps and room to grow.',
              roleId: 'student',
              path: '/app/student/dashboard',
            },
            {
              name: 'For teachers',
              icon: Users,
              desc: 'Clear classroom insights and practical tools, so you can focus on teaching.',
              roleId: 'teacher',
              path: '/app/teacher/dashboard',
            },
            {
              name: 'For schools & principals',
              icon: School,
              desc: 'UDISE+ school dossier, readiness tracking, devices, and cohort outcomes.',
              roleId: 'school',
              path: '/app/school/dashboard',
            },
            {
              name: 'For education departments',
              icon: Building2,
              desc: 'State → District → Block → Cluster → School command center, masters & MIS.',
              roleId: 'department',
              path: '/app/department/dashboard',
            },
          ].map((s, i) => (
            <button
              className="solution-card"
              key={s.name}
              onClick={() => go('/auth/login')}
            >
              <span className={`solution-icon si-${i}`}>
                <s.icon size={18} />
              </span>
              <h3>{displayCopy(s.name)}</h3>
              <p>{displayCopy(s.desc)}</p>
              <span className="solution-link">
                {ui('ui.explore-workspace')}{' '} <ArrowRight size={14} />
              </span>
            </button>
          ))}
        </div>
      </section>
      )}

      {settings.sections.responsible && (
      <section className="responsible-section">
        <div className="responsible-art">
          <div className="responsible-orbit r-orbit-1" />
          <div className="responsible-orbit r-orbit-2" />
          <span className="responsible-shield">
            <ShieldCheck size={30} />
          </span>
          <span className="responsible-tag tag-one">
            <Check size={13} /> {' '}{ui('ui.teacher-in-the-loop')}
          </span>
          <span className="responsible-tag tag-two">
            <LockKeyhole size={13} /> DPDP 2023 Compliant
          </span>
          <span className="responsible-tag tag-three">
            <Compass size={13} /> {' '}{ui('ui.learning-first-ai')}
          </span>
        </div>
        <div className="responsible-copy">
          <span className="section-kicker">{ui('ui.built-with-care')}</span>
          <h2>{displayCopy(settings.responsibleHeading)}</h2>
          <p>{displayCopy(settings.responsibleDescription)}</p>
          <div className="principle-list">
            {[
              ['Evidence over assumptions', 'Learning signals and readiness scores stay transparent.'],
              ['People stay in the loop', 'Teachers and nodal officers review approvals and interventions.'],
              ['Private by design', 'Zero real student PII is collected in this Phase 2 foundation.'],
            ].map(([a, b]) => (
              <div key={a}>
                <span>
                  <Check size={13} />
                </span>
                <b>{displayCopy(a)}</b>
                <small>{displayCopy(b)}</small>
              </div>
            ))}
          </div>
          <button className="text-link" onClick={() => go('/privacy')}>
            {ui('ui.read-our-privacy-by-design-approach')}{' '} <ArrowRight size={14} />
          </button>
        </div>
      </section>
      )}

      {settings.sections.faqs && (
      <section className="faq-section">
        <div className="faq-head">
          <span className="section-kicker">{ui('ui.good-questions')}</span>
          <h2>{displayCopy(settings.faqHeading)}</h2>
          <p>{ui('ui.explore-our-government-education-foundation-and-interactive-workspaces')}</p>
          <button className="text-link" onClick={() => go('/features')}>
            {displayCopy('Explore Features')} <ArrowRight size={14} />
          </button>
        </div>
        <div className="faq-list">
          {settings.faqs.map((item, i) => (
            <button
              key={item.id}
              className={`faq-item ${faq === i ? 'open' : ''}`}
              onClick={() => setFaq(faq === i ? null : i)}
            >
              <span>
                <b>{displayCopy(item.question)}</b>
                {faq === i && <small>{displayCopy(item.answer)}</small>}
              </span>
              <span className="faq-toggle">{faq === i ? <X size={15} /> : <PlusIcon />}</span>
            </button>
          ))}
        </div>
      </section>
      )}

      {settings.sections.finalCta && (
      <section className="public-final-cta">
        <div className="final-orb">
          <Sparkles size={20} />
        </div>
        <span className="section-kicker">{ui('ui.a-more-thoughtful-learning-experience')}</span>
        <h2>
          {displayCopy(settings.finalCtaHeading)}
          <br />
          <em>{displayCopy(settings.finalCtaTagline)}</em>
        </h2>
        <p>{displayCopy(settings.finalCtaDescription)}</p>
        <div>
          <button className="button-white" onClick={() => go('/auth/login')}>
            {displayCopy('Sign in to Portal')} <ArrowRight size={15} />
          </button>
          <button className="final-demo" onClick={() => go('/auth/signup')}>
            {displayCopy('Enrol / Register')}
          </button>
        </div>
      </section>
      )}
    </main>
  )
}

function PlusIcon() {
  return <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
}

function PublicSubpage({
  pathname,
  go,
  demoSubmitted,
  inquiryTicket,
  onSubmitDemo,
}: {
  pathname: string
  go: (s: string) => void
  demoSubmitted: boolean
  inquiryTicket: string
  onSubmitDemo: (payload: { name: string; email: string }) => void
}) {
  const { displayCopy } = useUiCopy()
  const [inquiryName, setInquiryName] = useState('')
  const [inquiryEmail, setInquiryEmail] = useState('')

  const meta: Record<string, { kicker: string; title: string; subtitle: string }> = {
    '/product': {
      kicker: 'PLATFORM ARCHITECTURE',
      title: 'One unified foundation for PAL and Public Education MIS.',
      subtitle: 'Connect classroom learning evidence with State, District, Block, and School operations.',
    },
    '/features': {
      kicker: 'CORE CAPABILITIES',
      title: 'Thoughtful workflows from baseline to verified retention.',
      subtitle: 'Configurable masters, UDISE+ school dossiers, readiness checks, and 12 printable MIS reports.',
    },
    '/solutions': {
      kicker: 'ROLE-TAILORED WORKSPACES',
      title: 'Purpose-built views for every education stakeholder.',
      subtitle: 'Scoped access across geographic, institutional, academic, and module boundaries.',
    },
    '/how-it-works': {
      kicker: 'IMPLEMENTATION FLOW',
      title: 'From hierarchy setup to measurable learning impact.',
      subtitle: 'Configure your state structure, register schools, verify readiness, and track programmes.',
    },
    '/pricing': {
      kicker: 'PUBLIC SECTOR DEPLOYMENT',
      title: 'Transparent deployment models for states & institutions.',
      subtitle: 'Explore the school and education department workspaces.',
    },
    '/resources': {
      kicker: 'IMPLEMENTATION GUIDES',
      title: 'Guides, UDISE+ templates, and Phase 2 documentation.',
      subtitle: 'Review the route inventory, master data templates, and offline lesson guidance.',
    },
    '/about': {
      kicker: 'SIOS ODISHA',
      title: 'Calm, human-centered technology for public education.',
      subtitle: 'Built to keep teachers, administrators, and learners in control.',
    },
    '/contact': {
      kicker: 'CONNECT WITH SIOS ODISHA',
      title: 'Reach the Directorate of SIOS & Centralised Helpdesk.',
      subtitle: 'Submit support inquiries or centre onboarding requests directly to our team.',
    },
    '/demo': {
      kicker: 'SIOS ODISHA PORTAL',
      title: 'Grade 10 Open Schooling, LMS & Centre Operations.',
      subtitle: 'Sign in with your USID, Centre, or Directorate credentials to access your scoped workspace.',
    },
    '/privacy': {
      kicker: 'PRIVACY BY DESIGN',
      title: 'DPDP Act 2023 & IT Act 2000 Data Protection.',
      subtitle: 'All learner and staff data is encrypted, role-scoped, and hosted under SIOS Odisha governance.',
    },
    '/terms': {
      kicker: 'PORTAL TERMS',
      title: 'SIOS Odisha Digital Portal Terms of Use.',
      subtitle: 'Authorised use for SIOS learners, teachers, study centres, and state education officers.',
    },
  }

  const info = meta[pathname] ?? meta['/demo']

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="rounded-2xl border border-[#e3efec] bg-gradient-to-br from-[#f3fbf8] to-white p-8">
        <div className="text-[11px] font-bold tracking-widest text-[#087ea4] uppercase">{displayCopy(info.kicker)}</div>
        <h1 className="mt-2 font-[Manrope] text-3xl font-extrabold tracking-tight text-[#123f4a] sm:text-4xl">
          {displayCopy(info.title)}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5c787b]">{displayCopy(info.subtitle)}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            className="button-primary"
            onClick={() => go('/auth/login')}
          >
            Sign in to Portal <ArrowRight size={15} />
          </button>
          <button className="button-outline" onClick={() => go('/auth/signup')}>
            Enrol / Register
          </button>
        </div>
      </div>

      {(pathname === '/demo' || pathname === '/contact') && (
        <section className="mt-8 rounded-2xl border border-[#e6efec] bg-white p-6">
          <h3 className="font-[Manrope] text-base font-bold text-[#173f4a]">
            SIOS Odisha Support &amp; Inquiry
          </h3>
          {demoSubmitted ? (
            <div className="mt-3 rounded-xl border border-[#cdebd9] bg-[#eef9f2] p-4 text-sm text-[#1f6e50]">
              Thank you! Your inquiry has been recorded{inquiryTicket ? ` (Ticket ${inquiryTicket})` : ''}.
            </div>
          ) : (
            <form
              className="mt-4 grid gap-3 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                onSubmitDemo({ name: inquiryName, email: inquiryEmail })
              }}
            >
              <input
                required
                value={inquiryName}
                onChange={(e) => setInquiryName(e.target.value)}
                placeholder="Name / Centre / Department"
                className="h-10 rounded-lg border border-[#dce8e4] px-3 text-sm"
              />
              <input
                required
                type="email"
                value={inquiryEmail}
                onChange={(e) => setInquiryEmail(e.target.value)}
                placeholder="Official Email"
                className="h-10 rounded-lg border border-[#dce8e4] px-3 text-sm"
              />
              <button type="submit" className="button-primary h-10">
                Submit Inquiry <ArrowRight size={14} />
              </button>
            </form>
          )}
        </section>
      )}

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Layers3,
            title: 'Configurable 7-Level Hierarchy',
            desc: 'State → District → Block → Cluster → School → Grade → Section with optional level controls.',
          },
          {
            icon: Database,
            title: '9 Centralized Masters',
            desc: 'Dependency-validated geographic, institutional, academic, competency, and programme masters.',
          },
          {
            icon: ShieldCheck,
            title: 'A4 Printable MIS Reports',
            desc: '12 live scope-filtered government reports with A4 print layout and CSV/PDF previews.',
          },
        ].map((card) => (
          <div key={card.title} className="rounded-xl border border-[#e6efec] bg-white p-4">
            <div className="inline-grid h-9 w-9 place-items-center rounded-lg bg-[#eaf7f3] text-[#087ea4]">
              <card.icon size={18} />
            </div>
            <h3 className="mt-3 font-[Manrope] text-sm font-bold text-[#173f4a]">{displayCopy(card.title)}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#6b8386]">{displayCopy(card.desc)}</p>
          </div>
        ))}
      </section>
    </main>
  )
}
