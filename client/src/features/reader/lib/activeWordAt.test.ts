import { describe, expect, it } from 'vitest'
import type { SentenceBlock } from '@/features/reader/types'
import { findActiveWordId } from './activeWordAt'

const sentences: SentenceBlock[] = [
  {
    id: 's0',
    order: 0,
    words: [
      { id: 'w0', sentenceId: 's0', text: 'Первое', startSec: 0.5, endSec: 1 },
      { id: 'w1', sentenceId: 's0', text: 'слово', startSec: 1, endSec: 2 },
    ],
  },
  {
    id: 's1',
    order: 1,
    words: [
      { id: 'w2', sentenceId: 's1', text: 'Второе', startSec: 3, endSec: 4 },
    ],
  },
]

describe('findActiveWordId', () => {
  it.each([
    [0, null],
    [0.5, 'w0'],
    [0.99, 'w0'],
    [1, 'w1'],
    [2, null],
    [3, 'w2'],
    [4, 'w2'],
    [10, 'w2'],
  ])('at %s seconds returns %s', (time, wordId) => {
    expect(findActiveWordId(sentences, time)).toBe(wordId)
  })

  it('returns null when the transcript is empty', () => {
    expect(findActiveWordId([], 1)).toBeNull()
  })
})
