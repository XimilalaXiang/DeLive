import type { Tag, TranscriptSession } from '../types'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function paragraphs(text: string): string {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('\n')
}

export function buildSessionPdfHtml(session: TranscriptSession, tags?: Tag[]): string {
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

  const segments = (session.segments || []).filter((segment) => segment.text.trim())
  const transcriptHtml = segments.length > 0
    ? segments.map((segment) => {
        const speaker = segment.speakerId
          ? speakerNameMap[segment.speakerId] || segment.speakerId
          : ''
        return `<p>${speaker ? `<strong>${escapeHtml(speaker)}:</strong> ` : ''}${escapeHtml(segment.text.trim())}</p>`
      }).join('\n')
    : paragraphs(session.transcript)

  const translated = session.translatedTranscript?.text?.trim()
  const postProcess = session.postProcess
  const actionItems = postProcess?.actionItems?.length
    ? `<h2>Action Items</h2><ul>${postProcess.actionItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
    : ''

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(session.title || 'Transcript')}</title>
<style>
  @page { margin: 18mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; color: #111827; line-height: 1.65; font-size: 11pt; }
  h1 { font-size: 20pt; margin: 0 0 6pt; }
  h2 { font-size: 14pt; margin: 22pt 0 8pt; border-bottom: 1px solid #e5e7eb; padding-bottom: 4pt; }
  .meta { color: #6b7280; font-size: 9.5pt; margin-bottom: 18pt; }
  p { margin: 0 0 7pt; white-space: pre-wrap; }
  ul { margin: 0 0 8pt 18pt; padding: 0; }
  .transcript p { margin-bottom: 8pt; }
</style>
</head>
<body>
  <h1>${escapeHtml(session.title || 'Transcript')}</h1>
  <div class="meta">${escapeHtml(session.date)} ${escapeHtml(session.time)}${tagNames ? ` · ${escapeHtml(tagNames)}` : ''}</div>
  <section class="transcript">${transcriptHtml || '<p>(empty)</p>'}</section>
  ${translated ? `<h2>Translation</h2>${paragraphs(translated)}` : ''}
  ${postProcess?.summary?.trim() ? `<h2>AI Summary</h2>${paragraphs(postProcess.summary)}` : ''}
  ${actionItems}
  ${postProcess?.keywords?.length ? `<h2>Keywords</h2><p>${escapeHtml(postProcess.keywords.join(', '))}</p>` : ''}
</body>
</html>`
}

export async function exportToPdf(session: TranscriptSession, tags?: Tag[]): Promise<void> {
  const api = window.electronAPI
  if (!api?.exportSessionPdf) throw new Error('PDF export requires the desktop app')
  const html = buildSessionPdfHtml(session, tags)
  const filename = `${session.title || 'transcript'}_${session.date}_${session.time.replace(':', '-')}.pdf`.replace(/[\\/:*?"<>|]/g, '_')
  const result = await api.exportSessionPdf(html, filename)
  if (!result.ok && !result.canceled) throw new Error(result.error || 'PDF export failed')
}
