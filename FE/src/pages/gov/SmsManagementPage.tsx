import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  History,
  Info,
  MessageSquare,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react'
import { ModuleLogDrawer } from '../../components/overlays/ModuleLogDrawer'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { apiGet, apiPost } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'

interface SmsTemplateConfig {
  id: string
  title: string
  description: string
  active: boolean
  dltTemplateId: string
  gatewayTemplateName: string
  text: string
  variablesHint: string
}

interface SmsGatewayConfig {
  enabled: boolean
  provider: 'sandbox' | 'custom_http' | 'nic_dlt'
  gatewayUsername: string
  senderId: string
  apiKey: string
  hasApiKey?: boolean
  endpointUrl: string
  serviceType: string
  entityId: string
  twoFactorEnabled: boolean
  templates: SmsTemplateConfig[]
}

interface SmsLogItem {
  id: string
  messageId: string
  template: string
  mobileMasked: string
  provider: string
  senderId: string
  messagePreview: string
  dispatchedAt: string
}

const DEFAULT_CONFIG: SmsGatewayConfig = {
  enabled: true,
  provider: 'sandbox',
  gatewayUsername: 'sios-odisha-sms',
  senderId: 'SIOSOD',
  apiKey: '',
  endpointUrl: 'https://smsgw.odisha.gov.in/api/v1/sendmsg',
  serviceType: 'singlemsg',
  entityId: '1101598760000045123',
  twoFactorEnabled: false,
  templates: [],
}

const inputCls =
  'h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none transition focus:border-[#0B7A75] focus:ring-2 focus:ring-[#0B7A75]/15'

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? 'bg-[#0B7A75]' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

export function SmsManagementPage() {
  const notify = useAppStore((s) => s.notify)

  const [subTab, setSubTab] = useState<'sms' | 'logs'>('sms')
  const [config, setConfig] = useState<SmsGatewayConfig>(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showApiKey, setShowApiKey] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [error, setError] = useState('')

  // Test SMS modal state
  const [testModalTemplate, setTestModalTemplate] = useState<SmsTemplateConfig | null>(null)
  const [testMobile, setTestMobile] = useState('')
  const [testSending, setTestSending] = useState(false)
  const [testError, setTestError] = useState('')

  // Logs state
  const [logs, setLogs] = useState<SmsLogItem[]>([])
  const [logsTotal, setLogsTotal] = useState(0)
  const [logsPage, setLogsPage] = useState(1)
  const [logsPageSize, setLogsPageSize] = useState(10)
  const [logsLoading, setLogsLoading] = useState(false)

  const loadConfig = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiGet<{ ok: boolean; config: SmsGatewayConfig }>('/api/masters/sms-config')
      if (res.config) setConfig(res.config)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load SMS configuration.')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      const res = await apiGet<{ ok: boolean; items: SmsLogItem[]; total: number }>(
        `/api/masters/sms-logs?page=${logsPage}&limit=${logsPageSize}`,
      )
      setLogs(res.items ?? [])
      setLogsTotal(res.total ?? 0)
    } catch {
      setLogs([])
    } finally {
      setLogsLoading(false)
    }
  }, [logsPage, logsPageSize])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  useEffect(() => {
    if (subTab === 'logs') {
      void loadLogs()
    }
  }, [subTab, loadLogs])

  const saveConfig = async (nextCfg: SmsGatewayConfig, toastMsg = 'SMS configuration saved.') => {
    setSaving(true)
    setError('')
    try {
      const res = await apiPost<{ ok: boolean; config: SmsGatewayConfig }>(
        '/api/masters/sms-config',
        nextCfg,
      )
      if (res.config) setConfig(res.config)
      notify(toastMsg)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save SMS configuration.')
    } finally {
      setSaving(false)
    }
  }

  const updateTemplate = (id: string, patch: Partial<SmsTemplateConfig>) => {
    setConfig((prev) => ({
      ...prev,
      templates: prev.templates.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }))
  }

  const handleToggleTemplate = (tpl: SmsTemplateConfig, active: boolean) => {
    const nextCfg: SmsGatewayConfig = {
      ...config,
      templates: config.templates.map((t) => (t.id === tpl.id ? { ...t, active } : t)),
    }
    setConfig(nextCfg)
    void saveConfig(nextCfg, `${tpl.title} ${active ? 'enabled' : 'disabled'}.`)
  }

  const handleSendTest = async () => {
    if (!testModalTemplate) return
    setTestError('')
    if (!/^[6-9][0-9]{9}$/.test(testMobile.trim())) {
      setTestError('Enter a valid 10-digit mobile number.')
      return
    }
    setTestSending(true)
    try {
      const res = await apiPost<{
        ok: boolean
        result: { messageId: string; mobileMasked: string; provider: string }
      }>('/api/masters/sms-test', {
        mobile: testMobile.trim(),
        templateId: testModalTemplate.id,
      })
      notify(
        `Test SMS (${testModalTemplate.id}) dispatched to ${res.result.mobileMasked} via ${res.result.provider}.`,
      )
      setTestModalTemplate(null)
      setTestMobile('')
      if (subTab === 'logs') void loadLogs()
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Test SMS dispatch failed.')
    } finally {
      setTestSending(false)
    }
  }

  const activeCount = config.templates.filter((t) => t.active).length

  return (
    <div className="space-y-4">
      {/* Sub-tab strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('sms')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'sms'
                ? 'bg-[#0B7A75] text-white shadow-2xs'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            SMS Gateway &amp; Templates
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                subTab === 'sms' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {activeCount} active
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'logs'
                ? 'bg-[#0B7A75] text-white shadow-2xs'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            Dispatch Logs
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void (subTab === 'sms' ? loadConfig() : loadLogs())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading || logsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setLogOpen(true)}
            title="SMS Activity & Audit Log History"
            aria-label="Open SMS Activity & Audit Log History"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B7A75] transition hover:border-[#0B7A75]/40 hover:bg-[#f4fbf9]"
          >
            <History className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {subTab === 'sms' ? (
        loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
            Loading SMS gateway configuration…
          </div>
        ) : (
          <div className="space-y-4">
            {/* Card 1: SMS Gateway Settings */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e7f6f1] text-[#0B7A75]">
                    <MessageSquare className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      SMS Gateway (SIOS Odisha / TRAI DLT)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Configure DLT gateway credentials for OTP, student USID &amp; Study Centre notifications.
                    </p>
                  </div>
                </div>
                <ToggleSwitch
                  checked={config.enabled}
                  onChange={(enabled) => setConfig((p) => ({ ...p, enabled }))}
                  label="Enable SMS Gateway"
                />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">SMS Provider</label>
                  <SelectDropdown
                    value={config.provider}
                    onChange={(val) =>
                      setConfig((p) => ({
                        ...p,
                        provider: val as SmsGatewayConfig['provider'],
                      }))
                    }
                    options={[
                      { value: 'sandbox', label: 'Sandbox / Local Log' },
                      { value: 'custom_http', label: 'Custom HTTP Gateway' },
                      { value: 'nic_dlt', label: 'NIC / TRAI DLT Gateway' },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Gateway Username
                  </label>
                  <input
                    className={inputCls}
                    value={config.gatewayUsername}
                    onChange={(e) => setConfig((p) => ({ ...p, gatewayUsername: e.target.value }))}
                    placeholder="e.g. sios-odisha-sms"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Sender ID (Header)
                  </label>
                  <input
                    className={inputCls}
                    maxLength={11}
                    value={config.senderId}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, senderId: e.target.value.toUpperCase() }))
                    }
                    placeholder="e.g. SIOSOD"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Secure Key / API Key
                  </label>
                  <div className="relative">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      className={`${inputCls} pr-9`}
                      value={config.apiKey}
                      onChange={(e) => setConfig((p) => ({ ...p, apiKey: e.target.value }))}
                      placeholder="Enter gateway bearer token or API key"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    SMS Service Type
                  </label>
                  <input
                    className={inputCls}
                    value={config.serviceType}
                    onChange={(e) => setConfig((p) => ({ ...p, serviceType: e.target.value }))}
                    placeholder="singlemsg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    API Endpoint URL
                  </label>
                  <input
                    className={inputCls}
                    value={config.endpointUrl}
                    onChange={(e) => setConfig((p) => ({ ...p, endpointUrl: e.target.value }))}
                    placeholder="https://smsgw.odisha.gov.in/api/v1/sendmsg"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    DLT Principal Entity ID
                  </label>
                  <input
                    className={inputCls}
                    value={config.entityId}
                    onChange={(e) => setConfig((p) => ({ ...p, entityId: e.target.value }))}
                    placeholder="Your DLT PE registration ID"
                  />
                </div>
              </div>

              {/* 2FA Toggle */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 text-[#0B7A75]" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Two-Factor Authentication (2FA) via Login OTP
                    </div>
                    <p className="text-[11px] text-slate-500">
                      When enabled, portal users with a registered mobile number receive a 6-digit OTP on sign-in.
                    </p>
                  </div>
                </div>
                <ToggleSwitch
                  checked={config.twoFactorEnabled}
                  onChange={(twoFactorEnabled) =>
                    setConfig((p) => ({ ...p, twoFactorEnabled }))
                  }
                  label="Toggle Login 2FA"
                />
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveConfig(config, 'SMS gateway settings saved.')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#09635f] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : 'Save Gateway Settings'}
                </button>
              </div>
            </div>

            {/* Card 2: Collapsible Notification Templates */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900">Notification Templates</h2>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {config.templates.length} events
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-teal-200/80 bg-[#f2faf8] px-3.5 py-2.5 text-xs text-[#173f4a]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0B7A75]" />
                <span>
                  Each template corresponds to a DLT-registered SMS template. Enter the Template ID from your
                  TRAI DLT portal. Disabled templates are silently skipped — no error is thrown.
                </span>
              </div>

              <div className="mt-3 space-y-2.5">
                {config.templates.map((tpl) => {
                  const isOpen = expandedId === tpl.id
                  const hasId = Boolean(tpl.dltTemplateId?.trim())
                  return (
                    <div
                      key={tpl.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white transition"
                    >
                      {/* Accordion Header */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setExpandedId(isOpen ? null : tpl.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setExpandedId(isOpen ? null : tpl.id)
                          }
                        }}
                        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <ToggleSwitch
                            checked={tpl.active}
                            onChange={(next) => handleToggleTemplate(tpl, next)}
                            label={`Toggle ${tpl.title}`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900">{tpl.title}</div>
                            <div className="truncate text-[11px] text-slate-500">{tpl.description}</div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              hasId
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {hasId ? 'ID set' : 'Not set'}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-slate-500" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-slate-500" />
                          )}
                        </div>
                      </div>

                      {/* Expanded Body */}
                      {isOpen && (
                        <div className="space-y-3 border-t border-slate-100 bg-slate-50/50 px-4 py-4">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-slate-700">
                                DLT Template ID
                              </label>
                              <input
                                className={inputCls}
                                value={tpl.dltTemplateId}
                                onChange={(e) =>
                                  updateTemplate(tpl.id, { dltTemplateId: e.target.value })
                                }
                                placeholder="e.g. 1477179488982931497"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Template Name (in gateway)
                              </label>
                              <input
                                className={inputCls}
                                value={tpl.gatewayTemplateName}
                                onChange={(e) =>
                                  updateTemplate(tpl.id, { gatewayTemplateName: e.target.value })
                                }
                                placeholder="e.g. SIOS_LOGIN_OTP"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              Template Text
                            </label>
                            <textarea
                              rows={3}
                              value={tpl.text}
                              onChange={(e) => updateTemplate(tpl.id, { text: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#0B7A75] focus:ring-2 focus:ring-[#0B7A75]/15"
                            />
                            <p className="mt-1 text-[11px] text-slate-500">
                              Variables (in order): {tpl.variablesHint}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                void saveConfig(config, `Saved "${tpl.title}" template.`)
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#09635f] disabled:opacity-50"
                            >
                              <Save className="h-3.5 w-3.5" />
                              Save Template
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTestModalTemplate(tpl)
                                setTestError('')
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Send className="h-3.5 w-3.5 text-[#0B7A75]" />
                              Test This Template
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )
      ) : (
        /* TAB 2: Dispatch Logs */
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="w-full table-auto text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-3.5 py-2.5">Dispatched At</th>
                <th className="px-3.5 py-2.5">Mobile</th>
                <th className="px-3.5 py-2.5">Template</th>
                <th className="px-3.5 py-2.5">Message Preview</th>
                <th className="px-3.5 py-2.5">Provider</th>
                <th className="px-3.5 py-2.5">Message ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logsLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Loading SMS dispatch logs…
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No SMS dispatches logged yet. Approve a student/centre or send a test SMS.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600">
                      {new Date(log.dispatchedAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-800">
                      {log.mobileMasked}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0B7A75]">
                        {log.template}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 max-w-[280px] truncate text-slate-600" title={log.messagePreview}>
                      {log.messagePreview || '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{log.provider}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-500">
                      {log.messageId}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <Pagination
            page={logsPage}
            pageSize={logsPageSize}
            total={logsTotal}
            onPageChange={setLogsPage}
            onPageSizeChange={(next) => {
              setLogsPageSize(next)
              setLogsPage(1)
            }}
            itemLabel="messages"
          />
        </div>
      )}

      {/* Test Template Modal */}
      {testModalTemplate &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setTestModalTemplate(null)
            }}
          >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Test SMS Template</h3>
                  <p className="text-[11px] text-slate-500">{testModalTemplate.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTestModalTemplate(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Recipient Mobile Number (10 digits)
                  </label>
                  <input
                    className={inputCls}
                    maxLength={10}
                    value={testMobile}
                    onChange={(e) => setTestMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 9861012301"
                  />
                  {testError && <p className="mt-1 text-[11px] font-medium text-rose-600">{testError}</p>}
                </div>
                <div className="rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">
                  <strong className="text-slate-800">Preview:</strong> {testModalTemplate.text}
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTestModalTemplate(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={testSending}
                  onClick={() => void handleSendTest()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#09635f] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {testSending ? 'Sending…' : 'Send Test SMS'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
      <ModuleLogDrawer open={logOpen} onClose={() => setLogOpen(false)} />
    </div>
  )
}
