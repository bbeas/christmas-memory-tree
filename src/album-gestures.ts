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
  travel = 0
  confirmed = false

  constructor(private pageThreshold: number, private lightThreshold: number) {}

  reset(value: number) {
    this.rest = this.value = value
    this.travel = 0
    this.confirmed = false
  }

  sample(value: number, blend: number, drift: number, pressed: boolean, lighting: boolean) {
    const before = this.value
    this.value += (value - this.value) * blend
    const change = this.value - this.rest
    if (!pressed) {
      // A single low reading must not turn the return to neutral into a tap.
      const drop = lighting ? change : Math.min(0, Math.max(before - this.rest, change))
      this.rest += change < 0 ? drop * blend : change * drift
    }
    // Either frame can be the peak if both show motion along this axis.
    const previous = this.travel
    this.travel = change / (lighting ? this.lightThreshold : this.pageThreshold)
    this.confirmed = Math.max(this.travel, previous) >= 1 && Math.min(this.travel, previous) >= 0.48
  }

  release() {
    this.reset(this.value)
  }
}

// Use a forward tap anywhere to light the tree, or in a side zone to turn pages.
class IndexTap {
  private zone: TapZone = 'idle'
  private tilt = new TapSignal(0.088, 0.077)
  private growth = new TapSignal(0.055, 0.0275)
  private shortening = new TapSignal(0.12, 0.084)
  private held?: TapSignal
  private releasing = false
  private peak = 0
  private lastPointing = -Infinity
  private lastPage = -Infinity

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
    // Use the next tracked frame as the reference, including after occlusion.
    const acquired = this.lastPointing === -Infinity
    if (pointing) this.lastPointing = now
    if (acquired) return
    // Log ratios keep sensitivity independent of distance from the camera.
    const scale = Math.log(size)
    const curl = Math.log(size / Math.max(length, size * 0.25))
    if (zone !== this.zone) {
      this.zone = zone
      this.controls.tapHint(zone)
      this.tilt.reset(angle)
      this.growth.reset(scale)
      this.shortening.reset(curl)
      this.held = undefined
      this.releasing = false
      return
    }
    if (zone === 'center') return

    // A light tap can tilt the finger, shorten its visible length or move
    // the whole hand toward the camera. Use the strongest signal only once.
    const blend = 1 - Math.exp(-dt / 17)
    const lighting = zone === 'ignite'
    const drift = 1 - Math.exp(-dt / (lighting ? 480 : 210))
    const { tilt, growth, shortening } = this
    tilt.sample(angle, blend, drift, !!this.held, lighting)
    growth.sample(scale, blend, drift, !!this.held, lighting)
    shortening.sample(curl, blend, drift, !!this.held, lighting)
    if (lighting) {
      if (Math.max(tilt.travel, growth.travel, shortening.travel) >= 1) this.controls.ignite()
      return
    }

    if (this.held) {
      // Judge release on the axis that triggered the page. A change in palm
      // size should not keep a retracted fingertip pressed.
      const travel = this.held.travel
      this.peak = Math.max(this.peak, travel)
      // Require a real withdrawal, not a partial rebound or a one-frame dip.
      const withdrawn = travel <= Math.max(0.45, this.peak * 0.4)
      if (!withdrawn || !this.releasing) {
        this.releasing = withdrawn
        return
      }
      this.held = undefined
      this.releasing = false
      tilt.release()
      growth.release()
      shortening.release()
      return
    }

    // A quick tap may span just one frame. Look for foreshortening or a
    // momentary loss of Pointing_Up as the tracked finger tips forward.
    const jab = tilt.travel >= 1 && (shortening.travel >= 0.65 || !pointing)
    this.held = jab ? tilt : [tilt, shortening, growth].find((signal) => signal.confirmed)
    if (!this.held) return
    this.peak = this.held.travel
    // Consume rebounds even across tracking loss. Never defer a page until later.
    if (now - this.lastPage < 160) return
    this.lastPage = now
    this.controls.page(zone === 'prev' ? -1 : 1)
  }
}

export class AlbumGestures {
  private mode: AlbumMode = 'off'
  private last = -Infinity
  private anchor?: { x: number; y: number; size: number }
  private horizontal = new Stroke(0.115)
  private vertical = new Stroke(0.135)
  private ready = false
  private pinching = false
  private since?: number
  private peakReach: number[] = []
  private tap: IndexTap

  constructor(private controls: Controls, private readonly touch = false) {
    this.tap = new IndexTap(controls)
  }

  reset() {
    this.tap.reset()
    this.anchor = undefined
    this.since = undefined
    this.ready = this.pinching = false
    this.peakReach = []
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
    // A brief loss of the fingertips is common at contact. Never combine
    // observations across a longer pause, even if the hand is still tracked.
    if (this.since !== undefined && now - this.since > 170) this.since = undefined
    if (!points) {
      // Keep the sky anchor through a brief occlusion, but never infer a tap across it.
      this.tap.reset()
      return
    }
    this.last = now

    // Express lengths in camera-width units.
    const distance = (a: number, b: number) =>
      Math.hypot(points[a].x - points[b].x, (points[a].y - points[b].y) / aspect)
    const size = distance(0, 9)
    if (size < 0.035) return this.reset()
    const separation = distance(4, 8)
    // A tilted palm looks shorter along the wrist axis. Bound the correction
    // from the knuckle span so it works for either hand and camera orientation.
    const palm = Math.max(size, Math.min(size * 1.25, distance(5, 17)))
    const pinchGap = separation / palm
    const extended = [12, 16, 20].filter((tip) => distance(0, tip) - distance(0, tip - 2) > size * 0.14)
    if (mode === 'viewer' || mode === 'unlit') {
      const length = distance(5, 8)
      const continuing =
        this.tap.tracking(now) &&
        !extended.length &&
        (name === 'None' || !name) &&
        points[8].y < points[5].y &&
        length > size * 0.25
      if ((mode === 'unlit' || pinchGap > 0.4) && (indexX !== null || continuing)) {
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
    const reach = distance(0, 8) / size
    if (!extended.length && reach < 0.9) return this.reset()
    // Releasing the thumb and index is enough to rearm, even if the other
    // fingers stay curled between opening a photo and closing it.
    if (pinchGap > 0.48) {
      if (this.pinching) this.peakReach = []
      this.ready = true
      this.pinching = false
    }
    // Look for the last two joints converging at the tips, away from the palm.
    // All distances are invariant under mirroring the hand.
    const opposed = reach > 0.9 && distance(0, 4) > size * 0.75 &&
      distance(3, 7) > separation + palm * 0.08
    let thumbFirst = false
    if (mode === 'sky') {
      // Track each finger's recent reach in palm lengths. Slow or staggered
      // curls can be invisible in a comparison of consecutive frames.
      const reaches = [reach, distance(0, 12) / size, distance(0, 16) / size, distance(0, 20) / size]
      const retreat = reaches.map((r, i) => {
        const peak = Math.max(r, (this.peakReach[i] ?? r) - dt * 0.0002)
        this.peakReach[i] = peak
        return peak - r
      })
      // A deliberate pinch can leave the other three fingers curled, with
      // the index and thumb meeting well outside the knuckles.
      const tucked = reaches.filter(r => r < 1.15).length
      const outside = opposed && reach > 1.3 && distance(9, 8) > size * 0.55 && tucked >= 2
      const folding = retreat[0] > 0.12 && retreat.filter(d => d > 0.12).length >= 3
      const compact = reach < 1.15 && tucked >= 3
      if (pinchGap < 0.43 && (compact || (folding && !outside))) {
        // Consume this contact until release. Waiting with a half-closed
        // fist must never turn it into a pinch when a timer expires.
        this.ready = false
        this.pinching = true
        this.since = undefined
        this.anchor = undefined
        return
      }
      // Allow a few frames for the other fingers to follow a bending index.
      thumbFirst = retreat[0] > 0.12 && !outside
    }
    const relaxed = !extended.length && name !== 'Pointing_Up' && reach > 1 &&
      [12, 16, 20].some(tip => distance(0, tip) > size * 1.12)
    if (!extended.length && !relaxed && !opposed) {
      this.anchor = undefined
      this.since = undefined
      return
    }

    if (pinchGap < 0.43 || this.pinching) {
      if (!this.pinching && this.ready) {
        this.controls.stop()
      }
      this.pinching = true
      this.anchor = undefined
      // Require two close samples. Once contact starts, tolerate a small
      // rebound from fingertip jitter without treating it as a new pinch.
      const quick = this.touch || opposed || relaxed
      const contact = quick ? (this.since === undefined ? 0.35 : 0.4) : 0.27
      if (pinchGap > contact) this.since = undefined
      else if (this.ready) {
        this.since ??= now
        const confirmAfter = thumbFirst ? 85 : quick ? 28 : 65
        if (now - this.since >= confirmAfter) {
          this.ready = false
          this.controls.pinch()
        }
      }
      return
    }
    this.since = undefined
    if (mode === 'viewer' || !this.ready || !extended.length || (extended.length < 2 && name !== 'Open_Palm')) return

    // Track only the midpoint of the wrist and middle knuckle, mirroring camera X.
    const x = -(points[0].x + points[9].x) / 2
    const y = (points[0].y + points[9].y) / (2 * aspect)
    if (!this.anchor) {
      this.anchor = { x, y, size }
      this.horizontal.reset()
      this.vertical.reset()
      return
    }
    const origin = this.anchor
    const blend = 1 - Math.exp(-dt / 28)
    const dx = this.horizontal.move((0.85 * (x - origin.x)) / origin.size, blend)
    const dy = this.vertical.move((y - origin.y) / origin.size, blend)
    if (!dx && !dy) return
    // Keep slow adjustments precise and give faster movements a longer glide.
    const speed = (Math.hypot(dx, dy) * 1000) / Math.max(16, dt)
    // Limit a single jump if tracking shifts during a fast movement.
    const gain = Math.min(1 + 0.48 * Math.min(1, speed / 2.8), 6 / speed)
    this.controls.steer(dx * 1.25 * gain, dy * 1.1 * gain)
  }
}
