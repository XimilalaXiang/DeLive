import { app, BrowserWindow, dialog, ipcMain as electronIpcMain, session, Tray, globalShortcut } from 'electron'
import { spawnSync } from 'child_process'
import { registerAppIpc } from './appIpc'
import { setupAutoUpdater } from './autoUpdater'
import { registerCaptionIpc } from './captionIpc'
import { createCaptionWindowController } from './captionWindow'
import { createDesktopSourceController, registerDesktopSourceIpc } from './desktopSource'
import { createLocalRuntimeController } from './localRuntime'
import { registerLocalRuntimeIpc } from './localRuntimeIpc'
import { registerAudioDecodeIpc } from './audioDecodeIpc'
import { createMainWindow } from './mainWindow'
import { registerAppShortcuts } from './shortcuts'
import { createAppTray, findIconPath, rebuildTrayMenu } from './tray'
import { registerUpdaterIpc } from './updaterIpc'
import { installLogInterceptor, registerDiagnosticsIpc } from './diagnosticsIpc'
import { assertTrustedSender, createTrustedIpcMain, registerTrustedWindow } from './ipcSecurity'
import { registerSafeStorageIpc } from './safeStorageIpc'
import { startVolcProxyServer, getProxyPort } from './volcProxy'
import { registerApiIpc } from './apiIpc'
import { attachApiServer } from './apiServer'
import { registerCloudBackupIpc } from './cloudBackup/cloudBackupIpc'
import { refreshElectronLang, getElectronStrings } from './i18n'
import { registerCredentialHeaderProxy } from './credentialHeaderProxy'

installLogInterceptor()

const ipcMain = createTrustedIpcMain(electronIpcMain)

process.on('uncaughtException', (error) => {
  console.error('[Main] uncaughtException:', error)
})

process.on('unhandledRejection', (reason) => {
  console.error('[Main] unhandledRejection:', reason)
})

if (process.platform === 'darwin') {
  app.commandLine.appendSwitch('enable-features', 'ScreenCaptureKitAudio,ScreenCaptureKitStreamPickerSonoma')
}

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-features', 'PulseaudioLoopbackForScreenShare')
}

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false
let quitCleanupStarted = false

const isDev = process.env.NODE_ENV === 'development'

const captionController = createCaptionWindowController({
  getMainWindow: () => mainWindow,
  getTray: () => tray,
  isQuitting: () => isQuitting,
  isDev,
})

registerTrustedWindow(() => mainWindow)
registerTrustedWindow(() => captionController.getWindow())

const desktopSourceController = createDesktopSourceController({
  getMainWindow: () => mainWindow,
})

const localRuntimeController = createLocalRuntimeController()

let cachedMacAutoUpdateSupport: boolean | null = null

function hasDeveloperIdSignature(): boolean {
  if (cachedMacAutoUpdateSupport !== null) return cachedMacAutoUpdateSupport
  try {
    const result = spawnSync(
      '/usr/bin/codesign',
      ['-dv', '--verbose=2', app.getPath('exe')],
      { encoding: 'utf8', timeout: 5000 },
    )
    const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
    cachedMacAutoUpdateSupport = result.status === 0 && output.includes('Authority=Developer ID Application')
  } catch {
    cachedMacAutoUpdateSupport = false
  }
  return cachedMacAutoUpdateSupport
}

function isAutoUpdateSupported(): boolean {
  if (process.platform === 'darwin') return hasDeveloperIdSignature()
  if (process.platform !== 'linux') return true
  return Boolean(process.env.APPIMAGE)
}

function isTrayReady(): boolean {
  return tray !== null && !tray.isDestroyed()
}

function createWindow(): void {
  const windowIconPath = findIconPath()
  desktopSourceController.attachDisplayMediaHandler()
  mainWindow = createMainWindow({
    isDev,
    windowIconPath: windowIconPath || undefined,
    shouldHideToTray: () => !isQuitting && isTrayReady(),
    onShow: () => {
      captionController.debug('mainWindow.show')
      captionController.refreshForMainWindowState('mainWindow.show')
    },
    onHide: () => {
      captionController.debug('mainWindow.hide')
      captionController.refreshForMainWindowState('mainWindow.hide')
    },
    onMinimize: () => {
      captionController.debug('mainWindow.minimize')
      captionController.refreshForMainWindowState('mainWindow.minimize')
    },
    onRestore: () => {
      captionController.debug('mainWindow.restore')
      captionController.refreshForMainWindowState('mainWindow.restore')
    },
    onFocus: () => {
      captionController.debug('mainWindow.focus')
    },
    onBlur: () => {
      captionController.debug('mainWindow.blur')
    },
    onCloseToTray: () => {
      captionController.debug('mainWindow.close', {
        willHideToTray: true,
      })
    },
    onClosed: () => {
      captionController.debug('mainWindow.closed')
      mainWindow = null
    },
  })
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[Main] render-process-gone:', details.reason, details.exitCode)
    if (details.reason !== 'clean-exit' && !isQuitting && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.reload()
    }
  })
  captionController.debug('mainWindow.created')
}

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      if (process.platform === 'darwin') app.dock?.show()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    const isAllowedMainWindowWebContents = (webContents: Electron.WebContents | null | undefined): boolean => (
      Boolean(webContents)
      && Boolean(mainWindow)
      && !mainWindow!.isDestroyed()
      && webContents!.id === mainWindow!.webContents.id
    )
    const allowedPermissions = new Set(['media', 'display-capture', 'clipboard-sanitized-write'])
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      callback(isAllowedMainWindowWebContents(webContents) && allowedPermissions.has(permission))
    })
    session.defaultSession.setPermissionCheckHandler((webContents, permission) => (
      isAllowedMainWindowWebContents(webContents) && allowedPermissions.has(permission)
    ))

    registerCredentialHeaderProxy(session.defaultSession)

    if (!process.env.HTTPS_PROXY && !process.env.HTTP_PROXY) {
      try {
        const proxy = await session.defaultSession.resolveProxy('https://api.mistral.ai')
        const match = proxy.match(/^PROXY\s+(.+)$/i)
        if (match) {
          const proxyUrl = `http://${match[1]}`
          process.env.HTTPS_PROXY = proxyUrl
          process.env.HTTP_PROXY = proxyUrl
          console.log(`[Main] 检测到系统代理: ${proxyUrl}`)
        }
      } catch {
        // ignore proxy detection failure
      }
    }

    try {
      const { server: httpServer, port: proxyPort } = await startVolcProxyServer()
      console.log(`[Main] 代理服务器运行在端口: ${proxyPort}`)
      attachApiServer({ server: httpServer, ipcMain })
    } catch (error) {
      // Still open the window: without it the app looks like it never started.
      // Providers that need the proxy will report connection errors instead.
      console.error('[Main] 代理服务器启动失败:', error)
      const detail = error instanceof Error ? error.message : String(error)
      dialog.showErrorBox('DeLive', getElectronStrings().proxyStartFailed(detail))
    }

    createWindow()
    tray = createAppTray({
      getMainWindow: () => mainWindow,
      onQuit: () => {
        isQuitting = true
        app.quit()
      },
      debug: (message, extra) => captionController.debug(message, extra),
    })

    registerAppShortcuts({
      getMainWindow: () => mainWindow,
      isTrayReady,
    })

    if (!isDev && isAutoUpdateSupported()) {
      setupAutoUpdater({
        getMainWindow: () => mainWindow,
        markQuitting: () => {
          isQuitting = true
        },
      })
    } else if (!isDev && process.platform === 'linux') {
      console.log('[Updater] 当前 Linux 安装方式不支持自动更新（仅 AppImage 支持）')
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      }
    })
  })
}

app.on('window-all-closed', () => {
  captionController.debug('app.window-all-closed')
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

function waitForQuitCleanup(cleanup: Promise<unknown>, timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const finish = () => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve()
    }
    timer = setTimeout(finish, timeoutMs)
    cleanup.then(finish, finish)
  })
}

app.on('before-quit', (event) => {
  if (quitCleanupStarted) return
  event.preventDefault()
  quitCleanupStarted = true
  captionController.debug('app.before-quit')
  isQuitting = true
  captionController.dispose()
  globalShortcut.unregisterAll()
  const cleanup = localRuntimeController.stopAll().catch((error) => {
    console.error('[Main] 停止本地 runtime 失败:', error)
  })
  // Give child processes a bounded window to exit, then quit regardless so a
  // stuck runtime cannot block app shutdown forever.
  void waitForQuitCleanup(cleanup, 5000).then(() => app.quit())
})

registerLocalRuntimeIpc({
  ipcMain,
  controller: localRuntimeController,
})

registerAudioDecodeIpc(ipcMain)

registerDesktopSourceIpc({
  ipcMain,
  controller: desktopSourceController,
})

registerAppIpc({
  ipcMain,
  getMainWindow: () => mainWindow,
  isTrayReady,
  hideMainWindow: () => {
    mainWindow?.hide()
  },
  minimizeMainWindow: () => {
    mainWindow?.minimize()
  },
  maximizeMainWindow: () => {
    mainWindow?.maximize()
  },
  unmaximizeMainWindow: () => {
    mainWindow?.unmaximize()
  },
  closeMainWindow: () => {
    mainWindow?.close()
  },
  isMainWindowMaximized: () => mainWindow?.isMaximized() ?? false,
  onWindowMinimize: (source) => {
    captionController.debug('ipc.window-minimize', { source: source || 'unknown' })
  },
  onWindowClose: () => {
    captionController.debug('ipc.window-close')
  },
})

registerUpdaterIpc({
  ipcMain,
  isDev,
  isAutoUpdateSupported,
  getMainWindow: () => mainWindow,
  markQuitting: () => {
    isQuitting = true
  },
})

registerCaptionIpc({
  ipcMain,
  controller: captionController,
})

registerDiagnosticsIpc({
  ipcMain,
  getMainWindow: () => mainWindow,
})

registerSafeStorageIpc(ipcMain)
registerCloudBackupIpc(ipcMain)

registerApiIpc({
  ipcMain,
  getMainWindow: () => mainWindow,
})

ipcMain.handle('get-proxy-port', (event) => {
  assertTrustedSender(event, 'get-proxy-port')
  return getProxyPort()
})

ipcMain.handle('lang:change', (event, lang: string) => {
  assertTrustedSender(event, 'lang:change')
  if (lang === 'zh' || lang === 'en' || lang === 'ko') {
    refreshElectronLang(lang as 'zh' | 'en' | 'ko')
  } else {
    refreshElectronLang()
  }
  if (tray && !tray.isDestroyed()) {
    rebuildTrayMenu(tray, {
      getMainWindow: () => mainWindow,
      onQuit: () => {
        isQuitting = true
        app.quit()
      },
      debug: (message, extra) => captionController.debug(message, extra),
    })
  }
})
