import { describe, expect, it, vi } from 'vitest'
import type { TAbstractFile } from 'obsidian'
import { NotesIndexer } from '../notes-indexer'
import type OmnisearchPlugin from '../main'
import type { OmnisearchSettings } from '../settings/utils'

vi.mock('../main', () => ({ default: class {} }))

function setup(settings: Partial<OmnisearchSettings> = {}): NotesIndexer {
  const plugin = {
    settings: {
      hideExcluded: false,
      indexedFileTypes: [],
      indexFilesWithoutExtension: false,
      PDFIndexing: false,
      imagesIndexing: false,
      aiImageIndexing: false,
      unsupportedFilesIndexing: 'no',
      ...settings,
    },
    // Text Extractor is installed, AI Image Analyzer is not
    getTextExtractor: () => ({}),
    getAIImageAnalyzer: () => undefined,
  } as unknown as OmnisearchPlugin
  return new NotesIndexer(plugin)
}

function setupRefreshIndex() {
  const plugin = {
    app: {
      vault: {
        getAbstractFileByPath: vi.fn((path: string) => ({ path })),
      },
    },
    documentsRepository: {
      addDocument: vi.fn().mockResolvedValue(undefined),
    },
    searchEngine: {
      removeFromPaths: vi.fn(),
      addFromPaths: vi.fn().mockResolvedValue(undefined),
    },
  }
  const indexer = new NotesIndexer(plugin as unknown as OmnisearchPlugin)
  return { indexer, plugin }
}

function file(path: string): TAbstractFile {
  return { path } as unknown as TAbstractFile
}

describe('NotesIndexer', () => {
  describe('isFilePlaintext', () => {
    it('should match extensions regardless of their case', () => {
      const indexer = setup({ indexedFileTypes: ['txt'] })
      expect(indexer.isFilePlaintext('README.MD')).toBe(true)
      expect(indexer.isFilePlaintext('notes.TXT')).toBe(true)
    })
    it('should match extensions written in uppercase in the settings', () => {
      const indexer = setup({ indexedFileTypes: ['TXT'] })
      expect(indexer.isFilePlaintext('notes.txt')).toBe(true)
    })
    it('should not match other extensions', () => {
      const indexer = setup({ indexedFileTypes: ['txt'] })
      expect(indexer.isFilePlaintext('archive.ZIP')).toBe(false)
    })
  })

  describe('isFileIndexable', () => {
    it('should index images and PDFs that have an uppercase extension', () => {
      const indexer = setup({ imagesIndexing: true, PDFIndexing: true })
      expect(indexer.isFileIndexable('Photos/IMG_0001.JPG')).toBe(true)
      expect(indexer.isFileIndexable('Scans/Invoice.PDF')).toBe(true)
    })
  })

  describe('refreshIndex', () => {
    it('should refresh a path once when multiple file objects share it', async () => {
      const { indexer, plugin } = setupRefreshIndex()
      indexer.flagNoteForReindex(file('note.md'))
      indexer.flagNoteForReindex(file('note.md'))

      await indexer.refreshIndex()

      expect(plugin.documentsRepository.addDocument).toHaveBeenCalledTimes(1)
      expect(plugin.documentsRepository.addDocument).toHaveBeenCalledWith(
        'note.md'
      )
      expect(plugin.searchEngine.removeFromPaths).toHaveBeenCalledTimes(1)
      expect(plugin.searchEngine.removeFromPaths).toHaveBeenCalledWith([
        'note.md',
      ])
      expect(plugin.searchEngine.addFromPaths).toHaveBeenCalledTimes(1)
      expect(plugin.searchEngine.addFromPaths).toHaveBeenCalledWith(['note.md'])
    })

    it('should clear the queue when a refresh fails', async () => {
      const { indexer, plugin } = setupRefreshIndex()
      plugin.searchEngine.addFromPaths.mockRejectedValueOnce(
        new Error('duplicate ID')
      )
      indexer.flagNoteForReindex(file('note.md'))

      await expect(indexer.refreshIndex()).rejects.toThrow('duplicate ID')
      await indexer.refreshIndex()

      expect(plugin.documentsRepository.addDocument).toHaveBeenCalledTimes(1)
      expect(plugin.searchEngine.addFromPaths).toHaveBeenCalledTimes(1)
    })

    it('should keep notes flagged while a refresh is in progress', async () => {
      const { indexer, plugin } = setupRefreshIndex()
      plugin.documentsRepository.addDocument.mockImplementationOnce(
        async () => {
          indexer.flagNoteForReindex(file('second.md'))
        }
      )
      indexer.flagNoteForReindex(file('first.md'))

      await indexer.refreshIndex()
      await indexer.refreshIndex()

      expect(plugin.documentsRepository.addDocument).toHaveBeenNthCalledWith(
        2,
        'second.md'
      )
    })
  })
})
