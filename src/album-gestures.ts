type Point = { x: number; y: number; z: number }
export type AlbumMode = 'unlit' | 'sky' | 'viewer' | 'off'
export type TapZone = 'ignite' | 'idle' | 'center' | 'prev' | 'next'
type Controls = {
  ignite: () => void
  tapHint: (state: TapZone) => void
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

// Follow small changes of posture slowly on the way in, but track the
// withdrawal quickly so the next tap starts from the released position.
class TapSignal {
  private rest = 0
  private value = 0

  constructor(private threshold: number) {}

  reset(value: number) {
    this.rest = this.value = value
  }

  sample(value: number, blend: number, drift: number, pressed: boolean) {
    this.value += (value - this.value) * blend
    const change = this.value - this.rest
    if (!pressed) this.rest += change * (change < 0 ? blend : drift)
    return change / this.threshold
  }

  release() {
    this.rest = this.value
  }
}

// Use a forward tap anywhere to light the tree, or in a side zone to turn pages.
class IndexTap {
  private zone: TapZone = 'idle'
  private tilt = new TapSignal(0.11)
  private growth = new TapSignal(0.055)
  private shortening = new TapSignal(0.12)
  private pressed = false
  private peak = 0
  private lastPointing = -Infinity

  constructor(private controls: Controls) {}

  reset() {
    if (this.zone !== 'idle') this.controls.tapHint('idle')
    this.zone = 'idle'
    this.lastPointing = -Infinity
  }

  // The classifier can briefly lose Pointing_Up as the finger tilts forward.
  tracking(now: number) {
    return now - this.lastPointing < 260
  }

  sample(
    zone: Exclude<TapZone, 'idle'>,
    angle: number,
    size: number,
    length: number,
    dt: number,
    now: number,
    pointing: boolean,
  ) {
    // The first frame after acquiring a hand often underestimates palm size.
    // Use the next tracked frame as the reference for a gentle lighting tap.
    const acquired = this.lastPointing === -Infinity
    if (pointing) this.lastPointing = now
    if (zone === 'ignite' && acquired) return
    // Log ratios keep sensitivity independent of distance from the camera.
    const scale = Math.log(size)
    const curl = Math.log(size / Math.max(length, size * 0.25))
    if (zone !== this.zone) {
      this.zone = zone
      this.controls.tapHint(zone)
      this.tilt.reset(angle)
      this.growth.reset(scale)
      this.shortening.reset(curl)
      this.pressed = false
      return
    }
    if (zone === 'center') return

    // A light tap can tilt the finger, shorten its visible length or move
    // the whole hand toward the camera. Use the strongest signal only once.
    const blend = 1 - Math.exp(-dt / 17)
    const drift = 1 - Math.exp(-dt / 480)
    // Lighting is a single, deliberate action. Accept a smaller push here
    // without making repeated photo paging more sensitive to hand tremor.
    const lighting = zone === 'ignite'
    const tilt = this.tilt.sample(angle, blend, drift, this.pressed)
    const growth = this.growth.sample(scale, blend, drift, this.pressed)
    const shortening = this.shortening.sample(curl, blend, drift, this.pressed)
    const travel = lighting
      ? Math.max(tilt / 0.7, growth / 0.5, shortening / 0.7)
      : Math.max(tilt, growth, shortening)
    if (this.pressed) {
      this.peak = Math.max(this.peak, travel)
      if (travel > 0.45 && this.peak - travel < 0.8) return
      this.pressed = false
      this.tilt.release()
      this.growth.release()
      this.shortening.release()
    } else if (travel >= 1) {
      this.pressed = true
      this.peak = travel
      if (zone === 'ignite') this.controls.ignite()
      else this.controls.page(zone === 'prev' ? -1 : 1)
    }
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
  private tap: IndexTap

  constructor(private controls: Controls) {
    this.tap = new IndexTap(controls)
  }

  reset() {
    this.tap.reset()
    this.anchor = undefined
    this.since = undefined
    this.ready = this.pinching = false
  }

  sample(
    mode: AlbumMode,
    points: Point[] | undefined,
    name: string,
    aspect: number,
    now: number,
    indexX: number | null = null,
  ) {
    const dt = now - this.last
    if (mode !== this.mode || dt > (mode === 'viewer' || mode === 'unlit' ? 350 : 220)) this.reset()
    this.mode = mode
    if (mode === 'off' || name === 'Closed_Fist') return this.reset()
    if (!points) {
      // Keep the sky anchor through a brief occlusion, but never infer a tap across it.
      this.tap.reset()
      this.since = undefined
      return
    }
    this.last = now

    // Express lengths in camera-width units and angles relative to the resting palm.
    const distance = (a: number, b: number) =>
      Math.hypot(points[a].x - points[b].x, (points[a].y - points[b].y) / aspect)
    const size = distance(0, 9)
    if (size < 0.035) return this.reset()
    const gap = distance(4, 8) / size
    const extended = [12, 16, 20].filter((tip) => distance(0, tip) - distance(0, tip - 2) > size * 0.14)
    if (mode === 'viewer' || mode === 'unlit') {
      const length = distance(5, 8)
      const continuing =
        this.tap.tracking(now) &&
        !extended.length &&
        (name === 'None' || !name) &&
        points[8].y < points[5].y &&
        length > size * 0.25
      if ((mode === 'unlit' || gap > 0.4) && (indexX !== null || continuing)) {
        const angle = Math.atan2(points[5].z - points[8].z, length)
        const x = indexX ?? 1 - points[8].x
        const zone = mode === 'unlit' ? 'ignite' : x < 0.25 ? 'prev' : x > 0.75 ? 'next' : 'center'
        this.tap.sample(zone, angle, size, length, dt, now, indexX !== null)
        this.since = undefined
        this.ready = true
        this.pinching = false
        return
      }
      this.tap.reset()
      if (mode === 'unlit') return
    }
    if (!extended.length) return this.reset()

    // Freeze the front print as the fingertips approach. Require a real release
    // after opening/closing the viewer, including when tracking was interrupted.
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
    if (mode === 'viewer' || !this.ready || (extended.length < 2 && name !== 'Open_Palm')) return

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
      return
    }
    const origin = this.anchor
    const offset = yaw - origin.yaw + (0.85 * (x - origin.x)) / origin.size
    const blend = 1 - Math.exp(-dt / 28)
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
