// Only the model and the selected MediaPipe runtime belong in this cache.
// Other apps on the same GitHub Pages origin may also use Cache Storage.
const cacheName = 'luminous-memories.gestures'

async function openCache() {
  try {
    return await caches.open(cacheName)
  } catch {
    return undefined
  }
}

async function readFile(url: string, cache?: Cache) {
  if (cache) {
    try {
      const hit = await cache.match(url)
      if (hit) return await hit.blob()
    } catch {
      // Storage can be unavailable or evicted while a tab is open.
    }
  }
  const response = await fetch(url)
  if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
    throw new Error(`Cannot load gesture asset: ${url} (${response.status})`)
  const blob = await response.blob()
  if (!blob.size) throw new Error(`Empty gesture asset: ${url}`)
  // Quota failures shouldn't prevent recognition or hold up startup.
  if (cache) void cache.put(url, new Response(blob)).catch(() => {})
  return blob
}

export async function loadGestureAssets(urls: string[], persist: boolean) {
  const cache = persist ? await openCache() : undefined
  const files = await Promise.all(urls.map(url => readFile(url, cache)))
  if (cache) {
    const current = new Set(urls.map(url => new URL(url, document.baseURI).href))
    void cache.keys().then(keys =>
      Promise.all(keys.filter(key => !current.has(key.url)).map(key => cache.delete(key))),
    ).catch(() => {})
  }
  return files
}
