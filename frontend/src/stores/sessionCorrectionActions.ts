import type { TranscriptCorrection } from '../types'
import type { SessionGet, SessionSet } from './sessionActionHelpers'
import type { SessionState } from './sessionStore'
import {
  correctTranscriptQuick,
  correctTranscriptWithReview,
  detectCorrectionIssues,
} from '../services/aiCorrection'
import { resolveModelForFeature } from '../services/aiPostProcess'
import { sessionRepository } from '../utils/sessionRepository'
import { getTranslations } from '../i18n'
import { throwUserError, userErrorMessage } from '../utils/userErrors'
import { useSettingsStore } from './settingsStore'
import { useUIStore } from './uiStore'

type SessionCorrectionActions = Pick<
  SessionState,
  | 'updateSessionCorrection'
  | 'detectSessionCorrectionIssues'
  | 'startSessionQuickCorrection'
  | 'startSessionReviewCorrection'
  | 'correctionStreamingText'
  | 'clearCorrectionStreamingText'
>

export function createSessionCorrectionActions(
  get: SessionGet,
  set: SessionSet,
): SessionCorrectionActions {
  return {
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
}
