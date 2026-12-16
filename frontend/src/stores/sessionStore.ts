import { create } from 'zustand'
import type {
  CorrectionIssue,
  RecordingState,
  TranscriptAskTurn,
  TranscriptCorrection,
  TranscriptMindMap,
  TranscriptPostProcess,
  TranscriptSegment,
  TranscriptSession,
  TranscriptSpeaker,
} from '../types'
import type { TranscriptToken } from '../types/asr'
import { sessionRepository } from '../utils/sessionRepository'
import { formatTime } from '../utils/storage'
import {
  buildRuntimeStateFromSession,
  createDraftSession,
} from '../utils/sessionLifecycle'
import {
  applySessionDeletion,
  applySessionMetadataUpdate,
} from '../utils/sessionMetadata'
import { resolveProviderMode } from '../utils/providerMetadata'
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
import { createSessionActionHelpers } from './sessionActionHelpers'
import { createSessionAiActions } from './sessionAiActions'
import { createSessionCorrectionActions } from './sessionCorrectionActions'
import { buildBackupData } from '../utils/backupStorage'
import { buildCloudBackupIpcConfig } from '../utils/cloudBackupConfig'
import { useUIStore } from './uiStore'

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

  const actionHelpers = createSessionActionHelpers(get, set)
  const { createSessionRevision } = actionHelpers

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
    ...createSessionAiActions(get, actionHelpers),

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

    ...createSessionCorrectionActions(get, set),
  }
})
