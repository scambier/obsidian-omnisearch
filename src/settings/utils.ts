import { App, Platform, Plugin } from 'obsidian'
import { settings } from '.'
import { K_DISABLE_OMNISEARCH, RecencyCutoff } from '../globals'

export function htmlDescription(htmlContent: string): DocumentFragment {
  const desc = new DocumentFragment()
  const span = desc.appendChild(createSpan())

  // Parse HTML string safely using DOMParser
  const parser = new DOMParser()
  const parsed = parser.parseFromString(`<div>${htmlContent}</div>`, 'text/html')

  // Check for parse errors
  if (parsed.body.querySelector('parsererror')) {
    // Fallback to plain text if parsing fails
    span.textContent = htmlContent
    return desc
  }

  // Copy all child nodes from parsed content to span
  const sourceDiv = parsed.body.firstElementChild as HTMLElement
  if (sourceDiv) {
    while (sourceDiv.firstChild) {
      span.appendChild(sourceDiv.firstChild)
    }
  }

  return desc
}

export const needsARestart = `<strong style="color: var(--text-accent)">Needs a restart to fully take effect.</strong>`

export interface WeightingSettings {
  weightBasename: number
  weightDirectory: number
  weightH1: number
  weightH2: number
  weightH3: number
  weightUnmarkedTags: number
}
export function isPluginDisabled(app: App): boolean {
  return app.loadLocalStorage(K_DISABLE_OMNISEARCH) === '1'
}

export async function saveSettings(plugin: Plugin): Promise<void> {
  await plugin.saveData(settings)
}

export function isCacheEnabled(): boolean {
  return !Platform.isIosApp && settings.useCache
}

/** Which date to display in search results */
export type ResultDateKind = 'none' | 'created' | 'modified'

export const DEFAULT_RESULT_DATE_FORMAT = 'YYYY-MM-DD HH:mm'

export interface OmnisearchSettings extends WeightingSettings {
  weightCustomProperties: { name: string; weight: number }[]
  /** Enables caching to speed up indexing */
  useCache: boolean
  /** Respect the "excluded files" Obsidian setting by downranking results ignored files */
  hideExcluded: boolean
  /** Boost more recent files */
  recencyBoost: RecencyCutoff
  /** downrank files in the given folders */
  downrankedFoldersFilters: string[]
  /** Ignore diacritics when indexing files */
  ignoreDiacritics: boolean
  ignoreArabicDiacritics: boolean

  /** Extensions of plain text files to index, in addition to .md */
  indexedFileTypes: string[]
  /** Index files without extension */
  indexFilesWithoutExtension: boolean
  /** Custom title field */
  displayTitle: string
  /** Enable PDF indexing */
  PDFIndexing: boolean
  /** Enable Images indexing */
  imagesIndexing: boolean
  /** Enable Office documents indexing */
  officeIndexing: boolean
  /** Enable image ai indexing */
  aiImageIndexing: boolean

  /** Enable indexing of unknown files */
  unsupportedFilesIndexing: 'yes' | 'no' | 'default'
  /** Activate the small 🔍 button on Obsidian's ribbon */
  ribbonIcon: boolean
  /** Display the small contextual excerpt in search results */
  showExcerpt: boolean
  /** Display the file path in search results */
  showFilePath: boolean
  /** Show tags associated with each file in search results */
  showTags: boolean
  /** Number of embeds references to display in search results */
  maxEmbeds: number
  /** Render line returns with <br> in excerpts */
  renderLineReturnInExcerpts: boolean
  /** Prefer body matches over frontmatter matches when building excerpts */
  excerptSkipFrontmatter: boolean
  /** Date displayed on the folder path line of each result */
  resultDate: ResultDateKind
  /** Optional frontmatter property to read the displayed date from, before falling back to the file's date */
  resultDateProperty: string
  /** Moment.js format of the displayed date */
  resultDateFormat: string
  /** Enable a "create note" button in the Vault Search modal */
  showCreateButton: boolean
  /** Re-execute the last query when opening Omnisearch */
  showPreviousQueryResults: boolean
  /** Move the cursor to the first match when opening a note from the Vault Search modal */
  scrollToMatch: boolean
  /** Key for the welcome message when Obsidian is updated. A message is only shown once. */
  welcomeMessage: string
  /** If a query returns 0 result, try again with more relax conditions */
  simpleSearch: boolean
  tokenizeUrls: boolean
  highlight: boolean
  splitCamelCase: boolean
  verboseLogging: boolean
  vimLikeNavigationShortcut: boolean
  fuzziness: '0' | '1' | '2'
  httpApiEnabled: boolean
  httpApiPort: string
  httpApiNotice: boolean

  DANGER_httpHost: string | null
  DANGER_forceSaveCache: boolean
}
