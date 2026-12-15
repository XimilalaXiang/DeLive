/**
 * markmap-lib enables raw HTML in Markdown by default, and markmap-view writes
 * node content into the SVG with `.html()`. Disable raw HTML so AI-generated,
 * imported, or user-edited Markdown cannot inject elements or event handlers.
 */
interface HtmlConfigurableTransformer {
  md: {
    set: (options: { html?: boolean }) => unknown
  }
}

export function hardenMarkmapTransformer<T extends HtmlConfigurableTransformer>(transformer: T): T {
  transformer.md.set({ html: false })
  return transformer
}
