import { entries, set, del } from 'idb-keyval'

export type Photo = { id: string; url: string; note: string; blob?: Blob }
type Record = { note: string; blob: Blob }

const examples = [1, 3, 2, 6, 4, 5, 7, 9, 8].map((n) => ({
  id: 'demo-' + n,
  url: import.meta.env.BASE_URL + 'photos/' + n + '.jpg',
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

export async function addPhoto(file: File) {
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff9ec'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
    if (!blob) throw new Error('无法读取照片')
    const id = Date.now() + '-' + crypto.randomUUID()
    await set(id, { blob, note: '' })
    personal.unshift({ id, blob, url: URL.createObjectURL(blob), note: '' })
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

export async function updateNote(photo: Photo, note: string) {
  if (!photo.blob) return
  await set(photo.id, { blob: photo.blob, note })
  photo.note = note
}

export async function removePhoto(photo: Photo) {
  if (!photo.blob) return
  await del(photo.id)
  URL.revokeObjectURL(photo.url)
  personal.splice(personal.indexOf(photo), 1)
}
