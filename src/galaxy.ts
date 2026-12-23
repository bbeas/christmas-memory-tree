import { Quaternion, Vector3 } from 'three'

export const clusterCount = 9

export function galaxy(w: number, h: number) {
  const top = h < 530 ? 54 : w <= 800 ? 68 : 86
  const controlsY = h - (h < 530 ? 98 : 150)
  const space = Math.max(108, controlsY - top - 20)
  const size = Math.min(w * (h > w ? 0.385 : 0.205), space * 0.44, 340)
  return {
    size,
    controlsY,
    center: top + space / 2,
    radiusX: w * 0.48 - size * 0.26,
    radiusY: space * 0.48 - size * 0.245,
    rotation: new Quaternion(),
    stars: Array.from({ length: clusterCount }, () => ({ x: 0, y: 0.5 })),
  }
}

export type Place = { direction: Vector3; radius: number; tilt: number }

// Sample a loose shell. Pick the least crowded of several random directions so
// every print can face the viewer, even when two prints have different depths.
export function scatter(ids: string[], previous: Map<string, Place>) {
  const places = new Map<string, Place>()
  for (const id of ids) {
    const known = previous.get(id)
    if (known) places.set(id, known)
  }
  let seed = 913 + places.size * 719
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (const id of ids) {
    if (places.has(id)) continue
    const direction = new Vector3(-0.045, 0.035, 1).normalize()
    let best = -Infinity
    for (let n = 0; places.size && n < 18; n++) {
      const z = random() * 2 - 1
      const azimuth = random() * Math.PI * 2
      const r = Math.sqrt(1 - z * z)
      const candidate = new Vector3(r * Math.cos(azimuth), r * Math.sin(azimuth), z)
      let gap = 2
      for (const other of places.values()) gap = Math.min(gap, 1 - other.direction.dot(candidate))
      // Avoid concentrating the first few photos on the far side.
      const score = gap * (places.size < 9 ? (1 + z) ** 2.3 : 1)
      if (score > best) {
        best = score
        direction.copy(candidate)
      }
    }
    places.set(id, { direction, radius: 0.725 + 0.295 * random(), tilt: random() * 30 - 15 })
  }
  return places
}
