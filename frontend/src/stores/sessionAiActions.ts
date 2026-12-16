import type { TranscriptAskTurn, TranscriptMindMap } from '../types'
import type { SessionActionHelpers, SessionGet } from './sessionActionHelpers'
import type { SessionState } from './sessionStore'
import {
  askQuestionForSession,
  askQuestionForSessionStreaming,
  generateSessionBriefing,
  generateSessionMindMap as generateMindMapForSession,
} from '../services/aiPostProcess'
import { mergeSessionPostProcess } from '../utils/sessionLifecycle'
import { buildCrossSessionContext } from '../utils/sessionRag'
import { generateId } from '../utils/storageUtils'
import { throwUserError } from '../utils/userErrors'
import { useSettingsStore } from './settingsStore'

type SessionAiActions = Pick<
  SessionState,
  | 'updateSessionPostProcess'
  | 'updateSessionMindMap'
  | 'generateSessionMindMap'
  | 'askSessionQuestion'
  | 'askSessionQuestionStreaming'
  | 'generateSessionPostProcess'
  | 'deleteSessionConversation'
>

export function createSessionAiActions(
  get: SessionGet,
  helpers: SessionActionHelpers,
): SessionAiActions {
  const { replaceSessionPostProcess, replaceSessionAskHistory, replaceSessionMindMap } = helpers
  return {
    updateSessionPostProcess: (sessionId, patch) => {
      const currentSession = get().sessions.find((session) => session.id === sessionId)
      const nextPostProcess = mergeSessionPostProcess(currentSession?.postProcess, patch)
      replaceSessionPostProcess(sessionId, nextPostProcess)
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
    deleteSessionConversation: (sessionId, conversationId) => {
      const session = get().sessions.find((item) => item.id === sessionId)
      if (!session) return
      const nextHistory = (session.askHistory || []).filter(
        (turn) => (turn.conversationId || 'default') !== conversationId,
      )
      replaceSessionAskHistory(sessionId, nextHistory)
    },
  }
}
