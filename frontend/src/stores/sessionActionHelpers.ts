import type { TranscriptAskTurn, TranscriptMindMap, TranscriptPostProcess, TranscriptRevision, TranscriptSession } from '../types'
import { applySessionMetadataUpdate } from '../utils/sessionMetadata'
import { sessionRepository } from '../utils/sessionRepository'
import { generateId } from '../utils/storageUtils'
import type { SessionState } from './sessionStore'

export type SessionGet = () => SessionState
export type SessionSet = (partial: Partial<SessionState>) => void

export interface SessionActionHelpers {
  replaceSessionPostProcess: (sessionId: string, nextPostProcess: TranscriptPostProcess) => void
  createSessionRevision: (session: TranscriptSession, label: string) => TranscriptRevision
  replaceSessionAskHistory: (sessionId: string, askHistory: TranscriptAskTurn[]) => void
  replaceSessionMindMap: (sessionId: string, mindMap: TranscriptMindMap) => void
}

export function createSessionActionHelpers(get: SessionGet, set: SessionSet): SessionActionHelpers {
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
    replaceSessionPostProcess,
    createSessionRevision,
    replaceSessionAskHistory,
    replaceSessionMindMap,
  }
}
