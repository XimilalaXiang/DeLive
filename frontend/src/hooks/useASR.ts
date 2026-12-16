/**
 * useASR — 通用 ASR Hook（编排层）
 *
 * 将 CaptureManager、ProviderSessionManager、CaptionBridge 组合在一起，
 * 对外只暴露 startRecording / stopRecording。
 */

import { useCallback, useRef, useEffect } from 'react'
import { useSettingsStore } from '../stores/settingsStore'
import { useSessionStore } from '../stores/sessionStore'
import { useTopicStore } from '../stores/topicStore'
import { CaptureManager } from '../services/captureManager'
import { CaptionBridge } from '../services/captionBridge'
import { ProviderSessionManager } from '../services/providerSession'
import { createTranscriptEventBatcher, type TranscriptEventBatch } from '../utils/transcriptEventBatcher'
import { buildPcmWavBlob } from '../utils/pcmWav'
import { MediaRecorderReconnectBuffer } from '../utils/mediaRecorderReconnectBuffer'
import { saveSessionAudio } from '../utils/sessionAudioStorage'
import type { ASRVendor } from '../types/asr'
import type { ProviderConfigData } from '../types'

interface UseASROptions {
  onError?: (message: string) => void
  onStarted?: () => void
  onFinished?: () => void
}

export function useASR(options: UseASROptions = {}) {
  const captureRef = useRef(new CaptureManager())
  const captionRef = useRef(new CaptionBridge())
  const providerSessionRef = useRef(new ProviderSessionManager())
  const isRestartingRef = useRef(false)
  const reconnectingRef = useRef(false)
  const reconnectAttemptRef = useRef(0)
  const lastRestartTimeRef = useRef(0)
  const audioInputModeRef = useRef<string | null>(null)
  const pendingAudioRef = useRef<Array<Blob | ArrayBuffer>>([])
  const mediaRecorderBufferRef = useRef(new MediaRecorderReconnectBuffer())
  const playbackChunksRef = useRef<ArrayBuffer[]>([])
  const playbackBlobChunksRef = useRef<Blob[]>([])
  const playbackMimeRef = useRef('')
  const playbackProfileRef = useRef<{ sampleRate: number; channels: number } | null>(null)
  const selectedVendorRef = useRef<ASRVendor | null>(null)
  const stopRecordingRef = useRef<() => Promise<void>>(async () => {})
  const transcriptBatcherRef = useRef<TranscriptEventBatch | null>(null)

  const { settings } = useSettingsStore()
  const {
    applyTranscriptEvent,
    setRecordingState,
    setConnectionHealth,
    startNewSession,
    endCurrentSession,
  } = useSessionStore()

  if (!transcriptBatcherRef.current) {
    transcriptBatcherRef.current = createTranscriptEventBatcher((events) => {
      for (const event of events) {
        applyTranscriptEvent(event)
      }
      const s = useSessionStore.getState()
      captionRef.current.update(
        s.finalTranscript,
        s.nonFinalTranscript,
        s.finalTranslatedTranscript,
        s.nonFinalTranslatedTranscript,
      )
    })
  }

  // ── 停止录制 ──────────────────────────────────────

  const stopRecording = useCallback(async () => {
    transcriptBatcherRef.current?.flush()
    console.log('[useASR] 停止录制...')
    setRecordingState('stopping')

    const recordingSessionId = useSessionStore.getState().currentSessionId
    const playbackProfile = playbackProfileRef.current
    const shouldSavePlayback = audioInputModeRef.current === 'pcm16'
      && playbackProfile !== null
      && playbackChunksRef.current.length > 0
    const playbackBlob = shouldSavePlayback && playbackProfile
      ? buildPcmWavBlob(playbackChunksRef.current, {
        sampleRate: playbackProfile.sampleRate,
        channels: playbackProfile.channels,
        bitsPerSample: 16,
      })
      : playbackBlobChunksRef.current.length > 0
        ? new Blob(playbackBlobChunksRef.current, { type: playbackMimeRef.current || 'audio/webm' })
        : null

    captureRef.current.stop()
    await providerSessionRef.current.disconnect()
    // Windowed/debounce providers flush their final window during disconnect.
    // Apply those events before endCurrentSession builds the persisted snapshot.
    transcriptBatcherRef.current?.flush()
    pendingAudioRef.current = []
    mediaRecorderBufferRef.current.reset()
    audioInputModeRef.current = null
    playbackChunksRef.current = []
    playbackBlobChunksRef.current = []
    playbackMimeRef.current = ''
    playbackProfileRef.current = null
    captionRef.current.clear()

    selectedVendorRef.current = null
    setConnectionHealth('healthy')
    endCurrentSession()
    if (recordingSessionId && playbackBlob) {
      const sessionExists = useSessionStore.getState().sessions.some((session) => session.id === recordingSessionId)
      if (sessionExists) {
        void saveSessionAudio(recordingSessionId, playbackBlob).catch((error) => {
          console.warn('[useASR] Failed to save session audio:', error)
        })
      }
    }
    setRecordingState('idle')
    console.log('[useASR] 录制已停止')
  }, [setRecordingState, setConnectionHealth, endCurrentSession])

  stopRecordingRef.current = stopRecording

  // ── 组件卸载清理 ──────────────────────────────────

  useEffect(() => {
    const capture = captureRef.current
    const providerSession = providerSessionRef.current

    return () => {
      capture.stop()
      void providerSession.disconnect()
    }
  }, [])

  // ── Provider 事件 → Store + 字幕 ──────────────────

  const buildProviderCallbacks = useCallback(() => ({
    onTokens(tokens: import('../types/asr').TranscriptToken[]) {
      transcriptBatcherRef.current?.push({ type: 'tokens', tokens })
    },

    onPartial(text: string) {
      transcriptBatcherRef.current?.push({ type: 'partial-text', text })
    },

    onFinal(text: string) {
      transcriptBatcherRef.current?.push({ type: 'final-text', text })
    },

    onError(error: import('../types/asr').ASRError) {
      const currentState = useSessionStore.getState().recordingState
      if (currentState === 'switching') {
        console.warn('[useASR] 配置切换中收到 Provider 错误（忽略）:', error.code, error.message)
        return
      }
      options.onError?.(`${error.code}: ${error.message}`)
      void stopRecordingRef.current()
    },

    onConnectionLost(reason: string) {
      const currentState = useSessionStore.getState().recordingState
      if (currentState !== 'recording') return
      if (reconnectingRef.current) return
      if (reconnectAttemptRef.current >= 3) {
        options.onError?.('连接多次中断，已停止录制并保存当前内容')
        void stopRecordingRef.current()
        return
      }
      reconnectAttemptRef.current += 1
      console.warn('[useASR] Provider 连接意外断开:', reason)
      reconnectingRef.current = true
      setConnectionHealth('reconnecting')
      void (async () => {
        try {
          await new Promise((resolve) => setTimeout(resolve, reconnectAttemptRef.current === 1 ? 500 : 1500))
          const vendorId = selectedVendorRef.current
          if (!vendorId) throw new Error('没有可重连的 Provider')
          const psm = providerSessionRef.current
          const setup = psm.resolveSetup(vendorId, useSettingsStore.getState().settings)
          const isPcm = setup.providerInfo.capabilities.audioInputMode === 'pcm16'
          // Keep the current MediaRecorder/AudioProcessor running while the
          // provider reconnects. MediaRecorder chunks are buffered and the
          // original WebM header is replayed first so the new connection can
          // decode the reconnect gap instead of losing it.
          await psm.reconnect(vendorId, setup.connectConfig, buildProviderCallbacks())
          if (isPcm) {
            if (pendingAudioRef.current.length > 0) {
              const buffered = pendingAudioRef.current
              pendingAudioRef.current = []
              for (const chunk of buffered) psm.sendAudio(chunk)
            }
          } else {
            for (const chunk of mediaRecorderBufferRef.current.drainForReconnect()) {
              psm.sendAudio(chunk)
            }
          }
          reconnectAttemptRef.current = 0
          setConnectionHealth('healthy')
          setRecordingState('recording')
          options.onError?.('连接中断，已自动重连')
        } catch (error) {
          console.error('[useASR] 自动重连失败:', error)
          pendingAudioRef.current = []
          mediaRecorderBufferRef.current.clearPending()
          options.onError?.('连接中断且自动重连失败，已停止录制并保存当前内容')
          void stopRecordingRef.current()
        } finally {
          reconnectingRef.current = false
        }
      })()
    },

    onFinished() {
      options.onFinished?.()
    },
  }), [options, setRecordingState, setConnectionHealth])

  // ── 设备变化后自动重启采集 ─────────────────────────

  const restartCapture = useCallback(async () => {
    if (isRestartingRef.current) return
    const now = Date.now()
    if (now - lastRestartTimeRef.current < 10_000) return
    const vendorId = selectedVendorRef.current
    if (!vendorId) return

    transcriptBatcherRef.current?.flush()
    console.log('[useASR] 音频设备变化，自动重新采集')
    isRestartingRef.current = true
    lastRestartTimeRef.current = now

    try {
      const psm = providerSessionRef.current
      const setup = psm.resolveSetup(vendorId, settings)
      const needReconnect = setup.captureRestartStrategy === 'reconnect-session'
      const capture = captureRef.current

      if (needReconnect) {
        // WebM 流 provider（Soniox）：必须先获取新 stream，再 connect，最后启动 recorder
        // 确保新 WebSocket 接收到完整的 WebM 文件头
        await psm.disconnect()

        const stream = await capture.restartStreamOnly()

        await psm.connect(vendorId, setup.connectConfig, buildProviderCallbacks())

        await capture.restartRecorder(setup.providerInfo.capabilities)
        mediaRecorderBufferRef.current.reset()
        capture.finishRestart()

        stream.getAudioTracks()[0].onended = () => {
          if (capture.isRestarting) return
          console.log('[useASR] 音频轨道结束（用户停止共享）')
          void stopRecordingRef.current()
        }
      } else {
        const stream = await capture.restartPipeline(
          setup.providerInfo.capabilities,
        )
        mediaRecorderBufferRef.current.reset()

        if (!psm.currentProvider) {
          await psm.connect(vendorId, setup.connectConfig, buildProviderCallbacks())
        }

        stream.getAudioTracks()[0].onended = () => {
          if (capture.isRestarting) return
          console.log('[useASR] 音频轨道结束（用户停止共享）')
          void stopRecordingRef.current()
        }
      }

      console.log('[useASR] 音频重新采集成功')
    } catch (error) {
      console.error('[useASR] 音频重新采集失败:', error)
      captureRef.current.finishRestart()
      captureRef.current.stop()
      await providerSessionRef.current.disconnect()
      endCurrentSession()
      setRecordingState('idle')
      options.onError?.('音频设备切换后重新捕获失败，录制已停止')
    } finally {
      isRestartingRef.current = false
    }
  }, [settings, buildProviderCallbacks, endCurrentSession, setRecordingState, options])

  // ── 开始录制 ──────────────────────────────────────

  const startRecording = useCallback(async () => {
    const vendorId = (settings.currentVendor || 'soniox') as ASRVendor
    const psm = providerSessionRef.current

    let setup: ReturnType<typeof psm.resolveSetup>
    try {
      setup = psm.resolveSetup(vendorId, settings)
    } catch (e) {
      options.onError?.((e as Error).message)
      return
    }

    captionRef.current.clear()
    console.log(
      `[useASR] 开始录制，提供商: ${vendorId}, transport=${setup.providerInfo.capabilities.transport.type}`,
    )

    const capture = captureRef.current

    // Phase 1: Show source picker dialog BEFORE connecting to provider.
    // This prevents realtime providers (e.g. Volc) from timing out while the
    // user is choosing a desktop source.
    try {
      setRecordingState('starting')
      await capture.acquireStream(Boolean(useSettingsStore.getState().settings.captureMicrophone))
    } catch (error) {
      setRecordingState('idle')
      if (error instanceof Error) {
        options.onError?.(
          error.name === 'NotAllowedError' ? '用户取消了屏幕共享' : error.message,
        )
      } else {
        options.onError?.('获取音频源失败')
      }
      return
    }

    // Phase 2: Connect provider, then start the audio pipeline immediately.
    try {
      const providerCallbacks = buildProviderCallbacks()
      await psm.connect(vendorId, setup.connectConfig, providerCallbacks)

      audioInputModeRef.current = setup.providerInfo.capabilities.audioInputMode
      pendingAudioRef.current = []
      mediaRecorderBufferRef.current.reset()
      playbackChunksRef.current = []
      playbackBlobChunksRef.current = []
      playbackMimeRef.current = ''
      playbackProfileRef.current = {
        sampleRate: setup.providerInfo.capabilities.audioProfile?.sampleRateHz ?? 16000,
        channels: setup.providerInfo.capabilities.audioProfile?.channels ?? 1,
      }
      await capture.startWithStream(
        setup.providerInfo.capabilities,
        {
          onAudioData: (data) => {
            const mode = audioInputModeRef.current
            if (mode === 'pcm16' && data instanceof ArrayBuffer) {
              playbackChunksRef.current.push(data)
              if (reconnectingRef.current) {
                pendingAudioRef.current.push(data)
                if (pendingAudioRef.current.length > 300) pendingAudioRef.current.shift()
                return
              }
            } else if (mode !== 'pcm16' && data instanceof Blob) {
              playbackBlobChunksRef.current.push(data)
              if (!playbackMimeRef.current) playbackMimeRef.current = data.type || 'audio/webm'
              const isHeader = mediaRecorderBufferRef.current.observeHeader(data)
              if (reconnectingRef.current) {
                if (!isHeader) mediaRecorderBufferRef.current.bufferWhileReconnecting(data)
                return
              }
            }
            psm.sendAudio(data)
          },
          onTrackEnded: () => {
            if (captureRef.current.isRestarting) {
              console.log('[useASR] Track ended during restart, ignoring')
              return
            }
            void stopRecordingRef.current()
          },
          onDeviceChange: () => {
            const currentState = useSessionStore.getState().recordingState
            if (currentState === 'recording') {
              void restartCapture()
            }
          },
        },
      )

      transcriptBatcherRef.current?.clear()
      startNewSession()

      const activeTopicId = useTopicStore.getState().activeTopicId
      if (activeTopicId) {
        const sid = useSessionStore.getState().currentSessionId
        if (sid) useSessionStore.getState().updateSessionTopic(sid, activeTopicId)
      }

      selectedVendorRef.current = vendorId
      setConnectionHealth('healthy')
      setRecordingState('recording')
      options.onStarted?.()
      console.log('[useASR] 录制已开始')
    } catch (error) {
      console.error('[useASR] 启动失败:', error)
      capture.stop()
      await providerSessionRef.current.disconnect()
      setRecordingState('idle')

      if (error instanceof Error) {
        options.onError?.(error.message)
      } else {
        options.onError?.('启动录制失败')
      }
    }
  }, [
    settings,
    setRecordingState,
    setConnectionHealth,
    startNewSession,
    options,
    buildProviderCallbacks,
    restartCapture,
  ])

  const switchConfig = useCallback(async (configPatch: Partial<ProviderConfigData>, changeDescription: string) => {
    const vendorId = selectedVendorRef.current
    if (!vendorId) return
    const currentState = useSessionStore.getState().recordingState
    if (currentState !== 'recording') return

    const previousConfig = useSettingsStore.getState().settings.providerConfigs?.[vendorId]

    try {
      setRecordingState('switching')

      useSettingsStore.getState().updateProviderConfig(vendorId, configPatch)

      const newSettings = useSettingsStore.getState().settings
      const psm = providerSessionRef.current
      const setup = psm.resolveSetup(vendorId, newSettings)

      transcriptBatcherRef.current?.flush()
      applyTranscriptEvent({ type: 'config-change', description: changeDescription })

      // 关键：先停止 MediaRecorder 的数据产出，防止旧数据（无 WebM 头）被发到新连接
      captureRef.current.pauseRecorder()

      await psm.reconnect(vendorId, setup.connectConfig, buildProviderCallbacks())

      // reconnect 完成后再重启 MediaRecorder，生成新的 WebM 文件头
      mediaRecorderBufferRef.current.reset()
      await captureRef.current.restartRecorder(setup.providerInfo.capabilities)

      setRecordingState('recording')
      console.log('[useASR] 配置热切换成功:', changeDescription)
    } catch (error) {
      console.error('[useASR] 配置热切换失败:', error)

      if (previousConfig) {
        useSettingsStore.getState().updateProviderConfig(vendorId, previousConfig)
      }

      try {
        const fallbackSettings = useSettingsStore.getState().settings
        const psm = providerSessionRef.current
        const fallbackSetup = psm.resolveSetup(vendorId, fallbackSettings)

        captureRef.current.pauseRecorder()
        await psm.reconnect(vendorId, fallbackSetup.connectConfig, buildProviderCallbacks())
        mediaRecorderBufferRef.current.reset()
        await captureRef.current.restartRecorder(fallbackSetup.providerInfo.capabilities)

        setRecordingState('recording')
        options.onError?.('配置切换失败，已恢复之前的配置')
      } catch {
        captureRef.current.stop()
        await providerSessionRef.current.disconnect()
        endCurrentSession()
        setRecordingState('idle')
        options.onError?.('配置切换失败且无法恢复，录制已停止')
      }
    }
  }, [settings, setRecordingState, endCurrentSession, applyTranscriptEvent, buildProviderCallbacks, options])

  const switchProvider = useCallback(async (newVendorId: ASRVendor) => {
    const oldVendorId = selectedVendorRef.current
    if (!oldVendorId || oldVendorId === newVendorId) return
    const currentState = useSessionStore.getState().recordingState
    if (currentState !== 'recording') return

    const psm = providerSessionRef.current

    let newSetup: ReturnType<typeof psm.resolveSetup>
    try {
      newSetup = psm.resolveSetup(newVendorId, useSettingsStore.getState().settings)
    } catch (e) {
      options.onError?.((e as Error).message)
      return
    }

    try {
      setRecordingState('switching')

      const oldName = oldVendorId
      const newName = newVendorId
      transcriptBatcherRef.current?.flush()
      applyTranscriptEvent({
        type: 'config-change',
        description: `Provider: ${oldName} → ${newName}`,
      })

      captureRef.current.pauseRecorder()

      await psm.reconnect(newVendorId, newSetup.connectConfig, buildProviderCallbacks())

      mediaRecorderBufferRef.current.reset()
      await captureRef.current.switchPipeline(newSetup.providerInfo.capabilities)

      useSettingsStore.getState().setCurrentVendor(newVendorId)
      selectedVendorRef.current = newVendorId

      setRecordingState('recording')
      console.log(`[useASR] Provider 热切换成功: ${oldName} → ${newName}`)
    } catch (error) {
      console.error('[useASR] Provider 热切换失败:', error)

      try {
        const fallbackSettings = useSettingsStore.getState().settings
        const fallbackSetup = psm.resolveSetup(oldVendorId, fallbackSettings)

        captureRef.current.pauseRecorder()
        await psm.reconnect(oldVendorId, fallbackSetup.connectConfig, buildProviderCallbacks())
        mediaRecorderBufferRef.current.reset()
        await captureRef.current.switchPipeline(fallbackSetup.providerInfo.capabilities)

        selectedVendorRef.current = oldVendorId
        setRecordingState('recording')
        options.onError?.('Provider 切换失败，已恢复之前的配置')
      } catch {
        captureRef.current.stop()
        await providerSessionRef.current.disconnect()
        endCurrentSession()
        setRecordingState('idle')
        options.onError?.('Provider 切换失败且无法恢复，录制已停止')
      }
    }
  }, [setRecordingState, endCurrentSession, applyTranscriptEvent, buildProviderCallbacks, options])

  const getMediaStream = useCallback(() => captureRef.current.currentStream, [])

  return {
    startRecording,
    stopRecording,
    switchConfig,
    switchProvider,
    getMediaStream,
  }
}
