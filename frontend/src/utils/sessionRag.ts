import type { TranscriptSession } from '../types'
import { queryTerms, selectRelevantTranscriptContext } from '../services/aiPrompts'

const MAX_RELATED_SESSIONS = 4
const MAX_RELATED_CONTEXT_CHARS = 6_000
const PER_SESSION_EXCERPT_CHARS = 1_800

function scoreText(text: string, terms: string[]): number {
  const lower = text.toLowerCase()
  return terms.reduce((score, term) => score + (lower.includes(term) ? 1 : 0), 0)
}

/**
 * Build compact excerpts from other sessions that match the question. Only
 * matched sessions are included; the current session remains the primary
 * source in the Q&A prompt.
 */
export function buildCrossSessionContext(
  sessions: TranscriptSession[],
  currentSessionId: string,
  question: string,
  maxChars = MAX_RELATED_CONTEXT_CHARS,
): string {
  const terms = queryTerms(question)
  if (terms.length === 0) return ''

  const ranked = sessions
    .filter((session) => session.id !== currentSessionId)
    .map((session) => {
      const title = session.title || ''
      const summary = session.postProcess?.summary || ''
      const transcript = session.correction?.correctedText || session.transcript || ''
      const score = scoreText(title, terms) * 3 + scoreText(summary, terms) * 2 + scoreText(transcript, terms)
      return { session, score, transcript, summary, title }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RELATED_SESSIONS)

  const blocks: string[] = []
  let used = 0
  for (const item of ranked) {
    const source = [item.summary, item.transcript].filter(Boolean).join('\n\n')
    const excerpt = selectRelevantTranscriptContext(source, question, PER_SESSION_EXCERPT_CHARS)
    if (!excerpt.trim()) continue
    const block = `## ${item.title || item.session.id} (${item.session.date} ${item.session.time})\n${excerpt}`
    if (used + block.length > maxChars) break
    blocks.push(block)
    used += block.length
  }
  return blocks.join('\n\n')
}
