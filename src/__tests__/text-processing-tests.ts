import { describe, expect, it } from 'vitest'
import { TextProcessor, escapeHTML } from '../tools/text-processing'
import type OmnisearchPlugin from '../main'

function setup(settings: Record<string, unknown> = {}): TextProcessor {
  const plugin = {
    settings: {
      ignoreArabicDiacritics: false,
      ignoreDiacritics: false,
      highlight: true,
      ...settings,
    },
  } as unknown as OmnisearchPlugin
  return new TextProcessor(plugin)
}

describe('TextProcessor.highlightText', () => {
  it('escapes HTML in the title while highlighting the matches', () => {
    const tp = setup()
    const title = `Quarterly report <img src=x onerror="alert(1)">`
    const result = tp.highlightText(title, tp.getMatches(title, ['quarterly']))

    expect(result).not.toContain('<img')
    expect(result).toContain('&lt;img')
    expect(result).toContain('onerror=&quot;alert(1)&quot;')
    expect(result).toMatch(/<span[^>]*>Quarterly<\/span>/i)
  })

  it('escapes HTML in a folder path while highlighting the matches', () => {
    const tp = setup()
    const folder = `Projects <script>alert(1)</script>/notes`
    const result = tp.highlightText(folder, tp.getMatches(folder, ['notes']))

    expect(result).not.toContain('<script>')
    expect(result).toContain('&lt;script&gt;')
    expect(result).toMatch(/<span[^>]*>notes<\/span>/i)
  })

  it('escapes HTML characters inside match strings', () => {
    const tp = setup()
    const text = 'total < 5'
    const result = tp.highlightText(text, [{ match: '<', offset: 6 }])

    expect(result).not.toContain('< ')
    expect(result).toContain('&lt;')
    expect(result).toMatch(/<span[^>]*>&lt;<\/span>/)
  })

  it('does not double-escape text that is already escaped', () => {
    const tp = setup()
    const raw = 'a & b <c>'
    const escaped = escapeHTML(raw)
    const result = tp.highlightText(escaped, [], false)

    expect(result).toBe(escaped)
    expect(result).not.toContain('&amp;amp;')
    expect(result).not.toContain('&amp;lt;')
  })
})
