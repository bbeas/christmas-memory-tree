// Run with npx tsx tests/album-gestures.ts
import { AlbumGestures } from '../src/album-gestures'

// Vary the depth and projected width of the knuckles independently of translation.
function movePalm(x: number, y: number, turn: number) {
  let dx = 0
  let dy = 0
  const noop = () => {}
  const gestures = new AlbumGestures({
    steer: (horizontal, vertical) => {
      dx += horizontal
      dy += vertical
    },
    ignite: noop,
    tapHint: noop,
    stop: noop,
    pinch: noop,
    page: noop,
  })
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    const points = Array.from({ length: 21 }, () => ({ x: 0.5 + x * t, y: 0.7 + y * t, z: 0 }))
    points[9].y -= 0.15
    for (const tip of [8, 12, 16, 20]) points[tip].y -= 0.3
    for (const joint of [5, 17]) {
      const side = joint === 5 ? 0.065 : -0.065
      points[joint].x += side * Math.cos(turn * t)
      points[joint].z = side * Math.sin(turn * t)
    }
    gestures.sample('sky', points, 'Open_Palm', 1, i * 40)
  }
  return { dx, dy }
}

for (const sign of [-1, 1]) {
  const turn = movePalm(0, 0, sign)
  if (turn.dx || turn.dy) throw new Error('Turning the wrist moved the album')
  const side = movePalm(sign * 0.08, 0, 0)
  const vertical = movePalm(0, sign * 0.08, 0)
  if (side.dx * sign >= 0 || side.dy || vertical.dy * sign <= 0 || vertical.dx)
    throw new Error('Unexpected movement along the mirrored camera axes')
  const mixed = movePalm(sign * 0.08, 0, sign)
  if (mixed.dx !== side.dx || mixed.dy !== side.dy)
    throw new Error('Turning the wrist changed the translation response')
}

// Pinch gaps are measured in palm lengths, in camera space before normalization.
function pinchSequence(aspect: number, dt: number, touch = true, side = 1) {
  const actions: string[] = []
  const noop = () => {}
  const gestures = new AlbumGestures({
    pinch: () => actions.push('pinch'),
    page: () => actions.push('page'),
    steer: () => actions.push('move'),
    stop: noop,
    ignite: noop,
    tapHint: noop,
  }, touch)
  let now = 0
  function frame(gap: number | null, mode: 'sky' | 'viewer' = 'sky', pose = 'open') {
    now += dt
    const palm = 0.14
    const points = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.73, z: 0 }))
    points[9].y -= palm * aspect * (pose === 'tilted' ? 0.7 : 1)
    points[5].x -= side * palm * 0.42
    points[17].x += side * palm * 0.42
    points[8].y -= palm * aspect * (pose === 'spread' ? 2 : 1.35)
    points[4].y = points[8].y + (gap ?? 0) * palm * aspect
    for (const tip of [12, 16, 20]) {
      points[tip - 2].y -= palm * aspect * 1.25
      const curled = pose === 'folded' || pose === 'opposed'
      points[tip].y -= palm * aspect * (curled ? 0.7 : pose === 'relaxed' ? 1.31 : 1.7)
    }
    if (pose === 'opposed') {
      // The fingertips meet off to the thumb side with the other fingers curled.
      points[3].x -= side * palm * 0.8
      points[3].y -= palm * aspect * 0.88
      points[7].x -= side * palm * 0.42
      points[7].y -= palm * aspect * 1.48
      points[8].x = points[4].x = 0.5 - side * palm * 0.65
    }
    gestures.sample(mode, gap === null ? undefined : points, pose === 'fist' ? 'Closed_Fist' : 'None', aspect, now)
  }
  function expect(count: number) {
    if (actions.length !== count || actions.some(action => action !== 'pinch'))
      throw new Error(`Expected ${count} pinches at ${aspect}, ${dt}ms, got [${actions}]`)
  }
  return { frame, expect }
}

for (const aspect of [9 / 16, 3 / 4, 4 / 3, 16 / 9]) {
  for (const dt of [33, 50, 83, 125]) {
    const { frame, expect } = pinchSequence(aspect, dt)
    frame(0.8)
    frame(0.32)
    expect(0)
    frame(0.37)
    expect(1)
    for (const gap of [0.21, 0.14, null, 0.22, 0.4, 0.16]) frame(gap, 'viewer')
    expect(1)
    frame(0.69, 'viewer')
    frame(0.26, 'viewer', 'relaxed')
    frame(0.25, 'viewer', 'relaxed')
    expect(2)
  }
}

{
  const { frame, expect } = pinchSequence(3 / 4, 60)
  for (const gap of [0.7, 0.41, 0.38, 0.39, 0.61, 0.2, 0.58]) frame(gap)
  frame(0.21, 'sky', 'folded')
  frame(0.18, 'sky', 'folded')
  frame(0.74)
  frame(0.15, 'sky', 'fist')
  frame(0.13, 'sky', 'fist')
  frame(0.7)
  frame(0.17)
  frame(null)
  expect(0)
  frame(0.2)
  expect(1)
  for (const gap of [0.72, 0.22, null, null, null, null, 0.23, 0.23]) frame(gap)
  expect(1)
}

{
  const { frame, expect } = pinchSequence(9 / 16, 50)
  // A palm tilted toward the lens has a shorter wrist-to-knuckle projection.
  for (const gap of [0.68, 0.28, 0.27]) frame(gap, 'sky', 'tilted')
  expect(1)
}

{
  const { frame, expect } = pinchSequence(4 / 3, 33, false)
  for (const gap of [0.75, 0.33, 0.31, 0.32, 0.23, 0.21]) frame(gap)
  expect(0)
  frame(0.22)
  expect(1)
}

for (const side of [-1, 1]) {
  for (const touch of [false, true]) {
    for (const mode of ['sky', 'viewer'] as const) {
      const { frame, expect } = pinchSequence(16 / 9, 40, touch, side)
      frame(0.8, mode, 'spread')
      frame(0.75, mode, 'opposed')
      frame(0.33, mode, 'opposed')
      frame(null, mode)
      expect(0)
      frame(0.37, mode, 'opposed')
      expect(1)
      for (const gap of [0.28, 0.34, 0.19, 0.38, 0.22]) frame(gap, mode, 'opposed')
      expect(1)
      frame(0.7, mode)
      frame(0.32, mode, 'relaxed')
      frame(0.29, mode, 'relaxed')
      expect(2)
      frame(0.7, mode)
      frame(0.2, mode, 'fist')
      frame(0.19, mode, 'fist')
      expect(2)
      frame(0.65, mode, 'opposed')
      frame(0.3, mode, 'opposed')
      frame(0.29, mode, 'opposed')
      expect(3)
      const next = mode === 'sky' ? 'viewer' : 'sky'
      for (const gap of [0.25, 0.19, 0.35, 0.25]) frame(gap, next, 'opposed')
      expect(3)
      for (const gap of [0.7, 0.46, 0.43, 0.39, 0.31, 0.28]) frame(gap, next, 'opposed')
      expect(4)
    }
  }
}

type Frame = { x?: number; tilt?: number; scale?: number; shorten?: number; lost?: boolean }

function viewer(dt = 40) {
  const pages: number[] = []
  const noop = () => {}
  const gestures = new AlbumGestures({
    page: (direction) => pages.push(direction),
    ignite: noop,
    tapHint: noop,
    steer: noop,
    stop: noop,
    pinch: noop,
  })
  let now = 0
  function frame({ x = 0.85, tilt = 0, scale = 1, shorten = 0, lost = false }: Frame = {}) {
    now += dt
    const palm = 0.15 * scale
    const points = Array.from({ length: 21 }, () => ({ x: 1 - x, y: 0.7, z: 0 }))
    points[5].y -= palm
    points[9].y -= palm
    points[8].y -= palm * (1 + Math.cos(tilt) - shorten)
    points[8].z = -palm * Math.sin(tilt)
    gestures.sample('viewer', lost ? undefined : points, 'Pointing_Up', 1, now, x)
  }
  function hold(pose: Frame = {}, count = 5) {
    for (let i = 0; i < count; i++) frame(pose)
  }
  function expect(label: string, ...expected: number[]) {
    if (pages.join() !== expected.join())
      throw new Error(`${label} (${dt}ms): expected [${expected}], got [${pages}]`)
  }
  return { frame, hold, expect }
}

{
  const { frame, hold, expect } = viewer()
  frame({ scale: 0.88 })
  hold()
  expect('initial palm size correction')
  frame({ tilt: 0.2 })
  hold()
  frame({ scale: 1.1 })
  hold()
  frame({ tilt: -0.2 })
  hold()
  frame({ scale: 0.9 })
  hold()
  expect('single-frame spikes')
  for (let i = 1; i <= 25; i++) frame({ scale: 1 + 0.008 * i })
  expect('slow change of posture')
}

{
  const { frame, hold, expect } = viewer()
  hold()
  hold({ tilt: 0.26 }, 6)
  frame()
  hold({ tilt: 0.26 })
  expect('one dropped depth reading during a held press', 1)
  hold()
  hold({ tilt: 0.26 })
  expect('next deliberate press', 1, 1)
}

for (const dt of [33, 50, 83, 125]) {
  const { frame, hold, expect } = viewer(dt)
  hold()
  for (const tilt of [0.09, 0.24, 0.36, 0.2, 0.34, 0.28, 0.12, 0]) frame({ tilt })
  hold()
  expect('one uneven tap', 1)
  for (const tilt of [0.06, 0.12, 0.1, 0.04, 0]) frame({ tilt })
  hold()
  expect('second light tap without recentering', 1, 1)
  frame({ lost: true })
  hold({ tilt: 0.25 })
  expect('reacquire without paging', 1, 1)
}

{
  const { frame, hold, expect } = viewer()
  hold()
  frame({ tilt: 0.15, shorten: 0.11 })
  expect('short tap with two matching signals', 1)
  hold({ scale: 1.05 }, 10)
  hold({ tilt: 0.16, scale: 1.05 })
  expect('second tap after resting closer to camera', 1, 1)
}

for (const x of [0.1, 0.249, 0.25, 0.5, 0.75, 0.751, 0.9]) {
  const { hold, expect } = viewer()
  const expected: number[] = []
  for (const motion of [{ scale: 1.1 }, { shorten: 0.16 }, { tilt: 0.2 }]) {
    hold({ x })
    hold({ x, ...motion }, 10)
    if (x < 0.25 || x > 0.75) expected.push(x < 0.25 ? -1 : 1)
    expect('side zones and held presses', ...expected)
  }
}
