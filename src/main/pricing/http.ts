export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/** Pull a readable reason out of an error response ({error|message}, or text). */
export function describeErrorBody(body: string): string {
  const text = body.trim()
  if (!text) return ''
  try {
    const json = JSON.parse(text) as {
      error?: unknown
      message?: unknown
    }
    if (typeof json.error === 'string') return json.error
    if (typeof json.message === 'string') return json.message
    return ''
  } catch {
    return text.length > 200 ? `${text.slice(0, 200)}…` : text
  }
}

export async function fetchJson(
  fetchFn: FetchFn,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    // Always the current copy: Electron's net.fetch would otherwise reuse a cached response that
    // the server allows to be cached, and the app would keep showing (and recording) old prices.
    const res = await fetchFn(url, { cache: 'no-store', ...init, signal: controller.signal })
    if (!res.ok) {
      const status = `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`
      const detail = describeErrorBody(await res.text().catch(() => ''))
      throw new Error(detail ? `${status}: ${detail}` : status)
    }
    return await res.json()
  } catch (err) {
    if (controller.signal.aborted)
      throw new Error(`timed out after ${Math.round(timeoutMs / 1000)}s`, { cause: err })
    throw err
  } finally {
    clearTimeout(timer)
  }
}
