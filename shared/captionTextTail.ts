export const CAPTION_TEXT_TAIL_CHARS = 4000

/** Caption windows only display the last few lines; avoid shipping the full transcript. */
export function getCaptionTextTail(text: string, maxChars = CAPTION_TEXT_TAIL_CHARS): string {
  if (text.length <= maxChars) return text
  return text.slice(-maxChars)
}
