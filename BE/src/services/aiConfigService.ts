import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { prisma } from '../lib/prisma.js'

const TTS_CACHE_DIR = path.resolve('data', 'cache', 'tts')
mkdirSync(TTS_CACHE_DIR, { recursive: true })
const ttsMemoryCache = new Map<string, { buffer: Buffer; contentType: string; provider: string }>()

export type AiProviderKey =
  | 'GEMINI'
  | 'OPENAI'
  | 'OPENROUTER'
  | 'ANTHROPIC'
  | 'ELEVENLABS'
  | 'SARVAM'
  | 'DEEPGRAM'
  | 'OLLAMA'
  | 'CUSTOM'
export type AiServiceType = 'TUTOR_LLM' | 'ASR' | 'TTS' | 'EMBEDDING'

export interface AiProviderCatalogEntry {
  provider: AiProviderKey
  label: string
  requiresKey: boolean
  defaultBaseUrl: string
  models: string[]
}

export const AI_PROVIDER_CATALOG: AiProviderCatalogEntry[] = [
  {
    provider: 'GEMINI',
    label: 'Google Gemini',
    requiresKey: true,
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    models: ['gemini-3.1-flash-lite-preview', 'gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3-flash-preview'],
  },
  {
    provider: 'OPENAI',
    label: 'OpenAI',
    requiresKey: true,
    defaultBaseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1', 'whisper-1', 'tts-1'],
  },
  {
    provider: 'OPENROUTER',
    label: 'OpenRouter',
    requiresKey: true,
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    models: [
      'google/gemini-2.0-flash-001',
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-sonnet',
      'meta-llama/llama-3.3-70b-instruct',
    ],
  },
  {
    provider: 'ANTHROPIC',
    label: 'Anthropic Claude',
    requiresKey: true,
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    models: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022'],
  },
  {
    provider: 'ELEVENLABS',
    label: 'ElevenLabs (Neural Voice / TTS)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.elevenlabs.io/v1',
    models: ['eleven_multilingual_v2', 'eleven_turbo_v2_5', 'eleven_flash_v2_5'],
  },
  {
    provider: 'SARVAM',
    label: 'Sarvam AI (Odia / Hindi / Indian TTS)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.sarvam.ai',
    models: ['bulbul:v2', 'bulbul:v1'],
  },
  {
    provider: 'DEEPGRAM',
    label: 'Deepgram Aura (Fast Neural TTS)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.deepgram.com/v1',
    models: ['aura-asteria-en', 'aura-luna-en', 'aura-orion-en'],
  },
  {
    provider: 'OLLAMA',
    label: 'Ollama (Local / On-Prem)',
    requiresKey: false,
    defaultBaseUrl: 'http://127.0.0.1:11434/v1',
    models: ['llama3.2', 'qwen2.5:7b', 'mistral', 'gemma2:9b'],
  },
  {
    provider: 'CUSTOM',
    label: 'Custom OpenAI-Compatible',
    requiresKey: false,
    defaultBaseUrl: '',
    models: [],
  },
]

function getEncryptionKey(): Buffer {
  const secret =
    process.env.AI_CONFIG_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    'sios-odisha-default-ai-config-key'
  return createHash('sha256').update(secret).digest()
}

export function encryptSecret(plain: string): string {
  const key = getEncryptionKey()
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`
}

export function decryptSecret(stored: string | null | undefined): string {
  if (!stored) return ''
  const parts = stored.split(':')
  if (parts.length !== 3) return ''
  try {
    const key = getEncryptionKey()
    const iv = Buffer.from(parts[0], 'hex')
    const tag = Buffer.from(parts[1], 'hex')
    const data = Buffer.from(parts[2], 'hex')
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
  } catch {
    return ''
  }
}

export function maskSecret(stored: string | null | undefined): string {
  const plain = decryptSecret(stored)
  if (!plain) return ''
  if (plain.length <= 6) return '••••••'
  return `${plain.slice(0, 4)}••••${plain.slice(-4)}`
}

export interface SafeAiProviderConfig {
  id: string
  name: string
  provider: string
  serviceType: string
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
  lastTestStatus: string | null
  lastTestMessage: string | null
  createdAt: string
  updatedAt: string
}

export function serializeAiConfig(row: {
  id: string
  name: string
  provider: string
  serviceType: string
  model: string
  baseUrl: string | null
  apiKeyEncrypted: string | null
  temperature: number
  maxTokens: number
  systemPrompt: string | null
  isActive: boolean
  status: string
  lastTestedAt: Date | null
  lastTestStatus: string | null
  lastTestMessage: string | null
  createdAt: Date
  updatedAt: Date
}): SafeAiProviderConfig {
  return {
    id: row.id,
    name: row.name,
    provider: row.provider,
    serviceType: row.serviceType,
    model: row.model,
    baseUrl: row.baseUrl,
    hasApiKey: Boolean(row.apiKeyEncrypted),
    apiKeyMasked: maskSecret(row.apiKeyEncrypted),
    temperature: row.temperature,
    maxTokens: row.maxTokens,
    systemPrompt: row.systemPrompt,
    isActive: row.isActive,
    status: row.status,
    lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
    lastTestStatus: row.lastTestStatus,
    lastTestMessage: row.lastTestMessage,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export interface AiRuntimeConfig {
  provider: AiProviderKey
  model: string
  baseUrl: string
  apiKey: string
  temperature: number
  maxTokens: number
  systemPrompt: string | null
  source: 'database' | 'env'
}

export async function getActiveAiRuntimeConfig(
  serviceType: AiServiceType = 'TUTOR_LLM',
): Promise<AiRuntimeConfig | null> {
  const row = await prisma.aiProviderConfig.findFirst({
    where: { serviceType, isActive: true, status: 'ACTIVE' },
    orderBy: { updatedAt: 'desc' },
  })
  if (row) {
    const apiKey = decryptSecret(row.apiKeyEncrypted)
    const entry = AI_PROVIDER_CATALOG.find((c) => c.provider === row.provider)
    const requiresKey = entry?.requiresKey ?? true
    if (!requiresKey || apiKey) {
      return {
        provider: row.provider as AiProviderKey,
        model: row.model,
        baseUrl: (row.baseUrl?.trim() || entry?.defaultBaseUrl || '').replace(/\/+$/, ''),
        apiKey,
        temperature: row.temperature,
        maxTokens: row.maxTokens,
        systemPrompt: row.systemPrompt,
        source: 'database',
      }
    }
  }

  // Fallback to environment variables
  if (serviceType === 'TUTOR_LLM') {
    const geminiKey = process.env.GEMINI_API_KEY?.trim()
    if (geminiKey) {
      return {
        provider: 'GEMINI',
        model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        apiKey: geminiKey,
        temperature: 0.4,
        maxTokens: 2048,
        systemPrompt: null,
        source: 'env',
      }
    }
    const openaiKey = process.env.OPENAI_API_KEY?.trim()
    if (openaiKey) {
      return {
        provider: 'OPENAI',
        model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: openaiKey,
        temperature: 0.4,
        maxTokens: 2048,
        systemPrompt: null,
        source: 'env',
      }
    }
  }
  return null
}

export async function testAiProviderConnection(id: string): Promise<{
  ok: boolean
  latencyMs: number
  message: string
  config: SafeAiProviderConfig
}> {
  const row = await prisma.aiProviderConfig.findUnique({ where: { id } })
  if (!row) {
    throw new Error('AI provider configuration not found')
  }
  const entry = AI_PROVIDER_CATALOG.find((c) => c.provider === row.provider)
  const apiKey = decryptSecret(row.apiKeyEncrypted)
  const baseUrl = (row.baseUrl?.trim() || entry?.defaultBaseUrl || '').replace(/\/+$/, '')

  if ((entry?.requiresKey ?? true) && !apiKey) {
    const updated = await prisma.aiProviderConfig.update({
      where: { id },
      data: {
        lastTestedAt: new Date(),
        lastTestStatus: 'FAILED',
        lastTestMessage: 'API key is missing',
      },
    })
    return { ok: false, latencyMs: 0, message: 'API key is missing', config: serializeAiConfig(updated) }
  }

  const start = Date.now()
  let ok = false
  let message = ''
  try {
    if (row.provider === 'GEMINI') {
      const isTts = row.serviceType === 'TTS' || /tts/i.test(row.model)
      const bodyPayload = isTts
        ? {
            contents: [{ parts: [{ text: 'Hello' }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: row.systemPrompt?.trim() || 'Kore' } } },
            },
          }
        : {
            contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
            generationConfig: { maxOutputTokens: 8 },
          }
      const res = await fetch(
        `${baseUrl}/models/${encodeURIComponent(row.model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        },
      )
      ok = res.ok
      message = res.ok ? `Connected to ${row.model}` : `HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`
    } else if (row.provider === 'ELEVENLABS') {
      const res = await fetch(`${baseUrl}/voices`, {
        method: 'GET',
        headers: { 'xi-api-key': apiKey },
      })
      ok = res.ok
      message = res.ok ? `Connected to ElevenLabs (${row.model})` : `HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`
    } else if (row.provider === 'SARVAM') {
      const res = await fetch(`${baseUrl}/text-to-speech`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-subscription-key': apiKey },
        body: JSON.stringify({
          inputs: ['Namaskar'],
          target_language_code: 'hi-IN',
          speaker: 'meera',
          model: row.model || 'bulbul:v2',
        }),
      })
      ok = res.ok
      message = res.ok ? `Connected to Sarvam AI (${row.model})` : `HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`
    } else if (row.provider === 'DEEPGRAM') {
      const res = await fetch(`${baseUrl}/speak?model=${encodeURIComponent(row.model || 'aura-asteria-en')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Token ${apiKey}` },
        body: JSON.stringify({ text: 'OK' }),
      })
      ok = res.ok
      message = res.ok ? `Connected to Deepgram Aura (${row.model})` : `HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`
    } else if (row.provider === 'ANTHROPIC') {
      const res = await fetch(`${baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: row.model,
          max_tokens: 8,
          messages: [{ role: 'user', content: 'Reply with OK' }],
        }),
      })
      ok = res.ok
      message = res.ok ? `Connected to ${row.model}` : `HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`
    } else {
      // OpenAI, OpenRouter, Ollama, Custom (OpenAI-compatible)
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: row.model,
          max_tokens: 8,
          messages: [{ role: 'user', content: 'Reply with OK' }],
        }),
      })
      ok = res.ok
      message = res.ok ? `Connected to ${row.model}` : `HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`
    }
  } catch (err) {
    ok = false
    message = err instanceof Error ? err.message : 'Connection failed'
  }
  const latencyMs = Date.now() - start

  const updated = await prisma.aiProviderConfig.update({
    where: { id },
    data: {
      lastTestedAt: new Date(),
      lastTestStatus: ok ? 'OK' : 'FAILED',
      lastTestMessage: message,
    },
  })

  return { ok, latencyMs, message, config: serializeAiConfig(updated) }
}

/**
 * Synthesizes natural neural speech using the active TTS provider (ElevenLabs or OpenAI).
 * Returns null if no TTS provider is configured so the UI can cleanly fall back to browser speechSynthesis.
 */
export async function synthesizeTutorSpeech(
  text: string,
  opts?: { voiceGender?: 'FEMALE' | 'MALE' | 'AUTO'; voiceId?: string; speed?: number },
): Promise<{ buffer: Buffer; contentType: string; provider: string } | null> {
  const runtime = await getActiveAiRuntimeConfig('TTS')
  if (!runtime || !runtime.apiKey) return null

  const cleanText = text.replace(/[*_`#]+/g, '').trim().slice(0, 1500)
  if (!cleanText) return null

  // Instant TTS cache (<10ms on repeat clicks, survives restarts via disk cache)
  const cacheKey = createHash('sha256')
    .update(`${runtime.provider}|${runtime.model}|${opts?.voiceGender ?? 'FEMALE'}|${opts?.speed ?? 0.95}|${cleanText}`)
    .digest('hex')
  const memHit = ttsMemoryCache.get(cacheKey)
  if (memHit) return { ...memHit, provider: `${memHit.provider} (cached)` }
  const diskAudioPath = path.join(TTS_CACHE_DIR, `${cacheKey}.bin`)
  const diskMetaPath = path.join(TTS_CACHE_DIR, `${cacheKey}.json`)
  if (existsSync(diskAudioPath) && existsSync(diskMetaPath)) {
    try {
      const [buffer, metaRaw] = await Promise.all([readFile(diskAudioPath), readFile(diskMetaPath, 'utf8')])
      const meta = JSON.parse(metaRaw) as { contentType: string; provider: string }
      const entry = { buffer, contentType: meta.contentType, provider: meta.provider }
      ttsMemoryCache.set(cacheKey, entry)
      return { ...entry, provider: `${meta.provider} (cached)` }
    } catch {
      // ignore corrupt cache file and re-synthesize
    }
  }

  const saveAndReturn = (entry: { buffer: Buffer; contentType: string; provider: string }) => {
    if (ttsMemoryCache.size > 100) {
      const oldest = ttsMemoryCache.keys().next().value
      if (oldest) ttsMemoryCache.delete(oldest)
    }
    ttsMemoryCache.set(cacheKey, entry)
    void writeFile(diskAudioPath, entry.buffer).catch(() => undefined)
    void writeFile(diskMetaPath, JSON.stringify({ contentType: entry.contentType, provider: entry.provider })).catch(() => undefined)
    return entry
  }

  if (runtime.provider === 'GEMINI') {
    const voiceName =
      runtime.systemPrompt?.trim() || (opts?.voiceGender === 'MALE' ? 'Charon' : 'Kore')
    const res = await fetch(
      `${runtime.baseUrl}/models/${encodeURIComponent(runtime.model || 'gemini-2.5-flash-preview-tts')}:generateContent?key=${encodeURIComponent(runtime.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: cleanText }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
      },
    )
    if (!res.ok) return null
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>
        }
      }>
    }
    const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData
    if (!inline?.data) return null
    const raw = Buffer.from(inline.data, 'base64')
    // Gemini returns raw 16-bit PCM (audio/L16;rate=24000) — wrap in a standard 44-byte WAV header
    if (inline.mimeType && /L16|pcm/i.test(inline.mimeType)) {
      const rateMatch = /rate=(\d+)/i.exec(inline.mimeType)
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000
      const header = Buffer.alloc(44)
      header.write('RIFF', 0)
      header.writeUInt32LE(36 + raw.length, 4)
      header.write('WAVE', 8)
      header.write('fmt ', 12)
      header.writeUInt32LE(16, 16)
      header.writeUInt16LE(1, 20)
      header.writeUInt16LE(1, 22)
      header.writeUInt32LE(sampleRate, 24)
      header.writeUInt32LE(sampleRate * 2, 28)
      header.writeUInt16LE(2, 32)
      header.writeUInt16LE(16, 34)
      header.write('data', 36)
      header.writeUInt32LE(raw.length, 40)
      return saveAndReturn({ buffer: Buffer.concat([header, raw]), contentType: 'audio/wav', provider: 'gemini-tts' })
    }
    return saveAndReturn({ buffer: raw, contentType: inline.mimeType || 'audio/wav', provider: 'gemini-tts' })
  }

  if (runtime.provider === 'ELEVENLABS') {
    // Default multilingual ElevenLabs voices (Rachel = warm female, Adam = clear male)
    const defaultVoiceId =
      opts?.voiceId?.trim() ||
      (runtime.systemPrompt?.trim() && /^[A-Za-z0-9]{15,30}$/.test(runtime.systemPrompt.trim())
        ? runtime.systemPrompt.trim()
        : opts?.voiceGender === 'MALE'
          ? 'pNInz6obpgDQGcFmaJgB'
          : '21m00Tcm4TlvDq8ikWAM')
    const res = await fetch(`${runtime.baseUrl}/text-to-speech/${encodeURIComponent(defaultVoiceId)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': runtime.apiKey,
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: cleanText,
        model_id: runtime.model || 'eleven_multilingual_v2',
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
    })
    if (!res.ok) return null
    const arr = await res.arrayBuffer()
    return saveAndReturn({ buffer: Buffer.from(arr), contentType: 'audio/mpeg', provider: 'elevenlabs' })
  }

  if (runtime.provider === 'SARVAM') {
    const speaker = runtime.systemPrompt?.trim() || (opts?.voiceGender === 'MALE' ? 'arvind' : 'meera')
    const res = await fetch(`${runtime.baseUrl}/text-to-speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': runtime.apiKey,
      },
      body: JSON.stringify({
        inputs: [cleanText],
        target_language_code: 'hi-IN',
        speaker,
        model: runtime.model || 'bulbul:v2',
      }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { audios?: string[] }
    const b64 = data.audios?.[0]
    if (!b64) return null
    return saveAndReturn({ buffer: Buffer.from(b64, 'base64'), contentType: 'audio/wav', provider: 'sarvam' })
  }

  if (runtime.provider === 'DEEPGRAM') {
    const model = runtime.model || (opts?.voiceGender === 'MALE' ? 'aura-orion-en' : 'aura-asteria-en')
    const res = await fetch(`${runtime.baseUrl}/speak?model=${encodeURIComponent(model)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${runtime.apiKey}`,
      },
      body: JSON.stringify({ text: cleanText }),
    })
    if (!res.ok) return null
    const arr = await res.arrayBuffer()
    return saveAndReturn({ buffer: Buffer.from(arr), contentType: 'audio/mpeg', provider: 'deepgram' })
  }

  if (runtime.provider === 'OPENAI') {
    const voice = opts?.voiceGender === 'MALE' ? 'onyx' : 'nova'
    const res = await fetch(`${runtime.baseUrl}/audio/speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${runtime.apiKey}`,
      },
      body: JSON.stringify({
        model: runtime.model || 'tts-1',
        voice,
        input: cleanText,
        speed: Math.min(1.5, Math.max(0.6, opts?.speed ?? 0.95)),
      }),
    })
    if (!res.ok) return null
    const arr = await res.arrayBuffer()
    return saveAndReturn({ buffer: Buffer.from(arr), contentType: 'audio/mpeg', provider: 'openai' })
  }

  return null
}

/**
 * Queries the provider API live using the given (or stored) API key to return available models.
 */
export async function fetchLiveProviderModels(params: {
  provider: string
  apiKey?: string
  configId?: string
  baseUrl?: string
}): Promise<{ ok: boolean; models: string[]; error?: string }> {
  const catalogEntry = AI_PROVIDER_CATALOG.find((c) => c.provider === params.provider)
  const baseUrl = (params.baseUrl?.trim() || catalogEntry?.defaultBaseUrl || '').replace(/\/+$/, '')

  let apiKey = params.apiKey?.trim() || ''
  if (!apiKey && params.configId) {
    const existing = await prisma.aiProviderConfig.findUnique({ where: { id: params.configId } })
    if (existing?.apiKeyEncrypted) apiKey = decryptSecret(existing.apiKeyEncrypted)
  }

  if (catalogEntry?.requiresKey && !apiKey) {
    return { ok: false, models: [], error: 'Enter an API key first to load live models.' }
  }

  try {
    if (params.provider === 'GEMINI') {
      const res = await fetch(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`)
      if (!res.ok) return { ok: false, models: [], error: `Gemini API ${res.status}` }
      const data = (await res.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>
      }
      const list = (data.models ?? [])
        .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
        .map((m) => (m.name ?? '').replace(/^models\//, ''))
        .filter(Boolean)
        .sort()
      return { ok: true, models: list }
    }

    if (params.provider === 'ELEVENLABS') {
      const res = await fetch(`${baseUrl}/models`, { headers: { 'xi-api-key': apiKey } })
      if (!res.ok) return { ok: false, models: [], error: `ElevenLabs API ${res.status}` }
      const data = (await res.json()) as Array<{ model_id?: string }>
      const list = (Array.isArray(data) ? data : []).map((m) => m.model_id ?? '').filter(Boolean)
      return { ok: true, models: list.length ? list : catalogEntry?.models ?? [] }
    }

    if (params.provider === 'ANTHROPIC') {
      const res = await fetch(`${baseUrl}/models`, {
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      })
      if (!res.ok) return { ok: false, models: [], error: `Anthropic API ${res.status}` }
      const data = (await res.json()) as { data?: Array<{ id?: string }> }
      const list = (data.data ?? []).map((m) => m.id ?? '').filter(Boolean).sort()
      return { ok: true, models: list }
    }

    if (params.provider === 'SARVAM' || params.provider === 'DEEPGRAM') {
      return { ok: true, models: catalogEntry?.models ?? [] }
    }

    // OPENAI, OPENROUTER, OLLAMA, CUSTOM (OpenAI-compatible /models)
    const headers: Record<string, string> = {}
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`
    const res = await fetch(`${baseUrl}/models`, { headers })
    if (!res.ok) return { ok: false, models: [], error: `${params.provider} API ${res.status}` }
    const data = (await res.json()) as { data?: Array<{ id?: string }> }
    const list = (data.data ?? []).map((m) => m.id ?? '').filter(Boolean).sort()
    return { ok: true, models: list }
  } catch (err) {
    return { ok: false, models: [], error: err instanceof Error ? err.message : 'Failed to fetch models' }
  }
}
