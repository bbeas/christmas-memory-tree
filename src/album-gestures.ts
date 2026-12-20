type Point = { x: number; y: number; z: number }
export type AlbumMode = 'sky' | 'viewer' | 'off'
type Controls = {
  steer: (x: number, y: number) => void
  stop: () => void
  pinch: () => void
  page: (direction: number) => void
}

// Only travel beyond the previous peak counts. Returning to neutral rearms
// the stroke without dragging the field backwards or turning a second page.
class Stroke {
  private peak = 0
  private filtered = 0

  constructor(private threshold: number) {}

  reset() {
    this.peak = this.filtered = 0
  }

  move(offset: number, blend: number) {
    this.filtered += (offset - this.filtered) * blend
    if (this.filtered * this.peak < 0 || Math.abs(this.filtered) < this.threshold * 0.55) this.peak = 0
    const distance = Math.abs(this.filtered) - this.threshold
    if (distance <= 0) return 0
    const delta = distance - Math.abs(this.peak)
    if (delta < 0.001) return 0
    this.peak = Math.sign(this.filtered) * distance
    return Math.sign(this.filtered) * delta
  }
}

export class AlbumGestures {
  private mode: AlbumMode = 'off'
  private last = -Infinity
  private anchor?: { x: number; y: number; yaw: number; size: number; span: number }
  private horizontal = new Stroke(0.115)
  private vertical = new Stroke(0.135)
  private ready = false
  private pinching = false
  private since?: number
  private pageOffset = 0
  private pageTurned = false

  constructor(private controls: Controls) {}

  reset() {
    this.anchor = undefined
    this.since = undefined
    this.ready = this.pinching = false
  }

  sample(mode: AlbumMode, points: Point[] | undefined, name: string, aspect: number, now: number) {
    const dt = now - this.last
    if (mode !== this.mode || dt > 220) this.reset()
    this.mode = mode
    if (mode === 'off' || name === 'Closed_Fist') return this.reset()
    if (!points) {
      // Retain the stroke through a brief occlusion, but never confirm a pinch across it.
      this.since = undefined
      return
    }
    this.last = now

    // Express lengths in camera-width units and angles relative to the resting palm.
    const distance = (a: number, b: number) =>
      Math.hypot(points[a].x - points[b].x, (points[a].y - points[b].y) / aspect)
    const size = distance(0, 9)
    if (size < 0.035) return this.reset()
    const extended = [12, 16, 20].filter((tip) => distance(0, tip) - distance(0, tip - 2) > size * 0.14)
    if (!extended.length) return this.reset()

    // Freeze the front print as the fingertips approach. Require a real release
    // after opening/closing the viewer, including when tracking was interrupted.
    const gap = distance(4, 8) / size
    if (gap > 0.52) {
      this.ready = true
      this.pinching = false
    }
    if (gap < 0.39 || this.pinching) {
      if (!this.pinching && this.ready) {
        this.controls.stop()
      }
      this.pinching = true
      this.anchor = undefined
      if (gap > 0.27) this.since = undefined
      else if (this.ready) {
        this.since ??= now
        if (now - this.since >= 65) {
          this.ready = false
          this.controls.pinch()
        }
      }
      return
    }
    this.since = undefined
    if (!this.ready || (extended.length < 2 && name !== 'Open_Palm')) return

    // Mirror the camera. The signed slope across the knuckles works on either hand.
    const span = points[5].x - points[17].x
    const depth = points[5].z - points[17].z
    if (Math.abs(span) < size * 0.24) return
    // Ignore the far side of a full turn instead of reversing its direction.
    if (this.anchor && span * this.anchor.span < 0) return
    const yaw = Math.atan(-depth / span)
    const x = -(points[0].x + points[9].x) / 2
    const y = (points[0].y + points[9].y) / (2 * aspect)
    if (!this.anchor) {
      this.anchor = { x, y, yaw, size, span }
      this.horizontal.reset()
      this.vertical.reset()
      this.pageOffset = 0
      this.pageTurned = false
      return
    }
    const origin = this.anchor
    const offset = yaw - origin.yaw + (0.85 * (x - origin.x)) / origin.size
    const blend = 1 - Math.exp(-dt / (mode === 'sky' ? 28 : 38))
    if (mode === 'viewer') {
      this.pageOffset += (offset - this.pageOffset) * blend
      if (Math.abs(this.pageOffset) < 0.15) this.pageTurned = false
      if (!this.pageTurned && Math.abs(this.pageOffset) > 0.38) {
        this.pageTurned = true
        this.controls.page(-Math.sign(this.pageOffset))
      }
      return
    }
    const dx = this.horizontal.move(offset, blend)
    const dy = this.vertical.move((y - origin.y) / origin.size, blend)
    if (!dx && !dy) return
    // Keep slow adjustments precise and give a faster turn a longer glide.
    const speed = (Math.hypot(dx, dy) * 1000) / Math.max(16, dt)
    // Limit a single jump if tracking shifts during a fast turn.
    const gain = Math.min(1 + 0.48 * Math.min(1, speed / 2.8), 6 / speed)
    this.controls.steer(dx * 1.25 * gain, dy * 1.1 * gain)
  }
}
