import { excerptAfter, excerptBefore, type SearchMatch } from '../globals'
import { getFrontmatterEndOffset, removeDiacritics, warnVerbose } from './utils'
import type { Query } from '../search/query'
import { Notice } from 'obsidian'
import { escapeRegExp } from 'es-toolkit'
import type OmnisearchPlugin from '../main'

export class TextProcessor {
  private highlightRegexCache = new Map<string, RegExp>()
  private readonly diacriticsCache = new Map<string, string>()
  private static readonly DIACRITICS_CACHE_MAX = 100

  constructor(private plugin: OmnisearchPlugin) {}

  private getCachedDiacritics(text: string): string {
    const cacheKey = `${this.plugin.settings.ignoreArabicDiacritics}:${text}`
    const cached = this.diacriticsCache.get(cacheKey)
    if (cached) return cached

    const cleaned = removeDiacritics(
      text,
      this.plugin.settings.ignoreArabicDiacritics
    )
    this.diacriticsCache.set(cacheKey, cleaned)

    if (this.diacriticsCache.size > TextProcessor.DIACRITICS_CACHE_MAX) {
      const firstKey = this.diacriticsCache.keys().next().value
      if (firstKey !== undefined) this.diacriticsCache.delete(firstKey)
    }

    return cleaned
  }

  /**
   * Clear the highlight regex cache. Call at the start of each search.
   */
  public clearHighlightCache(): void {
    this.highlightRegexCache.clear()
  }

  /**
   * Wraps the matches in the text with a <span> element and a highlight class.
   * By default, escapes the text as HTML.
   * @param text
   * @param matches
   * @param mustEscapeHtml
   * @returns The html string with the matches highlighted
   */
  public highlightText(
    text: string,
    matches: SearchMatch[],
    mustEscapeHtml = true
  ): string {
    const highlightClass = `suggestion-highlight omnisearch-highlight ${
      this.plugin.settings.highlight ? 'omnisearch-default-highlight' : ''
    }`

    const escapedText = mustEscapeHtml ? escapeHTML(text) : text

    if (!matches.length) {
      return escapedText
    }
    try {
      const cacheKey = matches
        .map(m => escapeRegExp(escapeHTML(m.match)))
        .sort()
        .join('|')

      let regex = this.highlightRegexCache.get(cacheKey)
      if (!regex) {
        regex = new RegExp(`(${cacheKey})`, 'giu')
        this.highlightRegexCache.set(cacheKey, regex)
      }

      return escapedText.replace(
        regex,
        `<span class="${highlightClass}">$1</span>`
      )
    } catch (e) {
      console.error('Omnisearch - Error in highlightText()', e)
      return escapedText
    }
  }

  /**
   * Converts a list of strings to a list of words, using the \b word boundary.
   * Used to find excerpts in a note body, or select which words to highlight.
   */
  public stringsToRegex(strings: string[]): RegExp {
    if (!strings.length) return /^$/g

    // sort strings by decreasing length, so that longer strings are matched first
    strings.sort((a, b) => b.length - a.length)

    const joined = `(${strings
      .map(s => `\\b${escapeRegExp(s)}\\b|${escapeRegExp(s)}`)
      .join('|')})`

    return new RegExp(`${joined}`, 'gui')
  }

  /**
   * Returns an array of matches in the text, using the provided regex
   * @param text
   * @param reg
   * @param query
   */
  public getMatches(
    text: string,
    words: string[],
    query?: Query
  ): SearchMatch[] {
    words = words.map(escapeHTML)
    const reg = this.stringsToRegex(words)
    const originalText = text
    // text = text.toLowerCase().replace(new RegExp(SEPARATORS, 'gu'), ' ')
    if (this.plugin.settings.ignoreDiacritics) {
      text = this.getCachedDiacritics(text)
    }
    const startTime = new Date().getTime()
    let match: RegExpExecArray | null
    const matches: SearchMatch[] = []
    let count = 0
    while ((match = reg.exec(text)) !== null) {
      // Avoid infinite loops, stop looking after 100 matches or if we're taking too much time
      if (++count >= 100 || new Date().getTime() - startTime > 50) {
        warnVerbose('Stopped getMatches at', count, 'results')
        break
      }
      const matchStartIndex = match.index
      const matchEndIndex = matchStartIndex + match[0].length
      const originalMatch = originalText
        .substring(matchStartIndex, matchEndIndex)
        .trim()
      if (originalMatch && match.index >= 0) {
        matches.push({ match: originalMatch, offset: match.index })
      }
    }

    // If the query is more than 1 token and can be found "as is" in the text, put this match first
    if (
      query &&
      (query.query.text.length > 1 || query.getExactTerms().length > 0)
    ) {
      const excerptString = query.getBestStringForExcerpt()
      // Matched case-insensitively via regex rather than by lowercasing `text`,
      // because toLowerCase() is not length-preserving across all of Unicode and
      // would desynchronise `best` from the offsets collected above.
      const best = text.search(new RegExp(escapeRegExp(excerptString), 'iu'))
      if (best > -1 && matches.find(m => m.offset === best)) {
        matches.unshift({
          offset: best,
          match: excerptString,
        })
      }
    }
    return matches
  }

  /**
   * Picks the match offset the excerpt should be centered on.
   * When `excerptSkipFrontmatter` is enabled, matches inside the YAML
   * frontmatter are only used when the body has no match at all — otherwise
   * notes whose frontmatter repeats the file path or title (e.g. a `source:`
   * property) would always show frontmatter instead of body text.
   * @returns the chosen offset, or -1 when there is no match
   */
  public getExcerptOffset(content: string, matches: SearchMatch[]): number {
    if (!matches.length) return -1
    if (!this.plugin.settings.excerptSkipFrontmatter) return matches[0].offset
    const bodyStart = getFrontmatterEndOffset(content)
    if (bodyStart === 0) return matches[0].offset
    const bodyMatch = matches.find(m => m.offset >= bodyStart)
    return bodyMatch ? bodyMatch.offset : matches[0].offset
  }

  public makeExcerpt(content: string, offset: number): string {
    const settings = this.plugin.settings
    try {
      const pos = offset ?? -1
      const from = Math.max(0, pos - excerptBefore)
      const to = Math.min(content.length, pos + excerptAfter)
      if (pos > -1) {
        content =
          (from > 0 ? '…' : '') +
          content.slice(from, to).trim() +
          (to < content.length - 1 ? '…' : '')
      } else {
        content = content.slice(0, excerptAfter)
      }
      if (settings.renderLineReturnInExcerpts) {
        const lineReturn = new RegExp(/(?:\r\n|\r|\n)/g)
        // Remove multiple line returns
        content = content
          .split(lineReturn)
          .filter(l => l)
          .join('\n')

        const last = content.lastIndexOf('\n', pos - from)

        if (last > 0) {
          content = content.slice(last)
        }
      }

      content = escapeHTML(content)

      if (settings.renderLineReturnInExcerpts) {
        content = content.trim().replaceAll('\n', '<br>')
      }

      return content
    } catch (e) {
      new Notice(
        'Omnisearch - Error while creating excerpt, see developer console'
      )
      console.error(`Omnisearch - Error while creating excerpt`)
      console.error(e)
      return ''
    }
  }
}

export function escapeHTML(html: string): string {
  return html
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}
