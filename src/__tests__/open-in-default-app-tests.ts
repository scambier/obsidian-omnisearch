import { describe, expect, it, vi } from 'vitest'
import type { App } from 'obsidian'
import { openInDefaultApp } from '../tools/open-in-default-app'

describe('openInDefaultApp', () => {
  it('opens the selected file with its default app', () => {
    const app = { openWithDefaultApp: vi.fn() } as unknown as App

    openInDefaultApp(app, 'documents/report.pdf')

    expect(app.openWithDefaultApp).toHaveBeenCalledWith('documents/report.pdf')
  })
})
