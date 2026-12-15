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
  console.log(`E2E smoke OK: ${title}`)
} finally {
  if (app) await app.close().catch(() => {})
  fs.rmSync(userDataDir, { recursive: true, force: true })
}
