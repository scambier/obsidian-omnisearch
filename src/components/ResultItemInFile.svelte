<script lang="ts">
  import type { ResultNote } from '../globals'
  import ResultItemContainer from './ResultItemContainer.svelte'
  import type OmnisearchPlugin from '../main'

  export let plugin: OmnisearchPlugin
  export let offset: number
  export let note: ResultNote
  export let index = 0
  export let selected = false

  $: cleanedContent = plugin.textProcessor.makeExcerpt(note?.content ?? '', offset)
</script>

<ResultItemContainer
  id="{index.toString()}"
  app={plugin.app}
  filePath={note.path}
  on:auxclick
  on:click
  on:longpress
  on:mousemove
  selected="{selected}">
  <div class="omnisearch-result__body">
    {@html plugin.textProcessor.highlightText(
      cleanedContent,
      note.matches,
      false
    )}
  </div>
</ResultItemContainer>
