import type { Tag, TranscriptSession } from '../types'

export function buildSessionSearchText(session: TranscriptSession, tags: Tag[]): string {
  const tagNames = (session.tagIds || [])
    .map((tagId) => tags.find((tag) => tag.id === tagId)?.name || '')
    .filter(Boolean)
  const postProcessSearch = [
    session.postProcess?.summary || '',
    ...(session.postProcess?.actionItems || []),
    ...(session.postProcess?.keywords || []),
    ...(session.postProcess?.tagSuggestions || []),
    ...(session.postProcess?.chapters || []).flatMap((chapter) => [
      chapter.title || '',
      chapter.summary || '',
    ]),
  ]
  const speakerSearch = [
    ...(session.speakers || []).flatMap((speaker) => [
      speaker.id,
      speaker.label,
      speaker.displayName || '',
    ]),
    ...(session.segments || []).map((segment) => segment.speakerId || ''),
  ]

  return [
    session.title,
    session.date,
    session.time,
    session.transcript,
    session.translatedTranscript?.text || '',
    session.providerId || '',
    ...tagNames,
    ...postProcessSearch,
    ...speakerSearch,
  ]
    .join('\n')
    .toLowerCase()
}
