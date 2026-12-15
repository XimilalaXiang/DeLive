import type { ProviderConfig } from '../types/asr'
import { RollingAudioBuffer } from '../utils/rollingAudioBuffer'
import { HypothesisBuffer, wordsToText } from '../utils/hypothesisBuffer'
import type { TimestampedWord } from '../utils/hypothesisBuffer'
import { BaseASRProvider } from './base'

/**
 * Providers like whisper.cpp, LocalOpenAI, SenseVoice return the entire
 * transcription as a single TimestampedWord {start:0, end:0, text}.
 * HypothesisBuffer.flush() needs word-level granularity to diff consecutive
 * results. Without splitting, flush() never commits — all text stays as
 * "partial" and gets replaced when the 45s audio window rolls over.
 *
 * Strategy:
 *  1. Space-separated text (EN, KO, etc.) → split on whitespace, keep
 *     trailing whitespace in each token so wordsToText('') reconstructs
 *     the original string.
 *  2. No-space text (CJK ideographs, kana) → split per character.
 */
function splitSingleBlobResult(words: TimestampedWord[]): TimestampedWord[] {
  if (words.length !== 1 || (words[0].start !== 0 && words[0].end !== 0)) {
    return words
  }

  const text = words[0].text
  if (!text.trim()) return words

  const spaceTokens = text.match(/\S+\s*/g)
  if (spaceTokens && spaceTokens.length > 1) {
    const dur = 0.5
    return spaceTokens.map((tok, i) => ({
      start: i * dur,
      end: (i + 1) * dur,
      text: tok,
    }))
  }

  const chars = [...text.trim()]
  if (chars.length <= 1) return words

  const dur = 0.1
  return chars.map((ch, i) => ({
    start: i * dur,
    end: (i + 1) * dur,
    text: ch,
  }))
}

type WindowedBatchScheduleMode = 'interval' | 'debounce'

export interface TimedProviderChunk<TChunk> {
  chunk: TChunk
  durationMs: number
}

export interface WindowedBatchProviderOptions {
  maxWindowMs: number
  transcribeIntervalMs: number
  scheduleMode?: WindowedBatchScheduleMode
}

export abstract class WindowedBatchTranscriptionProvider<TChunk> extends BaseASRProvider {
  private readonly audioWindow: RollingAudioBuffer<TChunk>
  private readonly transcribeIntervalMs: number
  private readonly scheduleMode: WindowedBatchScheduleMode
  private transcribeLoop: ReturnType<typeof setInterval> | null = null
  private transcribeTimer: ReturnType<typeof setTimeout> | null = null
  private inFlight = false
  private transcribeTask: Promise<void> | null = null
  private pendingFinal = false
  private hasPendingAudio = false
  private hypothesis = new HypothesisBuffer()
  private committedText = ''
  private lastPartialText = ''
  private bufferTimeOffsetSec = 0
  private bufferTrimThresholdSec = 15

  protected constructor(options: WindowedBatchProviderOptions) {
    super()
    this.audioWindow = new RollingAudioBuffer<TChunk>(options.maxWindowMs)
    this.transcribeIntervalMs = options.transcribeIntervalMs
    this.scheduleMode = options.scheduleMode ?? 'interval'
  }

  protected beginWindowedSession(config: ProviderConfig): void {
    this._config = config
    this.resetWindowedSession()
    this.setState('connected')
  }

  protected endWindowedSession(): void {
    this.setState('idle')
    this.resetWindowedSession()
  }

  protected getBufferedChunks(): TChunk[] {
    return this.audioWindow.getItems()
  }

  protected getActiveConfig(): ProviderConfig | null {
    return this._config
  }

  protected createTranscriptionError(message: string) {
    return this.createError('TRANSCRIPTION_ERROR', message)
  }

  protected shouldEmitErrorOnNonFinalTranscriptionFailure(): boolean {
    return true
  }

  protected shouldRetryAfterNonFinalTranscriptionFailure(): boolean {
    return false
  }

  protected handleAudioInputError(error: unknown): void {
    console.error(`[${this.id}] 处理音频输入失败:`, error)
  }

  protected abstract resolveAudioChunk(
    data: Blob | ArrayBuffer,
  ): Promise<TimedProviderChunk<TChunk> | null>

  protected abstract transcribeWindow(
    chunks: TChunk[],
    config: ProviderConfig,
    prompt?: string,
  ): Promise<TimestampedWord[]>

  protected isWindowSilent(_chunks: TChunk[]): boolean {
    return false
  }

  async disconnect(): Promise<void> {
    this.clearScheduler()

    if (this.inFlight) {
      this.pendingFinal = true
      await (this.transcribeTask ?? Promise.resolve())
    }

    if (this.audioWindow.hasData()) {
      this.pendingFinal = true
      await this.transcribe(true)
    }

    this.endWindowedSession()
  }

  sendAudio(data: Blob | ArrayBuffer): void {
    if (!this._config) {
      console.warn(`[${this.id}] 未连接，忽略音频数据`)
      return
    }

    this.setState('recording')
    void this.enqueueAudio(data)
  }

  private async enqueueAudio(data: Blob | ArrayBuffer): Promise<void> {
    try {
      const resolved = await this.resolveAudioChunk(data)
      if (!resolved || resolved.durationMs <= 0) {
        return
      }

      this.audioWindow.add(resolved.chunk, resolved.durationMs)
      this.hasPendingAudio = true
      this.scheduleTranscribe()
    } catch (error) {
      this.handleAudioInputError(error)
    }
  }

  private scheduleTranscribe(): void {
    if (this.scheduleMode === 'debounce') {
      this.clearDebounceTimer()
      this.transcribeTimer = setTimeout(() => {
        void this.transcribe(false)
      }, this.transcribeIntervalMs)
      return
    }

    if (this.transcribeLoop) {
      return
    }

    this.transcribeLoop = setInterval(() => {
      if (this.inFlight || !this.hasPendingAudio || this.pendingFinal) {
        return
      }

      void this.transcribe(false)
    }, this.transcribeIntervalMs)
  }

  private clearScheduler(): void {
    if (this.transcribeLoop) {
      clearInterval(this.transcribeLoop)
      this.transcribeLoop = null
    }

    this.clearDebounceTimer()
  }

  private clearDebounceTimer(): void {
    if (this.transcribeTimer) {
      clearTimeout(this.transcribeTimer)
      this.transcribeTimer = null
    }
  }

  private transcribe(isFinal: boolean): Promise<void> {
    const config = this._config
    if (!config || !this.audioWindow.hasData()) {
      return Promise.resolve()
    }

    if (this.inFlight) {
      if (isFinal) {
        this.pendingFinal = true
      }
      return this.transcribeTask ?? Promise.resolve()
    }

    const task = this.runTranscribe(isFinal)
    this.transcribeTask = task
    const clearTask = () => {
      if (this.transcribeTask === task) this.transcribeTask = null
    }
    void task.then(clearTask, clearTask)
    return task
  }

  private async runTranscribe(isFinal: boolean): Promise<void> {
    const config = this._config
    if (!config || !this.audioWindow.hasData()) {
      return
    }

    this.inFlight = true
    this.hasPendingAudio = false
    let shouldRunFinalPass = false

    const chunks = this.audioWindow.getItems()
    if (!isFinal) {
      const recentChunks = this.audioWindow.getRecentItems(3000)
      if (recentChunks.length > 0 && this.isWindowSilent(recentChunks)) {
        this.inFlight = false
        return
      }
    }

    try {
      const prompt = this.committedText.length > 0
        ? this.committedText.slice(-200)
        : undefined
      const rawWords = await this.transcribeWindow(chunks, config, prompt)
      const words = splitSingleBlobResult(rawWords)

      this.hypothesis.insert(words, this.bufferTimeOffsetSec)
      const committed = isFinal
        ? [...this.hypothesis.flush(), ...this.hypothesis.complete()]
        : this.hypothesis.flush()

      if (committed.length > 0) {
        const text = wordsToText(committed)
        this.committedText += text
        this.emitFinal(text)
      }

      if (!isFinal) {
        const incomplete = this.hypothesis.complete()
        const partialText = wordsToText(incomplete)
        if (partialText !== this.lastPartialText) {
          this.lastPartialText = partialText
          if (partialText) {
            this.emitPartial(partialText)
          }
        }

        this.tryTrimBuffer()
      }

      if (isFinal) {
        this.lastPartialText = ''
        this.emitFinished()
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '转录失败'
      console.error(`[${this.id}] 转录失败:`, error)

      if (isFinal || this.shouldEmitErrorOnNonFinalTranscriptionFailure()) {
        this.emitError(this.createTranscriptionError(message))
      }

      if (!isFinal && this.shouldRetryAfterNonFinalTranscriptionFailure()) {
        this.hasPendingAudio = true
      }
    } finally {
      this.inFlight = false

      if (this.pendingFinal && !isFinal) {
        this.pendingFinal = false
        shouldRunFinalPass = true
      } else if (isFinal) {
        this.endWindowedSession()
      }
    }

    if (shouldRunFinalPass) {
      await this.transcribe(true)
    }
  }

  private tryTrimBuffer(): void {
    const durationSec = this.audioWindow.getDurationMs() / 1000
    if (durationSec <= this.bufferTrimThresholdSec) {
      return
    }

    const lastTime = this.hypothesis.getLastCommittedTime()
    if (lastTime <= this.bufferTimeOffsetSec) {
      return
    }

    const trimAtSec = lastTime
    const trimMs = (trimAtSec - this.bufferTimeOffsetSec) * 1000
    this.audioWindow.trimByDuration(trimMs)
    this.hypothesis.popCommitted(trimAtSec)
    this.bufferTimeOffsetSec = trimAtSec
  }

  private resetWindowedSession(): void {
    this.clearScheduler()
    this.audioWindow.clear()
    this.inFlight = false
    this.transcribeTask = null
    this.pendingFinal = false
    this.hasPendingAudio = false
    this.hypothesis.reset()
    this.committedText = ''
    this.lastPartialText = ''
    this.bufferTimeOffsetSec = 0
  }
}
