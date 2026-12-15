import { create } from 'zustand'
import type {
  CorrectionIssue,
  RecordingState,
  TranscriptAskTurn,
  TranscriptCorrection,
  TranscriptMindMap,
  TranscriptPostProcess,
  TranscriptRevision,
  TranscriptSegment,
  TranscriptSession,
  TranscriptSpeaker,
} from '../types'
import type { TranscriptToken } from '../types/asr'
import {
  askQuestionForSession,
  askQuestionForSessionStreaming,
  generateSessionBriefing,
  generateSessionMindMap as generateMindMapForSession,
  resolveModelForFeature,
} from '../services/aiPostProcess'
import {
  correctTranscriptQuick,
  correctTranscriptWithReview,
  detectCorrectionIssues,
} from '../services/aiCorrection'
import { sessionRepository } from '../utils/sessionRepository'
import { formatTime } from '../utils/storage'
import {
  buildRuntimeStateFromSession,
  createDraftSession,
  mergeSessionPostProcess,
} from '../utils/sessionLifecycle'
import {
  applySessionDeletion,
  applySessionMetadataUpdate,
} from '../utils/sessionMetadata'
import { resolveProviderMode } from '../utils/providerMetadata'
import { buildCrossSessionContext } from '../utils/sessionRag'
import { dispatchSessionWebhook } from '../utils/sessionWebhook'
import { deleteSessionAudio } from '../utils/sessionAudioStorage'
import {
  buildSessionSnapshot,
  buildSourceMeta,
  hasPersistenceSnapshotContent,
} from '../utils/sessionSnapshot'
import {
  applyTranscriptEvent as reduceTranscriptEvent,
  createEmptyTranscriptRuntimeState,
  resolveTranscriptRuntimeState,
  selectTranscriptRuntimeState,
  type TranscriptEvent,
} from '../utils/transcriptState'
import { useSettingsStore } from './settingsStore'
import { buildBackupData } from '../utils/backupStorage'
import { buildCloudBackupIpcConfig } from '../utils/cloudBackupConfig'
import { useUIStore } from './uiStore'
import { generateId } from '../utils/storageUtils'
import { getTranslations } from '../i18n'
import { throwUserError, userErrorMessage } from '../utils/userErrors'

export const SESSION_AUTOSAVE_DELAY_MS = 3000
// Upper bound between autosaves. The debounce alone never fires while
// transcript events keep arriving less than SESSION_AUTOSAVE_DELAY_MS apart
// (continuous audio), which left nothing to recover after a crash.
export const SESSION_AUTOSAVE_MAX_WAIT_MS = 10_000
let sessionAutosaveTimer: ReturnType<typeof setTimeout> | null = null
let sessionAutosaveDeadline: number | null = null

function clearSessionAutosaveTimer(): void {
  if (sessionAutosaveTimer) {
    clearTimeout(sessionAutosaveTimer)
    sessionAutosaveTimer = null
  }
  sessionAutosaveDeadline = null
}

function getTranslationTargetLanguage(): string | undefined {
  const { settings } = useSettingsStore.getState()
  const currentVendor = settings.currentVendor || 'soniox'
  const providerConfig = settings.providerConfigs?.[currentVendor]
  const value = providerConfig?.translationTargetLanguage
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined
}

export type ConnectionHealth = 'healthy' | 'reconnecting' | 'degraded'

export interface SessionState {
  recordingState: RecordingState
  connectionHealth: ConnectionHealth
  setConnectionHealth: (health: ConnectionHealth) => void
  setRecordingState: (state: RecordingState) => void

  transcriptPrefix: string
  finalTokensText: string
  currentTranscript: string
  finalTranscript: string
  nonFinalTranscript: string
  currentTranslatedTranscript: string
  finalTranslatedTranscript: string
  nonFinalTranslatedTranscript: string
  currentSegments: TranscriptSegment[]
  currentSpeakers: TranscriptSpeaker[]
  currentPostProcess?: TranscriptPostProcess
  applyTranscriptEvent: (event: TranscriptEvent) => void
  updateCurrentSessionPostProcess: (patch: Partial<TranscriptPostProcess>) => void
  clearTranscript: () => void

  currentSessionId: string | null
  recoverySession: TranscriptSession | null
  startNewSession: () => string
  endCurrentSession: () => void
  restoreRecoverySession: () => void
  dismissRecoverySession: () => void

  sessions: TranscriptSession[]
  loadSessions: () => Promise<void>
  ensureSessionDetail: (sessionId: string) => Promise<TranscriptSession | null>
  updateSessionTitle: (id: string, title: string) => void
  updateSessionSpeakers: (sessionId: string, speakers: TranscriptSpeaker[]) => void
  updateSessionSegmentText: (sessionId: string, segmentIndex: number, text: string) => void
  restoreSessionRevision: (sessionId: string, revisionId: string) => void
  updateSessionPostProcess: (sessionId: string, patch: Partial<TranscriptPostProcess>) => void
  updateSessionMindMap: (sessionId: string, patch: Partial<TranscriptMindMap>) => void
  generateSessionMindMap: (sessionId: string) => Promise<TranscriptMindMap>
  askSessionQuestion: (
    sessionId: string,
    question: string,
    options?: { conversationId?: string; includeOtherSessions?: boolean },
  ) => Promise<TranscriptAskTurn>
  askSessionQuestionStreaming: (
    sessionId: string,
    question: string,
    options?: { conversationId?: string; signal?: AbortSignal; includeOtherSessions?: boolean },
  ) => Promise<void>
  generateSessionPostProcess: (
    sessionId: string,
    options?: { overwrite?: boolean },
  ) => Promise<TranscriptPostProcess>
  deleteSession: (id: string) => void
  deleteSessionConversation: (sessionId: string, conversationId: string) => void
  updateSessionTags: (sessionId: string, tagIds: string[]) => void
  updateSessionTopic: (sessionId: string, topicId: string | undefined) => void
  replaceAllSessions: (sessions: TranscriptSession[]) => TranscriptSession[]

  updateSessionCorrection: (sessionId: string, patch: Partial<TranscriptCorrection>) => void
  detectSessionCorrectionIssues: (sessionId: string) => Promise<CorrectionIssue[]>
  startSessionQuickCorrection: (
    sessionId: string,
    onChunk?: (text: string) => void,
  ) => Promise<string>
  startSessionReviewCorrection: (
    sessionId: string,
    acceptedIssues: CorrectionIssue[],
    onChunk?: (text: string) => void,
  ) => Promise<string>

  correctionStreamingText: Record<string, string>
  clearCorrectionStreamingText: (sessionId: string) => void

  finalTokens: TranscriptToken[]
}

async function runAutoCloudBackupAfterComplete(): Promise<void> {
  const settings = useSettingsStore.getState().settings
  const cloud = settings.cloudBackup
  if (!cloud?.enabled || !cloud.autoBackupOnComplete) return
  if (!window.electronAPI?.cloudBackupUpload) return

  try {
    const data = await buildBackupData()
    const result = await window.electronAPI.cloudBackupUpload(
      buildCloudBackupIpcConfig(cloud),
      JSON.stringify(data, null, 2),
    )
    if (!result.ok) throw new Error(result.error || 'cloud backup upload failed')
    console.log('[SessionStore] 自动云备份完成')
  } catch (error) {
    console.error('[SessionStore] 自动云备份失败:', error)
  }
}

export const useSessionStore = create<SessionState>((set, get) => {
  const buildCurrentSessionSnapshot = (overrides?: {
    finalTokens?: TranscriptToken[]
    finalTranscript?: string
    nonFinalTranscript?: string
    currentTranscript?: string
    finalTranslatedTranscript?: string
    nonFinalTranslatedTranscript?: string
    currentTranslatedTranscript?: string
    currentPostProcess?: TranscriptPostProcess
  }) => {
    const state = resolveTranscriptRuntimeState(
      selectTranscriptRuntimeState(get()),
      overrides,
    )
    const providerId = useSettingsStore.getState().settings.currentVendor
    const captionDisplayMode = useSettingsStore.getState().settings.captionStyle?.displayMode ?? 'source'

    return buildSessionSnapshot({
      runtimeState: {
        ...state,
        // currentSegments/currentSpeakers are maintained incrementally by the
        // transcript reducer; rebuilding them here reintroduced an O(N) pass.
        currentSegments: state.currentSegments,
        currentSpeakers: state.currentSpeakers,
      },
      providerId,
      providerMode: resolveProviderMode(providerId),
      platform: window.electronAPI?.platform ?? 'unknown',
      captureMode: 'system-audio',
      translationTargetLanguage: getTranslationTargetLanguage(),
      captionDisplayMode,
    })
  }

  const scheduleCurrentSessionAutosave = () => {
    const now = Date.now()
    const deadline = sessionAutosaveDeadline ?? now + SESSION_AUTOSAVE_MAX_WAIT_MS
    clearSessionAutosaveTimer()
    sessionAutosaveDeadline = deadline
    const flush = () => {
      const state = get()
      if (!state.currentSessionId) return

      const snapshot = buildCurrentSessionSnapshot()
      if (!hasPersistenceSnapshotContent(snapshot)) {
        return
      }

      const sessions = sessionRepository.saveProgress(state.currentSessionId, snapshot)
      set({ sessions })
    }
    sessionAutosaveTimer = setTimeout(() => {
      sessionAutosaveTimer = null
      sessionAutosaveDeadline = null
      // Let the UI finish its frame before the full snapshot/IndexedDB write.
      if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(flush, { timeout: 2000 })
      } else {
        flush()
      }
    }, Math.max(0, Math.min(SESSION_AUTOSAVE_DELAY_MS, deadline - now)))
  }

  const replaceSessionPostProcess = (
    sessionId: string,
    nextPostProcess: TranscriptPostProcess,
  ) => {
    const { currentSessionId, currentPostProcess, recoverySession } = get()
    const nextState = applySessionMetadataUpdate(
      get().sessions,
      sessionId,
      { postProcess: nextPostProcess },
      {
        currentSessionId,
        recoverySession,
        currentSpeakers: get().currentSpeakers,
        currentPostProcess,
      },
    )
    const sessions = sessionRepository.updateMetadata(sessionId, { postProcess: nextPostProcess })
    set({
      sessions,
      currentPostProcess: nextState.currentPostProcess,
      recoverySession: nextState.recoverySession,
    })
  }

  const createSessionRevision = (
    session: TranscriptSession,
    label: string,
  ): TranscriptRevision => ({
    id: generateId(),
    createdAt: Date.now(),
    label,
    transcript: session.transcript,
    translatedTranscript: session.translatedTranscript,
    segments: session.segments?.map((segment) => ({ ...segment })),
  })

  const replaceSessionAskHistory = (
    sessionId: string,
    askHistory: TranscriptAskTurn[],
  ) => {
    const { recoverySession } = get()
    const sessions = sessionRepository.updateMetadata(sessionId, { askHistory })
    set({
      sessions,
      recoverySession: recoverySession?.id === sessionId
        ? { ...recoverySession, askHistory }
        : recoverySession,
    })
  }

  const replaceSessionMindMap = (
    sessionId: string,
    mindMap: TranscriptMindMap,
  ) => {
    const { recoverySession } = get()
    const sessions = sessionRepository.updateMetadata(sessionId, { mindMap })
    set({
      sessions,
      recoverySession: recoverySession?.id === sessionId
        ? { ...recoverySession, mindMap }
        : recoverySession,
    })
  }

  return {
    recordingState: 'idle',
    connectionHealth: 'healthy',
    setRecordingState: (state) => set({ recordingState: state }),
    setConnectionHealth: (health) => set({ connectionHealth: health }),

    ...createEmptyTranscriptRuntimeState(),
    applyTranscriptEvent: (event) => {
      const nextTranscriptState = reduceTranscriptEvent(
        selectTranscriptRuntimeState(get()),
        event,
      )

      // Live UI reads the runtime state fields directly. The persisted session
      // snapshot is built at autosave/completion time instead of on every token
      // or partial event.
      set(nextTranscriptState)
      scheduleCurrentSessionAutosave()
    },
    updateCurrentSessionPostProcess: (patch) => {
      get().applyTranscriptEvent({ type: 'post-process', patch })
    },
    clearTranscript: () => {
      clearSessionAutosaveTimer()
      set({
        ...createEmptyTranscriptRuntimeState(),
      })
    },

    currentSessionId: null,
    recoverySession: null,
    startNewSession: () => {
      clearSessionAutosaveTimer()
      const now = Date.now()
      const { t } = useUIStore.getState()
      const { settings } = useSettingsStore.getState()
      const providerId = settings.currentVendor

      const session = createDraftSession({
        now,
        title: t.session.defaultTitle(formatTime(now)),
        providerId,
        sourceMeta: buildSourceMeta({
          providerId,
          providerMode: resolveProviderMode(providerId),
          platform: window.electronAPI?.platform ?? 'unknown',
          captureMode: 'system-audio',
        }),
      })

      const sessions = sessionRepository.createDraft(session)
      set({
        currentSessionId: session.id,
        sessions,
        ...createEmptyTranscriptRuntimeState(),
      })
      return session.id
    },
    endCurrentSession: () => {
      clearSessionAutosaveTimer()
      const { currentSessionId } = get()
      const snapshot = buildCurrentSessionSnapshot()
      const hasContent = hasPersistenceSnapshotContent(snapshot)

      if (currentSessionId && hasContent) {
        const sessions = sessionRepository.completeSession(currentSessionId, snapshot)
        set({ sessions })
        console.log('[SessionStore] 会话已保存, 文本长度:', snapshot.transcript.length)
        const completedSession = sessions.find((session) => session.id === currentSessionId)
        if (completedSession) {
          void dispatchSessionWebhook(completedSession, useSettingsStore.getState().settings)
        }
        void runAutoCloudBackupAfterComplete()
      } else if (currentSessionId) {
        const sessions = sessionRepository.deleteSession(currentSessionId)
        set({ sessions })
        console.log('[SessionStore] 空会话已丢弃:', currentSessionId)
      } else {
        console.log('[SessionStore] 会话未保存: currentSessionId=', currentSessionId)
      }
      set({ currentSessionId: null })
    },
    restoreRecoverySession: () => {
      const { recoverySession } = get()
      if (!recoverySession) return

      const sessions = sessionRepository.acknowledgeInterrupted(recoverySession.id)
      set({
        recoverySession: null,
        sessions,
        currentSessionId: null,
        ...buildRuntimeStateFromSession(recoverySession),
      })
    },
    dismissRecoverySession: () => {
      const { recoverySession } = get()
      if (!recoverySession) return
      const sessions = sessionRepository.acknowledgeInterrupted(recoverySession.id)
      set({ recoverySession: null, sessions })
    },

    sessions: [],
    loadSessions: async () => {
      const { sessions, recoverableSession } = await sessionRepository.loadForLaunch()
      set({ sessions, recoverySession: recoverableSession })
    },
    ensureSessionDetail: async (sessionId) => {
      const detail = await sessionRepository.ensureSessionDetail(sessionId)
      if (!detail) return null
      set({
        sessions: get().sessions.map((session) => (
          session.id === sessionId ? detail : session
        )),
      })
      return detail
    },
    updateSessionTitle: (id, title) => {
      const { sessions, recoverySession, currentSessionId, currentSpeakers, currentPostProcess } = get()
      const nextSessions = sessionRepository.updateMetadata(id, { title })
      const nextState = applySessionMetadataUpdate(
        sessions,
        id,
        { title },
        {
          currentSessionId,
          recoverySession,
          currentSpeakers,
          currentPostProcess,
        },
      )
      set({
        sessions: nextSessions,
        recoverySession: nextState.recoverySession,
      })
    },
    updateSessionSpeakers: (sessionId, speakers) => {
      const { currentSessionId, currentSpeakers, recoverySession } = get()
      const nextState = applySessionMetadataUpdate(
        get().sessions,
        sessionId,
        { speakers },
        {
          currentSessionId,
          recoverySession,
          currentSpeakers,
          currentPostProcess: get().currentPostProcess,
        },
      )
      const sessions = sessionRepository.updateMetadata(sessionId, { speakers })
      set({
        sessions,
        currentSpeakers: nextState.currentSpeakers,
        recoverySession: nextState.recoverySession,
      })
    },
    updateSessionSegmentText: (sessionId, segmentIndex, text) => {
      const session = get().sessions.find((item) => item.id === sessionId)
      if (!session?.segments?.[segmentIndex]) return
      const nextText = text.trim()
      if (nextText === session.segments[segmentIndex].text) return

      const segments = session.segments.map((segment, index) => (
        index === segmentIndex ? { ...segment, text: nextText } : segment
      ))
      const transcript = segments.map((segment) => segment.text).join('')
      const revisions = [
        ...(session.revisions || []),
        createSessionRevision(session, 'segment-edit'),
      ].slice(-20)
      const updates = { segments, transcript, revisions }
      const nextState = applySessionMetadataUpdate(
        get().sessions,
        sessionId,
        updates,
        {
          currentSessionId: get().currentSessionId,
          recoverySession: get().recoverySession,
          currentSpeakers: get().currentSpeakers,
          currentPostProcess: get().currentPostProcess,
        },
      )
      const sessions = sessionRepository.updateMetadata(sessionId, updates)
      set({
        sessions,
        recoverySession: nextState.recoverySession,
        currentSpeakers: nextState.currentSpeakers,
        currentPostProcess: nextState.currentPostProcess,
      })
    },
    restoreSessionRevision: (sessionId, revisionId) => {
      const session = get().sessions.find((item) => item.id === sessionId)
      const revision = session?.revisions?.find((item) => item.id === revisionId)
      if (!session || !revision) return

      const revisions = [
        ...(session.revisions || []),
        createSessionRevision(session, 'before-restore'),
      ].slice(-20)
      const updates = {
        transcript: revision.transcript,
        segments: revision.segments ?? session.segments,
        translatedTranscript: revision.translatedTranscript,
        revisions,
      }
      const nextState = applySessionMetadataUpdate(
        get().sessions,
        sessionId,
        updates,
        {
          currentSessionId: get().currentSessionId,
          recoverySession: get().recoverySession,
          currentSpeakers: get().currentSpeakers,
          currentPostProcess: get().currentPostProcess,
        },
      )
      const sessions = sessionRepository.updateMetadata(sessionId, updates)
      set({
        sessions,
        recoverySession: nextState.recoverySession,
        currentSpeakers: nextState.currentSpeakers,
        currentPostProcess: nextState.currentPostProcess,
      })
    },
    updateSessionPostProcess: (sessionId, patch) => {
      const { currentSessionId, currentPostProcess, recoverySession } = get()
      const currentSession = get().sessions.find((session) => session.id === sessionId)
      const nextPostProcess = mergeSessionPostProcess(currentSession?.postProcess, patch)

      const nextState = applySessionMetadataUpdate(
        get().sessions,
        sessionId,
        { postProcess: nextPostProcess },
        {
          currentSessionId,
          recoverySession,
          currentSpeakers: get().currentSpeakers,
          currentPostProcess,
        },
      )
      const sessions = sessionRepository.updateMetadata(sessionId, { postProcess: nextPostProcess })
      set({
        sessions,
        currentPostProcess: nextState.currentPostProcess,
        recoverySession: nextState.recoverySession,
      })
    },
    updateSessionMindMap: (sessionId, patch) => {
      const session = get().sessions.find((item) => item.id === sessionId)
      if (!session) return

      const nextMindMap: TranscriptMindMap = {
        markdown: '',
        ...(session.mindMap || {}),
        ...patch,
        updatedAt: patch.updatedAt ?? Date.now(),
      }
      replaceSessionMindMap(sessionId, nextMindMap)
    },
    generateSessionMindMap: async (sessionId) => {
      const session = get().sessions.find((item) => item.id === sessionId)
      if (!session) {
        throwUserError('sessionNotFoundForMindMap')
      }

      const requestedAt = Date.now()
      get().updateSessionMindMap(sessionId, {
        status: 'pending',
        error: undefined,
        requestedAt,
      })

      try {
        const { mindMap } = await generateMindMapForSession(
          session,
          useSettingsStore.getState().settings,
        )
        const nextMindMap: TranscriptMindMap = {
          ...(session.mindMap || {}),
          ...mindMap,
          requestedAt,
          status: 'success',
          error: undefined,
          updatedAt: Date.now(),
        }
        replaceSessionMindMap(sessionId, nextMindMap)
        return nextMindMap
      } catch (error) {
        const message = error instanceof Error ? error.message : '思维导图生成失败'
        get().updateSessionMindMap(sessionId, {
          status: 'error',
          error: message,
          requestedAt,
          updatedAt: Date.now(),
        })
        throw error
      }
    },
    askSessionQuestion: async (sessionId, question, options) => {
      const normalizedQuestion = question.trim()
      if (!normalizedQuestion) {
        throwUserError('enterQuestion')
      }

      const session = get().sessions.find((item) => item.id === sessionId)
      if (!session) {
        throwUserError('sessionNotFoundForAsk')
      }

      const relatedContext = options?.includeOtherSessions
        ? buildCrossSessionContext(get().sessions, sessionId, normalizedQuestion)
        : undefined
      const conversationId = options?.conversationId?.trim() || 'default'
      const pendingTurn: TranscriptAskTurn = {
        id: generateId(),
        conversationId,
        question: normalizedQuestion,
        createdAt: Date.now(),
        status: 'pending',
      }

      replaceSessionAskHistory(sessionId, [...(session.askHistory || []), pendingTurn])

      try {
        const result = await askQuestionForSession(
          {
            ...session,
            askHistory: [...(session.askHistory || []), pendingTurn],
          },
          normalizedQuestion,
          useSettingsStore.getState().settings,
          { conversationId, relatedContext },
        )

        const latestSession = get().sessions.find((item) => item.id === sessionId)
        const nextTurn: TranscriptAskTurn = {
          ...pendingTurn,
          answer: result.answer,
          citations: result.citations,
          answeredAt: Date.now(),
          model: result.model,
          status: 'success',
          error: undefined,
        }
        const nextHistory = (latestSession?.askHistory || [pendingTurn]).map((turn) => (
          turn.id === pendingTurn.id ? nextTurn : turn
        ))
        replaceSessionAskHistory(sessionId, nextHistory)
        return nextTurn
      } catch (error) {
        const latestSession = get().sessions.find((item) => item.id === sessionId)
        const message = error instanceof Error ? error.message : '会话问答失败'
        const nextTurn: TranscriptAskTurn = {
          ...pendingTurn,
          answeredAt: Date.now(),
          status: 'error',
          error: message,
        }
        const nextHistory = (latestSession?.askHistory || [pendingTurn]).map((turn) => (
          turn.id === pendingTurn.id ? nextTurn : turn
        ))
        replaceSessionAskHistory(sessionId, nextHistory)
        throw error
      }
    },
    askSessionQuestionStreaming: async (sessionId, question, options) => {
      const normalizedQuestion = question.trim()
      if (!normalizedQuestion) throwUserError('enterQuestion')

      const session = get().sessions.find((item) => item.id === sessionId)
      if (!session) throwUserError('sessionNotFoundForAsk')

      const relatedContext = options?.includeOtherSessions
        ? buildCrossSessionContext(get().sessions, sessionId, normalizedQuestion)
        : undefined
      const conversationId = options?.conversationId?.trim() || 'default'
      const pendingTurn: TranscriptAskTurn = {
        id: generateId(),
        conversationId,
        question: normalizedQuestion,
        createdAt: Date.now(),
        status: 'pending',
      }

      replaceSessionAskHistory(sessionId, [...(session.askHistory || []), pendingTurn])

      const updateTurnAnswer = (partialAnswer: string) => {
        const latestSession = get().sessions.find((item) => item.id === sessionId)
        const nextHistory = (latestSession?.askHistory || [pendingTurn]).map((turn) =>
          turn.id === pendingTurn.id ? { ...turn, answer: partialAnswer } : turn,
        )
        replaceSessionAskHistory(sessionId, nextHistory)
      }

      await askQuestionForSessionStreaming(
        { ...session, askHistory: [...(session.askHistory || []), pendingTurn] },
        normalizedQuestion,
        useSettingsStore.getState().settings,
        {
          onChunk: (partialAnswer) => updateTurnAnswer(partialAnswer),
          onDone: (_fullAnswer, result) => {
            const latestSession = get().sessions.find((item) => item.id === sessionId)
            const nextTurn: TranscriptAskTurn = {
              ...pendingTurn,
              answer: result.answer,
              citations: result.citations,
              answeredAt: Date.now(),
              model: result.model,
              status: 'success',
            }
            const nextHistory = (latestSession?.askHistory || [pendingTurn]).map((turn) =>
              turn.id === pendingTurn.id ? nextTurn : turn,
            )
            replaceSessionAskHistory(sessionId, nextHistory)
          },
          onError: (error) => {
            const latestSession = get().sessions.find((item) => item.id === sessionId)
            const nextTurn: TranscriptAskTurn = {
              ...pendingTurn,
              answeredAt: Date.now(),
              status: 'error',
              error: error.message,
            }
            const nextHistory = (latestSession?.askHistory || [pendingTurn]).map((turn) =>
              turn.id === pendingTurn.id ? nextTurn : turn,
            )
            replaceSessionAskHistory(sessionId, nextHistory)
          },
        },
        { conversationId, signal: options?.signal, relatedContext },
      )
    },
    generateSessionPostProcess: async (sessionId, options) => {
      const session = get().sessions.find((item) => item.id === sessionId)
      if (!session) {
        throwUserError('sessionNotFoundForAnalysis')
      }

      const requestedAt = Date.now()
      get().updateSessionPostProcess(sessionId, {
        status: 'pending',
        error: undefined,
        requestedAt,
      })

      try {
        const { postProcess } = await generateSessionBriefing(
          session,
          useSettingsStore.getState().settings,
        )
        const nextPostProcess = options?.overwrite === false
          ? mergeSessionPostProcess(session.postProcess, {
            ...postProcess,
            status: 'success',
            error: undefined,
            requestedAt,
          })
          : {
            ...postProcess,
            status: 'success' as const,
            error: undefined,
            requestedAt,
          }

        replaceSessionPostProcess(sessionId, nextPostProcess)
        return nextPostProcess
      } catch (error) {
        const message = error instanceof Error ? error.message : 'AI 后处理失败'
        get().updateSessionPostProcess(sessionId, {
          status: 'error',
          error: message,
          requestedAt,
        })
        throw error
      }
    },
    deleteSession: (id) => {
      const { sessions: currentSessions, recoverySession } = get()
      const nextState = applySessionDeletion(currentSessions, id, recoverySession)
      const sessions = sessionRepository.deleteSession(id)
      set({
        sessions,
        recoverySession: nextState.recoverySession,
      })
      void deleteSessionAudio(id).catch((error) => {
        console.warn('[SessionStore] Failed to delete session audio:', error)
      })
    },
    deleteSessionConversation: (sessionId, conversationId) => {
      const session = get().sessions.find((s) => s.id === sessionId)
      if (!session) return
      const nextHistory = (session.askHistory || []).filter(
        (turn) => (turn.conversationId || 'default') !== conversationId,
      )
      replaceSessionAskHistory(sessionId, nextHistory)
    },
    updateSessionTags: (sessionId, tagIds) => {
      const { sessions, recoverySession, currentSessionId, currentSpeakers, currentPostProcess } = get()
      const nextState = applySessionMetadataUpdate(
        sessions,
        sessionId,
        { tagIds },
        {
          currentSessionId,
          recoverySession,
          currentSpeakers,
          currentPostProcess,
        },
      )
      const nextSessions = sessionRepository.updateMetadata(sessionId, { tagIds })
      set({
        sessions: nextSessions,
        recoverySession: nextState.recoverySession,
      })
    },
    updateSessionTopic: (sessionId, topicId) => {
      const { sessions, recoverySession, currentSessionId, currentSpeakers, currentPostProcess } = get()
      const nextState = applySessionMetadataUpdate(
        sessions,
        sessionId,
        { topicId },
        {
          currentSessionId,
          recoverySession,
          currentSpeakers,
          currentPostProcess,
        },
      )
      const nextSessions = sessionRepository.updateMetadata(sessionId, { topicId })
      set({
        sessions: nextSessions,
        recoverySession: nextState.recoverySession,
      })
    },
    replaceAllSessions: (sessions) => {
      const persisted = sessionRepository.replaceAllSessions(sessions)
      set({ sessions: persisted })
      return persisted
    },

    correctionStreamingText: {},
    clearCorrectionStreamingText: (sessionId) => {
      const { correctionStreamingText } = get()
      if (sessionId in correctionStreamingText) {
        const next = { ...correctionStreamingText }
        delete next[sessionId]
        set({ correctionStreamingText: next })
      }
    },

    updateSessionCorrection: (sessionId, patch) => {
      const session = get().sessions.find((s) => s.id === sessionId)
      if (!session) return
      const nextCorrection: TranscriptCorrection = {
        status: 'idle',
        mode: 'quick',
        ...(session.correction || {}),
        ...patch,
      }
      const { recoverySession } = get()
      const sessions = sessionRepository.updateMetadata(sessionId, { correction: nextCorrection })
      set({
        sessions,
        recoverySession: recoverySession?.id === sessionId
          ? { ...recoverySession, correction: nextCorrection }
          : recoverySession,
      })
    },

    detectSessionCorrectionIssues: async (sessionId) => {
      const session = get().sessions.find((s) => s.id === sessionId)
      if (!session) throwUserError('sessionNotFoundForCorrection')

      get().updateSessionCorrection(sessionId, {
        status: 'detecting',
        error: undefined,
        requestedAt: Date.now(),
        mode: 'review',
      })

      try {
        const { issues, model } = await detectCorrectionIssues(
          session,
          useSettingsStore.getState().settings,
        )
        get().updateSessionCorrection(sessionId, {
          status: 'reviewing',
          issues,
          model,
        })
        return issues
      } catch (error) {
        const lang = useUIStore.getState().language
        const message =
          error instanceof Error && error.message
            ? error.message
            : getTranslations(lang).localModel.detectFailed
        get().updateSessionCorrection(sessionId, {
          status: 'error',
          error: message,
        })
        throw error
      }
    },

    startSessionQuickCorrection: async (sessionId, onChunk) => {
      const session = get().sessions.find((s) => s.id === sessionId)
      if (!session) throwUserError('sessionNotFoundForCorrection')

      const model = resolveModelForFeature(
        { ...useSettingsStore.getState().settings.aiPostProcess } as import('../types').AiPostProcessConfig,
        'correction',
      )

      set({ correctionStreamingText: { ...get().correctionStreamingText, [sessionId]: '' } })
      get().updateSessionCorrection(sessionId, {
        status: 'correcting',
        error: undefined,
        requestedAt: Date.now(),
        mode: 'quick',
        model,
      })

      return new Promise<string>((resolve, reject) => {
        correctTranscriptQuick(
          session,
          useSettingsStore.getState().settings,
          {
            onChunk: (chunk) => {
              const prev = get().correctionStreamingText[sessionId] || ''
              set({ correctionStreamingText: { ...get().correctionStreamingText, [sessionId]: prev + chunk } })
              onChunk?.(chunk)
            },
            onDone: (fullText) => {
              get().clearCorrectionStreamingText(sessionId)
              get().updateSessionCorrection(sessionId, {
                status: 'done',
                correctedText: fullText,
                completedAt: Date.now(),
              })
              resolve(fullText)
            },
            onError: (err) => {
              get().clearCorrectionStreamingText(sessionId)
              get().updateSessionCorrection(sessionId, {
                status: 'error',
                error: err.message,
              })
              reject(err)
            },
          },
        ).catch((err) => {
          get().clearCorrectionStreamingText(sessionId)
          const lang = useUIStore.getState().language
          get().updateSessionCorrection(sessionId, {
            status: 'error',
            error: err instanceof Error ? err.message : userErrorMessage('correctionFailed', lang),
          })
          reject(err)
        })
      })
    },

    startSessionReviewCorrection: async (sessionId, acceptedIssues, onChunk) => {
      const session = get().sessions.find((s) => s.id === sessionId)
      if (!session) throwUserError('sessionNotFoundForCorrection')

      const model = resolveModelForFeature(
        { ...useSettingsStore.getState().settings.aiPostProcess } as import('../types').AiPostProcessConfig,
        'correction',
      )

      set({ correctionStreamingText: { ...get().correctionStreamingText, [sessionId]: '' } })
      get().updateSessionCorrection(sessionId, {
        status: 'correcting',
        error: undefined,
        requestedAt: Date.now(),
        mode: 'review',
        model,
        issues: session.correction?.issues?.map((issue) => ({
          ...issue,
          accepted: acceptedIssues.some((a) => a.id === issue.id),
        })),
      })

      return new Promise<string>((resolve, reject) => {
        correctTranscriptWithReview(
          session,
          acceptedIssues,
          useSettingsStore.getState().settings,
          {
            onChunk: (chunk) => {
              const prev = get().correctionStreamingText[sessionId] || ''
              set({ correctionStreamingText: { ...get().correctionStreamingText, [sessionId]: prev + chunk } })
              onChunk?.(chunk)
            },
            onDone: (fullText) => {
              get().clearCorrectionStreamingText(sessionId)
              get().updateSessionCorrection(sessionId, {
                status: 'done',
                correctedText: fullText,
                completedAt: Date.now(),
              })
              resolve(fullText)
            },
            onError: (err) => {
              get().clearCorrectionStreamingText(sessionId)
              get().updateSessionCorrection(sessionId, {
                status: 'error',
                error: err.message,
              })
              reject(err)
            },
          },
        ).catch((err) => {
          get().clearCorrectionStreamingText(sessionId)
          const lang = useUIStore.getState().language
          get().updateSessionCorrection(sessionId, {
            status: 'error',
            error: err instanceof Error ? err.message : userErrorMessage('correctionFailed', lang),
          })
          reject(err)
        })
      })
    },
  }
})
