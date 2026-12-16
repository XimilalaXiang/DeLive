import { app, type IpcMain } from 'electron'
import { spawn } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import ffmpegStatic from 'ffmpeg-static'
import { assertTrustedSender } from './ipcSecurity'

interface AudioDecodeResult {
  ok: boolean
  wav?: ArrayBuffer
  durationMs?: number
  error?: string
}

function resolveFfmpegPath(): string {
  if (!ffmpegStatic) throw new Error('ffmpeg binary is not available')
  return app.isPackaged
    ? ffmpegStatic.replace('app.asar', 'app.asar.unpacked')
    : ffmpegStatic
}

function readWavDataSize(buffer: Buffer): number {
  let offset = 12
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4)
    const size = buffer.readUInt32LE(offset + 4)
    if (id === 'data') return Math.min(size, Math.max(0, buffer.length - offset - 8))
    offset += 8 + size + (size % 2)
  }
  return Math.max(0, buffer.length - 44)
}

function runFfmpegArgs(args: string[]): Promise<{ code: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(resolveFfmpegPath(), args, {
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    let stderr = ''
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr = `${stderr}${chunk.toString()}`.slice(-4000)
    })
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, stderr }))
  })
}

export function registerAudioDecodeIpc(ipcMain: IpcMain): void {
  ipcMain.handle(
    'decode-audio-to-wav',
    async (event, filePath: string, sampleRate?: number): Promise<AudioDecodeResult> => {
      assertTrustedSender(event, 'decode-audio-to-wav')
      if (typeof filePath !== 'string' || !filePath.trim()) {
        return { ok: false, error: 'Audio file path is required' }
      }
      const targetSampleRate = typeof sampleRate === 'number' && Number.isFinite(sampleRate)
        ? Math.min(48_000, Math.max(8_000, Math.round(sampleRate)))
        : 16_000

      let tempDir: string | null = null
      try {
        const stat = await fs.promises.stat(filePath)
        if (!stat.isFile()) return { ok: false, error: 'Audio source is not a file' }

        tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'delive-decode-'))
        const outputPath = path.join(tempDir, 'audio.wav')
        const { code, stderr } = await runFfmpegArgs([
          '-hide_banner',
          '-loglevel', 'error',
          '-y',
          '-i', filePath,
          '-vn',
          '-ac', '1',
          '-ar', String(targetSampleRate),
          '-c:a', 'pcm_s16le',
          '-f', 'wav',
          outputPath,
        ])
        if (code !== 0) {
          return { ok: false, error: stderr.trim() || `ffmpeg exited with code ${code}` }
        }

        const wav = await fs.promises.readFile(outputPath)
        const dataSize = readWavDataSize(wav)
        const durationMs = Math.round((dataSize / (targetSampleRate * 2)) * 1000)
        return {
          ok: true,
          wav: wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength) as ArrayBuffer,
          durationMs,
        }
      } catch (error) {
        console.error('[AudioDecode] ffmpeg decode failed:', error)
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      } finally {
        if (tempDir) await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => undefined)
      }
    },
  )
}
