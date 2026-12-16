/**
 * Keeps the WebM header and reconnect-gap chunks of one running MediaRecorder.
 * Replaying the stored header followed by the buffered chunks lets a fresh
 * provider connection decode the same audio stream without restarting the
 * recorder (which would lose the chunks produced during the reconnect).
 */
export class MediaRecorderReconnectBuffer {
  private header: Blob | null = null
  private pending: Blob[] = []

  constructor(private readonly maxPendingChunks = 300) {}

  reset(): void {
    this.header = null
    this.pending = []
  }

  /** Records the first chunk of a MediaRecorder instance as its header. */
  observeHeader(chunk: Blob): boolean {
    if (this.header !== null) return false
    this.header = chunk
    return true
  }

  bufferWhileReconnecting(chunk: Blob): void {
    this.pending.push(chunk)
    if (this.pending.length > this.maxPendingChunks) this.pending.shift()
  }

  clearPending(): void {
    this.pending = []
  }

  /** Returns [header, ...gap chunks] for a fresh connection. */
  drainForReconnect(): Blob[] {
    const chunks: Blob[] = []
    if (this.header) chunks.push(this.header)
    chunks.push(...this.pending)
    this.pending = []
    return chunks
  }
}
