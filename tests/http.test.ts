import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchJson, type FetchFn } from '../src/main/pricing/http'
import { jsonResponse } from './helpers'

const get = (fetchFn: FetchFn): Promise<unknown> => fetchJson(fetchFn, 'https://example.test/', {}, 30_000)

describe('fetchJson', () => {
  afterEach(() => vi.useRealTimers())

  it('says why a request was refused: a short text or a message, not empty JSON', async () => {
    await expect(get(async () => new Response('rate limited', { status: 429 }))).rejects.toThrow(
      /^HTTP 429: rate limited$/
    )
    await expect(get(async () => jsonResponse({ message: 'bad key' }, 401))).rejects.toThrow(
      /^HTTP 401: bad key$/
    )
    await expect(get(async () => jsonResponse({}, 500))).rejects.toThrow(/^HTTP 500$/)
  })

  it('times out hung requests', async () => {
    vi.useFakeTimers()
    const hung: FetchFn = (_url, init) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
      )
    const pending = expect(get(hung)).rejects.toThrow('timed out after 30s')
    await vi.advanceTimersByTimeAsync(30_000)
    await pending
  })
})
