// Finger coordinates are fractions of the camera width. Angles are in radians.
const radiansPerWidth = 2 * Math.PI
const flickThreshold = 0.5
const maxSpin = 5.5
const maxFollowSpeed = 10
const coastTime = 0.3
const followTime = 0.045

export class FingerTurn {
  private lastX: number | null = null
  private lastTime = 0
  private pending = 0
  private spin = 0

  reset() {
    this.lastX = null
    this.pending = 0
    this.spin = 0
  }

  sample(x: number | null, now: number) {
    // Losing the fingertip releases the tree. Reacquiring it sets a fresh anchor.
    if (x === null || this.lastX === null) {
      this.lastX = x
      this.lastTime = now
      return
    }

    const dx = x - this.lastX
    const distance = Math.abs(dx)
    // Time each sample even while still, so a pause does not dilute the next flick.
    const elapsed = Math.max(1 / 60, (now - this.lastTime) / 1000)
    this.lastTime = now
    if (distance < (Math.abs(this.spin) > 0.5 ? 0.012 : 0.005)) return

    this.lastX = x
    if (distance > 0.38) return

    // A deliberate reversal takes control immediately, even in the middle of a glide.
    if (dx * this.pending < 0 || dx * this.spin < 0) {
      this.pending = 0
      this.spin = 0
    }
    this.pending += dx * radiansPerWidth
    const speed = distance / elapsed
    const impulse = Math.min(maxSpin, Math.max(0, speed - flickThreshold) * 4)
    this.spin += (Math.sign(dx) * impulse - this.spin) * (1 - Math.exp(-elapsed / followTime))
  }

  advance(dt: number, reducedMotion: boolean) {
    if (reducedMotion) {
      const step = this.pending
      this.pending = 0
      this.spin = 0
      return step
    }
    if (!this.pending && !this.spin) return 0

    // Integrate exponential drag over the full frame, including on low-refresh displays.
    const decay = Math.exp(-dt / coastTime)
    const glide = this.spin * coastTime * (1 - decay)
    this.spin *= decay
    if (Math.abs(this.spin) < 0.035) this.spin = 0

    // Follow the finger first. Let momentum take over once tracking slows down.
    const limit = maxFollowSpeed * dt
    const follow = Math.max(-limit, Math.min(limit, this.pending * (1 - Math.exp(-dt / followTime))))
    const step = Math.abs(follow) > Math.abs(glide) ? follow : glide
    this.pending = Math.abs(step) >= Math.abs(this.pending) ? 0 : this.pending - step
    if (Math.abs(this.pending) < 0.0001) this.pending = 0
    return step
  }
}
