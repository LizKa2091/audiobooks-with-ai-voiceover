import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isApiAvailable } from '@/api/availability'
import { apiFetch } from '@/api/http'
import { enableMockDataMode } from '@/api/mockMode'
import { runUploadPipelineStub } from '@/features/upload/pipeline'
import { appendUploadedBook, notifyLibraryChanged } from '@/lib/localLibrary'
import { runUploadPipeline } from './upload'

vi.mock('@/api/availability', () => ({ isApiAvailable: vi.fn() }))
vi.mock('@/api/http', () => ({ apiFetch: vi.fn() }))
vi.mock('@/api/mockMode', () => ({ enableMockDataMode: vi.fn() }))
vi.mock('@/features/upload/pipeline', () => ({ runUploadPipelineStub: vi.fn() }))
vi.mock('@/lib/localLibrary', () => ({
  appendUploadedBook: vi.fn(),
  notifyLibraryChanged: vi.fn(),
}))

const file = new File(['pdf contents'], 'Книга.pdf', { type: 'application/pdf' })
const uploaded = { bookId: 'book/1', title: 'Книга' }
const demo = { bookId: 'demo-1', title: 'Книга' }
const fetchMock = vi.mocked(apiFetch)

describe('runUploadPipeline', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.useFakeTimers()
    vi.mocked(isApiAvailable).mockResolvedValue(true)
    vi.mocked(runUploadPipelineStub).mockResolvedValue(demo)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('uploads a PDF and polls until the book is ready', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json(uploaded, { status: 202 }))
      .mockResolvedValueOnce(Response.json({ step: 'ocr', status: 'processing' }))
      .mockResolvedValueOnce(Response.json({ step: 'done', status: 'ready' }))
    const onBeginStep = vi.fn()
    const result = runUploadPipeline(file, onBeginStep)

    await vi.advanceTimersByTimeAsync(3000)

    await expect(result).resolves.toEqual(uploaded)
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      '/api/books/upload',
      '/api/books/book%2F1/status',
      '/api/books/book%2F1/status',
    ])
    const request = fetchMock.mock.calls[0][1]
    expect(request?.method).toBe('POST')
    expect((request?.body as FormData).get('file')).toBe(file)
    expect(onBeginStep.mock.calls).toEqual([[0], [1], [4]])
    expect(notifyLibraryChanged).toHaveBeenCalledOnce()
    expect(runUploadPipelineStub).not.toHaveBeenCalled()
  })

  it.each([
    [null, 'Обработка завершилась с ошибкой'],
    ['Tesseract недоступен', 'Tesseract недоступен'],
  ])('reports processing failure %s without creating a demo book', async (error, message) => {
    fetchMock
      .mockResolvedValueOnce(Response.json(uploaded, { status: 202 }))
      .mockResolvedValueOnce(Response.json({ step: 'failed', status: 'failed', error }))
    const result = expect(runUploadPipeline(file, vi.fn())).rejects.toThrow(message)

    await vi.advanceTimersByTimeAsync(1500)

    await result
    expect(notifyLibraryChanged).not.toHaveBeenCalled()
    expect(runUploadPipelineStub).not.toHaveBeenCalled()
  })

  it('stores a demo book if the API is unavailable', async () => {
    vi.mocked(isApiAvailable).mockResolvedValue(false)
    const onBeginStep = vi.fn()

    await expect(runUploadPipeline(file, onBeginStep)).resolves.toEqual(demo)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(runUploadPipelineStub).toHaveBeenCalledWith(file.name, onBeginStep)
    expect(appendUploadedBook).toHaveBeenCalledWith(demo)
    expect(notifyLibraryChanged).toHaveBeenCalledOnce()
  })

  it('enables demo mode after a transport error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await expect(runUploadPipeline(file, vi.fn())).resolves.toEqual(demo)
    expect(enableMockDataMode).toHaveBeenCalledOnce()
    expect(appendUploadedBook).toHaveBeenCalledWith(demo)
  })
})
