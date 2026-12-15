import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Check, FileText, History, Languages, Pencil, RotateCcw, X } from 'lucide-react'
import type { TranscriptSession } from '../../types'
import { useUIStore } from '../../stores/uiStore'
import { useSessionStore } from '../../stores/sessionStore'
import { getSessionAudio } from '../../utils/sessionAudioStorage'

interface TranscriptTabProps {
  session: TranscriptSession
}

function formatMs(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function getSpeakerLabel(
  speakerId: string | undefined,
  speakerNameMap: Record<string, string>,
): string {
  if (!speakerId) return 'Speaker'
  return speakerNameMap[speakerId] || speakerId
}

function getSpeakerShortLabel(speakerId: string, speakerIds: string[]): string {
  const index = speakerIds.indexOf(speakerId)
  return `S${index + 1}`
}

const SPEAKER_BADGE_COLORS = [
  { bg: 'bg-blue-500', text: 'text-white', border: 'border-blue-200 dark:border-blue-800', label: 'text-blue-700 dark:text-blue-300', highlight: 'bg-blue-50 dark:bg-blue-950/30' },
  { bg: 'bg-emerald-500', text: 'text-white', border: 'border-emerald-200 dark:border-emerald-800', label: 'text-emerald-700 dark:text-emerald-300', highlight: 'bg-emerald-50 dark:bg-emerald-950/30' },
  { bg: 'bg-amber-500', text: 'text-white', border: 'border-amber-200 dark:border-amber-800', label: 'text-amber-700 dark:text-amber-300', highlight: 'bg-amber-50 dark:bg-amber-950/30' },
  { bg: 'bg-purple-500', text: 'text-white', border: 'border-purple-200 dark:border-purple-800', label: 'text-purple-700 dark:text-purple-300', highlight: 'bg-purple-50 dark:bg-purple-950/30' },
  { bg: 'bg-rose-500', text: 'text-white', border: 'border-rose-200 dark:border-rose-800', label: 'text-rose-700 dark:text-rose-300', highlight: 'bg-rose-50 dark:bg-rose-950/30' },
  { bg: 'bg-cyan-500', text: 'text-white', border: 'border-cyan-200 dark:border-cyan-800', label: 'text-cyan-700 dark:text-cyan-300', highlight: 'bg-cyan-50 dark:bg-cyan-950/30' },
]

function getSpeakerBadgeColor(speakerId: string, speakerIds: string[]) {
  const index = speakerIds.indexOf(speakerId)
  return SPEAKER_BADGE_COLORS[index % SPEAKER_BADGE_COLORS.length]
}

export function TranscriptTab({ session }: TranscriptTabProps) {
  const { t } = useUIStore()
  const updateSessionSegmentText = useSessionStore((state) => state.updateSessionSegmentText)
  const restoreSessionRevision = useSessionStore((state) => state.restoreSessionRevision)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [draftText, setDraftText] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const translatedText = session.translatedTranscript?.text?.trim() || ''
  const speakerSegments = useMemo(
    () => (session.segments || []).flatMap((segment, index) => (
      segment.speakerId && segment.text.trim() ? [{ ...segment, originalIndex: index }] : []
    )),
    [session.segments],
  )
  const sessionSpeakers = useMemo(
    () => (session.speakers || []).filter((speaker) => speaker.id.trim()),
    [session.speakers],
  )
  const speakerNameMap = useMemo(
    () =>
      Object.fromEntries(
        sessionSpeakers.map((speaker) => [
          speaker.id,
          speaker.displayName?.trim() || speaker.label?.trim() || speaker.id,
        ]),
      ),
    [sessionSpeakers],
  )
  const speakerIds = useMemo(
    () => [...new Set(speakerSegments.map((s) => s.speakerId).filter(Boolean) as string[])],
    [speakerSegments],
  )

  const handleSegmentHover = useCallback((index: number | null) => {
    setHoveredIndex(index)
  }, [])

  useEffect(() => {
    let disposed = false
    let objectUrl: string | null = null
    getSessionAudio(session.id).then((blob) => {
      if (!disposed && blob) {
        objectUrl = URL.createObjectURL(blob)
        setAudioUrl(objectUrl)
      }
    }).catch(() => undefined)
    return () => {
      disposed = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [session.id])

  if (!session.transcript && !translatedText) {
    return (
      <div className="flex h-full flex-col items-center justify-center text-muted-foreground py-12">
        <div className="bg-muted w-16 h-16 rounded-full flex items-center justify-center mb-4">
          <FileText className="w-8 h-8 opacity-50" />
        </div>
        <p className="text-sm">{t.preview.noContent}</p>
      </div>
    )
  }

  return (
    <div ref={contentRef} className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-3xl px-6 py-6">
        {audioUrl && (
          <audio controls src={audioUrl} className="mb-5 w-full" preload="metadata" />
        )}
        {session.revisions && session.revisions.length > 0 && (
          <div className="mb-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowHistory((value) => !value)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <History className="h-3.5 w-3.5" />
                {t.preview.versionHistory} ({session.revisions.length})
              </button>
            </div>
            {showHistory && (
              <div className="mt-2 space-y-1.5 rounded-xl border border-border bg-muted/20 p-3">
                {session.revisions.map((revision) => (
                  <div key={revision.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <History className="h-3 w-3" />
                      {new Date(revision.createdAt).toLocaleString()}
                      <span className="rounded bg-muted px-1.5 py-0.5">
                        {revision.label === 'segment-edit'
                          ? t.preview.editSegment
                          : revision.label === 'before-restore'
                            ? t.preview.restoreVersion
                            : revision.label}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => restoreSessionRevision(session.id, revision.id)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-primary hover:bg-primary/10"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t.preview.restoreVersion}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {speakerSegments.length > 0 ? (
          <div className="space-y-0.5">
            {speakerSegments.map((segment, index) => {
              const prevSegment = index > 0 ? speakerSegments[index - 1] : null
              const isSameSpeaker = prevSegment?.speakerId === segment.speakerId
              const isHovered = hoveredIndex === index
              const colors = segment.speakerId
                ? getSpeakerBadgeColor(segment.speakerId, speakerIds)
                : SPEAKER_BADGE_COLORS[0]

              return (
                <div
                  key={`${segment.speakerId || 'speaker'}-${index}`}
                  className={`group flex items-start gap-3 rounded-lg px-3 py-2 transition-colors ${
                    isHovered ? colors.highlight : ''
                  }`}
                  onMouseEnter={() => handleSegmentHover(index)}
                  onMouseLeave={() => handleSegmentHover(null)}
                >
                  {/* Speaker circle badge — shown on speaker change */}
                  <div className="w-7 shrink-0 pt-0.5 flex justify-center">
                    {!isSameSpeaker && segment.speakerId ? (
                      <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold ${colors.bg} ${colors.text}`}>
                        {getSpeakerShortLabel(segment.speakerId, speakerIds)}
                      </span>
                    ) : (
                      <span className="h-6 w-6" />
                    )}
                  </div>

                  {/* Speaker name + timestamp header */}
                  <div className="min-w-0 flex-1">
                    {!isSameSpeaker && segment.speakerId && (
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-semibold ${colors.label}`}>
                          {getSpeakerLabel(segment.speakerId, speakerNameMap)}
                        </span>
                        {segment.startMs != null && (
                          <span className="text-[10px] font-mono tabular-nums text-muted-foreground/60">
                            {formatMs(segment.startMs)}
                          </span>
                        )}
                      </div>
                    )}
                    {isSameSpeaker && segment.startMs != null && (
                      <span
                        className={`mb-0.5 inline-block text-[10px] font-mono tabular-nums ${
                          isHovered ? 'text-muted-foreground' : 'text-muted-foreground/30'
                        }`}
                      >
                        {formatMs(segment.startMs)}
                      </span>
                    )}
                    {editingIndex === segment.originalIndex ? (
                      <div className="space-y-2">
                        <textarea
                          value={draftText}
                          onChange={(event) => setDraftText(event.target.value)}
                          rows={3}
                          autoFocus
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              updateSessionSegmentText(session.id, segment.originalIndex, draftText)
                              setEditingIndex(null)
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                          >
                            <Check className="h-3 w-3" />
                            {t.common.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingIndex(null)}
                            className="inline-flex items-center gap-1 rounded-md border border-input px-2.5 py-1 text-xs font-medium hover:bg-accent"
                          >
                            <X className="h-3 w-3" />
                            {t.common.cancel}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="group/segment relative">
                        <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90 m-0">
                          {segment.text}
                        </p>
                        {isHovered && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIndex(segment.originalIndex)
                              setDraftText(segment.text)
                            }}
                            className="absolute -right-2 top-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label={t.preview.editSegment}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : session.transcript ? (
          <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
            {session.transcript}
          </p>
        ) : null}

        {(session.transcript || speakerSegments.length > 0) && translatedText && (
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              <Languages className="h-3 w-3" />
              Translation
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>
        )}

        {translatedText && (
          <p className="text-sm leading-relaxed whitespace-pre-wrap text-info/80 dark:text-info/70">
            {translatedText}
          </p>
        )}
      </div>
    </div>
  )
}
