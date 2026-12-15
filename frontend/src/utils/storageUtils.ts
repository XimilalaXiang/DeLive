import type { Tag, TranscriptSession } from '../types'

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatDate(timestamp: number): string {
  return formatLocalDate(new Date(timestamp))
}

export function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  return date.toTimeString().slice(0, 5)
}

function buildSpeakerAwareTranscript(session: TranscriptSession): string {
  const speakerNameMap = Object.fromEntries(
    (session.speakers || []).map((speaker) => [
      speaker.id,
      speaker.displayName?.trim() || speaker.label?.trim() || speaker.id,
    ]),
  )

  if ((session.segments || []).length > 0) {
    return (session.segments || [])
      .filter((segment) => segment.text.trim())
      .map((segment) => {
        const speakerLabel = segment.speakerId
          ? speakerNameMap[segment.speakerId] || segment.speakerId
          : ''
        return speakerLabel
          ? `[${speakerLabel}]\n${segment.text}`
          : segment.text
      })
      .join('\n\n')
  }
  return session.transcript
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function exportToTxt(session: TranscriptSession, tags?: Tag[]): void {
  const sessionTags = tags?.filter((tag) => session.tagIds?.includes(tag.id)) || []
  const tagNames = sessionTags.map((tag) => tag.name).join(', ')
  const translatedText = session.translatedTranscript?.text?.trim()
  const speakerAwareTranscript = buildSpeakerAwareTranscript(session)

  const content = `标题: ${session.title}
日期: ${session.date}
时间: ${session.time}${tagNames ? `\n标签: ${tagNames}` : ''}
${'='.repeat(50)}

${speakerAwareTranscript}
${translatedText ? `\n\n${'-'.repeat(20)}\n翻译\n${'-'.repeat(20)}\n\n${translatedText}\n` : ''}
`

  triggerDownload(
    new Blob([content], { type: 'text/plain;charset=utf-8' }),
    `${session.title}_${session.date}_${session.time.replace(':', '-')}.txt`,
  )
}

export function buildSessionMarkdown(session: TranscriptSession, tags?: Tag[]): string {
  const sessionTags = tags?.filter((tag) => session.tagIds?.includes(tag.id)) || []
  const tagNames = sessionTags.map((tag) => `\`${tag.name}\``).join(' ')
  const translatedText = session.translatedTranscript?.text?.trim()

  const speakerNameMap = Object.fromEntries(
    (session.speakers || []).map((speaker) => [
      speaker.id,
      speaker.displayName?.trim() || speaker.label?.trim() || speaker.id,
    ]),
  )

  const hasSegments = (session.segments || []).length > 0
  const transcriptMd = hasSegments
    ? (session.segments || [])
        .filter((seg) => seg.text.trim())
        .map((seg) => {
          const speaker = seg.speakerId
            ? speakerNameMap[seg.speakerId] || seg.speakerId
            : ''
          return speaker ? `**${speaker}**: ${seg.text}` : seg.text
        })
        .join('\n\n')
    : session.transcript

  const lines: string[] = []
  lines.push(`# ${session.title}`)
  lines.push('')
  lines.push(`> ${session.date} ${session.time}${tagNames ? ` | ${tagNames}` : ''}`)
  lines.push('')
  lines.push('---')
  lines.push('')
  lines.push(transcriptMd)

  if (translatedText) {
    lines.push('')
    lines.push('---')
    lines.push('')
    lines.push('## Translation')
    lines.push('')
    lines.push(translatedText)
  }

  lines.push('')
  return lines.join('\n')
}

export function exportToMarkdown(session: TranscriptSession, tags?: Tag[]): void {
  triggerDownload(
    new Blob([buildSessionMarkdown(session, tags)], { type: 'text/markdown;charset=utf-8' }),
    `${session.title}_${session.date}_${session.time.replace(':', '-')}.md`,
  )
}

export function buildSessionJsonExport(session: TranscriptSession, exportedAt = new Date().toISOString()): string {
  return JSON.stringify({
    formatVersion: 1,
    exportedAt,
    session,
  }, null, 2)
}

export function exportToJson(session: TranscriptSession): void {
  const filename = `${session.title || 'transcript'}_${session.date}_${session.time.replace(':', '-')}.json`.replace(/[\\/:*?"<>|]/g, '_')
  triggerDownload(
    new Blob([buildSessionJsonExport(session)], { type: 'application/json;charset=utf-8' }),
    filename,
  )
}

export async function buildSessionDocxBlob(
  session: TranscriptSession,
  tags?: Tag[],
): Promise<Blob> {
  const { Document, Packer, Paragraph, HeadingLevel } = await import('docx')
  const tagNames = (tags || [])
    .filter((tag) => session.tagIds?.includes(tag.id))
    .map((tag) => tag.name)
    .join(', ')
  const speakerNameMap = Object.fromEntries(
    (session.speakers || []).map((speaker) => [
      speaker.id,
      speaker.displayName?.trim() || speaker.label?.trim() || speaker.id,
    ]),
  )

  const paragraphs: Array<InstanceType<typeof Paragraph>> = []
  paragraphs.push(new Paragraph({ text: session.title || 'Transcript', heading: HeadingLevel.HEADING_1 }))
  paragraphs.push(new Paragraph({ text: `${session.date} ${session.time}${tagNames ? ` · ${tagNames}` : ''}` }))

  const segments = (session.segments || []).filter((segment) => segment.text.trim())
  if (segments.length > 0) {
    for (const segment of segments) {
      const speaker = segment.speakerId
        ? speakerNameMap[segment.speakerId] || segment.speakerId
        : ''
      paragraphs.push(new Paragraph({ text: speaker ? `${speaker}: ${segment.text.trim()}` : segment.text.trim() }))
    }
  } else if (session.transcript.trim()) {
    for (const line of session.transcript.split(/\n+/)) {
      if (line.trim()) paragraphs.push(new Paragraph({ text: line.trim() }))
    }
  }

  const translated = session.translatedTranscript?.text?.trim()
  if (translated) {
    paragraphs.push(new Paragraph({ text: 'Translation', heading: HeadingLevel.HEADING_2 }))
    for (const line of translated.split(/\n+/)) {
      if (line.trim()) paragraphs.push(new Paragraph({ text: line.trim() }))
    }
  }

  const postProcess = session.postProcess
  if (postProcess?.summary?.trim()) {
    paragraphs.push(new Paragraph({ text: 'AI Summary', heading: HeadingLevel.HEADING_2 }))
    for (const line of postProcess.summary.split(/\n+/)) {
      if (line.trim()) paragraphs.push(new Paragraph({ text: line.trim() }))
    }
  }
  if (postProcess?.actionItems?.length) {
    paragraphs.push(new Paragraph({ text: 'Action Items', heading: HeadingLevel.HEADING_2 }))
    for (const item of postProcess.actionItems) paragraphs.push(new Paragraph({ text: `• ${item}` }))
  }
  if (postProcess?.keywords?.length) {
    paragraphs.push(new Paragraph({ text: `Keywords: ${postProcess.keywords.join(', ')}` }))
  }

  const doc = new Document({
    sections: [{ children: paragraphs }],
  })
  return Packer.toBlob(doc)
}

export async function exportToDocx(session: TranscriptSession, tags?: Tag[]): Promise<void> {
  const blob = await buildSessionDocxBlob(session, tags)
  const filename = `${session.title || 'transcript'}_${session.date}_${session.time.replace(':', '-')}.docx`.replace(/[\\/:*?"<>|]/g, '_')
  triggerDownload(blob, filename)
}
