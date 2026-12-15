import { describe, expect, it } from 'vitest'
import { Transformer } from 'markmap-lib'
import { hardenMarkmapTransformer } from './mindMapTransformer'

describe('hardenMarkmapTransformer', () => {
  it('escapes raw HTML in markmap node content', () => {
    const transformer = hardenMarkmapTransformer(new Transformer())
    const { root } = transformer.transform('# root\n\n## <img src=x onerror=alert(1)>')
    const child = root.children?.[0]

    expect(child?.content).toContain('&lt;img')
    expect(child?.content).not.toContain('<img')
  })

  it('keeps ordinary markdown formatting working', () => {
    const transformer = hardenMarkmapTransformer(new Transformer())
    const { root } = transformer.transform('# root\n\n## **bold**')

    expect(root.children?.[0]?.content).toContain('<strong>bold</strong>')
  })
})
