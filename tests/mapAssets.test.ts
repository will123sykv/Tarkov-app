import { readFile, utimes } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { FetchFn } from '../src/main/pricing/http'
import { createMapAssetHandler } from '../src/main/maps/mapAssets'
import { RE3MR_COMMIT } from '../src/shared/re3mr'
import { WIKI_MAPS } from '../src/shared/wikiMaps'
import { tempDir } from './helpers'

const request = (url: string) => new Request(url)

describe('createMapAssetHandler', () => {
  it('downloads a map image once, then serves it from the cache (also offline)', async () => {
    const cacheDir = await tempDir()
    const fetchFn = vi.fn<FetchFn>(async () => new Response(new Uint8Array([1, 2, 3])))
    const handle = createMapAssetHandler({ cacheDir, fetchFn })
    const url = 'tarkov-map://assets/maps/customs_0.16/main/3/4/3.png'
    const [a, b] = await Promise.all([handle(request(url)), handle(request(url))])
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(fetchFn).toHaveBeenCalledWith(
      'https://assets.tarkov.dev/maps/customs_0.16/main/3/4/3.png',
      expect.anything()
    )
    expect(a.headers.get('content-type')).toBe('image/png')
    expect([...new Uint8Array(await b.arrayBuffer())]).toEqual([1, 2, 3])
    expect([...(await readFile(join(cacheDir, 'maps/customs_0.16/main/3/4/3.png')))]).toEqual([1, 2, 3])

    const offline = createMapAssetHandler({
      cacheDir,
      fetchFn: async () => Promise.reject(new Error('offline'))
    })
    expect((await offline(request(url))).status).toBe(200)
  })

  it('doesn’t keep a web page served instead of the image (since 1.65.0)', async () => {
    const cacheDir = await tempDir()
    const portal = createMapAssetHandler({
      cacheDir,
      fetchFn: async () => new Response('<html>Sign in</html>', { headers: { 'content-type': 'text/html' } })
    })
    const url = 'tarkov-map://assets/maps/customs_0.16/main/3/4/3.png'
    expect((await portal(request(url))).status).toBe(404)
    const online = createMapAssetHandler({ cacheDir, fetchFn: async () => new Response(new Uint8Array([1])) })
    expect((await online(request(url))).status).toBe(200)
  })

  it('serves SVGs with their type and reports missing images', async () => {
    const handle = createMapAssetHandler({
      cacheDir: await tempDir(),
      fetchFn: async (url) =>
        url.endsWith('.svg') ? new Response('<svg/>') : new Response('no', { status: 404 })
    })
    const svg = await handle(request('tarkov-map://assets/maps/svg/Customs.svg'))
    expect(svg.headers.get('content-type')).toBe('image/svg+xml')
    expect((await handle(request('tarkov-map://assets/maps/missing/1/1/1.png'))).status).toBe(404)
  })

  it('downloads a drawing again after a day, keeping the last one when that fails (since 1.74.1)', async () => {
    const cacheDir = await tempDir()
    let answer: () => Promise<Response> = async () => new Response('<svg>1</svg>')
    const handle = createMapAssetHandler({ cacheDir, fetchFn: () => answer() })
    const read = async (): Promise<string> =>
      (await handle(request('tarkov-map://assets/maps/svg/Customs.svg'))).text()
    expect(await read()).toBe('<svg>1</svg>')
    answer = () => Promise.reject(new Error('offline'))
    const dayOld = new Date(Date.now() - 25 * 3_600_000)
    await utimes(join(cacheDir, 'maps/svg/Customs.svg'), dayOld, dayOld)
    expect(await read()).toBe('<svg>1</svg>')
    answer = async () => new Response('<svg>2</svg>')
    expect(await read()).toBe('<svg>2</svg>')
    // Fresh again: not asked for.
    answer = () => Promise.reject(new Error('offline'))
    expect(await read()).toBe('<svg>2</svg>')
  })

  it('refuses anything but map images', async () => {
    const fetchFn = vi.fn<FetchFn>()
    const handle = createMapAssetHandler({ cacheDir: await tempDir(), fetchFn })
    for (const url of [
      'tarkov-map://assets/maps/../../secret.png',
      'tarkov-map://assets/maps/%2e%2e/%2e%2e/secret.png',
      'tarkov-map://assets/other/file.png',
      'tarkov-map://evil/maps/x.png',
      'tarkov-map://assets/maps/x.exe'
    ]) {
      expect((await handle(request(url))).status, url).toBe(404)
    }
    expect(fetchFn).not.toHaveBeenCalled()
  })
})

describe('Re3MR images', () => {
  it('fetches them from tarkov.dev’s repository at the pinned commit and caches them by commit', async () => {
    const cacheDir = await tempDir()
    const fetchFn = vi.fn<FetchFn>(async () => new Response(new Uint8Array([9, 9])))
    const handle = createMapAssetHandler({ cacheDir, fetchFn })
    const res = await handle(request('tarkov-map://re3mr/factory-2d.jpg'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect(fetchFn).toHaveBeenCalledWith(
      `https://raw.githubusercontent.com/the-hideout/tarkov-dev/${RE3MR_COMMIT}/public/maps/factory-2d.jpg`,
      expect.anything()
    )
    expect([...(await readFile(join(cacheDir, 're3mr', RE3MR_COMMIT, 'factory-2d.jpg')))]).toEqual([9, 9])
  })

  it('refuses any other file', async () => {
    const fetchFn = vi.fn<FetchFn>()
    const handle = createMapAssetHandler({ cacheDir: await tempDir(), fetchFn })
    for (const url of [
      'tarkov-map://re3mr/customs-2d.jpg',
      'tarkov-map://re3mr/..%2F..%2Fsecret.jpg',
      'tarkov-map://re3mr/factory-2d.jpg.exe',
      'tarkov-map://re3mr/maps/factory-2d.jpg'
    ]) {
      expect((await handle(request(url))).status, url).toBe(404)
    }
    expect(fetchFn).not.toHaveBeenCalled()
  })
})

describe('db4tarkov tiles', () => {
  it('fetches them from db4tarkov’s CDN and caches them under the calibrated version', async () => {
    const cacheDir = await tempDir()
    const fetchFn = vi.fn<FetchFn>(async () => new Response(new Uint8Array([7])))
    const handle = createMapAssetHandler({ cacheDir, fetchFn })
    const res = await handle(request('tarkov-map://db4tarkov/ground_zero/5/13/2.webp'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/webp')
    expect(fetchFn).toHaveBeenCalledWith(
      'https://cdn.db4tarkov.com/webp/map/ground_zero/ground_zero-5-13-2.webp',
      expect.anything()
    )
    expect([...(await readFile(join(cacheDir, 'db4tarkov', 'ground_zero-2024', '5-13-2.webp')))]).toEqual([7])
  })

  it('refuses unknown maps, zooms past the top and tiles off the grid', async () => {
    const fetchFn = vi.fn<FetchFn>()
    const handle = createMapAssetHandler({ cacheDir: await tempDir(), fetchFn })
    for (const url of [
      'tarkov-map://db4tarkov/labs/1/0/0.webp',
      'tarkov-map://db4tarkov/customs/5/0/0.webp',
      'tarkov-map://db4tarkov/customs/0/0/0.webp',
      'tarkov-map://db4tarkov/customs/2/4/0.webp',
      'tarkov-map://db4tarkov/customs/1/0/0.png',
      'tarkov-map://db4tarkov/toString/1/0/0.webp',
      'tarkov-map://db4tarkov/customs/1/0/..%2F0.webp'
    ]) {
      expect((await handle(request(url))).status, url).toBe(404)
    }
    expect(fetchFn).not.toHaveBeenCalled()
  })
})

describe('the wiki’s map images', () => {
  it('fetches them from the wiki’s CDN, caches them by upload and reads their type off the image', async () => {
    const cacheDir = await tempDir()
    // The CDN sent WebP for a .png file.
    const webp = new Uint8Array([
      ...new TextEncoder().encode('RIFF'),
      0,
      0,
      0,
      0,
      ...new TextEncoder().encode('WEBP')
    ])
    const fetchFn = vi.fn<FetchFn>(async () => new Response(webp))
    const handle = createMapAssetHandler({ cacheDir, fetchFn })
    const res = await handle(request('tarkov-map://wiki/the-lab'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/webp')
    expect(fetchFn).toHaveBeenCalledWith(WIKI_MAPS['the-lab'].url, expect.anything())
    const cached = join(cacheDir, 'wiki', `the-lab-${WIKI_MAPS['the-lab'].version}.img`)
    expect([...(await readFile(cached))]).toEqual([...webp])

    const png = createMapAssetHandler({
      cacheDir: await tempDir(),
      fetchFn: async () => new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10]))
    })
    expect((await png(request('tarkov-map://wiki/the-lab'))).headers.get('content-type')).toBe('image/png')
  })

  it('refuses any other map', async () => {
    const fetchFn = vi.fn<FetchFn>()
    const handle = createMapAssetHandler({ cacheDir: await tempDir(), fetchFn })
    for (const url of [
      'tarkov-map://wiki/customs',
      'tarkov-map://wiki/toString',
      'tarkov-map://wiki/the-lab/x'
    ])
      expect((await handle(request(url))).status, url).toBe(404)
    expect(fetchFn).not.toHaveBeenCalled()
  })
})
