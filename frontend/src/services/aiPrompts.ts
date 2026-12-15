import type { AiPostProcessConfig, TranscriptSession } from '../types'

export const MAX_TRANSCRIPT_CHARS = 24_000
const SUMMARY_CHUNK_CHARS = 16_000

export function appendGlossary(prompt: string, glossary?: string): string {
  const terms = glossary?.trim()
  if (!terms) return prompt
  return `${prompt}\n\nGlossary (prefer these exact terms/spellings):\n${terms.slice(0, 4000)}`
}

export function buildSystemPrompt(language: NonNullable<AiPostProcessConfig['promptLanguage']>,
  glossary?: string,
): string {
  if (language === 'ko') {
    return appendGlossary([
      '너는 전사 내용을 구조화된 회의록으로 정리하는 어시스턴트다.',
      'titleSuggestion, tagSuggestions, summary, actionItems, keywords, chapters 여섯 개 키만 담은 JSON 객체만 반환한다.',
      'titleSuggestion은 짧고 구체적인 제목이다.',
      'tagSuggestions는 짧은 주제 태그의 배열이다.',
      'summary는 간결한 문단이다.',
      'actionItems는 실행 가능한 항목 문자열의 배열이다.',
      'keywords는 짧은 키워드의 배열이다.',
      'chapters는 title과 summary로 이루어진 객체의 배열이다.',
      '전사 내용에 근거가 없는 사실은 지어내지 않는다.',
      '모든 출력은 한국어로 작성한다.',
    ].join(' '), glossary)
  }

  if (language === 'en') {
    return appendGlossary([
      'You are an assistant that converts a transcript into structured meeting notes.',
      'Return only a JSON object with keys: titleSuggestion, tagSuggestions, summary, actionItems, keywords, chapters.',
      'titleSuggestion must be a short, specific title.',
      'tagSuggestions must be an array of short topic tags.',
      'summary must be a concise paragraph.',
      'actionItems must be an array of actionable bullet-style strings.',
      'keywords must be an array of short keywords.',
      'chapters must be an array of objects with title and summary.',
      'Do not invent facts that are not supported by the transcript.',
    ].join(' '), glossary)
  }

  return appendGlossary([
    '你是一个把转录内容整理成结构化摘要的助手。',
    '你只能返回 JSON 对象，且只允许包含 titleSuggestion、tagSuggestions、summary、actionItems、keywords、chapters 六个字段。',
    'titleSuggestion 是简洁明确的标题建议。',
    'tagSuggestions 是简短标签数组。',
    'summary 是简洁摘要。',
    'actionItems 是行动项字符串数组。',
    'keywords 是关键词字符串数组。',
    'chapters 是由 title 和 summary 组成的数组。',
    '不要编造转录中不存在的事实。',
  ].join(''), glossary)
}

export function buildUserPrompt(
  session: TranscriptSession,
  language: NonNullable<AiPostProcessConfig['promptLanguage']>,
  preference?: AiPostProcessConfig['preferCorrectedText'],
): string {
  const transcriptBlock = buildSessionContextBlock(session, preference)

  if (language === 'ko') {
    return [
      `세션 제목: ${session.title}`,
      '아래 전사 내용을 회고에 쓸 수 있도록 구조화된 브리핑으로 정리해 줘.',
      '간결하고 정확하며 바로 실행에 옮길 수 있게 써 줘.',
      '전사 내용:',
      transcriptBlock,
    ].join('\n\n')
  }

  if (language === 'en') {
    return [
      `Session title: ${session.title}`,
      'Generate a structured briefing for this transcript.',
      'Keep output concise and useful for review.',
      'Transcript:',
      transcriptBlock,
    ].join('\n\n')
  }

  return [
    `会话标题：${session.title}`,
    '请为下面的转录生成结构化 briefing，结果适合会后回顾。',
    '输出要简洁、准确、可操作。',
    '转录内容：',
    transcriptBlock,
  ].join('\n\n')
}

export function resolveTranscriptText(
  session: TranscriptSession,
  preference: AiPostProcessConfig['preferCorrectedText'],
): string {
  const pref = preference || 'auto'
  const hasCorrected = session.correction?.status === 'done'
    && typeof session.correction.correctedText === 'string'
    && session.correction.correctedText.trim().length > 0

  if (pref === 'corrected' && hasCorrected) return session.correction!.correctedText!.trim()
  if (pref === 'auto' && hasCorrected) return session.correction!.correctedText!.trim()
  return session.transcript.trim()
}

function buildSessionContextBlock(
  session: TranscriptSession,
  preference?: AiPostProcessConfig['preferCorrectedText'],
): string {
  const transcript = resolveTranscriptText(session, preference)
  const clippedTranscript = transcript.length > MAX_TRANSCRIPT_CHARS
    ? `${transcript.slice(0, MAX_TRANSCRIPT_CHARS)}\n\n[truncated]`
    : transcript
  const translatedTranscript = session.translatedTranscript?.text?.trim()
  return translatedTranscript
    ? `${clippedTranscript}\n\n=== translated ===\n${translatedTranscript}`
    : clippedTranscript
}

export function buildAskSystemPrompt(language: NonNullable<AiPostProcessConfig['promptLanguage']>,
  glossary?: string,
): string {
  if (language === 'ko') {
    return appendGlossary([
      '너는 제공된 전사 내용(필요 시 다른 세션의 관련 발췌 포함)에 근거해 답하는 어시스턴트다.',
      'answer와 citations 두 개 키만 담은 JSON 객체만 반환한다.',
      'answer는 제공된 전사/발췌에만 근거해야 한다.',
      'citations는 quote와 선택적 speakerLabel로 이루어진 객체의 배열이다.',
      '가능하면 전사 내용의 짧은 원문을 그대로 인용한다.',
      '전사 내용에 답이 없으면 없다고 분명히 밝힌다.',
      '모든 출력은 한국어로 작성한다.',
    ].join(' '), glossary)
  }

  if (language === 'en') {
    return appendGlossary([
      'You answer questions using the provided transcript and any related excerpts from other sessions.',
      'Return only a JSON object with keys: answer, citations.',
      'answer must be grounded in the provided transcript/excerpts only.',
      'citations must be an array of objects with quote and optional speakerLabel.',
      'Use exact short quotes from the transcript whenever possible.',
      'If the answer is not in the transcript, say so explicitly.',
    ].join(' '), glossary)
  }

  return appendGlossary([
    '你是一个基于提供转录内容（必要时可参考其他会话摘录）回答问题的助手。',
    '你只能返回 JSON 对象，且只允许包含 answer 和 citations 两个字段。',
    'answer 必须严格基于提供的转录/摘录。',
    'citations 必须是由 quote 和可选 speakerLabel 组成的数组。',
    '尽量引用转录中的原句短片段。',
    '如果转录中没有答案，要明确说明无法从当前会话确认。',
  ].join(''), glossary)
}

export function buildAskUserPrompt(
  session: TranscriptSession,
  question: string,
  language: NonNullable<AiPostProcessConfig['promptLanguage']>,
  preference?: AiPostProcessConfig['preferCorrectedText'],
  relatedContext?: string,
): string {
  const transcript = resolveTranscriptText(session, preference)
  const transcriptBlock = selectRelevantTranscriptContext(transcript, question)
  const previousTurns = (session.askHistory || [])
    .filter((turn) => turn.status === 'success' && turn.answer?.trim())
    .slice(-4)

  const historyBlock = previousTurns.length > 0
    ? previousTurns.map((turn) => `Q: ${turn.question}\nA: ${turn.answer}`).join('\n\n')
    : ''
  const relatedBlock = relatedContext?.trim()
    ? `${language === 'ko' ? '다른 세션 관련 발췌' : language === 'en' ? 'Related excerpts from other sessions' : '其他会话相关摘录'}:\n${relatedContext.trim()}`
    : ''

  if (language === 'ko') {
    return [
      `세션 제목: ${session.title}`,
      historyBlock ? `이전 질문과 답변:\n${historyBlock}` : '',
      `질문:\n${question.trim()}`,
      '전사 내용:',
      transcriptBlock,
      relatedBlock,
    ].filter(Boolean).join('\n\n')
  }

  if (language === 'en') {
    return [
      `Session title: ${session.title}`,
      historyBlock ? `Previous Q&A:\n${historyBlock}` : '',
      `Question:\n${question.trim()}`,
      'Transcript:',
      transcriptBlock,
      relatedBlock,
    ].filter(Boolean).join('\n\n')
  }

  return [
    `会话标题：${session.title}`,
    historyBlock ? `历史问答：\n${historyBlock}` : '',
    `问题：\n${question.trim()}`,
    '转录内容：',
    transcriptBlock,
    relatedBlock,
  ].filter(Boolean).join('\n\n')
}

export function buildMindMapSystemPrompt(language: NonNullable<AiPostProcessConfig['promptLanguage']>,
  glossary?: string,
): string {
  if (language === 'ko') {
    return appendGlossary([
      '너는 하나의 세션 전사 내용을 Markmap 호환 Markdown 마인드맵으로 만드는 역할이다.',
      'title과 markdown 두 개 키만 담은 JSON 객체만 반환한다.',
      'markdown은 단일 # 루트 제목으로 시작하는 올바른 Markmap Markdown이어야 한다.',
      '분기와 하위 분기는 ##, ### 같은 계층 제목으로 표현한다.',
      '구조는 간결하고 읽기 쉬우며 전사 내용에 근거해야 한다.',
      '코드 펜스는 넣지 않는다.',
      '모든 출력은 한국어로 작성한다.',
    ].join(' '), glossary)
  }

  if (language === 'en') {
    return appendGlossary([
      'You generate a Markmap-compatible Markdown mind map for a single transcript session.',
      'Return only a JSON object with keys: title, markdown.',
      'markdown must be valid Markmap Markdown that starts with a single # root heading.',
      'Use nested headings like ## and ### for branches and sub-branches.',
      'Keep the structure concise, readable, and grounded in the transcript.',
      'Do not include code fences.',
    ].join(' '), glossary)
  }

  return appendGlossary([
    '你负责为单个会话转录生成兼容 Markmap 的 Markdown 思维导图。',
    '你只能返回 JSON 对象，且只允许包含 title 和 markdown 两个字段。',
    'markdown 必须是合法的 Markmap Markdown，并且以单个 # 根标题开头。',
    '使用 ##、### 这样的层级标题表示分支和子分支。',
    '结构要简洁、清晰，并严格基于转录内容。',
    '不要返回代码块围栏。',
  ].join(''), glossary)
}

export function buildMindMapUserPrompt(
  session: TranscriptSession,
  language: NonNullable<AiPostProcessConfig['promptLanguage']>,
  preference?: AiPostProcessConfig['preferCorrectedText'],
): string {
  const transcriptBlock = buildSessionContextBlock(session, preference)
  const summaryBlock = session.postProcess?.summary?.trim()
    ? `Summary:\n${session.postProcess.summary.trim()}`
    : ''
  const actionBlock = session.postProcess?.actionItems?.length
    ? `Action items:\n${session.postProcess.actionItems.join('\n')}`
    : ''
  const keywordsBlock = session.postProcess?.keywords?.length
    ? `Keywords:\n${session.postProcess.keywords.join(', ')}`
    : ''

  if (language === 'ko') {
    return [
      `세션 제목: ${session.title}`,
      summaryBlock ? `요약:\n${session.postProcess?.summary?.trim()}` : '',
      actionBlock ? `실행 항목:\n${session.postProcess?.actionItems?.join('\n')}` : '',
      keywordsBlock ? `키워드:\n${session.postProcess?.keywords?.join(', ')}` : '',
      '이 세션을 빠르게 훑어볼 수 있는 마인드맵을 만들어 줘.',
      '전사 내용:',
      transcriptBlock,
    ].filter(Boolean).join('\n\n')
  }

  if (language === 'en') {
    return [
      `Session title: ${session.title}`,
      summaryBlock,
      actionBlock,
      keywordsBlock,
      'Generate a concise mind map that helps someone review this session quickly.',
      'Transcript:',
      transcriptBlock,
    ].filter(Boolean).join('\n\n')
  }

  return [
    `会话标题：${session.title}`,
    summaryBlock ? `摘要：\n${session.postProcess?.summary?.trim()}` : '',
    actionBlock ? `行动项：\n${session.postProcess?.actionItems?.join('\n')}` : '',
    keywordsBlock ? `关键词：\n${session.postProcess?.keywords?.join('，')}` : '',
    '请生成一份适合快速回顾会话内容的思维导图。',
    '转录内容：',
    transcriptBlock,
  ].filter(Boolean).join('\n\n')
}

export function splitTranscriptForSummary(
  transcript: string,
  maxChars = SUMMARY_CHUNK_CHARS,
): string[] {
  const text = transcript.trim()
  if (!text) return []
  if (text.length <= maxChars) return [text]

  const chunks: string[] = []
  let start = 0
  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length)
    if (end < text.length) {
      const window = text.slice(start, end)
      const candidates = [
        window.lastIndexOf('\n'),
        window.lastIndexOf('。'),
        window.lastIndexOf('！'),
        window.lastIndexOf('？'),
        window.lastIndexOf('. '),
        window.lastIndexOf('! '),
        window.lastIndexOf('? '),
      ]
      const breakAt = Math.max(...candidates)
      if (breakAt > maxChars * 0.5) end = start + breakAt + 1
    }
    const chunk = text.slice(start, end).trim()
    if (chunk) chunks.push(chunk)
    start = end
  }
  return chunks
}


export function queryTerms(query: string): string[] {
  const lower = query.toLowerCase()
  const parts = lower.split(/[\s,，。.!?;:、"'“”‘’（）()]+/).filter(Boolean)
  const terms = new Set<string>()
  for (const part of parts) {
    if (part.length >= 2) terms.add(part)
    if (/[\u4e00-\u9fff]/.test(part)) {
      for (let i = 0; i < part.length - 1; i += 1) terms.add(part.slice(i, i + 2))
    }
  }
  return [...terms]
}

export function selectRelevantTranscriptContext(
  transcript: string,
  query: string,
  maxChars = MAX_TRANSCRIPT_CHARS,
): string {
  const text = transcript.trim()
  if (text.length <= maxChars) return text

  const terms = queryTerms(query)
  if (terms.length === 0) return `${text.slice(0, maxChars)}\n\n[truncated]`

  const chunks = splitTranscriptForSummary(text, 1_200)
  const scored = chunks.map((chunk, index) => {
    const lower = chunk.toLowerCase()
    const score = terms.reduce((total, term) => total + (lower.includes(term) ? 1 : 0), 0)
    return { chunk, index, score }
  })

  const selected = scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, Math.max(4, Math.ceil(maxChars / 1_200)))
    .sort((a, b) => a.index - b.index)
    .map((item) => item.chunk)

  if (selected.length === 0) return `${text.slice(0, maxChars)}\n\n[truncated]`

  const combined: string[] = []
  let used = 0
  for (const chunk of selected) {
    if (used + chunk.length + 2 > maxChars) break
    combined.push(chunk)
    used += chunk.length + 2
  }
  return combined.length > 0
    ? `${combined.join('\n\n')}\n\n[relevant excerpts]`
    : `${text.slice(0, maxChars)}\n\n[truncated]`
}

export function buildChunkSummarySystemPrompt(language: NonNullable<AiPostProcessConfig['promptLanguage']>,
  glossary?: string,
): string {
  if (language === 'ko') {
    return appendGlossary([
      '너는 긴 회의 전사의 한 구간을 요약하는 도우미다.',
      '이름, 결정, 숫자, 실행 항목을 보존하되 600자 이내의 간결한 글머리표로만 답한다.',
      '전사에 없는 내용을 지어내지 않는다.',
      '모든 출력은 한국어로 작성한다.',
    ].join(' '), glossary)
  }
  if (language === 'en') {
    return appendGlossary([
      'You summarize one chunk of a long meeting transcript.',
      'Preserve names, decisions, numbers and action items, and answer only with concise bullet points under 600 characters.',
      'Do not invent facts outside the transcript.',
    ].join(' '), glossary)
  }
  return appendGlossary([
    '你负责总结长会议转录中的一个片段。',
    '保留人名、决定、数字和行动项，只输出不超过 600 字的简洁要点列表。',
    '不要编造转录之外的事实。',
  ].join(''), glossary)
}

export function buildChunkSummaryUserPrompt(
  title: string,
  chunk: string,
  index: number,
  total: number,
  language: NonNullable<AiPostProcessConfig['promptLanguage']>,
): string {
  if (language === 'ko') {
    return [`세션 제목: ${title}`, `전사 구간 ${index}/${total}:`, chunk].join('\n\n')
  }
  if (language === 'en') {
    return [`Session title: ${title}`, `Transcript chunk ${index}/${total}:`, chunk].join('\n\n')
  }
  return [`会话标题：${title}`, `转录片段 ${index}/${total}：`, chunk].join('\n\n')
}

export function buildStructuredBriefingMessages(
  session: TranscriptSession,
  language: NonNullable<AiPostProcessConfig['promptLanguage']>,
  preference?: AiPostProcessConfig['preferCorrectedText'],
  glossary?: string,
): Array<{ role: 'system' | 'user'; content: string }> {
  return [
    { role: 'system', content: buildSystemPrompt(language, glossary) },
    { role: 'user', content: buildUserPrompt(session, language, preference) },
  ]
}

