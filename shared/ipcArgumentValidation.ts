function requireString(value: unknown, name: string): void {
  if (typeof value !== 'string') throw new Error(`Invalid IPC argument: ${name} must be a string`)
}

function optionalString(value: unknown, name: string): void {
  if (value !== undefined && typeof value !== 'string') {
    throw new Error(`Invalid IPC argument: ${name} must be a string`)
  }
}

function optionalBoolean(value: unknown, name: string): void {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new Error(`Invalid IPC argument: ${name} must be a boolean`)
  }
}

function requireBoolean(value: unknown, name: string): void {
  if (typeof value !== 'boolean') throw new Error(`Invalid IPC argument: ${name} must be a boolean`)
}

function requireRecord(value: unknown, name: string): void {
  if (typeof value !== 'object' || value === null) {
    throw new Error(`Invalid IPC argument: ${name} must be an object`)
  }
}

function optionalRecord(value: unknown, name: string): void {
  if (value !== undefined && (typeof value !== 'object' || value === null)) {
    throw new Error(`Invalid IPC argument: ${name} must be an object`)
  }
}

/** Lightweight runtime argument validation for privileged IPC channels. */
export function validateIpcArgs(channel: string, args: unknown[]): void {
  switch (channel) {
    case 'local-runtime-download-binary':
      requireString(args[0], 'runtimeId')
      requireString(args[1], 'urlString')
      optionalString(args[2], 'expectedSha256')
      break
    case 'local-runtime-download-model':
    case 'local-runtime-import-model':
    case 'local-runtime-import-binary':
      requireString(args[0], 'runtimeId')
      requireString(args[1], 'value')
      break
    case 'local-runtime-start':
    case 'local-runtime-stop':
      requireString(args[0], 'runtimeId')
      optionalRecord(args[1], 'options')
      break
    case 'safe-storage-set':
      requireString(args[0], 'key')
      requireString(args[1], 'value')
      break
    case 'safe-storage-get':
    case 'safe-storage-delete':
      requireString(args[0], 'key')
      break
    case 'caption-update-text':
      requireString(args[0], 'stableText')
      requireString(args[1], 'activeText')
      requireBoolean(args[2], 'isFinal')
      optionalString(args[3], 'translatedStableText')
      optionalString(args[4], 'translatedActiveText')
      break
    case 'caption-toggle':
      optionalBoolean(args[0], 'enable')
      optionalString(args[1], 'source')
      break
    case 'caption-update-style':
    case 'caption-set-bounds':
      requireRecord(args[0], 'payload')
      break
    case 'caption-toggle-draggable':
      optionalBoolean(args[0], 'draggable')
      break
    case 'caption-set-interactive':
    case 'set-auto-launch':
      requireBoolean(args[0], 'value')
      break
    case 'select-source':
    case 'path-exists':
    case 'lang:change':
      requireString(args[0], 'value')
      break
    case 'window-minimize':
      optionalString(args[0], 'source')
      break
    case 'api-notify-session-start':
    case 'api-notify-session-end':
      requireString(args[0], 'sessionId')
      break
    case 'api-update-open-api-config':
      requireRecord(args[0], 'config')
      break
    case 'pick-file-path':
      optionalRecord(args[0], 'dialogOptions')
      break
    case 'export-diagnostics':
      requireRecord(args[0], 'rendererPayload')
      break
    case 'cloud-backup-test':
    case 'cloud-backup-list':
      requireRecord(args[0], 'config')
      break
    case 'cloud-backup-upload':
    case 'cloud-backup-download':
    case 'cloud-backup-delete':
      requireRecord(args[0], 'config')
      requireString(args[1], 'value')
      break
    default:
      break
  }
}
