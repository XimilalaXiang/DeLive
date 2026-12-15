import { describe, expect, it } from 'vitest'
import { colorThemes } from '../themes'

function parseHsl(value: string): [number, number, number] {
  const [h, s, l] = value.replace(/%/g, '').split(/\s+/).map(Number)
  return [h / 360, s / 100, l / 100]
}

function hslToRgb([h, s, l]: [number, number, number]): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = h * 6
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let rgb: [number, number, number]
  if (hp < 1) rgb = [c, x, 0]
  else if (hp < 2) rgb = [x, c, 0]
  else if (hp < 3) rgb = [0, c, x]
  else if (hp < 4) rgb = [0, x, c]
  else if (hp < 5) rgb = [x, 0, c]
  else rgb = [c, 0, x]
  const m = l - c / 2
  return rgb.map((v) => v + m) as [number, number, number]
}

function luminance(value: string): number {
  const [r, g, b] = hslToRgb(parseHsl(value)).map((v) =>
    v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const l1 = luminance(a)
  const l2 = luminance(b)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

describe('theme contrast', () => {
  it('keeps semantic foreground/background pairs at WCAG AA', () => {
    for (const theme of colorThemes) {
      for (const mode of ['light', 'dark'] as const) {
        const tokens = theme[mode]
        const pairs: Array<[string, string, string]> = [
          ['foreground/background', tokens.foreground, tokens.background],
          ['cardForeground/card', tokens.cardForeground, tokens.card],
          ['primaryForeground/primary', tokens.primaryForeground, tokens.primary],
          ['mutedForeground/muted', tokens.mutedForeground, tokens.muted],
          ['destructiveForeground/destructive', tokens.destructiveForeground, tokens.destructive],
          ['warningForeground/warning', tokens.warningForeground, tokens.warning],
          ['successForeground/success', tokens.successForeground, tokens.success],
          ['infoForeground/info', tokens.infoForeground, tokens.info],
        ]
        for (const [name, fg, bg] of pairs) {
          expect(contrast(fg, bg), `${theme.id} ${mode} ${name}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })
})
