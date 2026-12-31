import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'
import {
  AI_PROVIDER_CATALOG,
  encryptSecret,
  fetchLiveProviderModels,
  getActiveAiRuntimeConfig,
  serializeAiConfig,
  synthesizeTutorSpeech,
  testAiProviderConnection,
} from '../services/aiConfigService.js'
import {
  flagDbTutorMessage,
  getDbChaptersCatalog,
  getOrCreateDbTutorSession,
  processDbTutorTurn,
  resetDbTutorSession,
} from '../services/aiTutorDbService.js'
import { getAllApprovedAssets } from '../services/assetLibraryService.js'

export const tutorRouter = Router()

tutorRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

tutorRouter.use(requireAuth)

tutorRouter.get('/chapters', async (req, res) => {
  const chapters = await getDbChaptersCatalog(req.auth?.userId)
  res.json({ ok: true, chapters })
})

tutorRouter.get('/history', async (req, res) => {
  const userId = req.auth!.userId
  const sessions = await prisma.aiTutorSession.findMany({
    where: {
      userId,
      chapterId: { not: 'earths-movement' },
      messages: { some: { role: 'student' } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 30,
    select: {
      id: true,
      chapterId: true,
      subjectName: true,
      chapterTitle: true,
      currentTopic: true,
      language: true,
      updatedAt: true,
      _count: { select: { messages: true } },
      messages: {
        where: { role: 'student' },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { text: true },
      },
    },
  })
  res.json({
    ok: true,
    items: sessions.map((s) => ({
      id: s.id,
      chapterId: s.chapterId,
      subject: s.subjectName,
      chapter: s.chapterTitle,
      topic: s.currentTopic,
      language: s.language,
      messageCount: s._count.messages,
      lastQuestion: s.messages[0]?.text ?? '',
      updatedAt: s.updatedAt,
    })),
  })
})

tutorRouter.delete('/history/:sessionId', async (req, res) => {
  const userId = req.auth!.userId
  const sessionId = String(req.params.sessionId)
  const deleted = await prisma.aiTutorSession.deleteMany({
    where: { id: sessionId, userId },
  })
  if (deleted.count === 0) {
    res.status(404).json({ ok: false, error: 'Session not found' })
    return
  }
  res.json({ ok: true })
})

tutorRouter.get('/assets', (_req, res) => {
  res.json({ ok: true, assets: getAllApprovedAssets() })
})

const ttsSchema = z.object({
  text: z.string().min(1).max(1500),
  voiceGender: z.enum(['FEMALE', 'MALE', 'AUTO']).optional().default('FEMALE'),
  speed: z.number().min(0.6).max(1.5).optional().default(0.95),
})

tutorRouter.post('/tts', async (req, res) => {
  const parsed = ttsSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid TTS payload' })
    return
  }
  try {
    const audio = await synthesizeTutorSpeech(parsed.data.text, {
      voiceGender: parsed.data.voiceGender,
      speed: parsed.data.speed,
    })
    if (!audio) {
      res.status(400).json({
        ok: false,
        code: 'TTS_NOT_CONFIGURED',
        error: 'No voice (TTS) service is configured. Please add and activate ElevenLabs, OpenAI TTS, Sarvam AI, or Deepgram in AI Management → Voice Configuration.',
      })
      return
    }
    res.setHeader('Content-Type', audio.contentType)
    res.setHeader('X-TTS-Provider', audio.provider)
    res.send(audio.buffer)
  } catch (err) {
    res.status(502).json({
      ok: false,
      code: 'TTS_PROVIDER_ERROR',
      error: err instanceof Error ? err.message : 'Voice provider synthesis failed',
    })
  }
})

tutorRouter.get('/session/:chapterId', async (req, res) => {
  const userId = req.auth!.userId
  const lang = typeof req.query.lang === 'string' ? req.query.lang : 'EN'
  const topic = typeof req.query.topic === 'string' ? req.query.topic : undefined
  const { session, provider } = await getOrCreateDbTutorSession(
    userId,
    String(req.params.chapterId),
    lang,
    topic,
  )
  res.json({ ok: true, session, provider })
})

const chatSchema = z.object({
  chapterId: z.string().min(1),
  topic: z.string().optional(),
  message: z.string().min(1).max(2000),
  language: z.string().optional().default('EN'),
})

tutorRouter.post('/chat', async (req, res) => {
  const parsed = chatSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid chat payload', issues: parsed.error.issues })
    return
  }
  try {
    const result = await processDbTutorTurn(
      req.auth!.userId,
      parsed.data.chapterId,
      parsed.data.message,
      parsed.data.language,
      parsed.data.topic,
    )
    res.json({ ok: true, ...result })
  } catch (err) {
    const e = err as Error & { statusCode?: number; code?: string }
    res.status(e.statusCode ?? 502).json({
      ok: false,
      code: e.code ?? 'AI_PROVIDER_ERROR',
      error: e.message || 'AI Tutor request failed',
    })
  }
})

const flagSchema = z.object({
  chapterId: z.string().min(1),
  messageId: z.string().min(1),
  reason: z.string().optional().default('Student flagged response'),
})

tutorRouter.post('/flag', async (req, res) => {
  const parsed = flagSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid flag payload' })
    return
  }
  const flag = await flagDbTutorMessage(
    req.auth!.userId,
    parsed.data.chapterId,
    parsed.data.messageId,
    parsed.data.reason,
  )
  res.json({ ok: true, flag })
})

tutorRouter.post('/reset/:chapterId', async (req, res) => {
  const lang = typeof req.body?.language === 'string' ? req.body.language : 'EN'
  const topic = typeof req.body?.topic === 'string' ? req.body.topic : undefined
  const { session, provider } = await resetDbTutorSession(
    req.auth!.userId,
    String(req.params.chapterId),
    lang,
    topic,
  )
  res.json({ ok: true, session, provider })
})

/* ------------------------------------------------------------------ */
/* Admin AI Provider & Model Configuration (Encrypted Keys)           */
/* ------------------------------------------------------------------ */

const aiConfigCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  provider: z.enum(['GEMINI', 'OPENAI', 'OPENROUTER', 'ANTHROPIC', 'OLLAMA', 'CUSTOM']),
  serviceType: z.enum(['TUTOR_LLM', 'ASR', 'TTS', 'EMBEDDING']).default('TUTOR_LLM'),
  model: z.string().trim().min(1).max(120),
  baseUrl: z.string().trim().max(300).optional().nullable(),
  apiKey: z.string().trim().max(500).optional().nullable(),
  temperature: z.number().min(0).max(2).default(0.4),
  maxTokens: z.number().int().min(64).max(32768).default(2048),
  systemPrompt: z.string().max(4000).optional().nullable(),
  isActive: z.boolean().optional().default(false),
})

const aiConfigPatchSchema = aiConfigCreateSchema.partial().extend({
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
})

tutorRouter.get('/config', requirePermission('roles:view'), async (_req, res) => {
  const rows = await prisma.aiProviderConfig.findMany({
    orderBy: [{ serviceType: 'asc' }, { isActive: 'desc' }, { updatedAt: 'desc' }],
  })
  const activeTutor = await getActiveAiRuntimeConfig('TUTOR_LLM')
  res.json({
    ok: true,
    catalog: AI_PROVIDER_CATALOG,
    items: rows.map(serializeAiConfig),
    activeTutorSummary: activeTutor
      ? { provider: activeTutor.provider, model: activeTutor.model, source: activeTutor.source }
      : null,
  })
})

tutorRouter.post('/config', requirePermission('roles:view'), async (req, res) => {
  const parsed = aiConfigCreateSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid AI configuration payload', issues: parsed.error.issues })
    return
  }
  const d = parsed.data
  const created = await prisma.$transaction(async (tx) => {
    if (d.isActive) {
      await tx.aiProviderConfig.updateMany({
        where: { serviceType: d.serviceType, isActive: true },
        data: { isActive: false },
      })
    }
    return tx.aiProviderConfig.create({
      data: {
        name: d.name,
        provider: d.provider,
        serviceType: d.serviceType,
        model: d.model,
        baseUrl: d.baseUrl || null,
        apiKeyEncrypted: d.apiKey ? encryptSecret(d.apiKey) : null,
        temperature: d.temperature,
        maxTokens: d.maxTokens,
        systemPrompt: d.systemPrompt || null,
        isActive: d.isActive,
        status: 'ACTIVE',
        createdBy: req.auth!.userId,
        updatedBy: req.auth!.userId,
      },
    })
  })
  await recordAuditEvent({
    req,
    module: 'ai_config',
    action: 'CREATE_AI_PROVIDER',
    recordId: created.id,
    updatedValue: { name: created.name, provider: created.provider, serviceType: created.serviceType, model: created.model, isActive: created.isActive },
  })
  res.status(201).json({ ok: true, item: serializeAiConfig(created) })
})

tutorRouter.patch('/config/:id', requirePermission('roles:view'), async (req, res) => {
  const id = String(req.params.id)
  const parsed = aiConfigPatchSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid AI configuration update', issues: parsed.error.issues })
    return
  }
  const existing = await prisma.aiProviderConfig.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Configuration not found' })
    return
  }
  const d = parsed.data
  const nextServiceType = d.serviceType ?? existing.serviceType
  const updated = await prisma.$transaction(async (tx) => {
    if (d.isActive) {
      await tx.aiProviderConfig.updateMany({
        where: { serviceType: nextServiceType, isActive: true, id: { not: id } },
        data: { isActive: false },
      })
    }
    return tx.aiProviderConfig.update({
      where: { id },
      data: {
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.provider !== undefined ? { provider: d.provider } : {}),
        ...(d.serviceType !== undefined ? { serviceType: d.serviceType } : {}),
        ...(d.model !== undefined ? { model: d.model } : {}),
        ...(d.baseUrl !== undefined ? { baseUrl: d.baseUrl || null } : {}),
        ...(d.apiKey ? { apiKeyEncrypted: encryptSecret(d.apiKey) } : {}),
        ...(d.temperature !== undefined ? { temperature: d.temperature } : {}),
        ...(d.maxTokens !== undefined ? { maxTokens: d.maxTokens } : {}),
        ...(d.systemPrompt !== undefined ? { systemPrompt: d.systemPrompt || null } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        updatedBy: req.auth!.userId,
      },
    })
  })
  await recordAuditEvent({
    req,
    module: 'ai_config',
    action: 'UPDATE_AI_PROVIDER',
    recordId: id,
    updatedValue: { name: updated.name, provider: updated.provider, model: updated.model, isActive: updated.isActive },
  })
  res.json({ ok: true, item: serializeAiConfig(updated) })
})

tutorRouter.post('/config/:id/activate', requirePermission('roles:view'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.aiProviderConfig.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Configuration not found' })
    return
  }
  const updated = await prisma.$transaction(async (tx) => {
    await tx.aiProviderConfig.updateMany({
      where: { serviceType: existing.serviceType, isActive: true },
      data: { isActive: false },
    })
    return tx.aiProviderConfig.update({
      where: { id },
      data: { isActive: true, status: 'ACTIVE', updatedBy: req.auth!.userId },
    })
  })
  await recordAuditEvent({
    req,
    module: 'ai_config',
    action: 'ACTIVATE_AI_PROVIDER',
    recordId: id,
    updatedValue: { name: updated.name, provider: updated.provider, model: updated.model, serviceType: updated.serviceType },
  })
  res.json({ ok: true, item: serializeAiConfig(updated) })
})

tutorRouter.post('/config/fetch-models', requirePermission('roles:view'), async (req, res) => {
  const schema = z.object({
    provider: z.string().min(1),
    apiKey: z.string().optional(),
    configId: z.string().optional(),
    baseUrl: z.string().optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, models: [], error: 'Invalid request' })
    return
  }
  const result = await fetchLiveProviderModels(parsed.data)
  res.status(result.ok ? 200 : 400).json(result)
})

tutorRouter.post('/config/:id/test', requirePermission('roles:view'), async (req, res) => {
  try {
    const result = await testAiProviderConnection(String(req.params.id))
    res.json(result)
  } catch (err) {
    res.status(404).json({ ok: false, error: err instanceof Error ? err.message : 'Test failed' })
  }
})

tutorRouter.delete('/config/:id', requirePermission('roles:view'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.aiProviderConfig.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Configuration not found' })
    return
  }
  await prisma.aiProviderConfig.delete({ where: { id } })
  await recordAuditEvent({
    req,
    module: 'ai_config',
    action: 'DELETE_AI_PROVIDER',
    recordId: id,
    previousValue: { name: existing.name, provider: existing.provider, model: existing.model },
  })
  res.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* AI Tutor Character Configuration (Animated Frames / Rive / Video)  */
/* ------------------------------------------------------------------ */

async function ensureDefaultTutorCharacters() {
  const count = await prisma.aiTutorCharacter.count()
  if (count > 0) return
  await prisma.aiTutorCharacter.createMany({
    data: [
      {
        name: 'Ms. Ananya',
        roleLabel: 'Class X Teacher',
        mode: 'ANIMATED_FRAMES',
        idleImageUrl: '/sios-teacher.jpg',
        blinkImageUrl: '/sios-teacher-blink.jpg',
        talkImageUrl: '/sios-teacher-talk.jpg',
        pointerTipX: 10.6,
        pointerTipY: 23.0,
        voiceRate: 0.95,
        voicePitch: 1.0,
        voiceGender: 'FEMALE',
        isDefault: true,
        isActive: true,
      },
      {
        name: 'Mr. Arjun',
        roleLabel: 'Science & Maths Mentor',
        mode: 'STATIC_IMAGE',
        idleImageUrl: '/sios-teacher-male.jpg',
        pointerTipX: 10.6,
        pointerTipY: 23.0,
        voiceRate: 0.95,
        voicePitch: 0.96,
        voiceGender: 'MALE',
        isDefault: false,
        isActive: true,
      },
    ],
  })
}

const characterBodySchema = z.object({
  name: z.string().min(1).max(80),
  roleLabel: z.string().min(1).max(80).optional().default('Class X Teacher'),
  mode: z.enum(['ANIMATED_FRAMES', 'STATIC_IMAGE', 'RIVE', 'VIDEO_API']).optional().default('ANIMATED_FRAMES'),
  idleImageUrl: z.string().min(1).max(500),
  blinkImageUrl: z.string().max(500).nullable().optional(),
  talkImageUrl: z.string().max(500).nullable().optional(),
  riveUrl: z.string().max(500).nullable().optional(),
  pointerTipX: z.number().min(0).max(100).optional().default(10.6),
  pointerTipY: z.number().min(0).max(100).optional().default(23.0),
  voiceRate: z.number().min(0.6).max(1.5).optional().default(0.95),
  voicePitch: z.number().min(0.6).max(1.5).optional().default(1.0),
  voiceGender: z.enum(['FEMALE', 'MALE', 'AUTO']).optional().default('FEMALE'),
  isDefault: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
})

tutorRouter.get('/characters', async (_req, res) => {
  await ensureDefaultTutorCharacters()
  const items = await prisma.aiTutorCharacter.findMany({
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  })
  const activeCharacter = items.find((c) => c.isDefault && c.isActive) ?? items.find((c) => c.isActive) ?? items[0] ?? null
  res.json({ ok: true, items, activeCharacter })
})

tutorRouter.post('/characters', requirePermission('roles:view'), async (req, res) => {
  const parsed = characterBodySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid character payload', issues: parsed.error.issues })
    return
  }
  const d = parsed.data
  const created = await prisma.$transaction(async (tx) => {
    if (d.isDefault) {
      await tx.aiTutorCharacter.updateMany({ where: { isDefault: true }, data: { isDefault: false } })
    }
    return tx.aiTutorCharacter.create({
      data: {
        name: d.name.trim(),
        roleLabel: d.roleLabel.trim(),
        mode: d.mode,
        idleImageUrl: d.idleImageUrl.trim(),
        blinkImageUrl: d.blinkImageUrl?.trim() || null,
        talkImageUrl: d.talkImageUrl?.trim() || null,
        riveUrl: d.riveUrl?.trim() || null,
        pointerTipX: d.pointerTipX,
        pointerTipY: d.pointerTipY,
        voiceRate: d.voiceRate,
        voicePitch: d.voicePitch,
        voiceGender: d.voiceGender,
        isDefault: d.isDefault,
        isActive: d.isActive,
        createdBy: req.auth!.userId,
        updatedBy: req.auth!.userId,
      },
    })
  })
  await recordAuditEvent({
    req,
    module: 'ai_config',
    action: 'CREATE_TUTOR_CHARACTER',
    recordId: created.id,
    updatedValue: { name: created.name, mode: created.mode, isDefault: created.isDefault },
  })
  res.status(201).json({ ok: true, item: created })
})

tutorRouter.patch('/characters/:id', requirePermission('roles:view'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.aiTutorCharacter.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Character not found' })
    return
  }
  const parsed = characterBodySchema.partial().safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid update payload', issues: parsed.error.issues })
    return
  }
  const d = parsed.data
  const updated = await prisma.$transaction(async (tx) => {
    if (d.isDefault) {
      await tx.aiTutorCharacter.updateMany({ where: { isDefault: true, id: { not: id } }, data: { isDefault: false } })
    }
    return tx.aiTutorCharacter.update({
      where: { id },
      data: {
        name: d.name !== undefined ? d.name.trim() : undefined,
        roleLabel: d.roleLabel !== undefined ? d.roleLabel.trim() : undefined,
        mode: d.mode,
        idleImageUrl: d.idleImageUrl !== undefined ? d.idleImageUrl.trim() : undefined,
        blinkImageUrl: d.blinkImageUrl !== undefined ? d.blinkImageUrl?.trim() || null : undefined,
        talkImageUrl: d.talkImageUrl !== undefined ? d.talkImageUrl?.trim() || null : undefined,
        riveUrl: d.riveUrl !== undefined ? d.riveUrl?.trim() || null : undefined,
        pointerTipX: d.pointerTipX,
        pointerTipY: d.pointerTipY,
        voiceRate: d.voiceRate,
        voicePitch: d.voicePitch,
        voiceGender: d.voiceGender,
        isDefault: d.isDefault,
        isActive: d.isActive,
        updatedBy: req.auth!.userId,
      },
    })
  })
  await recordAuditEvent({
    req,
    module: 'ai_config',
    action: 'UPDATE_TUTOR_CHARACTER',
    recordId: id,
    updatedValue: { name: updated.name, mode: updated.mode, isDefault: updated.isDefault, isActive: updated.isActive },
  })
  res.json({ ok: true, item: updated })
})

tutorRouter.post('/characters/:id/activate', requirePermission('roles:view'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.aiTutorCharacter.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Character not found' })
    return
  }
  const updated = await prisma.$transaction(async (tx) => {
    await tx.aiTutorCharacter.updateMany({ where: { isDefault: true }, data: { isDefault: false } })
    return tx.aiTutorCharacter.update({
      where: { id },
      data: { isDefault: true, isActive: true, updatedBy: req.auth!.userId },
    })
  })
  res.json({ ok: true, item: updated })
})

tutorRouter.delete('/characters/:id', requirePermission('roles:view'), async (req, res) => {
  const id = String(req.params.id)
  const existing = await prisma.aiTutorCharacter.findUnique({ where: { id } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Character not found' })
    return
  }
  await prisma.aiTutorCharacter.delete({ where: { id } })
  res.json({ ok: true })
})
