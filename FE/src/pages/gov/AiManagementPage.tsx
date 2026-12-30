import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Activity,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react'
import { apiDelete, apiGet, apiPatch, apiPost, getAccessToken } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'
import { TutorCharacterSettings } from '../../components/gov/TutorCharacterSettings'

interface ProviderCatalogItem {
  provider: string
  label: string
  requiresKey: boolean
  defaultBaseUrl: string
  models: string[]
}

interface AiProviderItem {
  id: string
  name: string
  provider: string
  serviceType: 'TUTOR_LLM' | 'ASR' | 'TTS' | 'EMBEDDING'
  model: string
  baseUrl: string | null
  hasApiKey: boolean
  apiKeyMasked: string
  temperature: number
  maxTokens: number
  systemPrompt: string | null
  isActive: boolean
  status: string
  lastTestedAt: string | null
  lastTestStatus: 'OK' | 'FAILED' | null
  lastTestMessage: string | null
  updatedAt: string
}

const SERVICE_OPTIONS: Array<{ value: AiProviderItem['serviceType']; label: string }> = [
  { value: 'TUTOR_LLM', label: 'AI Tutor LLM' },
  { value: 'ASR', label: 'Speech-to-Text (ASR)' },
  { value: 'TTS', label: 'Text-to-Speech (TTS)' },
  { value: 'EMBEDDING', label: 'Embeddings / RAG' },
]

export function AiManagementPage() {
  const notify = useAppStore((s) => s.notify)
  const [sectionTab, setSectionTab] = useState<'models' | 'voice' | 'characters'>('models')
  const [playingSample, setPlayingSample] = useState(false)
  const [loading, setLoading] = useState(true)
  const [catalog, setCatalog] = useState<ProviderCatalogItem[]>([])
  const [items, setItems] = useState<AiProviderItem[]>([])
  const [activeSummary, setActiveSummary] = useState<{
    provider: string
    model: string
    source: string
  } | null>(null)
  const [testingId, setTestingId] = useState<string | null>(null)

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AiProviderItem | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [liveModels, setLiveModels] = useState<string[]>([])
  const [fetchingModels, setFetchingModels] = useState(false)
  const [modelsHint, setModelsHint] = useState('')
  const [form, setForm] = useState({
    name: '',
    provider: 'GEMINI',
    serviceType: 'TUTOR_LLM' as AiProviderItem['serviceType'],
    model: 'gemini-2.0-flash',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    apiKey: '',
    temperature: 0.4,
    maxTokens: 2048,
    systemPrompt: '',
    isActive: true,
  })

  const loadConfigs = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiGet<{
        ok: true
        catalog: ProviderCatalogItem[]
        items: AiProviderItem[]
        activeTutorSummary: { provider: string; model: string; source: string } | null
      }>('/api/ai/tutor/config')
      setCatalog(res.catalog ?? [])
      setItems(res.items ?? [])
      setActiveSummary(res.activeTutorSummary ?? null)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load AI configuration')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    void loadConfigs()
  }, [loadConfigs])

  const selectedCatalog = catalog.find((c) => c.provider === form.provider)

  const openCreate = () => {
    const def = catalog[0]
    setEditing(null)
    setShowKey(false)
    setForm({
      name: '',
      provider: def?.provider ?? 'GEMINI',
      serviceType: 'TUTOR_LLM',
      model: def?.models[0] ?? 'gemini-2.0-flash',
      baseUrl: def?.defaultBaseUrl ?? '',
      apiKey: '',
      temperature: 0.4,
      maxTokens: 2048,
      systemPrompt: '',
      isActive: items.length === 0,
    })
    setModalOpen(true)
  }

  const openEdit = (item: AiProviderItem) => {
    setEditing(item)
    setShowKey(false)
    setForm({
      name: item.name,
      provider: item.provider,
      serviceType: item.serviceType,
      model: item.model,
      baseUrl: item.baseUrl ?? '',
      apiKey: '',
      temperature: item.temperature,
      maxTokens: item.maxTokens,
      systemPrompt: item.systemPrompt ?? '',
      isActive: item.isActive,
    })
    setModalOpen(true)
  }

  const fetchModelsForForm = async (provider: string, apiKey: string, configId?: string) => {
    const trimmedKey = apiKey.trim()
    const entry = catalog.find((c) => c.provider === provider)
    if (entry?.requiresKey && !trimmedKey && !configId) {
      setLiveModels([])
      setModelsHint('Paste your API key to load models dynamically.')
      return
    }
    setFetchingModels(true)
    setModelsHint('Fetching live models…')
    try {
      const res = await apiPost<{ ok: boolean; models: string[]; error?: string }>(
        '/api/ai/tutor/config/fetch-models',
        { provider, apiKey: trimmedKey || undefined, configId },
      )
      if (res.ok && res.models.length > 0) {
        setLiveModels(res.models)
        setModelsHint(`${res.models.length} live models loaded`)
        setForm((f) => ({
          ...f,
          model: res.models.includes(f.model) ? f.model : res.models[0],
        }))
      } else {
        setLiveModels([])
        setModelsHint(res.error || 'No models returned.')
      }
    } catch (err) {
      setLiveModels([])
      setModelsHint(err instanceof Error ? err.message : 'Unable to load models')
    } finally {
      setFetchingModels(false)
    }
  }

  const handleSave = async () => {
    if (!form.model.trim()) {
      notify('Please paste your API key and select a model.')
      return
    }
    const label = selectedCatalog?.label ?? form.provider
    const autoName = form.name.trim() || `${label} · ${form.model.trim()}`
    setSaving(true)
    try {
      const payload = {
        name: autoName,
        provider: form.provider,
        serviceType: form.serviceType,
        model: form.model.trim(),
        baseUrl: form.baseUrl.trim() || selectedCatalog?.defaultBaseUrl || null,
        apiKey: form.apiKey.trim() || undefined,
        temperature: Number(form.temperature),
        maxTokens: Number(form.maxTokens),
        systemPrompt: form.systemPrompt.trim() || null,
        isActive: form.isActive,
      }
      if (editing) {
        await apiPatch(`/api/ai/tutor/config/${editing.id}`, payload)
        notify(`Updated "${autoName}"`)
      } else {
        await apiPost('/api/ai/tutor/config', payload)
        notify(`Added "${autoName}"`)
      }
      setModalOpen(false)
      await loadConfigs()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save AI configuration')
    } finally {
      setSaving(false)
    }
  }

  const handleActivate = async (item: AiProviderItem) => {
    try {
      await apiPost(`/api/ai/tutor/config/${item.id}/activate`)
      notify(`${item.name} is now active for ${item.serviceType}`)
      await loadConfigs()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to activate provider')
    }
  }

  const handleTest = async (item: AiProviderItem) => {
    setTestingId(item.id)
    try {
      const res = await apiPost<{ ok: boolean; latencyMs: number; message: string }>(
        `/api/ai/tutor/config/${item.id}/test`,
      )
      notify(res.ok ? `Connected (${res.latencyMs}ms): ${res.message}` : `Test failed: ${res.message}`)
      await loadConfigs()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Connection test failed')
    } finally {
      setTestingId(null)
    }
  }

  const handleDelete = async (item: AiProviderItem) => {
    if (!window.confirm(`Delete AI provider configuration "${item.name}"?`)) return
    try {
      await apiDelete(`/api/ai/tutor/config/${item.id}`)
      notify(`Deleted "${item.name}"`)
      await loadConfigs()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete configuration')
    }
  }

  const openCreateVoice = () => {
    const def = catalog.find((c) => c.provider === 'ELEVENLABS') ?? catalog.find((c) => c.provider === 'OPENAI') ?? catalog[0]
    setEditing(null)
    setShowKey(false)
    setForm({
      name: def?.provider === 'ELEVENLABS' ? 'ElevenLabs Neural Voice' : '',
      provider: def?.provider ?? 'ELEVENLABS',
      serviceType: 'TTS',
      model: def?.models[0] ?? 'eleven_multilingual_v2',
      baseUrl: def?.defaultBaseUrl ?? 'https://api.elevenlabs.io/v1',
      apiKey: '',
      temperature: 0.4,
      maxTokens: 2048,
      systemPrompt: '',
      isActive: true,
    })
    setModalOpen(true)
  }

  const playVoiceSample = async (gender: 'FEMALE' | 'MALE' = 'FEMALE') => {
    setPlayingSample(true)
    try {
      const token = getAccessToken()
      const res = await fetch('/api/ai/tutor/tts', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          text: 'Hello! I am your SIOS Odisha AI Tutor. Ask me anything from your study material PDFs.',
          voiceGender: gender,
          speed: 0.95,
        }),
      })
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null
        setPlayingSample(false)
        notify(err?.error || 'No voice (TTS) service configured yet. Add ElevenLabs, OpenAI TTS, Sarvam AI, or Deepgram.')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audio.onended = () => {
        URL.revokeObjectURL(url)
        setPlayingSample(false)
      }
      audio.onerror = () => {
        URL.revokeObjectURL(url)
        setPlayingSample(false)
        notify('Unable to play voice sample')
      }
      await audio.play()
    } catch {
      setPlayingSample(false)
      notify('Voice sample test failed')
    }
  }

  const modelItems = items.filter((it) => it.serviceType !== 'TTS')
  const activeModelItem = modelItems.find((it) => it.isActive) ?? modelItems[0] ?? null
  const voiceItems = items.filter((it) => it.serviceType === 'TTS')
  const activeVoiceItem = voiceItems.find((it) => it.isActive) ?? voiceItems[0] ?? null

  return (
    <div className="space-y-3">
      {/* Compact Section Switcher: AI Models & Keys | Voice Configuration | Tutor Characters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5eeec] bg-white px-3 py-2 shadow-xs">
        <div className="inline-flex rounded-lg bg-[#f3f8f7] p-0.5">
          <button
            type="button"
            onClick={() => setSectionTab('models')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              sectionTab === 'models' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AI Models &amp; Keys
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('voice')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              sectionTab === 'voice' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Voice Configuration
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('characters')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              sectionTab === 'characters' ? 'bg-white text-[#0B7A75] shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tutor Characters
          </button>
        </div>
        {sectionTab === 'models' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadConfigs()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={13} />
            </button>
            {activeModelItem ? (
              <button
                type="button"
                onClick={() => openEdit(activeModelItem)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096662]"
              >
                <Pencil size={13} /> Change Provider
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096662]"
              >
                <Plus size={14} /> Add AI Provider
              </button>
            )}
          </div>
        )}
        {sectionTab === 'voice' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={playingSample}
              onClick={() => void playVoiceSample('FEMALE')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dcebe6] bg-[#f4faf9] px-3 py-1.5 text-xs font-semibold text-[#0B7A75] hover:bg-[#e5f5f1] disabled:opacity-50"
            >
              <Volume2 size={13} /> {playingSample ? 'Playing…' : 'Test Active Voice'}
            </button>
            {activeVoiceItem ? (
              <button
                type="button"
                onClick={() => openEdit(activeVoiceItem)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096662]"
              >
                <Pencil size={13} /> Change Voice Service
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateVoice}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096662]"
              >
                <Plus size={14} /> Add Voice Service
              </button>
            )}
          </div>
        )}
      </div>

      {sectionTab === 'voice' && (
        <div className="space-y-3">
          {/* Active Voice Summary */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-[#e5eeec] bg-white p-3 shadow-xs">
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Active Voice Engine</div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {activeVoiceItem ? `${activeVoiceItem.provider} · ${activeVoiceItem.model}` : 'Not Configured'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {activeVoiceItem ? 'Neural audio + live waveform lip-sync' : 'Add & activate a TTS service below (no fallback)'}
              </div>
            </div>
            <div className="rounded-xl border border-[#e5eeec] bg-white p-3 shadow-xs">
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Configured Voice Services</div>
              <div className="mt-1 font-[Manrope] text-xl font-extrabold text-[#0B7A75]">{voiceItems.length}</div>
              <div className="text-[11px] text-slate-500">Synced live from AI Models &amp; Keys</div>
            </div>
            <div className="rounded-xl border border-[#e5eeec] bg-white p-3 shadow-xs">
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Supported Voice Providers</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {['ElevenLabs', 'OpenAI TTS', 'Sarvam AI', 'Deepgram Aura'].map((p) => (
                  <span key={p} className="rounded bg-[#eef8f6] px-1.5 py-0.5 text-[10px] font-semibold text-[#0B7A75]">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* All Added TTS / Voice Services */}
          <div className="overflow-hidden rounded-xl border border-[#e5eeec] bg-white shadow-xs">
            {loading ? (
              <div className="py-10 text-center text-xs text-slate-500">Loading voice services…</div>
            ) : voiceItems.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Volume2 size={26} className="mx-auto text-slate-300" />
                <div className="mt-2 text-sm font-bold text-slate-800">No Voice Service Configured Yet</div>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                  Browser fallback is disabled. Add and activate <strong>ElevenLabs</strong>, <strong>OpenAI TTS</strong>,{' '}
                  <strong>Sarvam AI (Odia/Hindi)</strong>, or <strong>Deepgram Aura</strong> for live AI Tutor voice.
                </p>
                <button
                  type="button"
                  onClick={openCreateVoice}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus size={13} /> Add ElevenLabs / Voice Service
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {voiceItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{item.name}</span>
                        <span className="rounded bg-[#eef8f6] px-2 py-0.5 text-[10px] font-bold text-[#0B7A75]">
                          {item.provider}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                          {item.model}
                        </span>
                        {item.isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 size={10} /> Active Voice
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Inactive
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span>Key: {item.hasApiKey ? item.apiKeyMasked : 'Not set'}</span>
                        {item.provider === 'ELEVENLABS' && (
                          <span>
                            Voice ID:{' '}
                            <code className="rounded bg-slate-100 px-1 py-0.5 text-[10px] text-slate-700">
                              {item.systemPrompt?.trim() || 'Default (Rachel / Adam)'}
                            </code>
                          </span>
                        )}
                        {item.lastTestStatus && (
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              item.lastTestStatus === 'OK' ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {item.lastTestStatus === 'OK' ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                            {item.lastTestMessage || item.lastTestStatus}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={testingId === item.id}
                        onClick={() => void handleTest(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Activity size={12} /> {testingId === item.id ? 'Testing…' : 'Test'}
                      </button>
                      {!item.isActive && (
                        <button
                          type="button"
                          onClick={() => void handleActivate(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0B7A75] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#096662]"
                        >
                          <Zap size={12} /> Set Active
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        title="Edit"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {sectionTab === 'characters' && <TutorCharacterSettings />}

      {sectionTab === 'models' && (
        <>
      {/* Live Status Summary */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e5eeec] bg-white p-3 shadow-xs">
          <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Active AI Tutor</div>
          <div className="mt-1 text-sm font-bold text-slate-900">
            {activeSummary ? `${activeSummary.provider} · ${activeSummary.model}` : 'Fallback Engine (No Key)'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {activeSummary ? `Source: ${activeSummary.source === 'database' ? 'Database Config' : '.env'}` : 'Add & activate a key below'}
          </div>
        </div>
        <div className="rounded-xl border border-[#e5eeec] bg-white p-3 shadow-xs">
          <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Configured Providers</div>
          <div className="mt-1 font-[Manrope] text-xl font-extrabold text-[#0B7A75]">{modelItems.length}</div>
          <div className="text-[11px] text-slate-500">Encrypted with AES-256-GCM</div>
        </div>
        <div className="rounded-xl border border-[#e5eeec] bg-white p-3 shadow-xs">
          <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Supported Services</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {['Gemini', 'OpenAI', 'OpenRouter', 'Claude', 'Ollama'].map((p) => (
              <span key={p} className="rounded bg-[#eef8f6] px-1.5 py-0.5 text-[10px] font-semibold text-[#0B7A75]">
                {p}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Providers List */}
      <div className="overflow-hidden rounded-xl border border-[#e5eeec] bg-white shadow-xs">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading AI configurations…</div>
        ) : modelItems.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <KeyRound size={26} className="mx-auto text-slate-300" />
            <div className="mt-2 text-sm font-bold text-slate-800">No AI Providers Configured Yet</div>
            <p className="mt-1 text-xs text-slate-500">
              Add Google Gemini, OpenAI, OpenRouter, Anthropic Claude, or a local Ollama model to power AI Tutor.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus size={13} /> Add First Provider
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {modelItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-slate-50/70"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{item.name}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                      {item.provider}
                    </span>
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                      {item.serviceType}
                    </span>
                    {item.isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <CheckCircle2 size={10} /> Active
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span>
                      Model: <strong className="font-mono text-slate-700">{item.model}</strong>
                    </span>
                    <span>
                      Key:{' '}
                      <strong className="font-mono text-slate-700">
                        {item.hasApiKey ? item.apiKeyMasked : 'Not set'}
                      </strong>
                    </span>
                    <span>Temp: {item.temperature}</span>
                    <span>Max Tokens: {item.maxTokens}</span>
                  </div>
                  {item.lastTestStatus && (
                    <div
                      className={`mt-1 inline-flex items-center gap-1 text-[10px] font-medium ${
                        item.lastTestStatus === 'OK' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {item.lastTestStatus === 'OK' ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                      {item.lastTestMessage}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {!item.isActive && (
                    <button
                      type="button"
                      onClick={() => void handleActivate(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-2.5 py-1 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                    >
                      <Zap size={11} /> Set Active
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={testingId === item.id}
                    onClick={() => void handleTest(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Activity size={11} /> {testingId === item.id ? 'Testing…' : 'Test'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                    title="Edit"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                    title="Delete"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
        </>
      )}

      {/* Add / Edit Modal (shared across AI Models & Keys + Voice Configuration tabs) */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                <h3 className="text-sm font-bold text-slate-900">
                  {editing ? 'Edit AI Provider' : 'Add AI Provider'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 overflow-y-auto px-5 py-4 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Service Type</label>
                    <select
                      value={form.serviceType}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          serviceType: e.target.value as AiProviderItem['serviceType'],
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 outline-none focus:border-[#0B7A75]"
                    >
                      {SERVICE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Provider</label>
                    <select
                      value={form.provider}
                      onChange={(e) => {
                        const nextProvider = e.target.value
                        const next = catalog.find((c) => c.provider === nextProvider)
                        setForm((f) => ({
                          ...f,
                          provider: nextProvider,
                          baseUrl: next?.defaultBaseUrl ?? '',
                          model: next?.models[0] ?? '',
                        }))
                        setLiveModels([])
                        setModelsHint('')
                        if (form.apiKey.trim() || !next?.requiresKey) {
                          void fetchModelsForForm(nextProvider, form.apiKey, editing?.id)
                        }
                      }}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 outline-none focus:border-[#0B7A75]"
                    >
                      {catalog.map((c) => (
                        <option key={c.provider} value={c.provider}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    API Key {editing?.hasApiKey ? '(leave blank to keep saved key)' : selectedCatalog?.requiresKey ? '*' : '(optional)'}
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={form.apiKey}
                        onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                        onBlur={() => {
                          if (form.apiKey.trim() || editing?.hasApiKey) {
                            void fetchModelsForForm(form.provider, form.apiKey, editing?.id)
                          }
                        }}
                        placeholder={editing?.hasApiKey ? editing.apiKeyMasked : 'Paste API key…'}
                        className="h-9 w-full rounded-lg border border-slate-200 pr-9 pl-3 font-mono outline-none focus:border-[#0B7A75]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((v) => !v)}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={fetchingModels}
                      onClick={() => void fetchModelsForForm(form.provider, form.apiKey, editing?.id)}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#dcebe6] bg-[#f4faf9] px-3 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#e5f5f1] disabled:opacity-50"
                    >
                      <RefreshCw size={12} className={fetchingModels ? 'animate-spin' : ''} />
                      {fetchingModels ? 'Loading…' : 'Load Models'}
                    </button>
                  </div>
                  {modelsHint && (
                    <div className="mt-1 text-[10.5px] text-slate-500">{modelsHint}</div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Model *</label>
                  <select
                    value={form.model}
                    onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono outline-none focus:border-[#0B7A75]"
                  >
                    {!form.model && <option value="">Select model…</option>}
                    {Array.from(
                      new Set([
                        ...(liveModels.length > 0 ? liveModels : selectedCatalog?.models ?? []),
                        ...(form.model ? [form.model] : []),
                      ]),
                    ).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 pt-1 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                    className="accent-[#0B7A75]"
                  />
                  Set as active default for {form.serviceType}
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="rounded-lg bg-[#0B7A75] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#096662] disabled:opacity-50"
                >
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Provider'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
