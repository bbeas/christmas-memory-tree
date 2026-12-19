import { album } from './album'
import type { Layout } from './scene'

const wrap = (value: number, count: number) => ((value % count) + count) % count
const tau = Math.PI * 2

export function createOrbit(open: (index: number) => void, reduced: boolean) {
  const container = document.querySelector<HTMLElement>('#photos')!
  const ring = document.querySelector<HTMLElement>('#orbit')!
  const controls = document.querySelector<HTMLElement>('#pages')!
  const countLabel = controls.querySelector('span')!
  let cards: HTMLButtonElement[] = []
  let position = 0
  let goal = 0
  let dragStart = 0
  let dragging = false
  let visible = false
  let size = 0
  let radiusX = 0,
    radiusY = 0,
    center = 0
  let focused = -1
  let previousPosition = Infinity
  let previousProgress = -1

  function select(index: number) {
    const count = cards.length
    if (!count) return
    const delta = wrap(index - position + count / 2, count) - count / 2
    goal = Math.round(position + delta)
  }

  function step(delta: number) {
    if (cards.length > 1) goal = Math.round(goal) + delta
  }
  document.querySelector<HTMLButtonElement>('#back')!.onclick = () => step(-1)
  document.querySelector<HTMLButtonElement>('#forward')!.onclick = () => step(1)

  function rebuild(index: number) {
    cards = album().map((photo, i) => {
      const card = document.createElement('button')
      card.className = 'card'
      card.innerHTML = '<span class="print"><img alt="" draggable="false"><small></small></span>'
      const img = card.querySelector('img')!
      img.loading = 'lazy'
      img.src = photo.url
      card.querySelector('small')!.textContent = photo.note
      card.setAttribute('aria-label', '照片 ' + (i + 1))
      card.onclick = () => {
        if (i === focused) open(i)
        else select(i)
      }
      return card
    })
    container.replaceChildren(...cards)
    focused = -1
    previousPosition = Infinity
    goal = position = index
    controls.hidden = !visible || cards.length < 2
    container.inert = !visible
  }

  function resize({ w, h, top, height }: Layout) {
    previousPosition = Infinity
    const mobile = w < 640
    size = Math.min(w * (mobile ? 0.412 : 0.227), height * 0.41, 375)
    radiusX = Math.min(w * (mobile ? 0.365 : 0.368), height * 0.86)
    radiusY = height * (mobile ? 0.29 : 0.25)
    center = top + height * (h < 530 ? 0.35 : 0.39)
    ring.style.cssText = `width:${radiusX * 2}px;height:${radiusY * 2}px;top:${center}px`
    container.style.setProperty('--size', size + 'px')
    controls.style.top = Math.min(h - (h < 530 ? 97 : 146), center + radiusY + size * 0.64 + 25) + 'px'
  }
  function show(on: boolean) {
    visible = on
    controls.hidden = !on || cards.length < 2
    container.inert = !on
    dragging = false
    goal = Math.round(goal)
  }
  function drag(dx: number) {
    if (!dragging) {
      dragging = true
      dragStart = position
    }
    goal = position = dragStart - dx / Math.max(72, radiusX * 0.47)
  }
  function release() {
    if (dragging) goal = Math.round(position)
    dragging = false
  }

  function draw(progress: number, view: Layout) {
    if (position === previousPosition && progress === previousProgress) return
    previousPosition = position
    previousProgress = progress
    const count = cards.length
    container.hidden = progress < 0.09
    ring.hidden = count < 2 || progress < 0.3
    if (!count || container.hidden) return
    const p = Math.min(1, (progress - 0.09) / 0.91)
    ring.style.opacity = String(p * p)
    // The projected circle has a limited number of visible slots even in large albums.
    const slots = Math.min(12, count)
    const front = wrap(Math.round(position), count)
    if (focused !== front) {
      focused = front
      countLabel.textContent = front + 1 + ' / ' + count
    }
    for (let i = 0; i < count; i++) {
      const card = cards[i]
      const distance = wrap(i - position + count / 2, count) - count / 2
      if (count > slots && Math.abs(distance) >= slots / 2) {
        card.classList.remove('front')
        card.tabIndex = -1
        card.hidden = true
        continue
      }
      card.hidden = false
      const phase = (distance * tau) / slots
      const angle = phase - (view.w < 640 ? -0.035 : 0.095) * Math.sin(phase * 2)
      const depth = (Math.cos(angle) + 1) / 2
      const prominence = Math.exp(-distance * distance * 1.95)
      const x = view.w / 2 + radiusX * Math.sin(angle) * p
      const y = center + (count === 1 ? 0 : radiusY * Math.cos(angle)) * p
      const scale = (0.09 + 0.91 * p) * (count === 1 ? 1.3 : 0.35 + 0.235 * depth + 0.415 * prominence)
      const edge = count > slots ? Math.min(1, (slots / 2 - Math.abs(distance)) * 1.6) : 1
      const rotation = -Math.sin(angle)
      card.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) perspective(950px) rotateY(${rotation * 24}deg) rotateZ(${rotation * 5}deg) scale(${scale})`
      card.style.opacity = String(edge * p)
      card.style.filter = `brightness(${0.67 + 0.33 * depth})`
      card.style.zIndex = String(Math.round(depth * 100))
      card.classList.toggle('front', i === front)
      card.tabIndex = i === front ? 0 : -1
    }
  }
  function advance(dt: number, progress: number, view: Layout) {
    if (!dragging) position += (goal - position) * (reduced ? 1 : 1 - Math.exp(-dt * 10))
    if (Math.abs(goal - position) < 0.0001) position = goal
    draw(progress, view)
  }
  return { rebuild, resize, show, select, step, drag, release, advance }
}
