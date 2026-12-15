import { execFile } from 'child_process'
import { promisify } from 'util'
import type { RuntimeBinarySignatureStatus } from '../shared/electronApi'
import { parseAuthenticodeStatus } from '../shared/runtimeDownloadTrust'

const execFileAsync = promisify(execFile)

export async function verifyRuntimeBinarySignature(binaryPath: string): Promise<RuntimeBinarySignatureStatus> {
  if (process.platform === 'darwin') {
    try {
      await execFileAsync('/usr/bin/codesign', ['--verify', '--strict', '--verbose=2', binaryPath])
      return { platform: process.platform, status: 'valid' }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      return { platform: process.platform, status: 'invalid', detail }
    }
  }

  if (process.platform === 'win32') {
    const escaped = binaryPath.replace(/'/g, "''")
    const command = `$s = Get-AuthenticodeSignature -LiteralPath '${escaped}'; Write-Output $s.Status; if ($s.SignerCertificate) { Write-Output $s.SignerCertificate.Subject }`
    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', command],
        { timeout: 15_000, windowsHide: true },
      )
      return { platform: process.platform, status: parseAuthenticodeStatus(stdout), detail: stdout.trim() }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      return { platform: process.platform, status: 'unavailable', detail }
    }
  }

  return { platform: process.platform, status: 'unavailable', detail: 'No executable signature check on this platform' }
}
