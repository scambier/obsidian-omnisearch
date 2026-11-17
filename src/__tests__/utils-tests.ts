import { describe, expect, it } from 'vitest'
import type { CachedMetadata } from 'obsidian'
import {
  getAliasesFromMetadata,
  getTagsFromMetadata,
  getExtension,
  getFrontmatterEndOffset,
  getResultDate,
  isFileBase,
  isFileCanvas,
  isFileExcalidraw,
  isFileFromDataloom,
  isFileImage,
  isFileOffice,
  isFilePDF,
  normalizeExactMatchContent,
  parseFrontmatterDate,
  removeBase64Images,
} from '../tools/utils'

describe('Utils', () => {
  describe('getAliasesFromMetadata', () => {
    it('should return an empty array if no metadata is provided', () => {
      // Act
      const actual = getAliasesFromMetadata(null)
      // Assert
      expect(actual).toEqual([])
    })
    it('should return an empty array if no aliases are provided', () => {
      // Act
      const actual = getAliasesFromMetadata({})
      // Assert
      expect(actual).toEqual([])
    })
    it('should return the aliases array as-is', () => {
      // Arrange
      const metadata = {
        frontmatter: { aliases: ['foo', 'bar'] },
      } as unknown as CachedMetadata
      // Act
      const actual = getAliasesFromMetadata(metadata)
      // Assert
      expect(actual).toEqual(['foo', 'bar'])
    })
    it('should convert the aliases string into an array', () => {
      // Arrange
      const metadata = {
        frontmatter: { aliases: 'foo, bar' },
      } as unknown as CachedMetadata
      // Act
      const actual = getAliasesFromMetadata(metadata)
      // Assert
      expect(actual).toEqual(['foo', 'bar'])
    })
    it('should return an empty array if the aliases field is an empty string', () => {
      // Arrange
      const metadata = {
        frontmatter: { aliases: '' },
      } as unknown as CachedMetadata
      // Act
      const actual = getAliasesFromMetadata(metadata)
      // Assert
      expect(actual).toEqual([])
    })
  })

  describe('getTagsFromMetadata', () => {
    it('should return an empty array if no metadata is provided', () => {
      // Act
      const actual = getTagsFromMetadata(null)

      // Assert
      expect(actual).toEqual([])
    })

    it('should combine frontmatter and content tags', () => {
      // Arrange
      const metadata = {
        frontmatter: { tags: ['javascript', 'obsidian'] },
        tags: [{ tag: '#javascript' }, { tag: '#testing' }],
      } as unknown as CachedMetadata

      // Act
      const actual = getTagsFromMetadata(metadata)

      // Assert
      expect(actual).toEqual(['#javascript', '#obsidian', '#testing'])
    })

    it('should expand nested tags and remove duplicates', () => {
      // Arrange
      const metadata = {
        frontmatter: { tags: ['programming/javascript', 'obsidian'] },
        tags: [{ tag: '#programming/typescript' }, { tag: '#obsidian' }],
      } as unknown as CachedMetadata

      // Act
      const actual = getTagsFromMetadata(metadata)

      // Assert
      expect(actual).toEqual([
        '#programming',
        '#javascript',
        '#programming/javascript',
        '#obsidian',
        '#typescript',
        '#programming/typescript',
      ])
    })
  })

  describe('removeBase64Images', () => {
    it('should remove an inlined base64 image from markdown', () => {
      // Arrange
      const text =
        'Before ![alt](data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==) after'
      // Act
      const actual = removeBase64Images(text)
      // Assert
      expect(actual).toBe('Before ![alt]() after')
    })
    it('should remove a base64 image without alt text', () => {
      // Arrange
      const text = '![](data:image/png;base64,iVBORw0KGgo)'
      // Act
      const actual = removeBase64Images(text)
      // Assert
      expect(actual).toBe('![]()')
    })
    it('should remove any base64 data URI, whatever its mediatype', () => {
      // Arrange
      const text =
        'data:application/pdf;base64,JVBERi0xLjQK|data:text/html;base64,PHN2Zy8+'
      // Act
      const actual = removeBase64Images(text)
      // Assert
      expect(actual).toBe('|')
    })
    it('should not remove text after the base64 payload', () => {
      // Arrange
      const text = 'A data:image/png;base64,iVBORw0KGgo is a nice day'
      // Act
      const actual = removeBase64Images(text)
      // Assert
      expect(actual).toBe('A  is a nice day')
    })
    it('should remove base64url-encoded payloads', () => {
      // Arrange
      const text = 'A data:image/png;base64,iVBOR-w0KG_goAAAANSUhEUg after'
      // Act
      const actual = removeBase64Images(text)
      // Assert
      expect(actual).toBe('A  after')
    })
    it('should keep text that is not a base64 data URI', () => {
      // Arrange
      const text = 'The data: field and image/png;base64 discussion'
      // Act
      const actual = removeBase64Images(text)
      // Assert
      expect(actual).toBe(text)
    })
  })

  describe('normalizeExactMatchContent', () => {
    it('matches the normalized content formerly retained by each document', () => {
      expect(normalizeExactMatchContent('A *Crème* _brûlée_')).toBe(
        'a creme brulee'
      )
    })
  })

  describe('getFrontmatterEndOffset', () => {
    it('returns 0 when there is no frontmatter', () => {
      expect(getFrontmatterEndOffset('# Title\nbody')).toBe(0)
      expect(getFrontmatterEndOffset('')).toBe(0)
    })
    it('returns 0 when the opening fence is not on the first line', () => {
      expect(getFrontmatterEndOffset('\n---\na: 1\n---\nbody')).toBe(0)
    })
    it('returns the offset of the first body character', () => {
      const fm = '---\nsource: "[[Folder/Note.pdf]]"\ntitle: Note\n---\n'
      expect(getFrontmatterEndOffset(fm + 'body text')).toBe(fm.length)
    })
    it('handles CRLF line endings', () => {
      const fm = '---\r\na: 1\r\n---\r\n'
      expect(getFrontmatterEndOffset(fm + 'body')).toBe(fm.length)
    })
    it('treats an unterminated fence as no frontmatter', () => {
      expect(getFrontmatterEndOffset('---\na: 1\nbody')).toBe(0)
    })
    it('accepts an empty frontmatter block', () => {
      expect(getFrontmatterEndOffset('---\n---\nbody')).toBe(8)
    })
    it('handles a file that is only frontmatter', () => {
      const fm = '---\na: 1\n---'
      expect(getFrontmatterEndOffset(fm)).toBe(fm.length)
    })
  })

  describe('getExtension', () => {
    it('should return the extension in lowercase', () => {
      expect(getExtension('README.MD')).toBe('md')
      expect(getExtension('Photos/IMG_0001.JPG')).toBe('jpg')
      expect(getExtension('notes.md')).toBe('md')
    })
    it('should only return the last extension', () => {
      expect(getExtension('Drawing.Excalidraw.MD')).toBe('md')
    })
  })

  describe('file type helpers', () => {
    it('should recognize file types regardless of the extension case', () => {
      expect(isFileImage('Photos/IMG_0001.JPG')).toBe(true)
      expect(isFileImage('Screenshot.Png')).toBe(true)
      expect(isFilePDF('Scans/Invoice.PDF')).toBe(true)
      expect(isFileOffice('Report.DOCX')).toBe(true)
      expect(isFileOffice('Presentation.PPTX')).toBe(true)
      expect(isFileOffice('Budget.Xlsx')).toBe(true)
      expect(isFileCanvas('Board.CANVAS')).toBe(true)
      expect(isFileBase('Tasks.BASE')).toBe(true)
      expect(isFileExcalidraw('Drawing.EXCALIDRAW')).toBe(true)
      expect(isFileFromDataloom('Table.LOOM')).toBe(true)
    })
    it('should recognize .bmp files as images', () => {
      expect(isFileImage('Scans/page.bmp')).toBe(true)
    })
    it('should only look at the extension', () => {
      expect(isFileImage('JPG/notes.md')).toBe(false)
      expect(isFilePDF('PDF/notes.md')).toBe(false)
      expect(isFileCanvas('Canvas/notes.md')).toBe(false)
      expect(isFileOffice('document.pdf')).toBe(false)
    })
  })

  describe('parseFrontmatterDate', () => {
    it('should read dates without offset as local time', () => {
      expect(parseFrontmatterDate('2025-05-20 14:49')).toEqual(
        new Date(2025, 4, 20, 14, 49)
      )
      expect(parseFrontmatterDate('2024-05-09T15:00:14')).toEqual(
        new Date(2024, 4, 9, 15, 0, 14)
      )
    })
    it('should read date-only strings as local midnight', () => {
      expect(parseFrontmatterDate('2024-05-09')).toEqual(new Date(2024, 4, 9))
    })
    it('should honor UTC offsets', () => {
      const expected = new Date(Date.UTC(2024, 4, 9, 13, 0, 14))
      expect(parseFrontmatterDate('2024-05-09T13:00:14Z')).toEqual(expected)
      expect(parseFrontmatterDate('2024-05-09T15:00:14+02:00')).toEqual(
        expected
      )
      expect(parseFrontmatterDate('2024-05-09T15:00:14+0200')).toEqual(expected)
    })
    it('should accept Date objects and timestamps', () => {
      const date = new Date(2024, 0, 2, 3, 4)
      expect(parseFrontmatterDate(date)).toEqual(date)
      expect(parseFrontmatterDate(date.getTime())).toEqual(date)
    })
    it('should return null for invalid values', () => {
      expect(parseFrontmatterDate(undefined)).toBeNull()
      expect(parseFrontmatterDate('')).toBeNull()
      expect(parseFrontmatterDate('yesterday')).toBeNull()
      expect(parseFrontmatterDate('2024-13-45')).toBeNull()
      expect(parseFrontmatterDate(['2024-05-09'])).toBeNull()
    })
  })

  describe('getResultDate', () => {
    const stat = { ctime: 1_000_000, mtime: 2_000_000 }
    it('should return null when disabled', () => {
      expect(getResultDate('none', stat, '2024-05-09')).toBeNull()
    })
    it('should return the file creation or modification date', () => {
      expect(getResultDate('created', stat)).toEqual(new Date(stat.ctime))
      expect(getResultDate('modified', stat)).toEqual(new Date(stat.mtime))
    })
    it('should prefer a valid frontmatter date', () => {
      expect(getResultDate('created', stat, '2024-05-09 15:00')).toEqual(
        new Date(2024, 4, 9, 15, 0)
      )
    })
    it('should fall back to the file date if the frontmatter date is invalid', () => {
      expect(getResultDate('created', stat, 'not a date')).toEqual(
        new Date(stat.ctime)
      )
    })
    it('should return null without a file date or a frontmatter date', () => {
      expect(getResultDate('created', undefined)).toBeNull()
    })
  })
})
