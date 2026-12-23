import { create } from 'zustand'
import { z } from 'zod'
import { apiPost } from '../services/apiClient'

export const STUDENT_PHOTOS = ['classroom', 'study-centre', 'reading', 'science', 'mentoring'] as const

const studentPhoto = z.enum(STUDENT_PHOTOS)
export type StudentPhoto = z.infer<typeof studentPhoto>

const savedImage = z.object({
  src: z.string().startsWith('data:image/jpeg;base64,').max(350_000),
  caption: z.string().max(120),
})

export const showcasePhotoSchema = z.object({
  id: z.string().trim().min(1).max(60),
  src: z.string().trim().min(1).max(360_000),
  title: z.string().trim().min(1).max(80),
  caption: z.string().trim().max(200).optional().default(''),
  active: z.boolean().optional().default(true),
})
export type ShowcasePhoto = z.infer<typeof showcasePhotoSchema>

export const DEFAULT_SHOWCASE_PHOTOS: ShowcasePhoto[] = [
  {
    id: 'classroom',
    src: '/students/classroom.webp',
    title: 'Learning together',
    caption: 'Interactive open schooling sessions at SIOS study centres.',
    active: true,
  },
  {
    id: 'study-centre',
    src: '/students/study-centre.webp',
    title: 'Study at your own pace',
    caption: 'Flexible bilingual lessons and digital resources.',
    active: true,
  },
  {
    id: 'reading',
    src: '/students/reading.webp',
    title: 'Build confidence in reading',
    caption: 'Guided reading and foundational literacy support.',
    active: true,
  },
  {
    id: 'science',
    src: '/students/science.webp',
    title: 'Explore through observation',
    caption: 'Practical science and project-based learning.',
    active: true,
  },
  {
    id: 'mentoring',
    src: '/students/mentoring.webp',
    title: 'Learn from feedback',
    caption: 'Dedicated mentoring from SIOS educators.',
    active: true,
  },
]

export const highlightCardSchema = z.object({
  title: z.string().trim().min(1).max(80),
  subtitle: z.string().trim().min(1).max(120),
  metric: z.string().trim().max(24).optional().default(''),
})

export const homepageNoticeSchema = z.object({
  id: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(160),
  date: z.string().trim().min(1).max(40),
  badge: z.string().trim().min(1).max(32),
})

export const homepageFaqSchema = z.object({
  id: z.string().trim().min(1).max(40),
  question: z.string().trim().min(1).max(180),
  answer: z.string().trim().min(1).max(500),
})

export const homepageNavLinkSchema = z.object({
  label: z.string().trim().min(1).max(40),
  path: z.string().trim().min(1).max(80),
  active: z.boolean(),
})

export const homepageSectionsSchema = z.object({
  hero: z.boolean(),
  showcase: z.boolean(),
  proofBar: z.boolean(),
  pillars: z.boolean(),
  journey: z.boolean(),
  solutions: z.boolean(),
  responsible: z.boolean(),
  faqs: z.boolean(),
  finalCta: z.boolean(),
  floatingNotices: z.boolean(),
  floatingSupport: z.boolean(),
})

const homepageSettings = z.object({
  nameEnglish: z.string().trim().min(1).max(120),
  nameOdia: z.string().trim().min(1).max(120),
  heroKicker: z.string().trim().min(1).max(120),
  heroHeading: z.string().trim().min(1).max(140),
  heroTagline: z.string().trim().min(1).max(140),
  heroDescription: z.string().trim().min(1).max(360),
  primaryCtaLabel: z.string().trim().min(1).max(60),
  primaryCtaPath: z.string().trim().min(1).max(120),
  secondaryCtaLabel: z.string().trim().min(1).max(60),
  secondaryCtaPath: z.string().trim().min(1).max(120),
  highlightCards: z.array(highlightCardSchema).min(1).max(3),
  notices: z.array(homepageNoticeSchema).max(6),
  whatsappNumber: z.string().trim().max(32),
  androidAppUrl: z.string().trim().max(240),
  helpdeskPhone: z.string().trim().max(40),
  helpdeskEmail: z.string().trim().max(120),
  pillarsHeading: z.string().trim().max(120).optional().default('Learning is a journey.'),
  pillarsSubheading: z.string().trim().max(120).optional().default('Your tools should be too.'),
  pillarsDescription: z.string().trim().max(320).optional().default('Everything learners, teachers, and SIOS centres need — brought together in one bilingual platform.'),
  solutionsHeading: z.string().trim().max(140).optional().default('Designed for every stakeholder in SIOS Odisha'),
  solutionsDescription: z.string().trim().max(320).optional().default('Role-scoped workspaces for learners, teachers, 344 study centres, and district/state directorate officers.'),
  responsibleHeading: z.string().trim().max(140).optional().default('Secure, DPDP-compliant digital education.'),
  responsibleDescription: z.string().trim().max(320).optional().default('Hosted at Odisha State Data Centre (OCAC) with encrypted PII, role-based access, and immutable audit trails.'),
  faqHeading: z.string().trim().max(120).optional().default('Frequently asked questions'),
  faqs: z.array(homepageFaqSchema).max(8).optional().default([]),
  finalCtaHeading: z.string().trim().max(120).optional().default('Ready to access the'),
  finalCtaTagline: z.string().trim().max(120).optional().default('SIOS Odisha Portal?'),
  finalCtaDescription: z.string().trim().max(260).optional().default('Sign in with your USID, Centre, or Directorate credentials, or register as a new learner.'),
  footerDescription: z.string().trim().max(260).optional().default('State Institute of Open Schooling (SIOS), Odisha — Grade 10 LMS, USID enrolment, e-content, and real-time analytics.'),
  copyrightText: z.string().trim().max(140).optional().default('Directorate of SIOS, Government of Odisha'),
  navLinks: z.array(homepageNavLinkSchema).max(8).optional().default([
    { label: 'Home', path: '/', active: true },
    { label: 'Features', path: '/features', active: true },
    { label: 'Solutions', path: '/solutions', active: true },
    { label: 'How it works', path: '/how-it-works', active: true },
    { label: 'Resources', path: '/resources', active: true },
    { label: 'About', path: '/about', active: true },
  ]),
  showHeaderSignIn: z.boolean().optional().default(true),
  headerSignInLabel: z.string().trim().min(1).max(32).optional().default('Sign in'),
  showHeaderGetStarted: z.boolean().optional().default(true),
  headerGetStartedLabel: z.string().trim().min(1).max(32).optional().default('Get started'),
  showHeroPrimaryCta: z.boolean().optional().default(true),
  showHeroSecondaryCta: z.boolean().optional().default(true),
  showStudentSignup: z.boolean().optional().default(true),
  showCentreSignup: z.boolean().optional().default(true),
  sections: homepageSectionsSchema.optional().default({
    hero: true,
    showcase: true,
    proofBar: true,
    pillars: true,
    journey: true,
    solutions: true,
    responsible: true,
    faqs: true,
    finalCta: true,
    floatingNotices: true,
    floatingSupport: true,
  }),
  mode: z.enum(['carousel', 'static']),
  staticPhotoId: z.string().trim().max(60).optional().default('classroom'),
  showcasePhotos: z.array(showcasePhotoSchema).min(1).max(12).optional().default(DEFAULT_SHOWCASE_PHOTOS),
  staticPhoto: studentPhoto.optional().default('classroom'),
  carouselPhotos: z.array(studentPhoto).max(STUDENT_PHOTOS.length).optional().default([...STUDENT_PHOTOS]),
  replacements: z.partialRecord(studentPhoto, savedImage).optional().default({}),
})

export type HomepageSettings = z.infer<typeof homepageSettings>

export const DEFAULT_HOMEPAGE_SETTINGS: HomepageSettings = {
  nameEnglish: 'Odisha State Open Schooling, Cuttack',
  nameOdia: 'ଓଡ଼ିଶା ରାଜ୍ୟ ମୁକ୍ତ ଶିକ୍ଷା ସଂସ୍ଥାନ, କଟକ',
  heroKicker: 'Directorate of SIOS · Government of Odisha',
  heroHeading: 'Open Schooling',
  heroTagline: 'Built for Every Learner.',
  heroDescription:
    'Unified Grade 10 LMS, USID enrolment, Odia & ISL e-content, AI Chatbot, and real-time analytics across 344 SIOS Centres in 30 districts.',
  primaryCtaLabel: 'Enrol / Get started',
  primaryCtaPath: '/auth/signup',
  secondaryCtaLabel: 'Sign in to Portal',
  secondaryCtaPath: '/auth/login',
  highlightCards: [
    { title: 'Grade 10 E-Content', subtitle: '300 Odia & ISL Lessons', metric: '12 Subjects' },
    { title: 'SIOS Centres', subtitle: '30 Districts Connected', metric: '344 Centres' },
    { title: 'USID & AI Tutor', subtitle: 'Web, App & WhatsApp Bot', metric: '24x7' },
  ],
  notices: [
    {
      id: 'notice-usid',
      title: 'Grade 10 Enrolment & USID mapping open across all 344 SIOS Study Centres',
      date: '2026-27',
      badge: 'ADMISSION',
    },
    {
      id: 'notice-econtent',
      title: 'Offline Odia, English & ISL video packs available for low-RAM devices',
      date: 'LIVE',
      badge: 'E-CONTENT',
    },
  ],
  whatsappNumber: '+91-671-2345678',
  androidAppUrl: '/auth/login',
  helpdeskPhone: '1800-345-6722',
  helpdeskEmail: 'helpdesk@sios.odisha.gov.in',
  pillarsHeading: 'Learning is a journey.',
  pillarsSubheading: 'Your tools should be too.',
  pillarsDescription:
    'Everything learners, teachers, and SIOS centres need — brought together in one bilingual platform.',
  solutionsHeading: 'Designed for every stakeholder in SIOS Odisha',
  solutionsDescription:
    'Role-scoped workspaces for learners, teachers, 344 study centres, and district/state directorate officers.',
  responsibleHeading: 'Secure, DPDP-compliant digital education.',
  responsibleDescription:
    'Hosted at Odisha State Data Centre (OCAC) with encrypted PII, role-based access, and immutable audit trails.',
  faqHeading: 'Frequently asked questions',
  faqs: [
    {
      id: 'faq-1',
      question: 'What is the SIOS Odisha Digital Portal?',
      answer:
        'A unified Grade 10 LMS, USID enrolment system, Odia & ISL e-content library (300 lessons), AI & WhatsApp Chatbot, and state MIS platform across 344 SIOS Study Centres.',
    },
    {
      id: 'faq-2',
      question: 'How do students receive their USID and BSE Roll No. mapping?',
      answer:
        'Learners submit their enrolment documents online or at their nearest SIOS Study Centre. After verification, a Unique Student Identification Code (USID) is issued and mapped to their BSE Roll No.',
    },
    {
      id: 'faq-3',
      question: 'Which roles are supported on the portal?',
      answer:
        'SIOS Learners, Teachers, Study Centre Operators, Block & District SIOS Officers, SIOS State Directorate, E-Content Authors, Academic/BSE Reviewers, Helpdesk Associates, and System Admins.',
    },
    {
      id: 'faq-4',
      question: 'How is student personal data protected?',
      answer:
        'All sensitive PII is encrypted at rest and in transit under DPDP Act 2023 and IT Act 2000 guidelines, with strict role-based and geo-scoped access controls.',
    },
  ],
  finalCtaHeading: 'Ready to access the',
  finalCtaTagline: 'SIOS Odisha Portal?',
  finalCtaDescription:
    'Sign in with your USID, Centre, or Directorate credentials, or register as a new learner.',
  footerDescription:
    'State Institute of Open Schooling (SIOS), Odisha — Grade 10 LMS, USID enrolment, e-content, and real-time analytics.',
  copyrightText: 'Directorate of SIOS, Government of Odisha',
  navLinks: [
    { label: 'Home', path: '/', active: true },
    { label: 'Features', path: '/features', active: true },
    { label: 'Solutions', path: '/solutions', active: true },
    { label: 'How it works', path: '/how-it-works', active: true },
    { label: 'Resources', path: '/resources', active: true },
    { label: 'About', path: '/about', active: true },
  ],
  showHeaderSignIn: true,
  headerSignInLabel: 'Sign in',
  showHeaderGetStarted: true,
  headerGetStartedLabel: 'Get started',
  showHeroPrimaryCta: true,
  showHeroSecondaryCta: true,
  showStudentSignup: true,
  showCentreSignup: true,
  sections: {
    hero: true,
    showcase: true,
    proofBar: true,
    pillars: true,
    journey: true,
    solutions: true,
    responsible: true,
    faqs: true,
    finalCta: true,
    floatingNotices: true,
    floatingSupport: true,
  },
  mode: 'carousel',
  staticPhotoId: 'classroom',
  showcasePhotos: DEFAULT_SHOWCASE_PHOTOS,
  staticPhoto: 'classroom',
  carouselPhotos: [...STUDENT_PHOTOS],
  replacements: {},
}

export function studentPhotoUrl(photo: StudentPhoto, settings: HomepageSettings): string {
  return settings.replacements[photo]?.src ?? `/students/${photo}.webp`
}

const storageKey = 'learniq.homepage-showcase.v2'

function readSettings(): HomepageSettings {
  try {
    const value = localStorage.getItem(storageKey)
    if (value) {
      const parsed = homepageSettings.safeParse(JSON.parse(value))
      if (parsed.success) return parsed.data
    }
  } catch {
    // Keep the default showcase when storage is unavailable or the entry is invalid.
  }
  return DEFAULT_HOMEPAGE_SETTINGS
}

export const useHomepageSettings = create<{
  settings: HomepageSettings
  loadedFromServer: boolean
  loadFromServer: () => Promise<void>
  saveSettings: (settings: HomepageSettings) => boolean
  saveSettingsToServer: (settings: HomepageSettings) => Promise<{ ok: boolean; error?: string }>
}>((set) => ({
  settings: readSettings(),
  loadedFromServer: false,
  async loadFromServer() {
    try {
      const res = await fetch('/api/masters/portal-config', { credentials: 'include' })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok || !data?.config) return
      const parsed = homepageSettings.safeParse({ ...DEFAULT_HOMEPAGE_SETTINGS, ...data.config })
      if (parsed.success) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(parsed.data))
        } catch {
          // Ignore storage quota errors
        }
        set({ settings: parsed.data, loadedFromServer: true })
      }
    } catch {
      // Keep local/default config if server is unreachable
    }
  },
  saveSettings(values) {
    const settings = homepageSettings.parse(values)
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings))
    } catch {
      return false
    }
    set({ settings })
    return true
  },
  async saveSettingsToServer(values) {
    const parsed = homepageSettings.safeParse(values)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid homepage configuration' }
    }
    try {
      const data = await apiPost<{ ok?: boolean; error?: string; config?: unknown }>(
        '/api/masters/portal-config',
        parsed.data
      )
      if (!data?.ok) {
        return { ok: false, error: data?.error ?? 'Failed to save configuration' }
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(parsed.data))
      } catch {
        // Ignore storage errors
      }
      set({ settings: parsed.data, loadedFromServer: true })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
    }
  },
}))
