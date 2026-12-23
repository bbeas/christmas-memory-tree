import { entries, set, delMany } from 'idb-keyval'

export type Photo = { id: string; url: string; note: string; blob?: Blob; preview?: string }
type Record = { note: string; blob: Blob; preview?: string }

// Vite copies public files verbatim. Collect only their names, without bundling a second copy.
const examples = Object.keys(import.meta.glob('/public/photos/*'))
  .filter(path => /\.(jpe?g|png|webp|avif|gif)$/i.test(path))
  .map(path => path.slice('/public/photos/'.length))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  .map(name => ({
    id: 'demo-' + name,
    url: import.meta.env.BASE_URL + 'photos/' + encodeURIComponent(name),
    note: '',
  }))
const personal: Photo[] = []
export function album(): Photo[] {
  return personal.length ? personal : examples
}

export async function loadAlbum() {
  const records = await entries<string, Record>()
  records.reverse().forEach(([id, record]) => {
    personal.push({ id, ...record, url: URL.createObjectURL(record.blob) })
  })
}

async function decodePhoto(file: File) {
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    return image
  } catch (error) {
    // A file picker can omit the MIME type or extension. Check the HEIF brand too.
    const header = await file.slice(4, 12).text()
    const heif = /^ftyp(heic|heix|hevc|hevx|mif1|msf1)$/.test(header) ||
      /\.hei[cf]$/i.test(file.name) || /^image\/hei[cf](-sequence)?$/i.test(file.type)
    if (!heif) throw error
    // Load the worker only for unsupported HEICs. Encode once, after resizing.
    const { heicTo } = await import('heic-to')
    return heicTo({ blob: file, type: 'bitmap' })
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

export async function addPhoto(file: File) {
  const image = await decodePhoto(file)
  const canvas = document.createElement('canvas')
  try {
    const width = image instanceof HTMLImageElement ? image.naturalWidth : image.width
    const height = image instanceof HTMLImageElement ? image.naturalHeight : image.height
    const ratio = Math.min(1, 2048 / Math.max(width, height))
    canvas.width = Math.max(1, Math.round(width * ratio))
    canvas.height = Math.max(1, Math.round(height * ratio))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff9ec'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  } finally {
    if ('close' in image) image.close()
  }
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
    if (!blob) throw new Error('无法读取照片')
    const id = Date.now() + '-' + crypto.randomUUID()
    // Keep full-resolution decoding out of the layered gallery. Only the viewer needs the larger copy.
    const record: Record = { blob, note: '' }
    if (Math.max(canvas.width, canvas.height) > 640) {
      const thumb = document.createElement('canvas')
      const side = Math.min(canvas.width, canvas.height)
      thumb.width = thumb.height = Math.min(side, 640)
      thumb
        .getContext('2d')!
        .drawImage(
          canvas,
          (canvas.width - side) / 2,
          (canvas.height - side) / 2,
          side,
          side,
          0,
          0,
          thumb.width,
          thumb.height,
        )
      record.preview = thumb.toDataURL('image/jpeg', 0.85)
    }
    await set(id, record)
    personal.unshift({ id, ...record, url: URL.createObjectURL(blob) })
  } finally {
    canvas.width = canvas.height = 0
  }
}

export async function updateNote(photo: Photo, note: string) {
  if (!photo.blob) return
  await set(photo.id, { blob: photo.blob, note, preview: photo.preview })
  photo.note = note
}

export async function removePhotos(photos: Photo[]) {
  const selected = new Set(photos)
  const targets = personal.filter(photo => selected.has(photo))
  if (!targets.length) return
  // Commit the entire selection in one transaction before retiring any URLs.
  await delMany(targets.map(photo => photo.id))
  for (let i = personal.length - 1; i >= 0; i--) {
    if (!selected.has(personal[i])) continue
    URL.revokeObjectURL(personal[i].url)
    personal.splice(i, 1)
  }
}
