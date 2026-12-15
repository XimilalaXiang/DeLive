import { describe, expect, it } from 'vitest'
import { scrubDiagnosticText } from '../../../../shared/diagnosticsScrub'

describe('scrubDiagnosticText', () => {
  it('redacts proxy credentials and query tokens', () => {
    expect(scrubDiagnosticText('[Proxy] 检测到代理: http://user:pass@proxy.local:8080'))
      .toBe('[Proxy] 检测到代理: http://***:***@proxy.local:8080')
    expect(scrubDiagnosticText('ws://localhost:1234?apiKey=secret123&x=1'))
      .toBe('ws://localhost:1234?apiKey=***&x=1')
  })

  it('redacts JSON credentials and authorization headers', () => {
    expect(scrubDiagnosticText('{"apiKey":"sk-123","token":"dlv_abc"}'))
      .toBe('{"apiKey":"***","token":"***"}')
    expect(scrubDiagnosticText('Authorization: Bearer abc.def'))
      .toBe('Authorization: ***')
    expect(scrubDiagnosticText('x-gladia-key: abc123')).toBe('x-gladia-key: ***')
  })
})
