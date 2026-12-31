import 'dotenv/config'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { tutorRouter } from './routes/tutorRoutes.js'
import { portalRouter } from './routes/portalRoutes.js'
import { studentRouter } from './routes/studentRoutes.js'
import { whatsappRouter } from './routes/whatsappRoutes.js'
import { approvalRouter } from './routes/approvalRoutes.js'
import { authRouter } from './routes/authRoutes.js'
import { siosMobileRouter } from './routes/siosMobileRoutes.js'
import { govRouter } from './routes/govRoutes.js'
import { masterRouter } from './routes/masterRoutes.js'
import { orgRouter } from './routes/orgRoutes.js'
import { enrolmentRouter } from './routes/enrolmentRoutes.js'
import { bseMappingRouter } from './routes/bseMappingRoutes.js'
import { virtualClassroomRouter } from './routes/virtualClassroomRoutes.js'
import { manualAttendanceRouter } from './routes/manualAttendanceRoutes.js'
import { contentRouter } from './routes/contentRoutes.js'
import { syllabusRouter } from './routes/syllabusRoutes.js'
import { contentLibraryRouter } from './routes/contentLibraryRoutes.js'
import { roleRouter } from './routes/roleRoutes.js'
import { userRouter } from './routes/userRoutes.js'
import { communicationRouter } from './routes/communicationRoutes.js'
import { soapRouter } from './routes/soapRoutes.js'
import { openPilotDatabase } from './sios/pilotDb.js'
import { createPilotRouter } from './sios/pilotRouter.js'

const app = express()
app.set('trust proxy', 1)
const port = Number(process.env.PORT ?? 4000)
const host = process.env.HOST
const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:8080,http://[::1]:8080')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)
const staticDir = process.env.STATIC_DIR
const publicDemo = process.env.PUBLIC_DEMO === '1'

app.use(cookieParser(process.env.COOKIE_SECRET || randomBytes(32).toString('hex')))

if (publicDemo) {
  delete process.env.GEMINI_API_KEY
  delete process.env.OPENAI_API_KEY
  app.use('/api', rateLimit({
    windowMs: 60_000,
    limit: 90,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => req.get('CF-Connecting-IP') || req.ip || 'unknown',
    message: { ok: false, error: 'Too many requests. Please try again in a minute.' },
  }))
  app.use((req, res, next) => {
    const tutorRequest = req.path.startsWith('/api/ai/tutor/')
    const pageRequest = req.method === 'GET' && !req.path.startsWith('/api/') &&
      !path.extname(req.path) && req.accepts('html')
    if (tutorRequest || pageRequest) {
      const existing = req.signedCookies.learniq_preview
      const sessionId = typeof existing === 'string' ? existing : randomUUID()
      if (sessionId !== existing) {
        res.cookie('learniq_preview', sessionId, {
          signed: true,
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          maxAge: 3 * 24 * 60 * 60 * 1000,
        })
        res.set('Cache-Control', 'private, no-store')
      }
      res.locals.tutorDataDir = path.resolve('data', 'visitors', sessionId)
    }
    next()
  })
}

app.use(helmet({ contentSecurityPolicy: false }))
app.use(cors({ origin: corsOrigins, credentials: true }))
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'sios-odisha-backend',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
  })
})

app.use('/api/auth', authRouter)
app.use('/api/approvals', approvalRouter)
app.use('/api/roles', roleRouter)
app.use('/api/users', userRouter)
app.use('/api/communications', communicationRouter)
if (!publicDemo) app.use('/api/sios-mobile', siosMobileRouter)
app.use('/api/gov', govRouter)
app.use('/api/masters', masterRouter)
app.use('/api/org', orgRouter)
app.use('/api/enrolments', enrolmentRouter)
app.use('/api/bse-mappings', bseMappingRouter)
app.use('/api/vc', virtualClassroomRouter)
app.use('/api/manual-attendance', manualAttendanceRouter)
app.use('/api/content', contentRouter)
app.use('/api/syllabus', syllabusRouter)
app.use('/api/content-library', contentLibraryRouter)
app.use('/api/soap', soapRouter)
app.use('/api/ai/tutor', tutorRouter)
app.use('/api/portal', portalRouter)
app.use('/api/student', studentRouter)
app.use('/api/whatsapp', whatsappRouter)
const dbUrl = process.env.DATABASE_URL || process.env.SIOS_DATABASE_URL
if (!publicDemo && dbUrl) {
  app.use('/api/sios', createPilotRouter(openPilotDatabase(dbUrl)))
}
app.use('/api', (_req, res) => res.status(404).json({ ok: false, error: 'API endpoint not found' }))

if (staticDir) {
  const frontend = path.resolve(staticDir)
  const gzipCache = new Map<string, Buffer>()
  const mimeTypes: Record<string, string> = {
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
  }
  app.use((req, res, next) => {
    const ext = path.extname(req.path)
    const mime = mimeTypes[ext]
    if (!mime || !req.acceptsEncodings('gzip')) return next()
    const filePath = path.join(frontend, req.path)
    if (!filePath.startsWith(frontend)) return next()
    try {
      if (!statSync(filePath).isFile()) return next()
      let compressed = gzipCache.get(filePath)
      if (!compressed) {
        compressed = gzipSync(readFileSync(filePath))
        gzipCache.set(filePath, compressed)
      }
      res.set('Content-Type', mime)
      res.set('Content-Encoding', 'gzip')
      res.set('Vary', 'Accept-Encoding')
      res.send(compressed)
    } catch {
      next()
    }
  })
  app.use(express.static(frontend))
  app.get('*', (req, res, next) => {
    if (!req.accepts('html') || path.extname(req.path)) return next()
    res.sendFile(path.join(frontend, 'index.html'))
  })
}

const onListening = () => console.log(`SIOS Odisha backend listening on http://${host ?? 'localhost'}:${port}`)
if (host) app.listen(port, host, onListening)
else app.listen(port, onListening)
