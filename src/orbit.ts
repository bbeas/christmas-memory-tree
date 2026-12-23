import { Quaternion, Vector2, Vector3 } from 'three'
import { setLabel } from './i18n'
import { album } from './album'
import { scatter, type Place } from './galaxy'
import type { Layout } from './scene'

const forward = new Vector3(0, 0, 1)
const wrap = (value: number, count: number) => ((value % count) + count) % count

export function createOrbit(open: (index: number) => void, reduced: boolean) {
  const container = document.querySelector<HTMLElement>('#photos')!
  const controls = document.querySelector<HTMLElement>('#pages')!
  const countLabel = controls.querySelector('span')!
  const rotation = new Quaternion()
  const axis = new Vector3()
  const velocity = new Vector3()
  const pending = new Vector2()
  const glide = new Vector2()
  const stepAngle = new Vector2()
  const deltaRotation = new Quaternion()
  let target: Quaternion | null = null
  let places = new Map<string, Place>()
  let prints: {
    card: HTMLButtonElement
    place: Place
    view: Vector3
    dx: number
    dy: number
    scale: number
    distance: number
  }[] = []
  let visible = false
  let dragging = false
  let dragTime = 0
  let focused = -1
  let requested = 0
  let dirty = true
  let previousProgress = -1

  function stop() {
    velocity.set(0, 0, 0)
    target = null
    pending.set(0, 0)
    glide.set(0, 0)
  }

  // A click or an arrow key turns the entire field along the shortest arc.
  function select(index: number, animate = false) {
    if (!prints[index]) return
    stop()
    requested = index
    const direction = prints[index].place.direction.clone().applyQuaternion(rotation)
    const next = new Quaternion().setFromUnitVectors(direction, forward).multiply(rotation).normalize()
    // Leave some of the approach angle in place instead of pinning every selection to one pixel.
    if (animate) next.slerp(rotation, Math.min(0.18, 0.105 / Math.max(0.1, next.angleTo(rotation))))
    if (animate && !reduced) target = next
    else rotation.copy(next)
    dirty = true
  }

  function step(delta: number) {
    if (prints.length < 2) return
    const current = target || focused < 0 ? requested : focused
    select(wrap(current + delta, prints.length), true)
  }
  document.querySelector<HTMLButtonElement>('#back')!.onclick = () => step(-1)
  document.querySelector<HTMLButtonElement>('#forward')!.onclick = () => step(1)

  function openFocused() {
    if (!visible || dragging || (target && focused !== requested) || focused < 0) return false
    stop()
    open(focused)
    return true
  }

  function rebuild(index: number) {
    const photos = album()
    const same = photos[index] && places.has(photos[index].id)
    places = scatter(
      photos.map((photo) => photo.id),
      places,
    )
    prints = photos.map((photo, i) => {
      const card = document.createElement('button')
      card.className = 'card'
      card.innerHTML = '<span class="print"><img alt="" draggable="false"><small></small></span>'
      const img = card.querySelector('img')!
      img.loading = 'lazy'
      img.src = photo.preview ?? photo.url
      card.querySelector('small')!.textContent = photo.note
      setLabel(card, 'photo', i + 1)
      card.onclick = () => {
        if (i === focused && (!target || requested === i)) openFocused()
        else select(i, true)
      }
      return {
        card,
        place: places.get(photo.id)!,
        view: new Vector3(),
        dx: 0,
        dy: 0,
        scale: 0,
        distance: 0,
      }
    })
    container.replaceChildren(...prints.map((print) => print.card))
    focused = -1
    countLabel.textContent = ''
    requested = index
    stop()
    if (!same || prints.length === 1) select(index)
    controls.hidden = !visible || prints.length < 2
    container.inert = !visible
    dirty = true
  }

  function resize({ galaxy }: Layout) {
    container.style.setProperty('--size', galaxy.size + 'px')
    controls.style.top = galaxy.controlsY + 'px'
    dirty = true
  }
  function show(on: boolean) {
    visible = on
    controls.hidden = !on || prints.length < 2
    container.inert = !on
    dragging = false
    stop()
  }

  // Input is relative angular motion in screen axes. Pointer and hand tracking
  // can drive the same rotation without addressing individual photographs.
  function rotate(x: number, y: number) {
    const angle = Math.hypot(x, y)
    if (!angle) return
    axis.set(-y, x, 0).divideScalar(angle)
    rotation.premultiply(deltaRotation.setFromAxisAngle(axis, angle)).normalize()
    dirty = true
  }
  // Camera samples arrive less often than display frames. Feed angular travel
  // through two damped stages so neither a sample nor a pause causes a jump.
  function steer(x: number, y: number) {
    if (!visible || dragging || prints.length < 2) return
    target = null
    velocity.set(0, 0, 0)
    if (reduced) return rotate(x, y)
    pending.x += x
    pending.y += y
  }

  function advanceHand(dt: number) {
    stepAngle.copy(pending).add(glide)
    const t = dt * 26
    const decay = Math.exp(-t)
    glide.addScaledVector(pending, t).multiplyScalar(decay)
    pending.multiplyScalar(decay)
    if (pending.lengthSq() + glide.lengthSq() < 1e-8) {
      pending.set(0, 0)
      glide.set(0, 0)
    }
    stepAngle.sub(pending).sub(glide)
    rotate(stepAngle.x, stepAngle.y)
  }

  function drag(x: number, y: number, now: number) {
    if (prints.length < 2) return
    if (!dragging) stop()
    const dt = dragging ? Math.max(10, now - dragTime) / 1000 : 1 / 60
    dragTime = now
    dragging = true
    rotate(x, y)
    velocity.lerp(new Vector3(x / dt, y / dt, 0), 0.5).clampLength(0, 2.8)
  }
  function release(now: number) {
    if (reduced || now - dragTime > 70) velocity.set(0, 0, 0)
    dragging = false
  }

  function draw(progress: number, { w, h, galaxy }: Layout, origins?: Vector3[]) {
    container.hidden = progress === 0 || (!origins && progress < 0.09)
    if (!prints.length || container.hidden) return
    const p = Math.max(0, (progress - 0.09) / 0.91)
    const { center, radiusX, radiusY, stars } = galaxy
    // Measure angular proximity before projection. Even a sparse part of the
    // sphere has a nearest print. Keep it selected through small hand tremors.
    let winner = 0
    let nearest = Infinity
    for (let i = 0; i < prints.length; i++) {
      const print = prints[i]
      print.view.copy(print.place.direction).applyQuaternion(rotation)
      print.distance = print.view.distanceTo(forward)
      if (print.distance < nearest) {
        nearest = print.distance
        winner = i
      }
    }
    const margin = 0.035
    if (focused >= 0 && prints[focused].distance <= nearest + margin) winner = focused

    for (let i = 0; i < prints.length; i++) {
      const print = prints[i]
      const { place, view } = print
      const z = view.z * place.radius
      const perspective = (1.74 * place.radius) / (2 - z)
      print.dx = radiusX * view.x * perspective
      print.dy = radiusY * view.y * perspective
      const depth = (z + 1.03) / 2.06
      const approach = Math.exp((view.z - 1) * 16)
      print.scale = 0.092 + 0.29 * depth ** 2 + 0.53 * approach + (prints.length < 14 ? 0.11 : 0)
      // Ease nearby projections into the central 30% of each screen axis.
      // The continuous falloff lets two prints trade focus without teleporting
      // either of them. Their positions on the 3D shell never change.
      const gap = Math.max(0, print.distance - nearest - margin)
      const t = Math.min(1, gap / 0.34)
      const weight = 1 - t * t * (3 - 2 * t)
      if (weight > 0) {
        const x = 0.145 * w * Math.tanh(print.dx / (0.145 * w))
        const y = h / 2 - center + 0.145 * h * Math.tanh((center + print.dy - h / 2) / (0.145 * h))
        print.dx += (x - print.dx) * weight
        print.dy += (y - print.dy) * weight
        print.scale += Math.max(0, 0.8 - print.scale) * weight
      }
    }
    if (!target) requested = winner
    if (winner !== focused || !countLabel.textContent) {
      focused = winner
      countLabel.textContent = focused + 1 + ' / ' + prints.length
    }
    for (let i = 0; i < prints.length; i++) {
      const { card, place, view, dx, dy } = prints[i]
      const z = view.z * place.radius
      const front = i === focused
      const depth = (z + 1.03) / 2.06
      const approach = Math.exp((view.z - 1) * 10)
      const origin = origins?.[i]
      const scale = origin
        ? (1 - progress) * 8 / galaxy.size + progress * prints[i].scale
        : (0.1 + 0.9 * p) * prints[i].scale
      // Let passing prints disappear softly behind nearer ones, without moving their coordinates.
      let opacity = Math.min(0.94, 0.24 + 0.8 * depth ** 1.45)
      if (!front) {
        for (let j = 0; j < prints.length; j++) {
          const other = prints[j]
          if (j === i || (j !== focused && other.view.z * other.place.radius <= z)) continue
          const span = (prints[i].scale + other.scale) * galaxy.size * 0.5
          const gap = Math.max(Math.abs(dx - other.dx), Math.abs(dy - other.dy) / 1.17) / span
          opacity = Math.min(opacity, Math.max(0.02, (gap - 0.68) * 1.95))
        }
      }
      const yaw = -view.x * 31
      const pitch = view.y * 22
      const tilt = place.tilt * (1 - 0.8 * approach)
      const x = w / 2 + dx * p + (origin ? (origin.x - w / 2) * (1 - p) : 0)
      const y = center + dy * p + (origin ? (origin.y - center) * (1 - p) : 0)
      card.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) perspective(950px) scale(${scale}) rotateY(${yaw}deg) rotateX(${pitch}deg) rotateZ(${tilt}deg)`
      const emerge = Math.min(1, progress / 0.16)
      const alpha = front ? 1 : opacity
      card.style.opacity = String(origin ? emerge * (1 - p + p * alpha) : p * alpha)
      card.style.pointerEvents = !front && opacity < 0.15 ? 'none' : ''
      card.style.filter = `brightness(${front ? 1 : 0.61 + 0.4 * depth})`
      card.style.zIndex = String(front ? 3000 : Math.round(1000 + z * 900))
      card.classList.toggle('front', front)
      card.classList.toggle('distant', depth < 0.48)
      card.tabIndex = front ? 0 : -1
    }
    galaxy.rotation.copy(rotation)
    stars.forEach((star, i) => {
      const print = prints[i % prints.length]
      star.x = print.dx / w
      star.y = (center + print.dy) / h
    })
  }

  function advance(dt: number, progress: number, view: Layout, origins?: Vector3[]) {
    if (target) {
      rotation.slerp(target, 1 - Math.exp(-dt * 8))
      if (rotation.angleTo(target) < 0.002) {
        rotation.copy(target)
        target = null
      }
      dirty = true
    } else if (pending.lengthSq() || glide.lengthSq()) {
      advanceHand(dt)
    } else if (!dragging && velocity.lengthSq() > 0.0001) {
      const decay = Math.exp(-dt * 10)
      rotate((velocity.x * (1 - decay)) / 10, (velocity.y * (1 - decay)) / 10)
      velocity.multiplyScalar(decay)
    }
    if (!dirty && progress === previousProgress) return false
    draw(progress, view, origins)
    previousProgress = progress
    dirty = false
    return true
  }
  return { rebuild, resize, show, select, step, steer, drag, release, stop, advance, openFocused }
}
