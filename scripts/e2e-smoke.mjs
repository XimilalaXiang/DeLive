import fs from 'fs'
import http from 'http'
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


const fakeProviderRequests = []
const fakeProviderAuthHeaders = []
const fakeProviderServer = http.createServer((req, res) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json',
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, headers)
    res.end()
    return
  }
  fakeProviderRequests.push(`${req.method} ${req.url}`)
  if (req.headers.authorization) fakeProviderAuthHeaders.push(req.headers.authorization)
  if (req.method === 'POST' && req.url?.includes('/audio/transcriptions')) {
    req.resume()
    req.on('end', () => {
      res.writeHead(200, headers)
      res.end(JSON.stringify({
        text: 'Provider E2E transcript',
        duration: 2,
        segments: [{ text: 'Provider E2E transcript', start: 0, end: 2 }],
      }))
    })
    return
  }
  if (req.method === 'GET' && req.url?.endsWith('/models')) {
    res.writeHead(200, headers)
    res.end(JSON.stringify({ data: [{ id: 'whisper' }] }))
    return
  }
  res.writeHead(404, headers)
  res.end(JSON.stringify({ error: 'not found' }))
})
await new Promise((resolve) => fakeProviderServer.listen(0, '127.0.0.1', resolve))
const fakeProviderPort = fakeProviderServer.address().port
const fakeProviderBaseUrl = `http://127.0.0.1:${fakeProviderPort}/v1`

let app
try {
  app = await electron.launch({
    args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--password-store=basic', '.'],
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
  const aiKeyStored = await page.evaluate(async (baseUrl) => {
    const stored = await window.electronAPI.safeStorageSet('provider_secret_ai_postprocess', 'sk-ai-e2e')
    localStorage.setItem('desktoplive_settings', JSON.stringify({
      currentVendor: 'local_openai',
      providerConfigs: {
        local_openai: {
          baseUrl,
          model: 'whisper',
          languageHints: ['en'],
        },
      },
      languageHints: ['en'],
      aiPostProcess: {
        enabled: true,
        baseUrl,
        model: 'gpt-test',
        apiKey: stored ? '{{SAFE_STORAGE}}' : 'sk-ai-e2e',
        promptLanguage: 'en',
      },
      openApi: { enabled: false },
      cloudBackup: { enabled: false, provider: 'none', autoBackupOnComplete: false },
    }))
    return stored
  }, fakeProviderBaseUrl)
  await page.addInitScript(() => {
    if (!navigator.mediaDevices) return
    navigator.mediaDevices.getDisplayMedia = async () => {
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: true })
      } catch (error) {
        console.warn('[E2E] fake microphone unavailable, falling back to oscillator', error)
        const context = new AudioContext()
        const destination = context.createMediaStreamDestination()
        const oscillator = context.createOscillator()
        oscillator.frequency.value = 440
        oscillator.connect(destination)
        oscillator.start()
        if (context.state === 'suspended') await context.resume()
        window.__e2eAudioContext = context
        window.__e2eOscillator = oscillator
        return destination.stream
      }
    }
  })
  await page.reload()
  await page.waitForSelector('#app-main', { state: 'attached', timeout: 60_000 })
  await new Promise((resolve) => setTimeout(resolve, 500))
  if (aiKeyStored) {
    const aiProxyFetchOk = await page.evaluate(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: 'Bearer {{SAFE_STORAGE}}' },
      })
      return response.ok
    }, fakeProviderBaseUrl)
    if (!aiProxyFetchOk || !fakeProviderAuthHeaders.includes('Bearer sk-ai-e2e')) {
      throw new Error(`AI credential header proxy did not inject the key: ${JSON.stringify(fakeProviderAuthHeaders)}`)
    }
  } else {
    console.warn('E2E: safeStorage unavailable; skipping AI header injection assertion')
  }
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
  const exportButton = page.locator('button').filter({ hasText: /Export|导出|내보내기/ }).last()
  const exportBox = await exportButton.boundingBox()
  if (!exportBox || exportBox.height > 48) {
    throw new Error(`Export button wrapped onto multiple lines: ${JSON.stringify(exportBox)}`)
  }
  await exportButton.click()
  const obsidianButton = page.locator('button').filter({ hasText: /Obsidian/ }).first()
  const obsidianBox = await obsidianButton.boundingBox()
  if (!obsidianBox || obsidianBox.height > 48) {
    throw new Error(`Obsidian export action wrapped onto multiple lines: ${JSON.stringify(obsidianBox)}`)
  }
  await page.getByRole('button', { name: 'Copy Markdown' }).click()
  let clipboardText = ''
  for (let attempt = 0; attempt < 30; attempt += 1) {
    clipboardText = await app.evaluate(({ clipboard }) => clipboard.readText())
    if (clipboardText.includes('E2E Seeded Session') && clipboardText.includes('Seeded transcript.')) break
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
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


  // Exercise the live recording pipeline with a mocked display-capture stream
  // and a real local OpenAI-compatible HTTP provider.
  await page.locator('nav[aria-label="Main navigation"] button').nth(0).click()
  const startButton = page.locator('button').filter({ hasText: /开始录制|Start Recording|녹음 시작/ }).first()
  await startButton.waitFor({ timeout: 30_000 })
  await startButton.click()
  await new Promise((resolve) => setTimeout(resolve, 2500))
  const stopButton = page.locator('button').filter({ hasText: /停止录制|Stop Recording|녹음 중지/ }).first()
  await stopButton.click()
  await page.getByText('Provider E2E transcript').first().waitFor({ timeout: 30_000 })
  if (!fakeProviderRequests.some((entry) => entry.includes('/audio/transcriptions'))) {
    throw new Error(`Local provider received no transcription request: ${JSON.stringify(fakeProviderRequests)}`)
  }
  let liveSessionSaved = false
  for (let attempt = 0; attempt < 50 && !liveSessionSaved; attempt += 1) {
    liveSessionSaved = await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('delive-app', 5)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const sessions = await new Promise((resolve, reject) => {
        const tx = db.transaction('sessions', 'readonly')
        const req = tx.objectStore('sessions').getAll()
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      db.close()
      return sessions.some((item) => item.providerId === 'local_openai' && item.transcript?.includes('Provider E2E transcript'))
    })
    if (!liveSessionSaved) await new Promise((resolve) => setTimeout(resolve, 100))
  }
  if (!liveSessionSaved) throw new Error('Live recording session was not persisted')

  console.log(`E2E smoke OK: ${title} (audio decode ${decoded.size} bytes, review + markdown export + vault export + live provider OK)`)
} finally {
  if (app) await app.close().catch(() => {})
  await new Promise((resolve) => fakeProviderServer.close(() => resolve(undefined)))
  fs.rmSync(userDataDir, { recursive: true, force: true })
}
