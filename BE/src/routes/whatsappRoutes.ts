import { createHmac, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'

export const whatsappRouter = Router()

const incomingSchema = z.object({
  from: z.string().min(5).max(32),
  text: z.string().min(1).max(1000),
  language: z.enum(['en', 'hi', 'or']).optional().default('en'),
})

const WHATSAPP_FAQS: { keywords: string[]; reply: Record<'en' | 'hi' | 'or', string> }[] = [
  {
    keywords: ['usid', 'enrol', 'enroll', 'admission', 'register', 'document'],
    reply: {
      en: 'SIOS Enrolment: Submit Aadhaar/PAN/Voter ID/DL, Class 4 TC, MLC Undertaking, Parent ID, UDISE or APAAR in the portal under Student Profile to receive your USID.',
      hi: 'SIOS नामांकन: अपना USID प्राप्त करने के लिए छात्र प्रोफ़ाइल में आधार/पैन/वोटर आईडी/कक्षा 4 TC/UDISE या APAAR अपलोड करें।',
      or: 'SIOS ନାମଲେଖା: ଆପଣଙ୍କ USID ପାଇବା ପାଇଁ ଛାତ୍ର ପ୍ରୋଫାଇଲରେ ଆଧାର/ପ୍ୟାନ୍/ଭୋଟର ଆଇଡି/ଶ୍ରେଣୀ 4 TC/UDISE କିମ୍ବା APAAR ଦାଖଲ କରନ୍ତୁ।',
    },
  },
  {
    keywords: ['book', 'textbook', 'etextbook', 'e-textbook', 'content', 'video', 'grade 10'],
    reply: {
      en: 'Grade 10 E-Content: 300 lessons across 12 subjects (Odia, English, Math, History, Geography, Sanskrit, Hindi, Life Science, Physical Science, Indian Culture, Painting, Home Science) with 5–20 min videos, ISL captions, and offline ePUB/PDFs are available in My Learning.',
      hi: 'कक्षा 10 ई-सामग्री: 12 विषयों के 300 पाठ (5–20 मिनट वीडियो, ISL कैप्शन, और ऑफ़लाइन PDF/ePUB) My Learning में उपलब्ध हैं।',
      or: 'ଦଶମ ଶ୍ରେଣୀ ଇ-କଣ୍ଟେଣ୍ଟ: ୧୨ଟି ବିଷୟର ୩୦୦ଟି ପାଠ (୫-୨୦ ମିନିଟ୍ ଭିଡିଓ, ISL କ୍ୟାପ୍ସନ୍ ଏବଂ ଅଫଲାଇନ୍ PDF/ePUB) My Learning ରେ ଉପଲବ୍ଧ।',
    },
  },
  {
    keywords: ['notice', 'update', 'exam', 'bse', 'roll'],
    reply: {
      en: 'SIOS Updates: BSE Roll No. mapping is active at all 344 SIOS Centres across 30 districts. Check Announcements in your portal for exam schedules.',
      hi: 'SIOS अपडेट: 30 जिलों के सभी 344 SIOS केंद्रों पर BSE रोल नंबर मैपिंग सक्रिय है। परीक्षा कार्यक्रम के लिए Announcements देखें।',
      or: 'SIOS ସୂଚନା: ୩୦ଟି ଜିଲ୍ଲାର ୩୪୪ଟି SIOS କେନ୍ଦ୍ରରେ BSE ରୋଲ୍ ନମ୍ବର ମ୍ୟାପିଂ ସକ୍ରିୟ ଅଛି। ପରୀକ୍ଷା ସୂଚୀ ପାଇଁ Announcements ଦେଖନ୍ତୁ।',
    },
  },
]

whatsappRouter.get('/webhook', (req, res) => {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim()
  const mode = req.query['hub.mode']
  const token = req.query['hub.verify_token']
  const challenge = typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : 'verified'
  if (verifyToken && mode === 'subscribe' && token !== verifyToken) {
    res.status(403).send('Forbidden')
    return
  }
  res.status(200).send(challenge)
})

function verifyHubSignature(rawBody: string, signatureHeader: string | undefined, secret: string): boolean {
  if (!signatureHeader?.startsWith('sha256=')) return false
  const expected = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`
  const a = Buffer.from(signatureHeader)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

whatsappRouter.post('/webhook', async (req, res) => {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim()
  if (appSecret) {
    const sig = req.get('x-hub-signature-256')
    if (!verifyHubSignature(JSON.stringify(req.body ?? {}), sig, appSecret)) {
      res.status(401).json({ ok: false, error: 'Invalid WhatsApp webhook signature' })
      return
    }
  }

  // Support both direct API payloads and Meta Cloud API webhook format
  const metaMsg = req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]
  const rawPayload = metaMsg
    ? { from: String(metaMsg.from ?? ''), text: String(metaMsg.text?.body ?? ''), language: 'en' as const }
    : req.body

  const parsed = incomingSchema.safeParse(rawPayload)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid WhatsApp payload' })
    return
  }
  const { from, text, language } = parsed.data
  const q = text.toLowerCase()
  const matched = WHATSAPP_FAQS.find((item) => item.keywords.some((k) => q.includes(k)))

  let dynamicReply: string | null = null
  if (!matched && (q.includes('lesson') || q.includes('subject') || q.includes('chapter'))) {
    const units = await prisma.siosUnit.findMany({
      where: { status: 'PUBLISHED' },
      take: 3,
      select: { language: true, lesson: { select: { title: true } } },
    }).catch(() => [])
    if (units.length > 0) {
      dynamicReply = `Published SIOS Lessons: ${units.map((u) => `${u.lesson.title} (${u.language})`).join(' | ')}`
    }
  }

  const reply = matched
    ? matched.reply[language]
    : dynamicReply ??
      (language === 'or'
        ? 'SIOS Odisha WhatsApp ସହାୟତାକୁ ସ୍ୱାଗତ। "USID", "e-textbook", କିମ୍ବା "exam notice" ଲେଖି ପଠାନ୍ତୁ।'
        : language === 'hi'
          ? 'SIOS ओडिशा व्हाट्सएप सहायता में आपका स्वागत है। कृपया "USID", "e-textbook", या "exam notice" लिखें।'
          : 'Welcome to SIOS Odisha WhatsApp Bot. Reply with "USID", "e-textbook", or "exam notice" for instant help.')

  let outboundDispatched = false
  const apiUrl = process.env.WHATSAPP_API_URL?.trim()
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim()
  if (apiUrl && accessToken && from) {
    const sendRes = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: from,
        type: 'text',
        text: { body: reply },
      }),
    }).catch(() => null)
    outboundDispatched = Boolean(sendRes?.ok)
  }

  res.json({
    ok: true,
    channel: 'whatsapp-business',
    language,
    reply,
    outboundDispatched,
    timestamp: new Date().toISOString(),
  })
})
