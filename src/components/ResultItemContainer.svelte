<script lang="ts">
  import { type App, Menu, Platform } from 'obsidian'
  import { longpress } from '../tools/longpress'
  import { openInDefaultApp } from '../tools/open-in-default-app'
  import GlyphAddNote from './GlyphAddNote.svelte'

  export let id: string
  export let selected = false
  export let glyph = false
  export let cssClass = ''
  export let app: App
  export let filePath: string

  function showContextMenu(event: MouseEvent): void {
    event.preventDefault()
    new Menu()
      .addItem(item =>
        item
          .setTitle('Open in default app')
          .setIcon('external-link')
          .onClick(() => openInDefaultApp(app, filePath))
      )
      .showAtMouseEvent(event)
  }
</script>

<div
  data-result-id={id}
  class="suggestion-item omnisearch-result {cssClass}"
  class:is-selected={selected}
  role="button"
  tabindex="0"
  use:longpress={{ enabled: Platform.isMobile }}
  on:mousemove
  on:click
  on:keypress
  on:auxclick
  on:longpress
  on:contextmenu={showContextMenu}>
  {#if glyph}
    <GlyphAddNote />
  {/if}
  <slot />
</div>
