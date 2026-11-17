import { Setting } from 'obsidian'
import { showExcerpt } from '.'
import type OmnisearchPlugin from '../main'
import {
  DEFAULT_RESULT_DATE_FORMAT,
  htmlDescription,
  type OmnisearchSettings,
  type ResultDateKind,
  saveSettings,
} from './utils'

export function injectSettingsUserInterface(
  plugin: OmnisearchPlugin,
  settings: OmnisearchSettings,
  containerEl: HTMLElement
) {
  new Setting(containerEl).setName('User Interface').setHeading()

  // Show Ribbon Icon
  new Setting(containerEl)
    .setName('Show ribbon button')
    .setDesc('Add a button on the sidebar to open the Vault search modal.')
    .addToggle(toggle =>
      toggle.setValue(settings.ribbonIcon).onChange(async v => {
        settings.ribbonIcon = v
        await saveSettings(plugin)
        if (v) {
          plugin.addRibbonButton()
        } else {
          plugin.removeRibbonButton()
        }
      })
    )

  // Show context excerpt
  new Setting(containerEl)
    .setName('Show excerpts')
    .setDesc(
      'Shows the contextual part of the note that matches the search. Disable this to only show filenames in results.'
    )
    .addToggle(toggle =>
      toggle.setValue(settings.showExcerpt).onChange(async v => {
        showExcerpt.set(v)
      })
  )

  // Show file paths
  new Setting(containerEl)
    .setName('Show file paths')
    .setDesc('Shows the folder path of each file in search results.')
    .addToggle(toggle =>
      toggle.setValue(settings.showFilePath).onChange(async v => {
        settings.showFilePath = v
        await saveSettings(plugin)
      })
    )

  // Show tags
  new Setting(containerEl)
    .setName('Show tags')
    .setDesc('Shows the tags associated with each file in search results.')
    .addToggle(toggle =>
      toggle.setValue(settings.showTags).onChange(async v => {
        settings.showTags = v
        await saveSettings(plugin)
      })
    )

  // Skip frontmatter in excerpts
  new Setting(containerEl)
    .setName('Prefer body matches in excerpts')
    .setDesc(
      'When a note matches both in its properties (frontmatter) and in its body, center the excerpt on the first body match. Notes that only match in their properties still show the properties. Disable to always use the first match in the file.'
    )
    .addToggle(toggle =>
      toggle.setValue(settings.excerptSkipFrontmatter).onChange(async v => {
        settings.excerptSkipFrontmatter = v
        await saveSettings(plugin)
      })
    )

  // Show embeds
  new Setting(containerEl)
    .setName('Show embed references')
    .setDesc(
      htmlDescription(`Some results are <a href="https://help.obsidian.md/Linking+notes+and+files/Embed+files">embedded</a> in other notes.<br>
            This setting controls the maximum number of embeds to show in the search results. Set to 0 to disable.<br>
            Also works with Text Extractor for embedded images and documents.`)
    )
    .addSlider(cb => {
      cb.setLimits(0, 10, 1)
        .setValue(settings.maxEmbeds)
        .setDynamicTooltip()
        .onChange(async v => {
          settings.maxEmbeds = v
          await saveSettings(plugin)
        })
    })

  // Keep line returns in excerpts
  new Setting(containerEl)
    .setName('Render line return in excerpts')
    .setDesc('Activate this option to render line returns in result excerpts.')
    .addToggle(toggle =>
      toggle.setValue(settings.renderLineReturnInExcerpts).onChange(async v => {
        settings.renderLineReturnInExcerpts = v
        await saveSettings(plugin)
      })
    )

  // Show "Create note" button
  new Setting(containerEl)
    .setName('Show "Create note" button')
    .setDesc(
      htmlDescription(`Shows a button next to the search input, to create a note.
          Acts the same as the <code>shift ↵</code> shortcut, can be useful for mobile device users.`)
    )
    .addToggle(toggle =>
      toggle.setValue(settings.showCreateButton).onChange(async v => {
        settings.showCreateButton = v
        await saveSettings(plugin)
      })
    )

  // Highlight results
  new Setting(containerEl)
    .setName('Highlight matching words in results')
    .setDesc(
      'Will highlight matching results when enabled. See README for more customization options.'
    )
    .addToggle(toggle =>
      toggle.setValue(settings.highlight).onChange(async v => {
        settings.highlight = v
        await saveSettings(plugin)
      })
    )

  // Show date in results
  new Setting(containerEl)
    .setName('Show date in results')
    .setDesc(
      'Displays the creation or modification date of each note, on the same line as its folder path.'
    )
    .addDropdown(dropdown =>
      dropdown
        .addOptions({
          none: 'Disabled',
          created: 'Creation date',
          modified: 'Modification date',
        })
        .setValue(settings.resultDate)
        .onChange(async v => {
          settings.resultDate = v as ResultDateKind
          await saveSettings(plugin)
        })
    )

  // Date property
  new Setting(containerEl)
    .setName('Date property')
    .setDesc(
      htmlDescription(`Optional. Name of a property (e.g. <code>created</code>) to read the date from.
          Falls back to the file's date if a note doesn't have this property, or if it's not a valid date.`)
    )
    .addText(component =>
      component
        .setValue(settings.resultDateProperty)
        .onChange(async v => {
          settings.resultDateProperty = v
          await saveSettings(plugin)
        })
    )

  // Date format
  new Setting(containerEl)
    .setName('Date format')
    .setDesc(
      htmlDescription(
        `<a href="https://momentjs.com/docs/#/displaying/format/">Moment.js format</a> of the displayed date.`
      )
    )
    .addText(component =>
      component
        .setPlaceholder(DEFAULT_RESULT_DATE_FORMAT)
        .setValue(settings.resultDateFormat)
        .onChange(async v => {
          settings.resultDateFormat = v
          await saveSettings(plugin)
        })
    )
}
