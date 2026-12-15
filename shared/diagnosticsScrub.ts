const SECRET_KEY_PATTERN = '(?:apiKey|api_key|token|access_token|password|secret|secretAccessKey|key)'

export function scrubDiagnosticText(text: string): string {
  let out = text

  // URL userinfo: https://user:pass@host -> https://***:***@host
  out = out.replace(
    /(\b[a-z][a-z0-9+.-]*:\/\/)([^/\s:@]+):([^/\s@]+)@/gi,
    '$1***:***@',
  )
  // Query-string and JSON credentials.
  out = out.replace(
    new RegExp(`([?&]${SECRET_KEY_PATTERN}=)[^&\\s]+`, 'gi'),
    '$1***',
  )
  out = out.replace(
    new RegExp(`("${SECRET_KEY_PATTERN}"\\s*:\\s*")[^"]*(")`, 'gi'),
    '$1***$2',
  )
  // Authorization headers / bearer tokens.
  out = out.replace(/(Authorization\s*[:=]\s*)(?:Bearer\s+)?[^\s,]+/gi, '$1***')
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._~+\/-]+/g, '$1***')
  // Provider-specific header names that show up in log lines.
  out = out.replace(/((?:x-gladia-key|xi-api-key|x-api-key)\s*[:=]\s*)[^\s,]+/gi, '$1***')

  return out
}
