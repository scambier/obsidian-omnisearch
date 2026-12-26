import type { App } from 'obsidian'

export function openInDefaultApp(app: App, path: string): void {
  app.openWithDefaultApp(path)
}
