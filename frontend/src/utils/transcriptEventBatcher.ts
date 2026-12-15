import type { TranscriptEvent } from './transcriptState'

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
    apply(events)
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
