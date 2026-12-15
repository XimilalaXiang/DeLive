/**
 * CaptionBridge — 字幕窗口文本同步
 *
 * 封装与 Electron 字幕窗口之间的 IPC 调用，
 * 内部维护去重状态，避免重复推送相同内容。
 */

export class CaptionBridge {
  private lastStableText = ''
  private lastActiveText = ''
  private lastTranslatedStableText = ''
  private lastTranslatedActiveText = ''
  private lastIsFinal = false
  private hasSynced = false

  /** 推送文本到字幕窗口，自动去重 */
  update(
    stableText: string,
    activeText: string,
    translatedStableText = '',
    translatedActiveText = '',
  ): void {
    const isFinal = activeText.length === 0
      && translatedActiveText.length === 0
      && (stableText.length > 0 || translatedStableText.length > 0)

    if (
      stableText === this.lastStableText &&
      activeText === this.lastActiveText &&
      translatedStableText === this.lastTranslatedStableText &&
      translatedActiveText === this.lastTranslatedActiveText &&
      isFinal === this.lastIsFinal
    ) {
      return
    }
    const stablePrefix = stableText.startsWith(this.lastStableText)
    const translatedPrefix = translatedStableText.startsWith(this.lastTranslatedStableText)
    const reset = !this.hasSynced || !stablePrefix || !translatedPrefix
    const stableDelta = reset ? stableText : stableText.slice(this.lastStableText.length)
    const translatedStableDelta = reset
      ? translatedStableText
      : translatedStableText.slice(this.lastTranslatedStableText.length)

    this.lastStableText = stableText
    this.lastActiveText = activeText
    this.lastTranslatedStableText = translatedStableText
    this.lastTranslatedActiveText = translatedActiveText
    this.lastIsFinal = isFinal
    this.hasSynced = true

    window.electronAPI?.captionAppendText(
      stableDelta,
      activeText,
      isFinal,
      translatedStableDelta,
      translatedActiveText,
      reset,
    )
  }

  /** 清空字幕并重置去重状态 */
  clear(): void {
    this.lastStableText = ''
    this.lastActiveText = ''
    this.lastTranslatedStableText = ''
    this.lastTranslatedActiveText = ''
    this.lastIsFinal = false
    this.hasSynced = false
    window.electronAPI?.captionAppendText('', '', false, '', '', true)
  }
}
