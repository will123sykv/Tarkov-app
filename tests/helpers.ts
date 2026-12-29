import { readFileSync } from 'node:fs'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { vi } from 'vitest'
import type { FetchFn } from '../src/main/pricing/http'
import {
  normalizeTarkovDevJson,
  type JsonItemsData,
  type JsonTraders
} from '../src/main/pricing/tarkovDevJson'
import type { PriceDataset } from '../src/shared/types'

export function fixture<T = unknown>(name: string): T {
  return JSON.parse(readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), 'utf8'))
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

export function tempDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'tarkov-loot-test-'))
}

type Route = (url: string, init?: RequestInit) => Response | Promise<Response>

/**
 * A fetch mock that answers json.tarkov.dev and tarkov-market with the given handlers.
 */
export function mockFetch(routes: { tarkovDevJson?: Route; tarkovMarket?: Route }) {
  return vi.fn<FetchFn>(async (url, init) => {
    if (url.startsWith('https://json.tarkov.dev/') && routes.tarkovDevJson)
      return routes.tarkovDevJson(url, init)
    if (url.startsWith('https://api.tarkov-market.app/') && routes.tarkovMarket)
      return routes.tarkovMarket(url, init)
    throw new Error(`unexpected request to ${url}`)
  })
}

/** Serves tests/fixtures/json-<file>.json for any json.tarkov.dev/<mode>/<file> request. */
export const jsonFixtureRoute: Route = (url) => {
  const file = new URL(url).pathname.split('/').pop()
  return jsonResponse(fixture(`json-${file}.json`))
}

/** json.tarkov.dev's files, as `normalizeTarkovDevJson` takes them. */
export const JSON_INPUT = {
  items: fixture<{ data: JsonItemsData }>('json-items.json').data,
  itemsLang: fixture<{ data: Record<string, string> }>('json-items_en.json').data,
  traders: fixture<{ data: JsonTraders }>('json-traders.json').data,
  tradersLang: fixture<{ data: Record<string, string> }>('json-traders_en.json').data
}

/** Round flea fees, so what an item is worth is easy to check by eye. */
const FEES: Record<string, number> = {
  LEDX: 41_000,
  GPU: 18_000,
  '0.2BTC': 30_000,
  Factory: 900,
  M4A1: 5_000
}

/** Prices to test with: the fixture's items, with round fees. */
export function priceFixture(): PriceDataset {
  const dataset = normalizeTarkovDevJson(JSON_INPUT, 'pvp', 0)
  return { ...dataset, items: dataset.items.map((i) => ({ ...i, fleaFee: FEES[i.shortName] ?? null })) }
}
