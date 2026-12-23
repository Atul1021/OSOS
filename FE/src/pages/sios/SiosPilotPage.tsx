import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { LANGUAGE_LABELS, LANGUAGES, languageCode, t } from '../../i18n/translations'
import { useAppStore } from '../../store/useAppStore'
import type { LanguageCode } from '../../types/gov'
import { Link } from 'react-router-dom'
import { InteractiveWhiteboardStage, type WhiteboardData } from '../../components/student/InteractiveWhiteboardStage'

type Role = 'LEARNER' | 'CENTRE' | 'TEACHER' | 'STATE'
type Application = {
  id: string
  label: string
  centre: string
  evidenceType: string
  status: 'SUBMITTED' | 'VERIFIED'
  usid: string | null
  bseRoll: string | null
  attendedAt: string | null
  score: number | null
}
type Unit = { title: string; objective: string; introduction: string; steps: { equation: string; caption: string }[]; understandingCheck: WhiteboardData['understandingCheck'] }
type Question = { id: string; prompt: string; options: string[] }
type Result = { score: number; feedback: { id: string; correct: boolean; explanation: string }[] }
type Ticket = { id: string; ticketNo: string; issueTitle: string; status: string; slaDueAt: string; resolvedAt: string | null; school: { name: string } | null }
type Workspace = {
  account: { email: string; role: Role; centre: string | null }
  applications: Application[]
  unitStatus: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'PUBLISHED'
  unit: Unit | null
  tickets: Ticket[]
}

const evidenceTypes = ['TRANSFER_CERTIFICATE', 'PARENT_REQUEST', 'STATE_REGISTRY'] as const
const panel = 'rounded-xl border border-[#d9e7e2] bg-white p-5'
const inputStyle = 'w-full rounded-lg border border-[#bdcec7] bg-white px-3 py-2'
const primary = 'rounded-lg bg-[#006d71] px-4 py-2 font-semibold text-white disabled:opacity-50'
const secondary = 'rounded-lg border border-[#a9c4bd] px-3 py-2 font-semibold text-[#005b5f] disabled:opacity-50'

class PilotError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function pilotRequest<T>(language: LanguageCode, path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/sios${path}?lang=${language}`, body === undefined ? { signal } : {
    signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new PilotError(response.status, response.status === 404 && path === '/workspace'
      ? t(language, 'pilot.databaseUnavailable')
      : data?.error ?? t(language, 'pilot.requestFailed'))
  }
  return data as T
}

function lessonBoard(unit: Unit, language: LanguageCode): WhiteboardData {
  return {
    title: unit.title,
    currentConcept: unit.objective,
    updatedAt: `grade-10-equations-v1-${language}`,
    understandingCheck: unit.understandingCheck,
    scenes: unit.steps.map(({ equation, caption }, index) => ({
      id: `sios-pilot-step-${index}`, sceneTitle: equation, learningObjective: unit.objective,
      renderer: 'equation-workspace', narration: caption, shortExplanation: caption,
      highlightTarget: { id: 'equation', label: equation, xPct: 52, yPct: 49 }, visualData: { equation },
    })),
  }
}

function LearningUnit({ unit, application, busy, run, language }: {
  language: LanguageCode; unit: Unit; application: Application; busy: boolean; run: (action: () => Promise<unknown>) => Promise<void>
}) {
  const label = (key: string) => t(language, `pilot.${key}`)
  const [quiz, setQuiz] = useState<Question[]>([])
  const [quizOpened, setQuizOpened] = useState(false)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [result, setResult] = useState<Result | null>(null)
  const [opened, setOpened] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      if (application.score !== null) setResult(await pilotRequest<Result>(language, '/unit/assessment/result', undefined, controller.signal))
      else if (quizOpened) setQuiz(await pilotRequest<Question[]>(language, '/unit/assessment', undefined, controller.signal))
    }
    void load().catch(() => {
      if (!controller.signal.aborted) {
        setQuiz([])
        setResult(null)
        setQuizOpened(false)
      }
    })
    return () => controller.abort()
  }, [language, application.score, quizOpened])

  async function startLesson() {
    await pilotRequest(language, '/unit/attendance', {})
    setOpened(true)
  }

  return (
    <section className={panel}>
      <h2 className="text-xl font-bold" lang={language}>{unit.title}</h2>
      <p className="mb-4 mt-2" lang={language}>{unit.introduction}</p>
      <div className="mb-4 flex flex-wrap gap-3">
        <button className={primary} disabled={busy} onClick={() => void run(startLesson)}>{application.attendedAt ? label('openBoard') : label('startLesson')}</button>
        <a href={`/api/sios/unit/offline?lang=${language}`} className={secondary} download>{label('download')}</a>
      </div>
      {opened && <InteractiveWhiteboardStage whiteboard={lessonBoard(unit, language)} lang={language.toUpperCase()} />}
      {application.attendedAt && application.score === null && !quiz.length && (
        <button className={secondary + ' mt-4'} disabled={busy}
          onClick={() => setQuizOpened(true)}>{label('openAssessment')}</button>
      )}
      {!!quiz.length && !result && application.score === null && (
        <form className="mt-5 space-y-4" onSubmit={(event) => {
          event.preventDefault()
          void run(async () => setResult(await pilotRequest<Result>(language, '/unit/assessment', { answers: quiz.map(({ id }) => answers[id]) })))
        }}>
          {quiz.map(({ id, prompt, options }) => (
            <fieldset key={id} className="space-y-2" lang={language}>
              <legend className="font-semibold">{prompt}</legend>
              {options.map((option, index) => (
                <label key={option} className="flex items-center gap-2">
                  <input type="radio" name={id} checked={answers[id] === index} onChange={() => setAnswers({ ...answers, [id]: index })} required /> {option}
                </label>
              ))}
            </fieldset>
          ))}
          <button className={primary} disabled={busy}>{label('submitAssessment')}</button>
        </form>
      )}
      {application.score !== null && <p className="mt-3 font-semibold">{label('gradeRecorded')} · {new Intl.NumberFormat(`${language}-IN`, { style: 'percent' }).format(application.score / 100)}</p>}
      {result && <ul className="mt-3 list-inside list-disc" lang={language}>
        {result.feedback.map(({ id, correct, explanation }) => <li key={id}>{correct ? '✓' : '✗'} {explanation}</li>)}
      </ul>}
    </section>
  )
}

export function SiosPilotPage({ embedded = false }: { embedded?: boolean }) {
  const language = useAppStore((state) => state.language)
  const setLanguage = useAppStore((state) => state.setLanguage)
  const label = (key: string) => t(language, `pilot.${key}`)
  const dateTime = new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
  const percent = new Intl.NumberFormat(`${language}-IN`, { style: 'percent' })
  const formatNumber = new Intl.NumberFormat(`${language}-IN`)

  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [rolls, setRolls] = useState<Record<string, string>>({})
  const [resolution, setResolution] = useState<Record<string, string>>({})
  const [ticketTitle, setTicketTitle] = useState('')

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      setWorkspace(await pilotRequest<Workspace>(language, '/workspace', undefined, signal))
    } catch (issue) {
      if (signal?.aborted) return
      if (issue instanceof PilotError && issue.status === 401) setWorkspace(null)
      else throw issue
    }
  }, [language])

  useEffect(() => {
    const controller = new AbortController()
    setError('')
    void refresh(controller.signal).catch((issue: Error) => setError(issue.message)).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [refresh])

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
      await refresh()
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : label('requestFailed'))
    } finally {
      setBusy(false)
    }
  }

  function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void run(() => pilotRequest(language, '/login', { email: form.get('email'), password: form.get('password') }))
  }

  const role = workspace?.account.role
  const learnerApplication = role === 'LEARNER' ? workspace?.applications[0] : undefined

  const content = (
    <div className={embedded ? 'space-y-5 text-[#143c3c]' : 'mx-auto max-w-5xl space-y-5'}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {!embedded && <Link to="/" className="font-semibold text-[#006d71]">LearnIQ</Link>}
          <h1 className={embedded ? 'text-2xl font-bold' : 'text-3xl font-bold'}>{label('title')}</h1>
          <p>{label('description')}</p>
        </div>
        {workspace && (
          <div className="flex items-center gap-3">
            <span>{label(`role.${workspace.account.role}`)}{workspace.account.centre ? ` · ${workspace.account.centre}` : ''}</span>
            <button className={secondary} disabled={busy} onClick={() => void run(() => pilotRequest(language, '/logout', {}))}>{label('signOut')}</button>
          </div>
        )}
        {!embedded && (
          <label className="flex items-center gap-2 font-semibold">
            {t(language, 'language')}
            <select className={inputStyle} value={language} disabled={busy} onChange={(event) => setLanguage(languageCode(event.target.value))}>
              {LANGUAGES.map((code) => <option key={code} value={code} lang={code}>{LANGUAGE_LABELS[code]}</option>)}
            </select>
          </label>
        )}
      </header>
        {error && <p role="alert" className="rounded-lg bg-[#fff0e9] px-4 py-3 text-[#7a2e18]">{error}</p>}
        {loading && <p role="status">{label('loading')}</p>}
        {!loading && !workspace && (
          <form className={panel + ' max-w-md space-y-3'} onSubmit={login}>
            <h2 className="text-xl font-bold">{label('login')}</h2>
            <label className="block">{label('email')}<input name="email" type="email" autoComplete="username" className={inputStyle} required /></label>
            <label className="block">{label('password')}<input name="password" type="password" autoComplete="current-password" className={inputStyle} required /></label>
            <button className={primary} disabled={busy}>{label('signIn')}</button>
          </form>
        )}
        {workspace && role === 'LEARNER' && !learnerApplication && (
          <form className={panel + ' space-y-3'} onSubmit={(event) => {
            event.preventDefault()
            const evidenceType = new FormData(event.currentTarget).get('evidenceType')
            void run(() => pilotRequest(language, '/applications', { evidenceType }))
          }}>
            <h2 className="text-xl font-bold">{label('apply')}</h2>
            <label className="block">{label('evidenceType')}
              <select name="evidenceType" className={inputStyle}>{evidenceTypes.map((value) => <option key={value} value={value}>{label(`evidence.${value}`)}</option>)}</select>
            </label>
            <button className={primary} disabled={busy}>{label('submitApplication')}</button>
          </form>
        )}
        {workspace && (role !== 'LEARNER' || learnerApplication) && (
          <section className={panel}>
            <h2 className="mb-3 text-xl font-bold">{role === 'LEARNER' ? label('myProgress') : label('progress')}</h2>
            {!workspace.applications.length && <p>{label('noLearners')}</p>}
            <div className="space-y-3">
              {workspace.applications.map((app) => (
                <article key={app.id} className="rounded-lg border border-[#e1ebe6] p-4">
                  <p className="font-semibold">{app.label} · {app.centre}</p>
                  <p>{app.status === 'VERIFIED' ? `USID ${app.usid}` : label('awaitingVerification')} · {label(`evidence.${app.evidenceType}`)}</p>
                  <p>{label('attendance')} {app.attendedAt ? dateTime.format(new Date(app.attendedAt)) : label('pending')} · {label('grade')} {app.score === null ? label('pending') : percent.format(app.score / 100)}</p>
                  {app.bseRoll && <p>{label('bseRoll')} {app.bseRoll}</p>}
                  {role === 'CENTRE' && app.status === 'SUBMITTED' && (
                    <button className={primary + ' mt-2'} disabled={busy} onClick={() => void run(() =>
                      pilotRequest(language, `/applications/${app.id}/verify`, { evidenceReviewed: true }))}>{label('issueUsid')}</button>
                  )}
                  {role === 'CENTRE' && app.status === 'VERIFIED' && (
                    <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(event) => {
                      event.preventDefault()
                      void run(() => pilotRequest(language, `/applications/${app.id}/bse-roll`, { roll: rolls[app.id] }))
                    }}>
                      <label>{label('demoBseRoll')}
                        <input className={inputStyle} placeholder="DEMO-1001" pattern="DEMO-[A-Z0-9\\-]{3,24}" value={rolls[app.id] ?? ''} onChange={(e) => setRolls({ ...rolls, [app.id]: e.target.value.toUpperCase() })} required />
                      </label>
                      <button className={secondary} disabled={busy}>{label('saveMapping')}</button>
                    </form>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
        {workspace?.unit && role === 'LEARNER' && learnerApplication && (
          <LearningUnit unit={workspace.unit} application={learnerApplication} busy={busy} run={run} language={language} />
        )}
        {workspace && role === 'LEARNER' && learnerApplication?.status === 'VERIFIED' && !workspace.unit && (
          <p className={panel}>{label('awaitingLesson')}</p>
        )}
        {workspace?.unit && role !== 'LEARNER' && (
          <section className={panel + ' space-y-2'}>
            <h2 className="text-xl font-bold">{label('publication')}</h2>
            <p lang={language}>{workspace.unit.title}</p>
            <p>{label('status')} · {label(`release.${workspace.unitStatus}`)}</p>
            {role === 'TEACHER' && workspace.unitStatus === 'DRAFT' && <button className={primary} disabled={busy} onClick={() => void run(() => pilotRequest(language, '/unit/release', { action: 'submit' }))}>{label('submitForReview')}</button>}
            {role === 'STATE' && workspace.unitStatus === 'IN_REVIEW' && <button className={primary} disabled={busy} onClick={() => void run(() => pilotRequest(language, '/unit/release', { action: 'approve' }))}>{label('approveSample')}</button>}
            {role === 'STATE' && workspace.unitStatus === 'APPROVED' && <button className={primary} disabled={busy} onClick={() => void run(() => pilotRequest(language, '/unit/release', { action: 'publish' }))}>{label('publish')}</button>}
            <details className="pt-2"><summary className="cursor-pointer font-semibold">{label('preview')}</summary><div className="mt-3"><InteractiveWhiteboardStage whiteboard={lessonBoard(workspace.unit, language)} lang={language.toUpperCase()} /></div></details>
          </section>
        )}
        {workspace && (role === 'CENTRE' || role === 'STATE') && (
          <section className={panel + ' space-y-3'}>
            <h2 className="text-xl font-bold">{label('helpdesk')}</h2>
            {role === 'CENTRE' && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
              event.preventDefault()
              void run(async () => { await pilotRequest(language, '/tickets', { title: ticketTitle }); setTicketTitle('') })
            }}>
              <label className="grow">{label('issue')}<input className={inputStyle} value={ticketTitle} onChange={(event) => setTicketTitle(event.target.value)} minLength={5} maxLength={120} required /></label>
              <button className={primary} disabled={busy}>{label('openTicket')}</button>
            </form>}
            {role === 'STATE' && !!workspace.tickets.length && (
              <p>{formatNumber.format(workspace.tickets.filter((item) => item.resolvedAt && item.resolvedAt <= item.slaDueAt).length)} {label('resolvedOnTime')} · {formatNumber.format(workspace.tickets.filter((item) => !item.resolvedAt).length)} {label('open')}</p>
            )}
            {workspace.tickets.map((ticket) => (
              <article key={ticket.id} className="rounded-lg border border-[#e1ebe6] p-3">
                <p className="font-semibold">{ticket.issueTitle}</p>
                <p>{ticket.ticketNo} · {ticket.school?.name} · {ticket.status === 'RESOLVED' ? label('resolved') : label('open')}</p>
                <p>{label('due')} {dateTime.format(new Date(ticket.slaDueAt))}{ticket.resolvedAt ? ` · ${ticket.resolvedAt <= ticket.slaDueAt ? label('withinSla') : label('outsideSla')}` : ''}</p>
                {role === 'STATE' && !ticket.resolvedAt && <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(event) => {
                  event.preventDefault()
                  void run(() => pilotRequest(language, `/tickets/${ticket.id}/resolve`, { note: resolution[ticket.id] }))
                }}>
                  <label className="grow">{label('resolutionNote')}<input className={inputStyle} minLength={5} maxLength={300} value={resolution[ticket.id] ?? ''} onChange={(event) => setResolution({ ...resolution, [ticket.id]: event.target.value })} required /></label>
                  <button className={secondary} disabled={busy}>{label('resolveTicket')}</button>
                </form>}
              </article>
            ))}
          </section>
        )}
      </div>
  )

  if (embedded) return content

  return (
    <main className="min-h-screen bg-[#f0f6f3] px-4 py-8 text-[#143c3c]">
      {content}
    </main>
  )
}
