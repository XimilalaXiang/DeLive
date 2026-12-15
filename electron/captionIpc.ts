import type { IpcMain } from 'electron'
import { createCaptionWindowController } from './captionWindow'
import { broadcastLiveTranscript } from './apiBroadcast'
import { assertTrustedSender } from './ipcSecurity'

let captionStableText = ''
let captionActiveText = ''
let captionTranslatedStableText = ''
let captionTranslatedActiveText = ''

interface RegisterCaptionIpcOptions {
  ipcMain: IpcMain
  controller: ReturnType<typeof createCaptionWindowController>
}

export function registerCaptionIpc({ ipcMain, controller }: RegisterCaptionIpcOptions): void {
  ipcMain.handle('caption-toggle', (event, enable?: boolean, source?: string) => {
    assertTrustedSender(event, 'caption-toggle')
    return controller.toggleWindow(enable, source)
  })

  ipcMain.handle('caption-get-status', (event) => {
    assertTrustedSender(event, 'caption-get-status')
    return controller.getStatus()
  })

  ipcMain.handle(
    'caption-update-text',
    (
      event,
      stableText: string,
      activeText: string,
      isFinal: boolean,
      translatedStableText?: string,
      translatedActiveText?: string,
    ) => {
      assertTrustedSender(event, 'caption-update-text')
      captionStableText = stableText
      captionActiveText = activeText
      captionTranslatedStableText = translatedStableText ?? ''
      captionTranslatedActiveText = translatedActiveText ?? ''
      controller.updateText(
        captionStableText,
        captionActiveText,
        isFinal,
        captionTranslatedStableText,
        captionTranslatedActiveText,
      )

      broadcastLiveTranscript({
        stableText: captionStableText,
        activeText: captionActiveText,
        translatedStableText: captionTranslatedStableText,
        translatedActiveText: captionTranslatedActiveText,
        isFinal,
      })
    },
  )

  ipcMain.handle(
    'caption-append-text',
    (
      event,
      stableTextDelta: string,
      activeText: string,
      isFinal: boolean,
      translatedStableTextDelta = '',
      translatedActiveText = '',
      reset = false,
    ) => {
      assertTrustedSender(event, 'caption-append-text')
      captionStableText = reset ? stableTextDelta : captionStableText + stableTextDelta
      captionTranslatedStableText = reset
        ? translatedStableTextDelta
        : captionTranslatedStableText + translatedStableTextDelta
      captionActiveText = activeText
      captionTranslatedActiveText = translatedActiveText
      controller.updateText(
        captionStableText,
        captionActiveText,
        isFinal,
        captionTranslatedStableText,
        captionTranslatedActiveText,
      )
      broadcastLiveTranscript({
        stableText: captionStableText,
        activeText: captionActiveText,
        translatedStableText: captionTranslatedStableText,
        translatedActiveText: captionTranslatedActiveText,
        isFinal,
      })
    },
  )

  ipcMain.handle('caption-update-style', (event, newStyle) => {
    assertTrustedSender(event, 'caption-update-style')
    return controller.updateStyle(newStyle)
  })

  ipcMain.handle('caption-toggle-draggable', (event, draggable?: boolean) => {
    assertTrustedSender(event, 'caption-toggle-draggable')
    return controller.toggleDraggable(draggable)
  })

  ipcMain.handle('caption-set-interactive', (event, interactive: boolean) => {
    assertTrustedSender(event, 'caption-set-interactive')
    controller.setInteractive(interactive)
    return true
  })

  ipcMain.handle('caption-open-settings', (event) => {
    assertTrustedSender(event, 'caption-open-settings')
    return controller.openSettings()
  })

  ipcMain.handle('caption-get-bounds', (event) => {
    assertTrustedSender(event, 'caption-get-bounds')
    return controller.getBounds()
  })

  ipcMain.handle('caption-set-bounds', (event, bounds) => {
    assertTrustedSender(event, 'caption-set-bounds')
    return controller.setBounds(bounds)
  })

  ipcMain.handle('caption-reset-position', (event) => {
    assertTrustedSender(event, 'caption-reset-position')
    return controller.resetPosition()
  })
}
