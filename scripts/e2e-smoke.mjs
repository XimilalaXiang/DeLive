import fs from 'fs'
import os from 'os'
import path from 'path'
import { _electron as electron } from 'playwright'

const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'delive-e2e-'))
const env = {
  ...process.env,
  XDG_CONFIG_HOME: userDataDir,
  XDG_DATA_HOME: userDataDir,
  HOME: process.env.HOME || userDataDir,
}

function makeSilentWav(durationSeconds = 1, sampleRate = 16000) {
  const dataSize = durationSeconds * sampleRate * 2
  const buffer = Buffer.alloc(44 + dataSize)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8, 'ascii')
  buffer.write('fmt ', 12, 'ascii')
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36, 'ascii')
  buffer.writeUInt32LE(dataSize, 40)
  return buffer
}

let app
try {
  app = await electron.launch({
    args: ['.', '--no-sandbox'],
    cwd: process.cwd(),
    env,
    timeout: 60_000,
  })
  const page = await app.firstWindow({ timeout: 60_000 })
  await page.waitForSelector('#app-main', { timeout: 60_000 })
  const title = await page.title()
  const isElectron = await page.evaluate(() => Boolean(window.electronAPI?.isElectron))
  if (!title.includes('DeLive')) {
    throw new Error(`Unexpected window title: ${title}`)
  }
  if (!isElectron) {
    throw new Error('Preload bridge is not available in the renderer')
  }

  // Exercise the main-process ffmpeg decode path with a real temporary file.
  const samplePath = path.join(userDataDir, 'e2e-sample.wav')
  fs.writeFileSync(samplePath, makeSilentWav())
  const decoded = await page.evaluate(async (filePath) => {
    const result = await window.electronAPI.decodeAudioToWav(filePath, 16000)
    return { ok: result.ok, size: result.wav?.byteLength ?? 0, durationMs: result.durationMs }
  }, samplePath)
  if (!decoded.ok || decoded.size <= 44 || decoded.durationMs !== 1000) {
    throw new Error(`Main-process audio decode failed: ${JSON.stringify(decoded)}`)
  }

  // Verify File objects from a real input can be resolved to a local path.
  await page.evaluate(() => {
    const input = document.createElement('input')
    input.id = 'e2e-file-input'
    input.type = 'file'
    input.style.display = 'none'
    document.body.appendChild(input)
  })
  await page.locator('#e2e-file-input').setInputFiles(samplePath)
  const resolvedPath = await page.evaluate(() => {
    const input = document.getElementById('e2e-file-input')
    return window.electronAPI.getPathForFile(input.files[0])
  })
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    throw new Error(`getPathForFile did not resolve a file path: ${resolvedPath}`)
  }

  console.log(`E2E smoke OK: ${title} (audio decode ${decoded.size} bytes)`)
} finally {
  if (app) await app.close().catch(() => {})
  fs.rmSync(userDataDir, { recursive: true, force: true })
}
