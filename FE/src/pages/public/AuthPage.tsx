import { useUiCopy } from '../../i18n/useUiCopy'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, Check, ChevronLeft, Compass, GraduationCap } from 'lucide-react'
import { ROLES, getRoleById } from '../../config/roles'
import { demoProfile, navText, t } from '../../i18n/translations'
import {
  changePasswordAuth,
  loginAuth,
  loginAuthWithOtp,
  registerAuth,
  verifyLoginOtpAuth,
} from '../../services/authClient'
import { useAppStore } from '../../store/useAppStore'
import { useGovStore } from '../../store/useGovStore'
import { useHomepageSettings } from '../../store/useHomepageSettings'
import { CentreSignupWizard } from './CentreSignupWizard'
import { StudentSignupWizard } from './StudentSignupWizard'

export function AuthPage() {
  const { ui, displayCopy } = useUiCopy()
  const language = useAppStore((state) => state.language)
  const sampleProfile = demoProfile(language, 'student')
  const label = (key: string) => t(language, `auth.${key}`)
  const location = useLocation()
  const navigate = useNavigate()
  const pathname = location.pathname

  const isOnboarding = pathname.startsWith('/onboarding')
  const isForgot = pathname.includes('forgot-password')
  const signup = pathname.includes('signup')
  const signupTypeParam = new URLSearchParams(location.search).get('type')
  const signupType: 'student' | 'centre' | null =
    signupTypeParam === 'student' || signupTypeParam === 'centre' ? signupTypeParam : null
  const [show, setShow] = useState(false)
  const [done, setDone] = useState(false)

  const enterDemo = useAppStore((s) => s.enterDemo)
  const setAuthUser = useAppStore((s) => s.setAuthUser)
  const setScope = useAppStore((s) => s.setScope)
  const setWorkspaceName = useAppStore((s) => s.setWorkspaceName)
  const notify = useAppStore((s) => s.notify)
  const portalSettings = useHomepageSettings((s) => s.settings)
  const loadedPortalSettings = useHomepageSettings((s) => s.loadedFromServer)
  const loadPortalSettings = useHomepageSettings((s) => s.loadFromServer)

  useEffect(() => {
    if (!loadedPortalSettings) {
      void loadPortalSettings()
    }
  }, [loadedPortalSettings, loadPortalSettings])

  const nodes = useGovStore((s) => s.hierarchyNodes)
  const [selectedRole, setSelectedRole] = useState('department')
  const [selectedDistrict, setSelectedDistrict] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [mustChangePw, setMustChangePw] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [otpChallenge, setOtpChallenge] = useState<{ challengeId: string; maskedPhone: string } | null>(null)
  const [otpCode, setOtpCode] = useState('')
  const [previewPillar, setPreviewPillar] = useState<'learners' | 'educators' | 'board'>('learners')

  const PILLARS = {
    learners: {
      title: 'For Learners',
      desc: 'Bilingual lessons, interactive practice, and instant AI & WhatsApp study support.',
      chips: ['Odia & English', 'Offline Ready', 'AI Tutor'],
    },
    educators: {
      title: 'For Educators',
      desc: 'Track classroom attendance, assign practice, and monitor learner progress.',
      chips: ['Attendance', 'Assessments', 'Progress'],
    },
    board: {
      title: 'For State & Centres',
      desc: 'Manage enrolment, centre readiness, helpdesk SLAs, and statewide analytics.',
      chips: ['Enrolment', 'MIS Reports', 'Helpdesk'],
    },
  } as const

  const districts = nodes.filter((n) => n.level === 'district')

  const go = (to: string) => {
    navigate(to)
    window.scrollTo(0, 0)
  }

  const completeOnboarding = () => {
    const role = getRoleById(selectedRole)
    enterDemo(role.id)
    setWorkspaceName('Directorate of SIOS, Odisha')
    setScope({
      level: selectedDistrict ? 'district' : 'state',
      districtId: selectedDistrict,
      blockId: '',
      clusterId: '',
      schoolId: '',
    })
    notify(ui('ui.entered-value1-workspace', { value1: role.label }))
    go(`${role.base}/dashboard`)
  }

  if (signup && !isForgot && signupType === 'student' && portalSettings.showStudentSignup) {
    return <StudentSignupWizard />
  }
  if (signup && !isForgot && signupType === 'centre' && portalSettings.showCentreSignup) {
    return <CentreSignupWizard />
  }

  return (
    <div className="public-site">
      <div className="auth-shell" style={{ minHeight: '100vh' }}>
        <div className="auth-visual">
          <div className="auth-glow" />
          <div className="absolute top-7 left-9 z-10 flex items-center gap-3">
            <img src="/osos-logo.png" alt="SIOS Odisha" className="h-11 w-11 rounded-full bg-white p-0.5 shadow" />
            <div>
              <div className="text-xs font-bold tracking-wide text-white">State Institute of Open Schooling, Odisha</div>
              <div className="text-[11px] text-[#b9f3db]" lang="or">ଓଡ଼ିଶା ରାଜ୍ୟ ମୁକ୍ତ ଶିକ୍ଷା ସଂସ୍ଥାନ, କଟକ</div>
            </div>
          </div>

          <div className="auth-visual-content" style={{ paddingLeft: 0, maxWidth: 460, margin: 'auto' }}>
            <span className="section-kicker" style={{ letterSpacing: '0.12em', fontSize: 10 }}>
              DIRECTORATE OF SIOS · GOVERNMENT OF ODISHA
            </span>
            <h2 style={{ fontSize: 34, lineHeight: 1.15, margin: '10px 0 10px' }}>
              Open Schooling, <em>Unified &amp; Accessible.</em>
            </h2>
            <p style={{ maxWidth: 360, fontSize: 12, lineHeight: 1.65, color: '#d5f0ea' }}>
              {displayCopy('Learning, enrolment, and state education administration in one place.')}
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {(['learners', 'educators', 'board'] as const).map((key) => {
                const active = previewPillar === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPreviewPillar(key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-white text-[#07566e] shadow-sm'
                        : 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {displayCopy(PILLARS[key].title)}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
              <div className="text-sm font-bold text-white">{displayCopy(PILLARS[previewPillar].title)}</div>
              <p className="mt-1 text-xs leading-relaxed text-[#d5f0ea]">
                {displayCopy(PILLARS[previewPillar].desc)}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {PILLARS[previewPillar].chips.map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#b9f3db]"
                  >
                    <Check size={11} /> {displayCopy(chip)}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <span className="auth-art-ring ar-one" />
          <span className="auth-art-ring ar-two" />
        </div>

        <div className="auth-form-side">
          <button className="auth-back" onClick={() => go('/')}>
            <ChevronLeft size={16} /> {label('back')}
          </button>

          <div className="auth-form-wrap" style={isOnboarding ? { width: 'min(100%, 460px)' } : undefined}>
            {isOnboarding ? (
              <div>
                <span className="section-kicker">{label('setup')}</span>
                <h1>{label('roleScope')}</h1>
                <p className="auth-intro">
                  {label('roleScopeDescription')}
                </p>

                <div className="mt-4 space-y-4">
                  <label className="block text-xs font-bold text-[#3f5f63]">
                    {label('selectRole')}
                    <select
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#dce8e4] bg-white px-3 text-sm text-[#173f4a]"
                    >
                      {ROLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {navText(language, r.label)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs font-bold text-[#3f5f63]">
                    {label('geo')}
                    <select
                      value={selectedDistrict}
                      onChange={(e) => setSelectedDistrict(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#dce8e4] bg-white px-3 text-sm text-[#173f4a]"
                    >
                      <option value="">{label('allDistricts')}</option>
                      {districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {displayCopy(d.name)} ({d.code})
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="rounded-xl border border-[#e3efec] bg-[#f6fbf9] p-3 text-xs text-[#547376]">
                    <div className="flex items-center gap-1.5 font-semibold text-[#087ea4]">
                      <Compass size={14} /> {navText(language, getRoleById(selectedRole).label)}
                    </div>
                    <p className="mt-1 text-[11px]">{displayCopy(getRoleById(selectedRole).description)}</p>
                  </div>

                  <button
                    type="button"
                    onClick={completeOnboarding}
                    className="button-primary auth-submit"
                  >
                    {label('enterWorkspace')} <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            ) : done ? (
              <div className="auth-success">
                <span>
                  <Check size={24} />
                </span>
                <span className="section-kicker">{label('ready')}</span>
                <h1>{isForgot ? label('resetSent') : label('checkInbox')}</h1>
                <p>
                  {isForgot
                    ? label('resetSentDemo')
                    : label('verificationDemo')}
                </p>
                <button className="button-primary" onClick={() => go('/onboarding/setup')}>
                  {label('continueSetup')} <ArrowRight size={15} />
                </button>
              </div>
            ) : (
              <>
                {signup && !isForgot && signupType && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('')
                      go('/auth/signup')
                    }}
                    className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[#128c83] hover:underline"
                  >
                    <ChevronLeft size={14} /> Choose account type
                  </button>
                )}
                <span className="section-kicker">
                  {isForgot
                    ? label('recovery')
                    : signup
                      ? signupType === 'student'
                        ? 'STUDENT REGISTRATION'
                        : signupType === 'centre'
                          ? 'CENTRE REGISTRATION'
                          : 'SIOS ODISHA · GET STARTED'
                      : 'SIOS ODISHA PORTAL'}
                </span>
                <h1>
                  {isForgot
                    ? label('resetPassword')
                    : signup
                      ? signupType === 'student'
                        ? 'Sign up as Student'
                        : signupType === 'centre'
                          ? 'Sign up as Centre'
                          : label('createAccount')
                      : label('welcome')}
                </h1>
                <p className="auth-intro">
                  {isForgot
                    ? label('resetDescription')
                    : signup
                      ? signupType === 'student'
                        ? 'Create your SIOS Odisha learner account.'
                        : signupType === 'centre'
                          ? 'Register your school or institution as a SIOS Study Centre.'
                          : 'Choose how you want to join SIOS Odisha.'
                      : label('signinDescription')}
                </p>

                {signup && !isForgot && !signupType ? (
                  portalSettings.showStudentSignup || portalSettings.showCentreSignup ? (
                    <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      {portalSettings.showStudentSignup && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRole('student')
                            setAuthError('')
                            go('/auth/signup?type=student')
                          }}
                          className="group flex h-full flex-col justify-between rounded-xl border border-[#dce8e4] bg-white p-4 text-left transition hover:border-[#128c83] hover:bg-[#f6fbf9]"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e7f6f1] text-[#0c7a72]">
                                <GraduationCap size={20} />
                              </span>
                              <ArrowRight size={15} className="text-[#128c83] transition-transform group-hover:translate-x-0.5" />
                            </div>
                            <div className="mt-3 text-sm font-bold text-[#173f4a]">Sign up as Student</div>
                            <p className="mt-1 text-xs leading-relaxed text-[#547376]">
                              Open schooling learner admission, bilingual lessons &amp; assessments.
                            </p>
                          </div>
                        </button>
                      )}

                      {portalSettings.showCentreSignup && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRole('school')
                            setAuthError('')
                            go('/auth/signup?type=centre')
                          }}
                          className="group flex h-full flex-col justify-between rounded-xl border border-[#dce8e4] bg-white p-4 text-left transition hover:border-[#128c83] hover:bg-[#f6fbf9]"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e7f6f1] text-[#0c7a72]">
                                <Building2 size={20} />
                              </span>
                              <ArrowRight size={15} className="text-[#128c83] transition-transform group-hover:translate-x-0.5" />
                            </div>
                            <div className="mt-3 text-sm font-bold text-[#173f4a]">Sign up as Centre</div>
                            <p className="mt-1 text-xs leading-relaxed text-[#547376]">
                              Register a recognised school as a SIOS Study Centre across Odisha.
                            </p>
                          </div>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="mt-5 rounded-xl border border-[#dce8e4] bg-[#f7fbfa] p-4 text-xs text-[#4b6a70]">
                      Self-registration is currently disabled. Please contact your nearest SIOS Study Centre or the Directorate helpdesk.
                    </div>
                  )
                ) : otpChallenge ? (
                  <form
                    className="auth-form"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      setAuthError('')
                      setSubmitting(true)
                      try {
                        const user = await verifyLoginOtpAuth(otpChallenge.challengeId, otpCode.trim())
                        setAuthUser(user)
                        setOtpChallenge(null)
                        setOtpCode('')
                        if (user.mustChangePassword) {
                          setMustChangePw(true)
                          return
                        }
                        const role = getRoleById(user.roleId)
                        notify(`Signed in as ${user.displayName}`)
                        go(`${role.base}/dashboard`)
                      } catch (err) {
                        setAuthError(err instanceof Error ? err.message : 'Invalid OTP')
                      } finally {
                        setSubmitting(false)
                      }
                    }}
                  >
                    <p className="auth-intro">
                      Enter the 6-digit Login OTP sent via SMS to <strong>{otpChallenge.maskedPhone}</strong>.
                    </p>
                    {authError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {authError}
                      </div>
                    )}
                    <label>
                      6-Digit OTP
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 6-digit OTP"
                      />
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setOtpChallenge(null)
                          setOtpCode('')
                          setAuthError('')
                        }}
                        className="rounded-xl border border-[#d3e2de] bg-white px-4 py-2.5 text-xs font-semibold text-[#3f5f63]"
                      >
                        Back
                      </button>
                      <button className="button-primary auth-submit flex-1" type="submit" disabled={submitting}>
                        {submitting ? 'Verifying…' : 'Verify OTP & Sign In'} <ArrowRight size={15} />
                      </button>
                    </div>
                  </form>
                ) : mustChangePw ? (
                  <form
                    className="auth-form"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      setAuthError('')
                      setSubmitting(true)
                      try {
                        const updated = await changePasswordAuth(password, newPassword)
                        setAuthUser(updated)
                        setMustChangePw(false)
                        notify('Password updated. Welcome to SIOS Odisha.')
                        const role = getRoleById(updated.roleId)
                        go(`${role.base}/dashboard`)
                      } catch (err) {
                        setAuthError(err instanceof Error ? err.message : 'Password change failed')
                      } finally {
                        setSubmitting(false)
                      }
                    }}
                  >
                    <p className="auth-intro">
                      Your password has expired or requires a mandatory update before continuing.
                    </p>
                    {authError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {authError}
                      </div>
                    )}
                    <label>
                      New Password
                      <input
                        type={show ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 chars, upper, lower, number & symbol"
                      />
                    </label>
                    <button className="button-primary auth-submit" type="submit" disabled={submitting}>
                      {submitting ? 'Updating…' : 'Update Password & Continue'} <ArrowRight size={15} />
                    </button>
                  </form>
                ) : (
                  <form
                    className="auth-form"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      setAuthError('')
                      if (isForgot) {
                        setDone(true)
                        return
                      }
                      setSubmitting(true)
                      try {
                        if (signup) {
                          const user = await registerAuth({
                            email,
                            password,
                            firstName,
                            lastName,
                            phone: phone.trim() || undefined,
                            roleId: signupType === 'centre' ? 'school' : signupType === 'student' ? 'student' : selectedRole,
                          })
                          setAuthUser(user)
                          notify(`Registered ${user.displayName} in SIOS Odisha`)
                          setDone(true)
                        } else {
                          const res = await loginAuthWithOtp(email, password)
                          if (res.requiresOtp) {
                            setOtpChallenge({ challengeId: res.challengeId, maskedPhone: res.maskedPhone })
                            notify(`OTP sent to ${res.maskedPhone}`)
                            return
                          }
                          const user = res.user
                          setAuthUser(user)
                          if (user.mustChangePassword) {
                            setMustChangePw(true)
                            return
                          }
                          const role = getRoleById(user.roleId)
                          notify(`Signed in as ${user.displayName}`)
                          go(`${role.base}/dashboard`)
                        }
                      } catch (err) {
                        setAuthError(err instanceof Error ? err.message : 'Authentication failed')
                      } finally {
                        setSubmitting(false)
                      }
                    }}
                  >
                    {authError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {authError}
                      </div>
                    )}
                    {signup && !isForgot && (
                      <>
                        <div className="name-fields">
                          <label>
                            {label('firstName')}
                            <input
                              required
                              value={firstName}
                              onChange={(e) => setFirstName(e.target.value)}
                              placeholder={displayCopy(sampleProfile.firstName)}
                            />
                          </label>
                          <label>
                            {label('lastName')}
                            <input
                              required
                              value={lastName}
                              onChange={(e) => setLastName(e.target.value)}
                              placeholder={displayCopy(sampleProfile.lastName)}
                            />
                          </label>
                        </div>
                        <label>
                          Mobile Number
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 9876543210"
                          />
                        </label>
                      </>
                    )}
                    <label>
                      {label('emailAddress')}
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="officer@sios.odisha.gov.in"
                      />
                    </label>
                    {!isForgot && (
                      <label>
                        <span className="flex items-center justify-between">
                          <span>{t(language, 'pilot.password')}</span>
                          {!signup && (
                            <button
                              type="button"
                              onClick={() => go('/auth/forgot-password')}
                              className="text-[11px] font-semibold text-[#128c83] hover:underline"
                            >
                              {label('forgot')}
                            </button>
                          )}
                        </span>
                        <span className="password-wrap">
                          <input
                            type={show ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={label('passwordHint')}
                          />
                          <button type="button" onClick={() => setShow(!show)}>
                            {show ? label('hide') : label('show')}
                          </button>
                        </span>
                      </label>
                    )}
                    {signup && !isForgot && (
                      <label className="terms-check">
                        <input type="checkbox" required />{' '}
                        <span>
                          {label('agree')}{' '}
                          <button type="button" onClick={() => go('/terms')}>
                            {label('terms')}
                          </button>{' '}
                          {label('and')}{' '}
                          <button type="button" onClick={() => go('/privacy')}>
                            {label('privacy')}
                          </button>
                          .
                        </span>
                      </label>
                    )}
                    <button className="button-primary auth-submit" type="submit" disabled={submitting}>
                      {submitting
                        ? 'Please wait…'
                        : isForgot
                          ? label('sendReset')
                          : signup
                            ? label('createAccount')
                            : t(language, 'pilot.signIn')}{' '}
                      <ArrowRight size={15} />
                    </button>
                  </form>
                )}

                <div className="auth-switch">
                  {isForgot ? (
                    <>
                      {label('remembered')}{' '}
                      <button onClick={() => go('/auth/login')}>{label('backSignin')}</button>
                    </>
                  ) : (
                    <>
                      {signup ? label('hasAccount') : label('newUser')}{' '}
                      <button
                        onClick={() => {
                          setAuthError('')
                          navigate(signup ? '/auth/login' : '/auth/signup')
                        }}
                      >
                        {signup ? t(language, 'pilot.signIn') : label('createAccount')}
                      </button>
                    </>
                  )}
                </div>

                {!signup && !isForgot && (
                  <div className="mt-5 border-t border-[#ebf1ee] pt-4">
                  <div className="mb-2 text-[10px] font-bold tracking-wider text-[#6e8a8d] uppercase">
                    {label('demoEntry')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'super-admin', label: 'Super Administrator', email: 'super.admin@sios.odisha.gov.in' },
                      { id: 'state-nodal', label: 'State Department Officer', email: 'state.officer@sios.odisha.gov.in' },
                      { id: 'district-nodal', label: 'District Administrator', email: 'district.admin@sios.odisha.gov.in' },
                      { id: 'block-nodal', label: 'Block Administrator', email: 'block.admin@sios.odisha.gov.in' },
                      { id: 'school', label: 'SIOS Centre Administrator', email: 'sios.centre@sios.odisha.gov.in' },
                      { id: 'teacher', label: 'Teacher', email: 'sios.teacher@sios.odisha.gov.in' },
                      { id: 'student', label: 'Student', email: 'student@sios.odisha.gov.in' },
                      { id: 'content-creator', label: 'Content Administrator', email: 'content.admin@sios.odisha.gov.in' },
                      { id: 'academic-reviewer', label: 'Content Reviewer/Approver', email: 'content.reviewer@sios.odisha.gov.in' },
                      { id: 'assessment-admin', label: 'Assessment Administrator', email: 'assessment.admin@sios.odisha.gov.in' },
                      { id: 'helpdesk', label: 'Helpdesk Executive', email: 'helpdesk@sios.odisha.gov.in' },
                      { id: 'tech-support', label: 'Technical Support Administrator', email: 'tech.support@sios.odisha.gov.in' },
                      { id: 'auditor', label: 'System Auditor', email: 'auditor@sios.odisha.gov.in' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={submitting}
                        onClick={async () => {
                          const role = getRoleById(item.id)
                          setAuthError('')
                          setSubmitting(true)
                          try {
                            const user = await loginAuth(item.email, 'Sios@1234')
                            setAuthUser(user)
                            notify(`Signed in as ${user.displayName}`)
                            go(`${role.base}/dashboard`)
                            return
                          } catch {
                            // Fallback to offline demo view if backend is unreachable
                          } finally {
                            setSubmitting(false)
                          }
                          enterDemo(role.id)
                          go(`${role.base}/dashboard`)
                        }}
                        className="rounded-lg border border-[#dcebe6] bg-[#f6fbf9] px-2.5 py-1 text-[11px] font-semibold text-[#087ea4] hover:bg-[#e7f6f1] disabled:opacity-50"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
                )}
              </>
            )}
          </div>

          <div className="auth-legal">
            <span>{ui('ui.2026-shikshiva-ai-tutor')}</span>
            <span>
              <button onClick={() => go('/privacy')}>{ui('ui.privacy')}</button>
              <button onClick={() => go('/terms')}>{label('terms')}</button>
              <button onClick={() => go('/demo')}>{ui('ui.help')}</button>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
