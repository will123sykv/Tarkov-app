import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, join, normalize, sep } from 'node:path'
import { DB4TARKOV_MAPS, db4tarkovTileUrl } from '../../shared/db4tarkov'
import { RE3MR_COMMIT, RE3MR_FILES, re3mrImageUrl } from '../../shared/re3mr'
import { WIKI_MAPS } from '../../shared/wikiMaps'
import type { FetchFn } from '../pricing/http'

/**
 * The app's scheme for map images: `tarkov-map://assets/maps/…` mirrors `https://assets.tarkov.dev/maps/…`,
 * `tarkov-map://re3mr/<file>` serves one of Re3MR's 2D maps, and `tarkov-map://db4tarkov/<map>/<z>/<x>/<y>.webp`
 * a tile of one of db4tarkov's, and `tarkov-map://wiki/<map>` the wiki's image of a map.
 * `tarkov-map://assets/<item id>-grid-image.webp` is an item's grid image.
 */
export const MAP_SCHEME = 'tarkov-map'
const ORIGIN = 'https://assets.tarkov.dev'
const ALLOWED = /^\/maps\/[\w./-]+\.(png|jpg|jpeg|webp|svg)$/i
/** Item grid images (`<id>-grid-image.webp`), which the screenshot scanner compares tiles with. */
const GRID_IMAGE = /^\/[0-9a-f]{24}-grid-image\.webp$/
const DB4TARKOV_TILE = /^\/(\w+)\/(\d)\/(\d{1,2})\/(\d{1,2})\.webp$/
const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml'
}

/** An image's type from its first bytes (PNG, JPEG or WebP). */
function sniff(body: Buffer): string {
  if (body.subarray(0, 4).toString('latin1') === '\x89PNG') return 'image/png'
  if (body[0] === 0xff && body[1] === 0xd8) return 'image/jpeg'
  if (body.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp'
  return 'application/octet-stream'
}

/** Where a request's image comes from and where it's cached, or null when it isn't a map image. */
function resolve(url: URL): { source: string; cachePath: string } | null {
  const path = decodeURIComponent(url.pathname)
  if (path.includes('..')) return null
  if (url.host === 'assets' && (ALLOWED.test(path) || GRID_IMAGE.test(path)))
    return { source: `${ORIGIN}${path}`, cachePath: path }
  const file = path.slice(1)
  if (url.host === 're3mr' && (RE3MR_FILES as readonly string[]).includes(file))
    return { source: re3mrImageUrl(file), cachePath: `/re3mr/${RE3MR_COMMIT}/${file}` }
  if (url.host === 'wiki' && Object.hasOwn(WIKI_MAPS, file)) {
    const { url: source, version } = WIKI_MAPS[file]
    // The wiki's CDN sends PNG or WebP as it likes: the type is read off the image.
    return { source, cachePath: `/wiki/${file}-${version}.img` }
  }
  const tile = url.host === 'db4tarkov' ? DB4TARKOV_TILE.exec(path) : null
  if (tile) {
    const [slug, z, x, y] = [tile[1], Number(tile[2]), Number(tile[3]), Number(tile[4])]
    const map = Object.hasOwn(DB4TARKOV_MAPS, slug) ? DB4TARKOV_MAPS[slug] : null
    if (map && z >= 1 && z <= map.maxZoom && x < 2 ** z && y < 2 ** z)
      return {
        source: db4tarkovTileUrl(slug, z, x, y),
        cachePath: `/db4tarkov/${slug}-${map.version}/${z}-${x}-${y}.webp`
      }
  }
  return null
}

/** tarkov.dev redraws its map drawings under the same name (the images' names have a version). */
const REDRAWN = /^\/maps\/svg\//
const DRAWING_MAX_AGE_MS = 24 * 3_600_000

/** How long a map image may take to download. */
const DOWNLOAD_TIMEOUT_MS = 60_000

/**
 * Serves map images from a disk cache, downloading each (from assets.tarkov.dev, Re3MR's from GitHub,
 * db4tarkov's and the wiki's from their CDNs) the first time it's needed, so maps opened once also
 * work offline. Drawings are downloaded again once a day, the last one kept when that fails. Only map images (and item grid images) are allowed.
 */
export function createMapAssetHandler(deps: { cacheDir: string; fetchFn: FetchFn }) {
  const inFlight = new Map<string, Promise<Buffer | null>>()

  async function download(source: string, file: string): Promise<Buffer | null> {
    // A stalled download gives up (the next request tries again); a page instead of a picture (a
    // captive portal's, an error page) isn't kept as the map.
    const res = await deps.fetchFn(source, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) })
    if (!res.ok || /^text\/html/i.test(res.headers.get('content-type') ?? '')) return null
    const body = Buffer.from(await res.arrayBuffer())
    await mkdir(dirname(file), { recursive: true })
    const tmp = `${file}.${process.pid}.tmp`
    await writeFile(tmp, body)
    await rename(tmp, file).catch(() => writeFile(file, body))
    return body
  }

  return async function handle(request: Request): Promise<Response> {
    const target = resolve(new URL(request.url))
    if (!target) return new Response('Not found', { status: 404 })
    const file = normalize(join(deps.cacheDir, target.cachePath))
    if (!file.startsWith(normalize(deps.cacheDir) + sep)) return new Response('Not found', { status: 404 })
    let body: Buffer | null = await readFile(file).catch(() => null)
    const drawing = REDRAWN.test(target.cachePath)
    const old =
      drawing && Date.now() - ((await stat(file).catch(() => null))?.mtimeMs ?? 0) > DRAWING_MAX_AGE_MS
    if (!body || old) {
      let pending = inFlight.get(file)
      if (!pending) {
        pending = download(target.source, file)
          .catch(() => null)
          .finally(() => inFlight.delete(file))
        inFlight.set(file, pending)
      }
      body = (await pending) ?? body
    }
    if (!body) return new Response('Not found', { status: 404 })
    const type = TYPES[target.cachePath.split('.').pop()!.toLowerCase()] ?? sniff(body)
    return new Response(new Uint8Array(body), {
      headers: { 'Content-Type': type, 'Cache-Control': drawing ? 'no-cache' : 'max-age=31536000, immutable' }
    })
  }
}
