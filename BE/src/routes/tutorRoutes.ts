import { Router } from 'express'
import { z } from 'zod'
import {
  flagMessage,
  getChaptersCatalog,
  getOrCreateSession,
  processTutorTurn,
  resetSession,
} from '../services/aiTutorService.js'
import { getAllApprovedAssets } from '../services/assetLibraryService.js'

export const tutorRouter = Router()

tutorRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

tutorRouter.get('/chapters', (_req, res) => {
  res.json({ ok: true, chapters: getChaptersCatalog() })
})

tutorRouter.get('/assets', (_req, res) => {
  res.json({ ok: true, assets: getAllApprovedAssets() })
})

tutorRouter.get('/session/:chapterId', (req, res) => {
  const lang = typeof req.query.lang === 'string' ? req.query.lang : 'EN'
  const topic = typeof req.query.topic === 'string' ? req.query.topic : undefined
  const session = getOrCreateSession(req.params.chapterId, lang, topic, res.locals.tutorDataDir)
  const provider = process.env.GEMINI_API_KEY?.trim()
    ? 'gemini'
    : process.env.OPENAI_API_KEY?.trim()
      ? 'openai'
      : 'curriculum-engine'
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
  const result = await processTutorTurn(
    parsed.data.chapterId,
    parsed.data.message,
    parsed.data.language,
    parsed.data.topic,
    res.locals.tutorDataDir,
  )
  res.json({ ok: true, ...result })
})

const flagSchema = z.object({
  chapterId: z.string().min(1),
  messageId: z.string().min(1),
  reason: z.string().optional().default('Student flagged response'),
})

tutorRouter.post('/flag', (req, res) => {
  const parsed = flagSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid flag payload' })
    return
  }
  const flag = flagMessage(parsed.data.chapterId, parsed.data.messageId, parsed.data.reason, res.locals.tutorDataDir)
  res.json({ ok: true, flag })
})

tutorRouter.post('/reset/:chapterId', (req, res) => {
  const lang = typeof req.body?.language === 'string' ? req.body.language : 'EN'
  const topic = typeof req.body?.topic === 'string' ? req.body.topic : undefined
  const session = resetSession(req.params.chapterId, lang, topic, res.locals.tutorDataDir)
  res.json({ ok: true, session })
})
