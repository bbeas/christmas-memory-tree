import { album } from './album'
import { middle } from './galaxy'
import type { Layout } from './scene'

const wrap = (value: number, count: number) => ((value % count) + count) % count
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function createOrbit(open: (index: number) => void, reduced: boolean) {
  const container = document.querySelector<HTMLElement>('#photos')!
  const controls = document.querySelector<HTMLElement>('#pages')!
  const countLabel = controls.querySelector('span')!
  let cards: HTMLButtonElement[] = []
  let position = 0
  let goal = 0
  let dragStart = 0
  let dragging = false
  let visible = false
  let dragWidth = 0
  let focused = -1
  let previousPosition = Infinity
  let previousProgress = -1

  function select(index: number) {
    goal = position = index
  }

  function focusPhoto(index: number) {
    // Keep the chosen photo in sight even when it starts several places from the center.
    if (!reduced) {
      for (const card of cards) {
        if (card.hidden) continue
        const transform = getComputedStyle(card).transform
        card.animate([{ transform }, {}], { duration: 540, easing: 'cubic-bezier(.21,.76,.25,1)' })
      }
    }
    select(index)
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
      card.onclick = () => (i === focused ? open(i) : focusPhoto(i))
      return card
    })
    container.replaceChildren(...cards)
    focused = -1
    previousPosition = Infinity
    goal = position = index
    controls.hidden = !visible || cards.length < 2
    container.inert = !visible
  }

  function resize({ w, h, galaxy: sky }: Layout) {
    previousPosition = Infinity
    dragWidth = Math.max(80, w * 0.17)
    container.style.setProperty('--size', sky.size + 'px')
    controls.style.top =
      Math.min(h - (h < 530 ? 97 : 146), sky.stars[middle].y * h + sky.size * 0.59 + 38) + 'px'
  }
  function show(on: boolean) {
    visible = on
    controls.hidden = !on || cards.length < 2
    container.inert = !on
    dragging = false
    goal = Math.round(goal)
  }
  function drag(dx: number) {
    if (cards.length < 2) return
    if (!dragging) {
      for (const card of cards) card.getAnimations().forEach((a) => a.cancel())
      dragging = true
      dragStart = position
    }
    goal = position = dragStart - dx / dragWidth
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
    if (!count || container.hidden) return
    const p = Math.min(1, (progress - 0.09) / 0.91)
    const { stars } = view.galaxy
    const base = Math.floor(position)
    const fraction = position - base
    const half = Math.floor(count / 2)
    const slot = (i: number) => wrap(i + half, count) - half
    const front = wrap(Math.round(position), count)
    if (focused !== front) {
      focused = front
      countLabel.textContent = front + 1 + ' / ' + count
    }
    for (let i = 0; i < count; i++) {
      const card = cards[i]
      // Blend adjacent arrangements while dragging. Distant photos fade across the wrap
      // instead of racing through the center when the album loops.
      const from = slot(i - base)
      const to = slot(i - base - 1)
      const a = stars[middle + from]
      const b = stars[middle + to]
      const wraps = count > 2 && Math.abs(to - from) > 1
      const t = wraps ? Math.round(fraction) : fraction
      const fade = wraps ? Math.abs(1 - 2 * fraction) : 1
      const opacity = mix(a ? 1 : 0, b ? 1 : 0, t) * fade
      if (!opacity) {
        card.classList.remove('front')
        card.tabIndex = -1
        card.hidden = true
        continue
      }
      const start = a ?? b
      const end = b ?? a
      card.hidden = false
      const x = view.w * (0.5 + mix(start.x, end.x, t) * p)
      const separation = count === 2 ? Math.sin(Math.PI * fraction) * (from === 0 ? -0.12 : 0.12) : 0
      const y = view.h * mix(stars[middle].y, mix(start.y, end.y, t) + separation, p)
      const depth = mix(start.scale, end.scale, t)
      const scale = (0.09 + 0.91 * p) * depth
      const tilt = mix(start.tilt, end.tilt, t)
      card.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${tilt}deg) scale(${scale})`
      card.style.opacity = String(opacity * p)
      card.style.filter = `brightness(${0.62 + 0.38 * depth})`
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
