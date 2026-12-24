type Point = { x: number; y: number }

// Measure extension from each finger's middle joint, in palm lengths.
// This works for either hand, including when the camera is in portrait.
function classify(points: Point[], name: string, aspect: number) {
  if (name === 'Closed_Fist' || name === 'Open_Palm' || name === 'Pointing_Up') return name
  const distance = (a: number, b: number) =>
    Math.hypot(points[a].x - points[b].x, (points[a].y - points[b].y) / aspect)
  const palm = distance(0, 9)
  if (palm < 0.035) return name
  const extension = (tip: number) => (distance(0, tip) - distance(0, tip - 2)) / palm
  const others = [12, 16, 20].map(extension)
  const index = extension(8)
  if (points[8].y < points[6].y && index > 0.28 && others.every(e => e < 0.12)) return 'Pointing_Up'

  // Fill in uncertain model frames only for unambiguous whole-hand shapes.
  // A pinch can also have three curled fingers, but its index is out from the palm.
  if (!name || name === 'None') {
    if (index > 0.28 && others.every(e => e > 0.19) && distance(4, 8) > palm * 0.58)
      return 'Open_Palm'
    if (
      index < -0.12 && others.every(e => e < -0.12) &&
      distance(0, 8) < palm * 1.1 && distance(4, 9) < palm * 0.58
    ) return 'Closed_Fist'
  }
  return name
}

export class HandPose {
  private candidate = ''
  private lastMatch = -Infinity
  private fired = false

  reset() {
    this.candidate = ''
  }

  sample(points: Point[] | undefined, label: string, aspect: number, now: number) {
    const name = points ? classify(points, label, aspect) : ''
    let expanded: boolean | undefined
    // Confirm on the second fresh frame, without waiting out a fixed timer.
    if (name !== 'Open_Palm' && name !== 'Closed_Fist') {
      this.reset()
    } else {
      if (this.candidate !== name || now - this.lastMatch > 220) {
        this.candidate = name
        this.fired = false
      } else if (!this.fired) {
        this.fired = true
        expanded = name === 'Open_Palm'
      }
      this.lastMatch = now
    }
    return { name, expanded }
  }
}
