function escapePdfText(value: string): string {
  // Strip non-ASCII for standard Helvetica PDF Type1 stream compatibility while keeping clean readable text
  const ascii = value.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim()
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

/**
 * Generates a valid, downloadable PDF 1.4 binary buffer with title and body lines.
 */
export function buildSimplePdfBuffer(title: string, lines: string[]): Buffer {
  const safeLines = [title, '', ...lines].slice(0, 42)
  const textOps = safeLines
    .map((line, index) => {
      const fontSize = index === 0 ? 14 : 10
      const leading = index === 0 ? 22 : 14
      const escaped = escapePdfText(line)
      if (index === 0) {
        return `BT /F1 ${fontSize} Tf 50 760 Td (${escaped}) Tj`
      }
      return `0 -${leading} Td /F1 ${fontSize} Tf (${escaped}) Tj`
    })
    .join('\n')
    .concat('\nET')

  const streamContent = `${textOps}\n`
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ]

  let body = '%PDF-1.4\n'
  const offsets: number[] = [0]
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'utf8'))
    body += obj
  }

  const xrefOffset = Buffer.byteLength(body, 'utf8')
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return Buffer.from(body + xref + trailer, 'utf8')
}

/**
 * Generates a valid PCM WAV audio buffer for lesson audiobook previews.
 */
export function buildLessonAudioWav(durationSec = 2, freqHz = 440): Buffer {
  const sampleRate = 8000
  const numSamples = Math.max(800, Math.floor(sampleRate * durationSec))
  const dataSize = numSamples * 2
  const buffer = Buffer.alloc(44 + dataSize)

  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16) // PCM chunk size
  buffer.writeUInt16LE(1, 20)  // PCM format
  buffer.writeUInt16LE(1, 22)  // Mono
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataSize, 40)

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    const envelope = Math.min(1, t * 10) * Math.min(1, (durationSec - t) * 10)
    const sample = Math.sin(2 * Math.PI * freqHz * t) * 0.25 * envelope
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2)
  }

  return buffer
}
