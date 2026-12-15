import { app, type BrowserWindow, type IpcMain, type IpcMainInvokeEvent } from 'electron'
import { validateIpcArgs } from '../shared/ipcArgumentValidation'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

type TrustedWindowProvider = () => BrowserWindow | null

const trustedWindows: TrustedWindowProvider[] = []

export function registerTrustedWindow(provider: TrustedWindowProvider): void {
  trustedWindows.push(provider)
}

export function isTrustedSender(
  event: Pick<IpcMainInvokeEvent, 'sender'> & { senderFrame?: { url?: string } | null },
): boolean {
  const senderWc = event.sender
  if (senderWc.isDestroyed()) return false

  const senderFrameUrl = event.senderFrame?.url
  if (senderFrameUrl && !isAllowedNavigationUrl(senderFrameUrl, true)) return false

  for (const getWindow of trustedWindows) {
    const win = getWindow()
    if (win && !win.isDestroyed() && win.webContents.id === senderWc.id) {
      return true
    }
  }

  return false
}

export function assertTrustedSender(event: IpcMainInvokeEvent, channel: string): void {
  if (!isTrustedSender(event)) {
    console.warn(`[IPC Security] Blocked untrusted call to '${channel}' from webContents id=${event.sender.id}`)
    throw new Error(`IPC channel '${channel}' rejected: untrusted sender`)
  }
}

/**
 * Central guard around Electron's ipcMain. Every handle/on registration
 * automatically checks the sender and validates known argument shapes, so a
 * forgetful handler can no longer bypass IPC security.
 */
export function createTrustedIpcMain(rawIpcMain: IpcMain): IpcMain {
  return new Proxy(rawIpcMain, {
    get(target, property, receiver) {
      if (property === 'handle') {
        return (channel: string, listener: (...args: any[]) => unknown) => {
          target.handle(channel, (event, ...args) => {
            assertTrustedSender(event, channel)
            validateIpcArgs(channel, args)
            return listener(event, ...args)
          })
        }
      }
      if (property === 'on') {
        return (channel: string, listener: (...args: any[]) => void) => {
          target.on(channel, (event, ...args) => {
            if (!isTrustedSender(event)) {
              console.warn(`[IPC Security] Blocked untrusted event on '${channel}'`)
              return
            }
            try {
              validateIpcArgs(channel, args)
            } catch (error) {
              console.warn(`[IPC Security] Rejected invalid args on '${channel}':`, error)
              return
            }
            listener(event, ...args)
          })
        }
      }
      const value = Reflect.get(target, property, receiver)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

const SAFE_PATH_ROOTS: string[] = []

function initSafePathRoots(): void {
  if (SAFE_PATH_ROOTS.length > 0) return
  SAFE_PATH_ROOTS.push(
    app.getPath('userData'),
    app.getPath('home'),
    app.getPath('desktop'),
    app.getPath('downloads'),
    app.getPath('documents'),
    app.getPath('temp'),
  )
}

export function isPathAllowed(targetPath: string): boolean {
  initSafePathRoots()
  const normalize = (value: string) => process.platform === 'win32' ? value.toLowerCase() : value
  let resolved = path.resolve(targetPath)
  try {
    resolved = fs.realpathSync.native(resolved)
  } catch {
    // Path may not exist yet; compare the lexical path below.
  }
  return SAFE_PATH_ROOTS.some((root) => {
    const normalizedRoot = normalize(path.resolve(root))
    const normalizedResolved = normalize(resolved)
    return normalizedResolved.startsWith(normalizedRoot + path.sep) || normalizedResolved === normalizedRoot
  })
}

const DEV_SERVER_ORIGIN = 'http://localhost:5173'
const APP_INDEX_PATH = path.resolve(__dirname, '../../frontend/dist/index.html')
const APP_CAPTION_PATH = path.resolve(__dirname, '../../frontend/dist/caption.html')

export function isAllowedNavigationUrl(url: string, isDev = false): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'file:') {
      try {
        const filePath = path.resolve(fileURLToPath(parsed))
        return filePath === APP_INDEX_PATH || filePath === APP_CAPTION_PATH
      } catch {
        return false
      }
    }
    if (isDev && parsed.origin === DEV_SERVER_ORIGIN) return true
    if (isDev && parsed.protocol === 'devtools:') return true
    return false
  } catch {
    return false
  }
}

export function buildCSP(isDev: boolean): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob: mediastream:",
    // HTTPS stays broad because AI/Ollama-compatible base URLs are user
    // configurable; WebSockets are narrowed to the local proxy and Soniox.
    "connect-src 'self' https: ws://localhost:* ws://127.0.0.1:* wss://stt-rt.soniox.com http://localhost:* http://127.0.0.1:*",
    "worker-src 'self' blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ]
  return directives.join('; ')
}
