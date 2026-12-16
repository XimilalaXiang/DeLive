import { app, BrowserWindow, dialog, type BrowserWindow as BrowserWindowType, type IpcMain } from 'electron'
import fs from 'fs'
import path from 'path'
import { assertTrustedSender, isPathAllowed } from './ipcSecurity'
import { setAiCredentialBaseUrl } from './credentialHeaderProxy'

interface RegisterAppIpcOptions {
  ipcMain: IpcMain
  getMainWindow: () => BrowserWindowType | null
  isTrayReady: () => boolean
  hideMainWindow: () => void
  minimizeMainWindow: () => void
  maximizeMainWindow: () => void
  unmaximizeMainWindow: () => void
  closeMainWindow: () => void
  isMainWindowMaximized: () => boolean
  onWindowMinimize?: (source?: string) => void
  onWindowClose?: () => void
}

function isAutoLaunchSupported(): boolean {
  return process.platform === 'win32' || process.platform === 'darwin'
}

function getAutoLaunchEnabled(): boolean {
  if (!isAutoLaunchSupported()) return false

  try {
    const settings = app.getLoginItemSettings()

    if (process.platform === 'win32') {
      const hasEnabledLaunchItem = (settings.launchItems || []).some((item) => item.enabled)
      return settings.openAtLogin || hasEnabledLaunchItem
    }

    return settings.openAtLogin
  } catch (error) {
    console.warn('[AutoLaunch] 读取开机启动状态失败:', error)
    return false
  }
}

function clearWindowsAutoLaunchEntries(): void {
  if (process.platform !== 'win32') return

  const settings = app.getLoginItemSettings()
  const launchItems = settings.launchItems || []

  for (const item of launchItems) {
    if (!item.enabled) continue
    try {
      app.setLoginItemSettings({
        openAtLogin: false,
        path: item.path,
        args: item.args,
      })
    } catch (error) {
      console.warn('[AutoLaunch] 清理启动项失败:', item.path, item.args, error)
    }
  }

  try {
    app.setLoginItemSettings({
      openAtLogin: false,
      path: process.execPath,
      args: [],
    })
  } catch (error) {
    console.warn('[AutoLaunch] 清理当前进程启动项失败:', error)
  }
}

export function registerAppIpc(options: RegisterAppIpcOptions): void {
  options.ipcMain.handle('get-app-version', (event) => {
    assertTrustedSender(event, 'get-app-version')
    return app.getVersion()
  })

  options.ipcMain.handle('export-session-pdf', async (event, html: string, defaultName: string) => {
    assertTrustedSender(event, 'export-session-pdf')
    if (typeof html !== 'string' || typeof defaultName !== 'string') {
      return { ok: false, error: 'Invalid PDF export request' }
    }
    const mainWindow = options.getMainWindow()
    const saveOptions = {
      defaultPath: defaultName,
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    }
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, saveOptions)
      : await dialog.showSaveDialog(saveOptions)
    if (result.canceled || !result.filePath) return { ok: false, canceled: true }

    const printWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        javascript: false,
      },
    })
    try {
      await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
      const pdf = await printWindow.webContents.printToPDF({ printBackground: true, pageSize: 'A4' })
      await fs.promises.writeFile(result.filePath, pdf)
      return { ok: true, path: result.filePath }
    } catch (error) {
      console.error('[AppIpc] PDF export failed:', error)
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    } finally {
      if (!printWindow.isDestroyed()) printWindow.destroy()
    }
  })


  options.ipcMain.handle(
    'export-session-markdown-vault',
    async (event, markdown: string, baseName: string) => {
      assertTrustedSender(event, 'export-session-markdown-vault')
      if (typeof markdown !== 'string' || typeof baseName !== 'string') {
        return { ok: false, error: 'Invalid Markdown export request' }
      }
      const mainWindow = options.getMainWindow()
      const dialogOptions = {
        title: 'Select Obsidian vault folder',
        properties: ['openDirectory', 'createDirectory'] as Array<'openDirectory' | 'createDirectory'>,
      }
      const result = mainWindow
        ? await dialog.showOpenDialog(mainWindow, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions)
      if (result.canceled || !result.filePaths[0]) return { ok: false, canceled: true }

      const safeBase = baseName
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
        .replace(/\.+$/g, '')
        .trim()
        .slice(0, 120) || 'DeLive Session'
      let targetPath = path.join(result.filePaths[0], `${safeBase}.md`)
      let suffix = 2
      while (fs.existsSync(targetPath)) {
        targetPath = path.join(result.filePaths[0], `${safeBase}-${suffix}.md`)
        suffix += 1
      }
      try {
        await fs.promises.writeFile(targetPath, markdown, 'utf8')
        return { ok: true, path: targetPath }
      } catch (error) {
        console.error('[AppIpc] Markdown vault export failed:', error)
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    },
  )

  options.ipcMain.handle('ai-credential-proxy-configure', (event, baseUrl: string) => {
    assertTrustedSender(event, 'ai-credential-proxy-configure')
    setAiCredentialBaseUrl(typeof baseUrl === 'string' ? baseUrl : '')
    return true
  })

  options.ipcMain.handle('minimize-to-tray', (event) => {
    assertTrustedSender(event, 'minimize-to-tray')
    if (options.isTrayReady()) {
      options.hideMainWindow()
      if (process.platform === 'darwin') {
        app.dock?.hide()
      }
      return
    }

    options.minimizeMainWindow()
  })

  options.ipcMain.handle('window-minimize', (event, source?: string) => {
    assertTrustedSender(event, 'window-minimize')
    options.onWindowMinimize?.(source)
    options.minimizeMainWindow()
  })

  options.ipcMain.handle('window-maximize', (event) => {
    assertTrustedSender(event, 'window-maximize')
    if (options.isMainWindowMaximized()) {
      options.unmaximizeMainWindow()
    } else {
      options.maximizeMainWindow()
    }
  })

  options.ipcMain.handle('window-close', (event) => {
    assertTrustedSender(event, 'window-close')
    options.onWindowClose?.()
    options.closeMainWindow()
  })

  options.ipcMain.handle('window-is-maximized', (event) => {
    assertTrustedSender(event, 'window-is-maximized')
    return options.isMainWindowMaximized()
  })

  options.ipcMain.handle('get-auto-launch', (event) => {
    assertTrustedSender(event, 'get-auto-launch')
    return getAutoLaunchEnabled()
  })

  options.ipcMain.handle('set-auto-launch', (event, enable: boolean) => {
    assertTrustedSender(event, 'set-auto-launch')
    if (!isAutoLaunchSupported()) {
      return false
    }

    try {
      if (enable) {
        app.setLoginItemSettings({
          openAtLogin: true,
          ...(process.platform === 'darwin' ? { openAsHidden: true } : {}),
        })
      } else {
        app.setLoginItemSettings({
          openAtLogin: false,
        })
        clearWindowsAutoLaunchEntries()
      }
    } catch (error) {
      console.error('[AutoLaunch] 设置开机启动失败:', error)
    }

    return getAutoLaunchEnabled()
  })

  options.ipcMain.handle('pick-file-path', async (event, dialogOptions?: {
    title?: string
    filters?: Array<{ name: string; extensions: string[] }>
  }) => {
    assertTrustedSender(event, 'pick-file-path')
    const openDialogOptions = {
      title: dialogOptions?.title,
      properties: ['openFile'] as Electron.OpenDialogOptions['properties'],
      filters: dialogOptions?.filters,
    }
    const mainWindow = options.getMainWindow()
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, openDialogOptions)
      : await dialog.showOpenDialog(openDialogOptions)

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    return result.filePaths[0]
  })

  options.ipcMain.handle('path-exists', (event, targetPath: string) => {
    assertTrustedSender(event, 'path-exists')
    if (!targetPath || !targetPath.trim()) {
      return false
    }
    if (!isPathAllowed(targetPath)) {
      console.warn(`[IPC Security] path-exists blocked for: ${targetPath}`)
      return false
    }

    try {
      return fs.existsSync(targetPath)
    } catch {
      return false
    }
  })
}
