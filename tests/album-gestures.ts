// Run with npx tsx tests/album-gestures.ts
import { AlbumGestures } from '../src/album-gestures'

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
