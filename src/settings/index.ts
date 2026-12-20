// noinspection CssUnresolvedCustomProperty
import {
  App,
  Notice,
  Platform,
  Plugin,
  PluginSettingTab,
  type Setting,
  type SettingDefinitionItem,
  debounce,
} from 'obsidian'
import { writable } from 'svelte/store'
import {
  K_DISABLE_OMNISEARCH,
  RecencyCutoff,
} from '../globals'
import type OmnisearchPlugin from '../main'
import { enableVerboseLogging, getCtrlKeyLabel } from '../tools/utils'
import type { OmnisearchSettings } from './utils'
import {
  htmlDescription,
  isCacheEnabled,
  isPluginDisabled,
  needsARestart,
} from './utils'

/**
 * A store to reactively toggle the `showExcerpt` setting on the fly
 */
export const showExcerpt = writable(false)

/**
 * Settings that require clearing the search cache when their value changes.
 */
const CACHE_CLEARING_KEYS = new Set<keyof OmnisearchSettings>([
  // Indexing
  'PDFIndexing',
  'imagesIndexing',
  'officeIndexing',
  'aiImageIndexing',
  'unsupportedFilesIndexing',
  'displayTitle',
  'indexedFileTypes',
  'indexFilesWithoutExtension',
  // Behavior
  'splitCamelCase',
  // Danger Zone
  'ignoreDiacritics',
  'ignoreArabicDiacritics',
])

export class SettingsTab extends PluginSettingTab {
  plugin: OmnisearchPlugin
  private readonly defaultSettings: OmnisearchSettings
  private readonly clearCacheDebounced = debounce(
    () => {
      void this.plugin.database.clearCache()
    },
    1000,
    true
  )

  constructor(plugin: OmnisearchPlugin) {
    super(plugin.app, plugin)
    this.plugin = plugin
    this.defaultSettings = getDefaultSettings(plugin.app)

    // Keep the runtime store and the persisted setting in sync.
    // The store also drives the `ToggleExcerpts` command.
    showExcerpt.subscribe(v => {
      if (this.plugin.settings.showExcerpt === v) return
      this.plugin.settings.showExcerpt = v
      void this.plugin.saveData(this.plugin.settings)
    })
  }

  getControlValue(key: string): unknown {
    const settings = this.plugin.settings
    const settingKey = key as keyof OmnisearchSettings
    switch (settingKey) {
      case 'downrankedFoldersFilters':
        return settings.downrankedFoldersFilters.join(',')
      case 'indexedFileTypes':
        return settings.indexedFileTypes.join(' ')
      default:
        return settings[settingKey]
    }
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    const settings = this.plugin.settings
    const settingKey = key as keyof OmnisearchSettings

    switch (settingKey) {
      case 'downrankedFoldersFilters':
        settings.downrankedFoldersFilters = (value as string)
          .split(',')
          .map(f => f.trim())
        break
      case 'indexedFileTypes':
        settings.indexedFileTypes = (value as string).split(' ')
        break
      default:
        ;(settings as unknown as Record<string, unknown>)[settingKey] = value
    }

    if (CACHE_CLEARING_KEYS.has(settingKey)) {
      this.clearCacheDebounced()
    }

    switch (settingKey) {
      case 'showExcerpt':
        showExcerpt.set(value as boolean)
        break
      case 'ribbonIcon':
        if (value) {
          this.plugin.addRibbonButton()
        } else {
          this.plugin.removeRibbonButton()
        }
        break
      case 'verboseLogging':
        enableVerboseLogging(value as boolean)
        break
      case 'httpApiEnabled':
        if (value) {
          this.plugin.apiHttpServer?.listen(settings.httpApiPort)
        } else {
          this.plugin.apiHttpServer?.close()
        }
        break
      case 'httpApiPort':
        if (settings.httpApiEnabled) {
          this.plugin.apiHttpServer?.close()
          this.plugin.apiHttpServer?.listen(settings.httpApiPort)
        }
        break
    }

    await this.plugin.saveData(settings)
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    const textExtractor = this.plugin.getTextExtractor()
    const aiImageAnalyzer = this.plugin.getAIImageAnalyzer()
    const defaults = this.defaultSettings
    const settings = this.plugin.settings

    return [
      // Disabled warning
      {
        name: '⚠️ OMNISEARCH IS DISABLED ⚠️',
        desc: 'Omnisearch is disabled on this device. Re-enable it under "Danger Zone > Disable on this device".',
        visible: () => isPluginDisabled(this.plugin.app),
        searchable: false,
      },

      // Sponsor links
      {
        name: 'Support Omnisearch',
        searchable: false,
        render: (setting: Setting) => {
          const container = setting.controlEl

          // Github
          const iframe = createEl('iframe')
          iframe.setAttribute('sandbox', 'allow-top-navigation-by-user-activation')
          iframe.setAttribute('src', 'https://github.com/sponsors/scambier/button')
          iframe.setAttribute('title', 'Sponsor scambier')
          iframe.setAttribute('height', '35')
          iframe.setAttribute('width', '116')
          iframe.addClass('omnisearch-sponsor-iframe')
          container.appendChild(iframe)

          // Ko-fi
          const a = createEl('a')
          a.href = 'https://ko-fi.com/B0B6LQ2C'
          a.target = '_blank'
          const img = createEl('img')
          img.setAttribute('height', '36')
          img.src = 'https://cdn.ko-fi.com/cdn/kofi2.png?v=3'
          img.alt = 'Buy Me a Coffee at ko-fi.com'
          img.addClass('omnisearch-sponsor-image')
          a.appendChild(img)
          container.appendChild(a)
        },
      },

      //#region Indexing
      {
        type: 'group',
        heading: 'Indexing',
        items: [
          {
            name: `PDFs content indexing${textExtractor ? '' : ' ⚠️ Disabled'}`,
            desc: htmlDescription(
              `Omnisearch will use <a href="https://github.com/scambier/obsidian-text-extractor">Text Extractor</a> to index the content of your PDFs.<br/>⚠️ <span style="color: var(--text-accent)">Changing indexing settings will clear the cache, and requires a restart of Obsidian.</span>`
            ),
            control: {
              type: 'toggle',
              key: 'PDFIndexing',
              disabled: () => !this.plugin.getTextExtractor(),
            },
          },
          {
            name: `Images OCR indexing${textExtractor ? '' : ' ⚠️ Disabled'}`,
            desc: htmlDescription(
              `Omnisearch will use Text Extractor to OCR your images and index their content.`
            ),
            control: {
              type: 'toggle',
              key: 'imagesIndexing',
              disabled: () => !this.plugin.getTextExtractor(),
            },
          },
          {
            name: `Documents content indexing${textExtractor ? '' : ' ⚠️ Disabled'}`,
            desc: htmlDescription(
              `Omnisearch will use Text Extractor to index the content of your office documents (currently <code>.docx</code> and <code>.xlsx</code>).`
            ),
            control: {
              type: 'toggle',
              key: 'officeIndexing',
              disabled: () => !this.plugin.getTextExtractor(),
            },
          },
          {
            name: `Images AI indexing${aiImageAnalyzer ? '' : ' ⚠️ Disabled'}`,
            desc: htmlDescription(
              `Omnisearch will use <a href="https://github.com/Swaggeroo/obsidian-ai-image-analyzer">AI Image Analyzer</a> to index the content of your images with AI.<br/>
              ⚠️ <span style="color: var(--text-accent)">If both AI Image Analyzer and Text Extractor are enabled, Text Extractor will only be used as a fallback.</span>`
            ),
            control: {
              type: 'toggle',
              key: 'aiImageIndexing',
              disabled: () => !this.plugin.getAIImageAnalyzer(),
            },
          },
          {
            name: 'Index paths of unsupported files',
            desc: htmlDescription(`
              Omnisearch can index file<strong>names</strong> of "unsupported" files, such as e.g. <code>.mp4</code>
              or non-extracted PDFs &amp; images.<br/>
              "Obsidian setting" will respect the value of "Files &amp; Links &gt; Detect all file extensions".`),
            control: {
              type: 'dropdown',
              key: 'unsupportedFilesIndexing',
              defaultValue: 'default',
              options: { yes: 'Yes', no: 'No', default: 'Obsidian setting' },
            },
          },
          {
            name: 'Set frontmatter property key as title',
            desc: htmlDescription(`If you have a custom property in your notes that you want to use as the title in search results. If you set this to '#heading', then use the first heading from a file as the title.<br>
              Leave empty to disable.`),
            control: {
              type: 'text',
              key: 'displayTitle',
              placeholder: '',
            },
          },
          {
            name: 'Additional TEXT files to index',
            desc: htmlDescription(`In addition to standard <code>md</code> files, Omnisearch can also index other <strong style="color: var(--text-accent)">PLAINTEXT</strong> files.<br/>
              Add extensions separated by a space, without the dot. Example: "<code>txt org csv</code>".<br />
              ⚠️ <span style="color: var(--text-accent)">Using extensions of non-plaintext files (like .pptx) WILL cause crashes,
              because Omnisearch will try to index their content.</span>`),
            control: {
              type: 'text',
              key: 'indexedFileTypes',
              placeholder: 'Example: txt org csv',
            },
          },
          {
            name: 'Index files without extension',
            desc: htmlDescription(`Enable this to also index files that have <strong style="color: var(--text-accent)">no file extension</strong>.<br/>
              These files will be indexed as plaintext files.`),
            control: { type: 'toggle', key: 'indexFilesWithoutExtension' },
          },
        ],
      },
      //#endregion Indexing

      //#region Behavior
      {
        type: 'group',
        heading: 'Behavior',
        items: [
          {
            name: 'Save index to cache',
            desc: 'Enable caching to speed up indexing time. In rare cases, the cache write may cause a crash in Obsidian. This option will disable itself if it happens.',
            control: { type: 'toggle', key: 'useCache' },
          },
          {
            name: 'Show previous query results',
            desc: 'Re-executes the previous query when opening Omnisearch.',
            control: { type: 'toggle', key: 'showPreviousQueryResults' },
          },
          {
            name: 'Scroll to the matched text when opening a note',
            desc: 'When a note is opened from the vault search, place the cursor on the first match. Disable this to open the note without moving the cursor.',
            control: { type: 'toggle', key: 'scrollToMatch' },
          },
          {
            name: 'Respect Obsidian\'s "Excluded Files"',
            desc: `By default, files that are in Obsidian's "Options > Files & Links > Excluded Files" list are downranked in results. Enable this option to completely hide them.`,
            control: { type: 'toggle', key: 'hideExcluded' },
          },
          {
            name: 'Folders to downrank in search results',
            desc: 'Folders to downrank in search results. Files in these folders will be downranked in results. They will still be indexed for tags, unlike excluded files. Folders should be comma delimited.',
            control: {
              type: 'text',
              key: 'downrankedFoldersFilters',
              placeholder: 'Example: src,p2/dir',
            },
          },
          {
            name: 'Split CamelCaseWords',
            desc: htmlDescription(`Enable this if you want to be able to search for CamelCaseWords as separate words.<br/>
              ⚠️ <span style="color: var(--text-accent)">Changing this setting will clear the cache.</span><br>
              ${needsARestart}`),
            control: { type: 'toggle', key: 'splitCamelCase' },
          },
          {
            name: 'Simpler search',
            desc: `Enable this if Obsidian often freezes while making searches.
              Words shorter than 3 characters won't be used as prefixes; this can reduce search delay but will return fewer results.`,
            control: { type: 'toggle', key: 'simpleSearch' },
          },
          {
            name: 'Tokenize URLs',
            desc: `Enable this if you want to be able to search for URLs as separate words.
              This setting has a strong impact on indexing performance, and can crash Obsidian under certain conditions.`,
            visible: () => !Platform.isIosApp,
            control: { type: 'toggle', key: 'tokenizeUrls' },
          },
          {
            name: 'Set Vim like navigation keys',
            desc: `Navigate down the results with ${getCtrlKeyLabel()} + J/N, or navigate up with ${getCtrlKeyLabel()} + K/P.`,
            control: { type: 'toggle', key: 'vimLikeNavigationShortcut' },
          },
          {
            name: 'Fuzziness',
            desc: "Define the level of fuzziness for the search. The higher the fuzziness, the more results you'll get.",
            control: {
              type: 'dropdown',
              key: 'fuzziness',
              defaultValue: '1',
              options: {
                0: 'Exact match',
                1: 'Not too fuzzy',
                2: 'Fuzzy enough',
              },
              validate: v =>
                ['0', '1', '2'].includes(v) ? undefined : 'Invalid fuzziness level.',
            },
          },
        ],
      },
      //#endregion Behavior

      //#region User Interface
      {
        type: 'group',
        heading: 'User Interface',
        items: [
          {
            name: 'Show ribbon button',
            desc: 'Add a button on the sidebar to open the Vault search modal.',
            control: { type: 'toggle', key: 'ribbonIcon' },
          },
          {
            name: 'Show excerpts',
            desc: 'Shows the contextual part of the note that matches the search. Disable this to only show filenames in results.',
            control: { type: 'toggle', key: 'showExcerpt' },
          },
          {
            name: 'Show file paths',
            desc: 'Shows the folder path of each file in search results.',
            control: { type: 'toggle', key: 'showFilePath' },
          },
          {
            name: 'Show tags',
            desc: 'Shows the tags associated with each file in search results.',
            control: { type: 'toggle', key: 'showTags' },
          },
          {
            name: 'Prefer body matches in excerpts',
            desc: 'When a note matches both in its properties (frontmatter) and in its body, center the excerpt on the first body match. Notes that only match in their properties still show the properties. Disable to always use the first match in the file.',
            control: { type: 'toggle', key: 'excerptSkipFrontmatter' },
          },
          {
            name: 'Show embed references',
            desc: htmlDescription(`Some results are <a href="https://help.obsidian.md/Linking+notes+and+files/Embed+files">embedded</a> in other notes.<br>
              This setting controls the maximum number of embeds to show in the search results. Set to 0 to disable.<br>
              Also works with Text Extractor for embedded images and documents.`),
            control: {
              type: 'slider',
              key: 'maxEmbeds',
              min: 0,
              max: 10,
              step: 1,
            },
          },
          {
            name: 'Render line return in excerpts',
            desc: 'Activate this option to render line returns in result excerpts.',
            control: { type: 'toggle', key: 'renderLineReturnInExcerpts' },
          },
          {
            name: 'Show "Create note" button',
            desc: htmlDescription(`Shows a button next to the search input, to create a note.
              Acts the same as the <code>shift ↵</code> shortcut, can be useful for mobile device users.`),
            control: { type: 'toggle', key: 'showCreateButton' },
          },
          {
            name: 'Highlight matching words in results',
            desc: 'Will highlight matching results when enabled. See README for more customization options.',
            control: { type: 'toggle', key: 'highlight' },
          },
        ],
      },
      //#endregion User Interface

      //#region Results weighting
      {
        type: 'group',
        heading: 'Results weighting',
        items: [
          {
            name: `File name & declared aliases (default: ${defaults.weightBasename})`,
            control: {
              type: 'slider',
              key: 'weightBasename',
              min: 1,
              max: 10,
              step: 0.5,
            },
          },
          {
            name: `File directory (default: ${defaults.weightDirectory})`,
            control: {
              type: 'slider',
              key: 'weightDirectory',
              min: 1,
              max: 10,
              step: 0.5,
            },
          },
          {
            name: `Headings level 1 (default: ${defaults.weightH1})`,
            control: {
              type: 'slider',
              key: 'weightH1',
              min: 1,
              max: 10,
              step: 0.5,
            },
          },
          {
            name: `Headings level 2 (default: ${defaults.weightH2})`,
            control: {
              type: 'slider',
              key: 'weightH2',
              min: 1,
              max: 10,
              step: 0.5,
            },
          },
          {
            name: `Headings level 3 (default: ${defaults.weightH3})`,
            control: {
              type: 'slider',
              key: 'weightH3',
              min: 1,
              max: 10,
              step: 0.5,
            },
          },
          {
            name: `Tags (default: ${defaults.weightUnmarkedTags})`,
            control: {
              type: 'slider',
              key: 'weightUnmarkedTags',
              min: 1,
              max: 10,
              step: 0.5,
            },
          },
          {
            name: 'Recency boost (experimental)',
            desc: 'Files that have been modified more recently than [selected cutoff] are given a higher rank.',
            control: {
              type: 'dropdown',
              key: 'recencyBoost',
              defaultValue: RecencyCutoff.Disabled,
              options: {
                [RecencyCutoff.Disabled]: 'Disabled',
                [RecencyCutoff.Day]: '24 hours',
                [RecencyCutoff.Week]: '7 days',
                [RecencyCutoff.Month]: '30 days',
              },
            },
          },
        ],
      },
      {
        type: 'list',
        heading: 'Header properties fields',
        emptyState:
          'No custom header property fields. You can set custom weights for values of header properties (e.g. "keywords"). Weights under 1.0 will downrank the results.',
        addItem: {
          name: 'Add a new property',
          action: () => {
            settings.weightCustomProperties.push({ name: '', weight: 1 })
            void this.plugin.saveData(settings)
            this.update()
          },
        },
        onDelete: idx => {
          settings.weightCustomProperties.splice(idx, 1)
          void this.plugin.saveData(settings)
          this.update()
        },
        items: settings.weightCustomProperties.map((item, i) => ({
          name: `${i + 1}.`,
          searchable: false,
          render: (setting: Setting) => {
            setting.addText(text => {
              text
                .setPlaceholder('Property name')
                .setValue(item.name)
                .onChange(async v => {
                  item.name = v
                  await this.plugin.saveData(settings)
                })
            })
            setting.addSlider(slider => {
              slider
                .setLimits(0.1, 5, 0.1)
                .setValue(item.weight)
                .setDynamicTooltip()
                .onChange(async v => {
                  item.weight = v
                  await this.plugin.saveData(settings)
                })
            })
          },
        })),
      },
      //#endregion Results weighting

      //#region HTTP API
      {
        type: 'group',
        heading: 'API Access Through HTTP',
        visible: () => !Platform.isMobile,
        items: [
          {
            name: 'Enable the HTTP server',
            desc: htmlDescription(
              `Omnisearch can be used through a simple HTTP server (<a href="https://publish.obsidian.md/omnisearch/Public+API+%26+URL+Scheme#HTTP+Server">more information</a>).`
            ),
            control: { type: 'toggle', key: 'httpApiEnabled' },
          },
          {
            name: 'HTTP Port',
            control: {
              type: 'text',
              key: 'httpApiPort',
              defaultValue: '51361',
              placeholder: '51361',
              validate: value => {
                const port = Number.parseInt(value, 10)
                if (Number.isNaN(port) || port < 0 || port > 65535) {
                  return 'Port must be a number between 0 and 65535.'
                }
              },
            },
          },
          {
            name: 'Show a notification when the server starts',
            desc: 'Will display a notification if the server is enabled, at Obsidian startup.',
            control: { type: 'toggle', key: 'httpApiNotice' },
          },
        ],
      },
      //#endregion HTTP API

      //#region Danger Zone
      {
        type: 'group',
        heading: 'Danger Zone',
        items: [
          {
            name: 'Ignore diacritics',
            desc: htmlDescription(`Normalize diacritics in search terms. Words like "brûlée" or "žluťoučký" will be indexed as "brulee" and "zlutoucky".<br/>
              ⚠️ <span style="color: var(--text-accent)">You probably should <strong>NOT</strong> disable this.</span><br>
              ⚠️ <span style="color: var(--text-accent)">Changing this setting will clear the cache.</span><br>
              ${needsARestart}`),
            control: { type: 'toggle', key: 'ignoreDiacritics' },
          },
          {
            name: 'Ignore Arabic diacritics (beta)',
            control: { type: 'toggle', key: 'ignoreArabicDiacritics' },
          },
          {
            name: 'Disable on this device',
            desc: htmlDescription(`Disable Omnisearch on this device only.<br>
              ${needsARestart}`),
            render: (setting: Setting) => {
              setting.addToggle(toggle =>
                toggle.setValue(isPluginDisabled(this.plugin.app)).onChange(v => {
                  if (v) {
                    this.plugin.app.saveLocalStorage(K_DISABLE_OMNISEARCH, '1')
                    new Notice('Omnisearch - Disabled. Please restart Obsidian.')
                  } else {
                    this.plugin.app.saveLocalStorage(K_DISABLE_OMNISEARCH) // No value = unset
                    new Notice('Omnisearch - Enabled. Please restart Obsidian.')
                  }
                })
              )
            },
          },
          {
            name: 'Force save the cache',
            desc: htmlDescription(`Omnisearch has a security feature that automatically disables cache writing if it cannot fully perform the operation.<br>
              Use this option to force the cache to be saved, even if it causes a crash.<br>
              ⚠️ <span style="color: var(--text-accent)">Enabling this setting could lead to crash loops</span>`),
            control: { type: 'toggle', key: 'DANGER_forceSaveCache' },
          },
          {
            name: 'Clear cache data',
            desc: htmlDescription(`Erase all Omnisearch cache data.
              Use this if Omnisearch results are inconsistent, missing, or appear outdated.<br>
              ${needsARestart}`),
            visible: () => isCacheEnabled(this.plugin),
            render: (setting: Setting) => {
              setting.addButton(btn =>
                btn.setButtonText('Clear cache').onClick(() => {
                  void this.plugin.database.clearCache()
                })
              )
            },
          },
        ],
      },
      //#endregion Danger Zone

      //#region Debugging
      {
        type: 'group',
        heading: 'Debugging',
        items: [
          {
            name: 'Enable verbose logging',
            desc: 'Adds a LOT of logs for debugging purposes. You also need to enable "Verbose" logging in the console to see these logs.',
            control: { type: 'toggle', key: 'verboseLogging' },
          },
        ],
      },
      //#endregion Debugging
    ]
  }
}

export function getDefaultSettings(app: App): OmnisearchSettings {
  return {
    useCache: true,
    hideExcluded: false,
    recencyBoost: RecencyCutoff.Disabled,
    downrankedFoldersFilters: [] as string[],
    ignoreDiacritics: true,
    ignoreArabicDiacritics: false,
    indexedFileTypes: [] as string[],
    indexFilesWithoutExtension: false,
    displayTitle: '',
    PDFIndexing: false,
    officeIndexing: false,
    imagesIndexing: false,
    aiImageIndexing: false,
    unsupportedFilesIndexing: 'default',
    splitCamelCase: false,
    vimLikeNavigationShortcut: app.vault.getConfig('vimMode') as boolean,

    ribbonIcon: true,
    showExcerpt: true,
    showFilePath: true,
    showTags: false,
    maxEmbeds: 5,
    renderLineReturnInExcerpts: true,
    excerptSkipFrontmatter: true,
    showCreateButton: false,
    highlight: true,
    showPreviousQueryResults: true,
    scrollToMatch: true,
    simpleSearch: false,
    tokenizeUrls: false,
    fuzziness: '1',

    weightBasename: 10,
    weightDirectory: 7,
    weightH1: 6,
    weightH2: 5,
    weightH3: 4,
    weightUnmarkedTags: 2,
    weightCustomProperties: [] as { name: string; weight: number }[],

    httpApiEnabled: false,
    httpApiPort: '51361',
    httpApiNotice: true,

    welcomeMessage: '',
    verboseLogging: false,

    DANGER_httpHost: null,
    DANGER_forceSaveCache: false,
  }
}

export async function loadSettings(
  plugin: Plugin
): Promise<OmnisearchSettings> {
  const settings: OmnisearchSettings = Object.assign(
    {},
    getDefaultSettings(plugin.app),
    (await plugin.loadData()) as Partial<OmnisearchSettings> | null
  )
  showExcerpt.set(settings.showExcerpt)
  enableVerboseLogging(settings.verboseLogging)
  return settings
}
