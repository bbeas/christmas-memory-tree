import type { CardText } from './card-settings'
import type { Photo } from './album'

function dataURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(reader.result as string)
    reader.readAsDataURL(blob)
  })
}

async function encode(canvas: HTMLCanvasElement, quality: number) {
  const write = (type: string) =>
    new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality))
  // Browsers without a WebP encoder can return PNG for an unsupported type.
  const webp = await write('image/webp')
  if (webp?.type === 'image/webp') return webp
  const jpeg = await write('image/jpeg')
  if (!jpeg) throw Error('Could not compress photo')
  return jpeg
}

async function compressPhoto(blob: Blob) {
  const image = new Image()
  image.src = URL.createObjectURL(blob)
  const canvas = document.createElement('canvas')
  try {
    await image.decode()
    const { naturalWidth: w, naturalHeight: h } = image
    const longest = Math.max(w, h)
    const ctx = canvas.getContext('2d')!
    function resize(edge: number) {
      const scale = Math.min(1, edge / longest)
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    }

    // Always resample from the stored JPEG, never from a previous compression.
    resize(1440)
    let full = await encode(canvas, 0.8)
    if (full.size > 150 * 1024 && blob.size > 150 * 1024) {
      resize(1200)
      const smaller = await encode(canvas, 0.73)
      if (smaller.size < full.size) full = smaller
    }
    if (blob.size <= full.size) full = blob

    // The animated gallery only needs a small square crop. Avoid decoding
    // fifty full-size images on the recipient's phone just to show the tree.
    let preview: string | undefined
    if (longest > 640) {
      const side = Math.min(w, h)
      canvas.width = canvas.height = Math.min(side, 320)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image, (w - side) / 2, (h - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
      const thumb = await encode(canvas, 0.7)
      if (thumb.size < full.size) preview = await dataURL(thumb)
    }
    return { url: await dataURL(full), preview }
  } finally {
    URL.revokeObjectURL(image.src)
    canvas.width = canvas.height = 0
  }
}

export async function downloadCard(photos: Photo[], card: CardText) {
  const text = JSON.stringify(card).replaceAll('<', '\\u003c')
  const language = document.documentElement.lang
  const response = await fetch(import.meta.env.BASE_URL + 'card-template.txt', { cache: 'no-cache' })
  if (!response.ok) throw Error('Card template unavailable')
  const [head, body] = (await response.text()).split('<!--album-->')
  if (!body) throw Error('Invalid card template')

  // Process one photo at a time to bound memory. A separate inert script per
  // photo avoids one enormous JSON string and keeps note text out of markup.
  const parts: BlobPart[] = [head.replace('<html lang="en">', `<html lang="${language}">`)]
  parts.push('<script type="application/json" id="card-text">', text, '</script>')
  for (const { blob, note } of photos) {
    if (!blob) throw Error('Missing local photo')
    const photo = JSON.stringify({ ...await compressPhoto(blob), note }).replaceAll('<', '\\u003c')
    parts.push(new Blob(['<script type="application/json" class="memory">', photo, '</script>']))
  }
  parts.push(body)
  const url = URL.createObjectURL(new Blob(parts, { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.download = 'Merry-Christmas.html'
  link.href = url
  document.body.append(link)
  link.click()
  link.remove()
  // Give mobile browsers time to hand the file to their download manager.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
