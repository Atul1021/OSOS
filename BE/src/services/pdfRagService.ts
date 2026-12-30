import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { prisma } from '../lib/prisma.js'

const LIBRARY_UPLOAD_DIR = path.resolve('data', 'uploads', 'content-library')

export interface PdfSourceRef {
  contentItemId: string
  title: string
  fileName: string
  pageNumber: number
}

export interface RetrievedChunk extends PdfSourceRef {
  content: string
  score: number
}

export interface PdfRetrievalResult {
  status: 'ok' | 'no_pdfs' | 'no_match'
  chunks: RetrievedChunk[]
  availableFiles: string[]
  indexedCount: number
}

export interface IndexableMaterial {
  id: string
  title: string
  fileName: string
  fileUrl: string
  mimeType: string
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'into',
  'about', 'like', 'through', 'after', 'over', 'between', 'out', 'against',
  'during', 'without', 'before', 'under', 'around', 'among', 'and', 'or',
  'but', 'if', 'while', 'what', 'which', 'who', 'whom', 'whose', 'when',
  'where', 'why', 'how', 'did', 'does', 'do', 'done', 'had', 'has', 'have',
  'this', 'that', 'these', 'those', 'it', 'its', 'he', 'him', 'his', 'she',
  'her', 'they', 'them', 'their', 'we', 'our', 'you', 'your', 'me', 'my',
  'tell', 'explain', 'give', 'show', 'please', 'can', 'could', 'would',
  'should', 'will', 'shall', 'may', 'might', 'must', 'very', 'just', 'also',
  'chapter', 'topic', 'question', 'answer', 'mean', 'means', 'meaning',
  'simply', 'example', 'examples', 'practice', 'quiz',
])

function isPdfMaterial(mat: Pick<IndexableMaterial, 'fileName' | 'mimeType'>): boolean {
  return mat.mimeType === 'application/pdf' || /\.pdf$/i.test(mat.fileName)
}

export function resolveLibraryFilePath(fileUrl: string, fileName: string): string | null {
  const candidates: string[] = []
  const marker = '/api/content-library/files/'
  if (fileUrl && fileUrl.includes(marker)) {
    const rawName = decodeURIComponent(fileUrl.slice(fileUrl.indexOf(marker) + marker.length).split('?')[0] || '')
    if (rawName) candidates.push(path.basename(rawName))
  }
  if (fileName) candidates.push(path.basename(fileName))

  for (const name of candidates) {
    const full = path.join(LIBRARY_UPLOAD_DIR, name)
    if (existsSync(full)) return full
  }
  return null
}

function normalizeWhitespace(input: string): string {
  return input
    .replace(/\u0000/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function splitIntoChunks(text: string, maxChars = 950, overlapChars = 150): string[] {
  const clean = normalizeWhitespace(text)
  if (!clean) return []
  if (clean.length <= maxChars) return [clean]

  const chunks: string[] = []
  let start = 0
  while (start < clean.length) {
    let end = Math.min(clean.length, start + maxChars)
    if (end < clean.length) {
      const lastPara = clean.lastIndexOf('\n\n', end)
      const lastPeriod = clean.lastIndexOf('. ', end)
      const lastSpace = clean.lastIndexOf(' ', end)
      if (lastPara > start + maxChars * 0.45) end = lastPara + 2
      else if (lastPeriod > start + maxChars * 0.5) end = lastPeriod + 2
      else if (lastSpace > start + maxChars * 0.5) end = lastSpace + 1
    }
    const slice = clean.slice(start, end).trim()
    if (slice.length >= 20) chunks.push(slice)
    if (end >= clean.length) break
    start = Math.max(start + 1, end - overlapChars)
  }
  return chunks
}

async function extractPdfPages(filePath: string): Promise<Array<{ pageNumber: number; text: string }>> {
  const buf = await readFile(filePath)
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buf),
    useSystemFonts: true,
    disableFontFace: true,
    isEvalSupported: false,
    verbosity: 0,
  })
  const doc = await loadingTask.promise
  const pages: Array<{ pageNumber: number; text: string }> = []
  try {
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
      const page = await doc.getPage(pageNum)
      const textContent = await page.getTextContent()
      const lineParts: string[] = []
      let lastY: number | null = null
      for (const item of textContent.items) {
        if (!('str' in item) || typeof item.str !== 'string') continue
        const y = Array.isArray(item.transform) ? item.transform[5] : null
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
          lineParts.push('\n')
        } else if (lineParts.length > 0 && !lineParts[lineParts.length - 1].endsWith('\n') && !item.str.startsWith(' ')) {
          lineParts.push(' ')
        }
        lineParts.push(item.str)
        if (y !== null) lastY = y
      }
      const joined = normalizeWhitespace(lineParts.join(''))
      if (joined.length >= 15) {
        pages.push({ pageNumber: pageNum, text: joined })
      }
      page.cleanup()
    }
  } finally {
    await doc.destroy()
  }
  return pages
}

const inFlightIndexing = new Map<string, Promise<number>>()

export async function ensureMaterialIndexed(mat: IndexableMaterial): Promise<number> {
  if (!isPdfMaterial(mat)) return 0

  const existingCount = await prisma.contentTextChunk.count({
    where: { contentItemId: mat.id },
  })
  if (existingCount > 0) return existingCount

  const inflight = inFlightIndexing.get(mat.id)
  if (inflight) return inflight

  const task = (async () => {
    const filePath = resolveLibraryFilePath(mat.fileUrl, mat.fileName)
    if (!filePath) return 0

    let pages: Array<{ pageNumber: number; text: string }> = []
    try {
      pages = await extractPdfPages(filePath)
    } catch {
      return 0
    }
    if (pages.length === 0) return 0

    const rows: Array<{
      contentItemId: string
      fileName: string
      pageNumber: number
      chunkIndex: number
      content: string
    }> = []
    let chunkIdx = 0
    for (const p of pages) {
      const pieces = splitIntoChunks(p.text, 950, 150)
      for (const piece of pieces) {
        rows.push({
          contentItemId: mat.id,
          fileName: mat.fileName,
          pageNumber: p.pageNumber,
          chunkIndex: chunkIdx++,
          content: piece,
        })
      }
    }
    if (rows.length === 0) return 0

    await prisma.contentTextChunk.deleteMany({ where: { contentItemId: mat.id } })
    await prisma.contentTextChunk.createMany({ data: rows })
    return rows.length
  })().finally(() => {
    inFlightIndexing.delete(mat.id)
  })

  inFlightIndexing.set(mat.id, task)
  return task
}

function tokenize(text: string): string[] {
  return text
    .normalize('NFC')
    .toLowerCase()
    // Preserve Unicode Letters (\p{L}), Combining Marks/Matras (\p{M} for Sanskrit/Hindi/Odia/Telugu/Urdu), and Numbers (\p{N})
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
}

function isPureAscii(token: string): boolean {
  return /^[a-z0-9]+$/.test(token)
}

function countTokenMatches(haystack: string, token: string): number {
  if (!token || !haystack) return 0
  if (isPureAscii(token)) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return haystack.match(new RegExp(`\\b${escaped}`, 'gi'))?.length ?? 0
  }
  // Unicode-safe counting for Sanskrit / Hindi / Odia / Telugu / Urdu (where JS \b fails)
  let count = 0
  let pos = 0
  while ((pos = haystack.indexOf(token, pos)) !== -1) {
    count += 1
    pos += token.length
  }
  return count
}

export async function retrieveRelevantPdfChunks(
  materials: IndexableMaterial[],
  query: string,
  maxChunks = 6,
): Promise<PdfRetrievalResult> {
  const pdfMaterials = materials.filter(isPdfMaterial)
  if (pdfMaterials.length === 0) {
    return { status: 'no_pdfs', chunks: [], availableFiles: [], indexedCount: 0 }
  }

  let indexedCount = 0
  const availableFiles: string[] = []
  for (const mat of pdfMaterials) {
    const count = await ensureMaterialIndexed(mat)
    if (count > 0) {
      indexedCount += count
      availableFiles.push(mat.fileName)
    }
  }

  if (indexedCount === 0) {
    return { status: 'no_pdfs', chunks: [], availableFiles: [], indexedCount: 0 }
  }

  const titleById = new Map(pdfMaterials.map((m) => [m.id, m.title]))
  const allChunks = await prisma.contentTextChunk.findMany({
    where: { contentItemId: { in: pdfMaterials.map((m) => m.id) } },
    select: { contentItemId: true, fileName: true, pageNumber: true, content: true },
  })

  const queryLower = query.normalize('NFC').toLowerCase().trim()
  const rawTokens = Array.from(new Set(tokenize(query)))

  if (rawTokens.length === 0) {
    // Broad prompt like "explain simply" / "summary" — return opening chunks of the PDFs
    const starter = allChunks.slice(0, Math.min(4, maxChunks)).map((c) => ({
      contentItemId: c.contentItemId,
      title: titleById.get(c.contentItemId) ?? c.fileName,
      fileName: c.fileName,
      pageNumber: c.pageNumber,
      content: c.content,
      score: 1,
    }))
    return { status: 'ok', chunks: starter, availableFiles, indexedCount }
  }

  // Document frequency for IDF weighting (NFC normalized for consistent Indic/Unicode matching)
  const docCount = allChunks.length
  const df = new Map<string, number>()
  const lowerContents = allChunks.map((c) => c.content.normalize('NFC').toLowerCase())
  for (const tok of rawTokens) {
    let hits = 0
    for (const lc of lowerContents) {
      if (lc.includes(tok)) hits += 1
    }
    df.set(tok, hits)
  }

  // Bigrams from query for strong phrase matching
  const bigrams: string[] = []
  for (let i = 0; i < rawTokens.length - 1; i += 1) {
    bigrams.push(`${rawTokens[i]} ${rawTokens[i + 1]}`)
  }

  // Root stems for inflected Sanskrit/Hindi/Odia words (e.g. धर्मेण -> धर्म, व्याधिः -> व्याधि)
  const nonAsciiStems = rawTokens
    .filter((t) => !isPureAscii(t) && t.length >= 4)
    .map((t) => t.slice(0, Math.min(t.length - 1, 5)))
    .filter((s) => s.length >= 3)

  const scored: RetrievedChunk[] = []
  for (let i = 0; i < allChunks.length; i += 1) {
    const chunk = allChunks[i]
    const lc = lowerContents[i]
    let score = 0
    let matchedTerms = 0

    if (queryLower.length >= 8 && lc.includes(queryLower)) {
      score += 12
    }
    for (const bg of bigrams) {
      if (lc.includes(bg)) score += 4.5
    }
    for (const tok of rawTokens) {
      const freq = df.get(tok) ?? 0
      if (freq === 0) continue
      const hitCount = countTokenMatches(lc, tok)
      if (hitCount > 0) {
        matchedTerms += 1
        const idf = Math.log(1 + docCount / (1 + freq))
        score += idf * (1 + Math.log(hitCount))
      }
    }
    if (matchedTerms === 0 && nonAsciiStems.length > 0) {
      for (const stem of nonAsciiStems) {
        const hitCount = countTokenMatches(lc, stem)
        if (hitCount > 0) {
          matchedTerms += 0.75
          score += 1.2 * (1 + Math.log(hitCount))
        }
      }
    }

    if (matchedTerms > 0) {
      // Bonus for covering a larger fraction of the student's question terms
      score *= 1 + matchedTerms / rawTokens.length
      scored.push({
        contentItemId: chunk.contentItemId,
        title: titleById.get(chunk.contentItemId) ?? chunk.fileName,
        fileName: chunk.fileName,
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        score,
      })
    }
  }

  scored.sort((a, b) => b.score - a.score)

  if (scored.length === 0) {
    return { status: 'no_match', chunks: [], availableFiles, indexedCount }
  }

  // Deduplicate exact same (fileName, pageNumber) overflow so results cover more pages cleanly
  const selected: RetrievedChunk[] = []
  const perPageCount = new Map<string, number>()
  for (const s of scored) {
    const key = `${s.fileName}::${s.pageNumber}`
    const used = perPageCount.get(key) ?? 0
    if (used >= 2) continue
    selected.push(s)
    perPageCount.set(key, used + 1)
    if (selected.length >= maxChunks) break
  }

  return { status: 'ok', chunks: selected, availableFiles, indexedCount }
}
