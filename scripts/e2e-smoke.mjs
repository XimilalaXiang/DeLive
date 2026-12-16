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


  // Seed a completed session into IndexedDB, then verify the Review workspace
  // loads it through the summary store and hydrates the full detail lazily.
  await page.waitForFunction(async () => {
    const dbs = await indexedDB.databases()
    return dbs.some((db) => db.name === 'delive-app' && db.version === 5)
  }, undefined, { timeout: 30_000 })
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('delive-app', 5)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const now = Date.now()
    const date = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const dateValue = new Date(now)
    const session = {
      id: 'e2e-session-1',
      title: 'E2E Seeded Session',
      date: date(dateValue),
      time: `${String(dateValue.getHours()).padStart(2, '0')}:${String(dateValue.getMinutes()).padStart(2, '0')}`,
      createdAt: now,
      updatedAt: now,
      status: 'completed',
      transcript: 'Seeded transcript.',
      tokens: [{ text: 'Seeded transcript.', isFinal: true }],
      segments: [{ text: 'Seeded transcript.', startMs: 0, endMs: 1000, isFinal: true }],
      speakers: [],
      tagIds: [],
      schemaVersion: 4,
    }
    const { tokens, segments, askHistory, correction, revisions, ...summary } = session
    void tokens
    void segments
    void askHistory
    void correction
    void revisions
    await new Promise((resolve, reject) => {
      const tx = db.transaction(['sessions', 'sessionSummaries'], 'readwrite')
      tx.objectStore('sessions').put(session)
      tx.objectStore('sessionSummaries').put(summary)
      tx.oncomplete = () => resolve(undefined)
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  })
  await page.reload()
  await page.waitForSelector('#app-main', { state: 'attached', timeout: 60_000 })
  await page.locator('nav[aria-label="Main navigation"] button').nth(2).click()
  await page.getByText('E2E Seeded Session').first().waitFor({ timeout: 30_000 })
  await page.getByText('E2E Seeded Session').first().click()
  await page.waitForSelector('#session-review-title', { timeout: 30_000 })
  await page.getByText('Seeded transcript.').first().waitFor({ timeout: 30_000 })
  const reviewTitle = await page.locator('#session-review-title').innerText()
  if (!reviewTitle.includes('E2E Seeded Session')) {
    throw new Error(`Review workspace did not open the seeded session: ${reviewTitle}`)
  }

  // Export menu and Markdown copy are part of the review workflow.
  await page.locator('button').filter({ hasText: /Export|导出|내보내기/ }).last().click()
  await page.getByRole('button', { name: 'Copy Markdown' }).click()
  const clipboardText = await app.evaluate(({ clipboard }) => clipboard.readText())
  if (!clipboardText.includes('E2E Seeded Session') || !clipboardText.includes('Seeded transcript.')) {
    throw new Error('Copy Markdown did not write the session to the clipboard')
  }

  // Save the same session Markdown into a local Obsidian-style vault folder.
  const vaultDir = path.join(userDataDir, 'vault')
  fs.mkdirSync(vaultDir, { recursive: true })
  await app.evaluate(({ dialog }, dir) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] })
  }, vaultDir)
  await page.locator('button').filter({ hasText: /Export|导出|내보내기/ }).last().click()
  await page.locator('button').filter({ hasText: /Obsidian/ }).click()
  let vaultFile = null
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const markdownFiles = fs.readdirSync(vaultDir).filter((name) => name.endsWith('.md'))
    if (markdownFiles.length > 0) {
      vaultFile = path.join(vaultDir, markdownFiles[0])
      break
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  if (!vaultFile) throw new Error('Obsidian vault export did not write a Markdown file')
  const vaultContent = fs.readFileSync(vaultFile, 'utf8')
  if (!vaultContent.includes('E2E Seeded Session') || !vaultContent.includes('Seeded transcript.')) {
    throw new Error('Obsidian vault export wrote unexpected Markdown content')
  }

  console.log(`E2E smoke OK: ${title} (audio decode ${decoded.size} bytes, review + markdown export + vault export OK)`)
} finally {
  if (app) await app.close().catch(() => {})
  fs.rmSync(userDataDir, { recursive: true, force: true })
}
