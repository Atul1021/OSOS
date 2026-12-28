import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { History, KeyRound, Laptop, ShieldCheck, Trash2, User } from 'lucide-react'
import { Pagination } from '../../components/ui/Pagination'
import { UiCard } from '../../components/ui/primitives'
import { LANGUAGES, LANGUAGE_LABELS, t } from '../../i18n/translations'
import {
  changePasswordAuth,
  fetchLoginHistoryApi,
  fetchSessionsApi,
  revokeSessionApi,
  updateProfileApi,
  type ActiveSessionItem,
  type LoginHistoryItem,
} from '../../services/authClient'
import { useAppStore } from '../../store/useAppStore'
import type { LanguageCode } from '../../types/gov'

export function ProfileSessionsPage() {
  const authUser = useAppStore((s) => s.authUser)
  const setAuthUser = useAppStore((s) => s.setAuthUser)
  const language = useAppStore((s) => s.language)
  const setLanguage = useAppStore((s) => s.setLanguage)
  const notify = useAppStore((s) => s.notify)

  const initialParts = (authUser?.displayName ?? '').trim().split(/\s+/)
  const [firstName, setFirstName] = useState(initialParts[0] || 'SIOS')
  const [lastName, setLastName] = useState(initialParts.slice(1).join(' ') || 'User')
  const [prefLang, setPrefLang] = useState<LanguageCode>(language)
  const [savingProfile, setSavingProfile] = useState(false)

  const [sessions, setSessions] = useState<ActiveSessionItem[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)
  const [history, setHistory] = useState<LoginHistoryItem[]>([])
  const [historyTotal, setHistoryTotal] = useState(0)
  const [historyPage, setHistoryPage] = useState(1)
  const [loadingHistory, setLoadingHistory] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [savingPwd, setSavingPwd] = useState(false)

  const loadSessions = useCallback(async () => {
    if (!authUser) return
    setLoadingSessions(true)
    try {
      const list = await fetchSessionsApi()
      setSessions(list)
    } catch {
      setSessions([])
    } finally {
      setLoadingSessions(false)
    }
  }, [authUser])

  const loadHistory = useCallback(async () => {
    if (!authUser) return
    setLoadingHistory(true)
    try {
      const res = await fetchLoginHistoryApi(historyPage, 5)
      setHistory(res.items)
      setHistoryTotal(res.total)
    } catch {
      // ignore if offline
    } finally {
      setLoadingHistory(false)
    }
  }, [authUser, historyPage])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      if (authUser) {
        const updated = await updateProfileApi({ firstName, lastName, language: prefLang })
        setAuthUser({ ...authUser, ...updated })
      }
      setLanguage(prefLang)
      notify(t(prefLang, 'sios004.profileSaved'))
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save profile')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await revokeSessionApi(sessionId)
      setSessions((prev) => prev.filter((s) => s.id !== sessionId))
      notify(t(language, 'sios004.sessionRevoked'))
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to revoke session')
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    setSavingPwd(true)
    try {
      const updated = await changePasswordAuth(currentPassword, newPassword)
      if (authUser) setAuthUser({ ...authUser, ...updated })
      setCurrentPassword('')
      setNewPassword('')
      notify(t(language, 'sios004.passwordUpdated'))
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update password')
    } finally {
      setSavingPwd(false)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <UiCard>
        <div className="mb-4 flex items-start gap-2.5">
          <User className="mt-0.5 h-5 w-5 text-[#006d71]" />
          <div>
            <h3 className="text-base font-bold text-slate-900">{t(language, 'sios004.profileTitle')}</h3>
            <p className="text-xs text-slate-500">{t(language, 'sios004.profileSubtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              {t(language, 'sios004.firstName')}
              <input
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              {t(language, 'sios004.lastName')}
              <input
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-700">
            {t(language, 'sios004.preferredLanguage')}
            <select
              value={prefLang}
              onChange={(e) => setPrefLang(e.target.value as LanguageCode)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </label>

          {authUser?.roleCodes && authUser.roleCodes.length > 0 && (
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-[#006d71]" />
                Assigned Roles
              </div>
              <div className="flex flex-wrap gap-1.5">
                {authUser.roleCodes.map((rc) => (
                  <span key={rc} className="rounded bg-[#eef7f6] px-2 py-0.5 text-xs font-semibold text-[#00575a]">
                    {rc}
                  </span>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[44px] w-full rounded-lg bg-[#006d71] px-4 py-2 text-sm font-semibold text-white hover:bg-[#00575a] disabled:opacity-50 sm:w-auto"
          >
            {t(language, 'sios004.saveProfile')}
          </button>
        </form>
      </UiCard>

      <div className="space-y-4">
        <UiCard>
          <div className="mb-3 flex items-start gap-2.5">
            <Laptop className="mt-0.5 h-5 w-5 text-[#006d71]" />
            <div>
              <h3 className="text-base font-bold text-slate-900">{t(language, 'sios004.sessionsTitle')}</h3>
              <p className="text-xs text-slate-500">{t(language, 'sios004.sessionsSubtitle')}</p>
            </div>
          </div>

          {!authUser ? (
            <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
              Sign in via <code>/auth/login</code> to view and revoke active database sessions.
            </div>
          ) : loadingSessions ? (
            <div className="py-4 text-center text-xs text-slate-500">Loading active sessions...</div>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-900">
                      {s.browserName && s.osName ? `${s.browserName} · ${s.osName} (${s.deviceType ?? 'Desktop'})` : s.userAgent}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {s.ipAddress} · Last active {new Date(s.lastActivityAt ?? s.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {s.isCurrent ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                      {t(language, 'sios004.currentDevice')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRevokeSession(s.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t(language, 'sios004.revokeSession')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </UiCard>

        {authUser && (
          <UiCard>
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-[#006d71]" />
              <h3 className="text-base font-bold text-slate-900">Login History</h3>
            </div>
            {loadingHistory ? (
              <div className="py-4 text-center text-xs text-slate-500">Loading login history...</div>
            ) : history.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-500">No login history recorded yet.</div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Status</th>
                        <th className="px-3 py-2 font-semibold">Device</th>
                        <th className="px-3 py-2 font-semibold">IP</th>
                        <th className="px-3 py-2 font-semibold">Logged In</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.map((h) => (
                        <tr key={h.id}>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                h.loginStatus === 'SUCCESS'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : h.loginStatus === 'FAILED' || h.loginStatus === 'LOCKED'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {h.loginStatus}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-800">
                            {h.browserName ?? 'Browser'} · {h.osName ?? 'OS'} ({h.deviceType ?? 'Desktop'})
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{h.ipAddress ?? '—'}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                            {new Date(h.loggedInAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={historyPage}
                  pageSize={5}
                  total={historyTotal}
                  onPageChange={setHistoryPage}
                />
              </div>
            )}
          </UiCard>
        )}

        {authUser && (
          <UiCard>
            <div className="mb-3 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#006d71]" />
              <h3 className="text-base font-bold text-slate-900">{t(language, 'sios004.changePasswordTitle')}</h3>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <input
                required
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t(language, 'sios004.currentPassword')}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t(language, 'sios004.newPassword')}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={savingPwd}
                className="min-h-[44px] w-full rounded-lg bg-[#006d71] px-4 py-2 text-sm font-semibold text-white hover:bg-[#00575a] disabled:opacity-50 sm:w-auto"
              >
                {t(language, 'sios004.updatePassword')}
              </button>
            </form>
          </UiCard>
        )}
      </div>
    </div>
  )
}
