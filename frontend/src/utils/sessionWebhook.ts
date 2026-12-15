import type { AppSettings, TranscriptSession } from '../types'
import { fetchWithTimeout } from './fetchWithTimeout'

export interface SessionWebhookPayload {
  event: 'session.completed'
  formatVersion: 1
  timestamp: string
  session: {
    id: string
    title: string
    date: string
    time: string
    providerId?: string
    duration?: number
    transcript: string
    translatedTranscript?: string
    postProcess?: TranscriptSession['postProcess']
  }
}

export function buildSessionWebhookPayload(
  session: TranscriptSession,
  timestamp = new Date().toISOString(),
): SessionWebhookPayload {
  return {
    event: 'session.completed',
    formatVersion: 1,
    timestamp,
    session: {
      id: session.id,
      title: session.title,
      date: session.date,
      time: session.time,
      providerId: session.providerId,
      duration: session.duration,
      transcript: session.transcript,
      translatedTranscript: session.translatedTranscript?.text || undefined,
      postProcess: session.postProcess,
    },
  }
}

export async function dispatchSessionWebhook(
  session: TranscriptSession,
  settings: AppSettings,
): Promise<boolean> {
  const config = settings.webhook
  const url = config?.url?.trim()
  if (!config?.enabled || !url || !/^https?:\/\//i.test(url)) return false

  try {
    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildSessionWebhookPayload(session)),
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) {
      console.warn(`[Webhook] Session completion hook failed with HTTP ${response.status}`)
      return false
    }
    return true
  } catch (error) {
    console.warn('[Webhook] Session completion hook failed:', error)
    return false
  }
}
