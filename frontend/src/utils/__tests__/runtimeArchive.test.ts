import { describe, expect, it } from 'vitest'
import {
  isSafeRuntimeArchiveEntryName,
  validateRuntimeArchiveEntries,
} from '../../../../shared/runtimeArchive'

describe('runtimeArchive', () => {
  it('rejects traversal and absolute entry names', () => {
    expect(isSafeRuntimeArchiveEntryName('whisper-server.exe')).toBe(true)
    expect(isSafeRuntimeArchiveEntryName('dir/whisper-server.exe')).toBe(true)
    expect(isSafeRuntimeArchiveEntryName('../evil.exe')).toBe(false)
    expect(isSafeRuntimeArchiveEntryName('/etc/passwd')).toBe(false)
    expect(isSafeRuntimeArchiveEntryName('C:\\evil.exe')).toBe(false)
  })

  it('rejects symlinks and oversized entries', () => {
    expect(validateRuntimeArchiveEntries([
      { entryName: 'link', isDirectory: false, size: 10, fileAttr: 0o120777 },
    ])).toContain('符号链接')
    expect(validateRuntimeArchiveEntries([
      { entryName: 'big', isDirectory: false, size: 300 * 1024 * 1024, fileAttr: 0 },
    ])).toContain('过大')
    expect(validateRuntimeArchiveEntries([
      { entryName: 'ok', isDirectory: false, size: 10, fileAttr: 0 },
    ])).toBeNull()
  })
})
