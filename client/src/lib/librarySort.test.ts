import { describe, expect, it } from 'vitest'
import type { BookSummary } from '@/types/book'
import { isLibrarySortKey, sortBooks, type LibrarySortKey } from './librarySort'

const books: BookSummary[] = [
  { id: '1', title: 'Ветер', author: 'Автор', genre: 'Фантастика', progressPercent: 30, updatedAt: '2026-01-02' },
  { id: '2', title: 'Берег', author: 'Автор', genre: 'Детектив', progressPercent: 0, updatedAt: '2026-01-01' },
  { id: '3', title: 'алфавит', author: 'Автор', genre: 'Фантастика', progressPercent: 100, updatedAt: '2026-01-03' },
]

describe('library sorting', () => {
  const sortingCases: [LibrarySortKey, string[]][] = [
    ['date', ['3', '1', '2']],
    ['title', ['3', '2', '1']],
    ['genre', ['2', '3', '1']],
  ]

  it.each(sortingCases)('sorts by %s without modifying the library', (key, expected) => {
    expect(sortBooks(books, key).map((book) => book.id)).toEqual(expected)
    expect(books.map((book) => book.id)).toEqual(['1', '2', '3'])
  })

  it('recognizes supported persisted sort preferences', () => {
    expect(['date', 'title', 'genre'].every(isLibrarySortKey)).toBe(true)
    expect(isLibrarySortKey('author')).toBe(false)
  })
})
