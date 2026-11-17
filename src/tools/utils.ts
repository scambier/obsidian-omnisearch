import {
  type CachedMetadata,
  getAllTags,
  Notice,
  parseFrontMatterAliases,
  Platform,
} from 'obsidian'
import { isSearchMatch, type SearchMatch } from '../globals'
import type { ResultDateKind } from '../settings/utils'

export function pathWithoutFilename(path: string): string {
  const split = path.split('/')
  split.pop()
  return split.join('/')
}

export function wait(ms: number): Promise<void> {
  return new Promise(resolve => {
    window.setTimeout(resolve, ms)
  })
}

/**
 * Returns the positions of all occurences of `val` inside of `text`
 * https://stackoverflow.com/a/58828841
 * @param text
 * @param regex
 * @returns
 */
export function getAllIndices(text: string, regex: RegExp): SearchMatch[] {
  return [...text.matchAll(regex)]
    .map(o => ({ match: o[0], offset: o.index }))
    .filter(isSearchMatch)
}

export function extractHeadingsFromCache(
  cache: CachedMetadata,
  level: number
): string[] {
  return (
    cache.headings?.filter(h => h.level === level).map(h => h.heading) ?? []
  )
}

export function loopIndex(index: number, nbItems: number): number {
  return (index + nbItems) % nbItems
}

function mapAsync<T, U>(
  array: T[],
  callbackfn: (value: T, index: number, array: T[]) => Promise<U>
): Promise<U[]> {
  return Promise.all(array.map(callbackfn))
}

/**
 * https://stackoverflow.com/a/53508547
 * @param array
 * @param callbackfn
 * @returns
 */
export async function filterAsync<T>(
  array: T[],
  callbackfn: (value: T, index: number, array: T[]) => Promise<boolean>
): Promise<T[]> {
  const filterMap = await mapAsync(array, callbackfn)
  return array.filter((_value, index) => filterMap[index])
}

/**
 * A simple function to strip bold and italic markdown chars from a string
 * @param text
 * @returns
 */
export function stripMarkdownCharacters(text: string): string {
  return text.replace(
    /(\*|_)+(.+?)(\*|_)+/g,
    (_match: string, _p1: string, p2: string) => p2
  )
}

/**
 * Removes inlined base64 data URIs (embedded images, fonts, ...) from a string.
 * They are pure noise for search purposes, and can be huge: a single image can
 * add hundreds of thousands of unique terms to the index.
 * https://github.com/scambier/obsidian-omnisearch/issues/567
 * @param text
 * @returns
 */
export function removeBase64Images(text: string): string {
  return text.replace(/data:[^;)]*;base64,[A-Za-z0-9+/=_-]*/g, '')
}

/**
 * Returns the offset of the first character after the YAML frontmatter block,
 * or 0 if the content has no frontmatter. Works on raw content so it can be
 * used where no CachedMetadata is available (API, cached documents).
 * Like Obsidian's own parser, the first line that is exactly `---` closes the
 * block; an empty block (`---\n---`) counts as frontmatter.
 */
export function getFrontmatterEndOffset(content: string): number {
  const match = /^---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$)/.exec(content)
  return match ? match[0].length : 0
}

export function normalizeExactMatchContent(text: string): string {
  return stripMarkdownCharacters(removeDiacritics(text)).toLowerCase()
}

export function getAliasesFromMetadata(
  metadata: CachedMetadata | null
): string[] {
  return metadata?.frontmatter
    ? parseFrontMatterAliases(metadata.frontmatter) ?? []
    : []
}

export function getTagsFromMetadata(metadata: CachedMetadata | null): string[] {
  let tags = metadata ? getAllTags(metadata) ?? [] : []

  // This will "un-nest" tags that are in the form of "#tag/subtag"
  // A tag like "#tag/subtag" will be split into 3 tags: '#tag/subtag", "#tag" and "#subtag"
  // https://github.com/scambier/obsidian-omnisearch/issues/146
  tags = [
    ...new Set(
      tags.reduce((acc, tag) => {
        return [
          ...acc,
          ...tag
            .split('/')
            .filter(t => t)
            .map(t => (t.startsWith('#') ? t : `#${t}`)),
          tag,
        ]
      }, [] as string[])
    ),
  ]
  return tags
}

// Define cached diacritics regex once outside the function
const japaneseDiacritics = ['\\u30FC', '\\u309A', '\\u3099']
const regexpExclude = japaneseDiacritics.join('|')
const diacriticsRegex = new RegExp(`(?!${regexpExclude})\\p{Diacritic}`, 'gu')

/**
 * https://stackoverflow.com/a/37511463
 */
export function removeDiacritics(str: string, arabic = false): string {
  if (str === null || str === undefined) {
    return ''
  }

  if (arabic) {
    // Arabic diacritics
    // https://stackoverflow.com/a/40959537
    str = str
      // .replace(/([^\u0621-\u063A\u0641-\u064A\u0660-\u0669a-zA-Z 0-9])/g, '')
      .replace(/(آ|إ|أ)/g, 'ا')
      .replace(/(ة)/g, 'ه')
      .replace(/(ئ|ؤ)/g, 'ء')
      .replace(/(ى)/g, 'ي')
    for (let i = 0; i < 10; i++) {
      str.replace(String.fromCharCode(0x660 + i), String.fromCharCode(48 + i))
    }
  }

  // Keep backticks for code blocks, because otherwise they are removed by the .normalize() function
  // https://stackoverflow.com/a/36100275
  str = str.replaceAll('`', '[__omnisearch__backtick__]')
  // Keep caret same as above
  str = str.replaceAll('^', '[__omnisearch__caret__]')
  // To keep right form of Korean character, NFC normalization is necessary
  str = str.normalize('NFD').replace(diacriticsRegex, '').normalize('NFC')
  str = str.replaceAll('[__omnisearch__backtick__]', '`')
  str = str.replaceAll('[__omnisearch__caret__]', '^')
  return str
}

export function getCtrlKeyLabel(): 'Ctrl' | '⌘' {
  return Platform.isMacOS ? '⌘' : 'Ctrl'
}

export function getAltKeyLabel(): 'Alt' | '⌥' {
  return Platform.isMacOS ? '⌥' : 'Alt'
}

export function isModKeyPressed(
  evt?: MouseEvent | KeyboardEvent | null
): boolean {
  if (!evt) return false
  return Platform.isMacOS ? evt.metaKey : evt.ctrlKey
}

export function isFileImage(path: string): boolean {
  const ext = getExtension(path)
  return (
    ext === 'png' ||
    ext === 'jpg' ||
    ext === 'jpeg' ||
    ext === 'webp' ||
    ext === 'gif' ||
    ext === 'bmp'
  )
}

export function isFilePDF(path: string): boolean {
  return getExtension(path) === 'pdf'
}

export function isFileOffice(path: string): boolean {
  const ext = getExtension(path)
  return ext === 'docx' || ext === 'pptx' || ext === 'xlsx'
}

export function isFileCanvas(path: string): boolean {
  return getExtension(path) === 'canvas'
}

export function isFileBase(path: string): boolean {
  return getExtension(path) === 'base'
}

export function isFileExcalidraw(path: string): boolean {
  return getExtension(path) === 'excalidraw'
}

export function isFileFromDataloom(path: string): boolean {
  return getExtension(path) === 'loom'
}

export function getExtension(path: string): string {
  const split = path.split('.')
  return split[split.length - 1]?.toLowerCase() ?? ''
}

/**
 * Parses a date read from a note's frontmatter.
 * Accepts Date objects, timestamps and ISO-like strings such as
 * "2024-05-09", "2024-05-09 15:00", "2024-05-09T15:00:14Z" or
 * "2024-05-09T15:00:14+02:00".
 * Strings without a UTC offset are read as local time.
 * Returns null if the value is missing or can't be parsed.
 */
export function parseFrontmatterDate(value: unknown): Date | null {
  let date: Date
  if (value instanceof Date) {
    date = value
  } else if (typeof value === 'number') {
    date = new Date(value)
  } else if (typeof value === 'string') {
    const match =
      /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(Z|[+-]\d{2}:?\d{2})?)?$/.exec(
        value.trim()
      )
    if (!match) return null
    const [, day, time = '00:00', offset = ''] = match
    // `new Date()` doesn't accept "+0200", only "+02:00"
    const isoOffset =
      offset.length === 5 ? `${offset.slice(0, 3)}:${offset.slice(3)}` : offset
    // Always pass a time: date-only strings would be parsed as UTC
    date = new Date(`${day}T${time}${isoOffset}`)
  } else {
    return null
  }
  return isNaN(date.getTime()) ? null : date
}

/**
 * Returns the date to display next to a search result, or null if disabled.
 * A valid frontmatter date takes precedence over the file's
 * creation/modification time, which can be unreliable on synced vaults.
 */
export function getResultDate(
  kind: ResultDateKind,
  stat: { ctime: number; mtime: number } | undefined,
  frontmatterValue?: unknown
): Date | null {
  if (kind === 'none') return null
  const fromFrontmatter = parseFrontmatterDate(frontmatterValue)
  if (fromFrontmatter) return fromFrontmatter
  if (!stat) return null
  return new Date(kind === 'created' ? stat.ctime : stat.mtime)
}

export function chunkArray<T>(arr: T[], len: number): T[][] {
  const chunks = []
  let i = 0
  const n = arr.length

  while (i < n) {
    chunks.push(arr.slice(i, (i += len)))
  }

  return chunks
}

/**
 * Converts a 'fooBarBAZLorem' into ['foo', 'Bar', 'BAZ', 'Lorem']
 * If the string isn't camelCase, returns an empty array
 * @param text
 */
export function splitCamelCase(text: string): string[] {
  // if no camel case found, do nothing
  if (!/[a-z][A-Z]/.test(text)) {
    return []
  }
  const splittedText = text
    .replace(/([a-z](?=[A-Z]))/g, '$1 ')
    .split(' ')
    .filter(t => t)
  return splittedText
}

/**
 * Converts a 'foo-bar-baz' into ['foo', 'bar', 'baz']
 * If the string isn't hyphenated, returns an empty array
 * @param text
 */
export function splitHyphens(text: string): string[] {
  if (!text.includes('-')) {
    return []
  }
  return text.split('-').filter(t => t)
}

export function logVerbose(...args: unknown[]): void {
  printVerbose(console.debug, ...args)
}

export function warnVerbose(...args: unknown[]): void {
  printVerbose(console.warn, ...args)
}

let verboseLoggingEnabled = false
export function enableVerboseLogging(enable: boolean): void {
  verboseLoggingEnabled = enable
}

function printVerbose(
  fn: (...args: unknown[]) => void,
  ...args: unknown[]
): void {
  if (verboseLoggingEnabled) {
    fn(...args)
  }
}

export const countError = (() => {
  let counter = 0
  let alreadyWarned = false
  window.setTimeout(() => {
    if (counter > 0) {
      --counter
    }
  }, 1000)
  return (immediate = false) => {
    // 3 errors in 1 second, there's probably something wrong
    if ((++counter >= 5 || immediate) && !alreadyWarned) {
      alreadyWarned = true
      new Notice(
        'Omnisearch ⚠️ There might be an issue with your cache. You should clean it in Omnisearch settings and restart Obsidian.',
        5000
      )
    }
  }
})()
