import type { TranscriptEvent } from './transcriptState'
import type { TranscriptToken } from '../types/asr'

export interface TranscriptEventBatch {
  push: (event: TranscriptEvent) => void
  flush: () => void
  clear: () => void
}

/**
 * Coalesce high-frequency provider events (token batches and partials) into
 * one store update / caption update per animation frame. Manual flush is used
 * before stop, switch and reconnect paths so order and data are preserved.
 */

/** Merge consecutive additive token events without changing event order. */
export function mergeTranscriptEvents(events: TranscriptEvent[]): TranscriptEvent[] {
  const merged: TranscriptEvent[] = []
  let pendingTokens: TranscriptToken[] | null = null
  const flushTokens = () => {
    if (pendingTokens) {
      merged.push({ type: 'tokens', tokens: pendingTokens })
      pendingTokens = null
    }
  }
  for (const event of events) {
    if (event.type === 'tokens') {
      if (!pendingTokens) pendingTokens = []
      pendingTokens.push(...event.tokens)
      continue
    }
    flushTokens()
    merged.push(event)
  }
  flushTokens()
  return merged
}

export function createTranscriptEventBatcher(
  apply: (events: TranscriptEvent[]) => void,
  schedule?: (flush: () => void) => void,
): TranscriptEventBatch {
  let pending: TranscriptEvent[] = []
  let scheduled = false

  const defaultSchedule = (flush: () => void) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(flush)
    } else {
      setTimeout(flush, 0)
    }
  }
  const scheduler = schedule ?? defaultSchedule

  const flush = () => {
    scheduled = false
    if (pending.length === 0) return
    const events = pending
    pending = []
    apply(mergeTranscriptEvents(events))
  }

  return {
    push(event) {
      pending.push(event)
      if (!scheduled) {
        scheduled = true
        scheduler(flush)
      }
    },
    flush,
    clear() {
      pending = []
      scheduled = false
    },
  }
}
