// Run with npx tsx tests/hand-pose.ts
import { AlbumGestures } from '../src/album-gestures'
import { HandPose } from '../src/hand-pose'

for (const side of [-1, 1]) {
  for (const aspect of [9 / 16, 4 / 3]) {
    for (const dt of [33, 50, 83, 125]) {
      const pose = new HandPose()
      const events: string[] = []
      const noop = () => {}
      const album = new AlbumGestures({
        pinch: () => events.push('pinch'),
        page: noop, stop: noop, steer: noop, tapHint: noop, ignite: noop,
      }, aspect < 1)
      let now = 0
      function frame(index: number, others: number, gap: number, label = 'None') {
        const points = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7, z: 0 }))
        const put = (i: number, x: number, y: number) => {
          points[i].x += side * x * 0.14
          points[i].y -= y * aspect * 0.14
        }
        put(9, 0, 1)
        put(4, -0.2 - gap, index)
        put(8, -0.2, index)
        for (const tip of [8, 12, 16, 20]) {
          const x = (tip - 12) / 20
          put(tip - 2, x, 1.32)
          if (tip !== 8) put(tip, x, others)
        }
        now += dt
        const { name, expanded } = pose.sample(points, label, aspect, now)
        album.sample('sky', points, name, aspect, now)
        if (expanded !== undefined) events.push(expanded ? 'open' : 'close')
      }
      function expect(expected: string) {
        if (events.join() !== expected)
          throw Error(`Expected ${expected} at ${dt}ms, aspect ${aspect}, got ${events}`)
      }

      frame(2, 2, 0.8, 'Open_Palm')
      expect('')
      frame(2, 2, 0.8, '')
      frame(2, 2, 0.8, 'Open_Palm')
      expect('open')
      // The fingertips meet while the other fingers are still bending.
      // A gap-only detector fires a pinch before the fist is classified.
      frame(1.54, 1.65, 0.22)
      frame(1.27, 1.36, 0.19)
      frame(1.07, 1.09, 0.16)
      expect('open')
      frame(0.94, 0.8, 0.18, 'Closed_Fist')
      frame(0.94, 0.8, 0.18)
      expect('open,close')

      // A tracking gap or a long stall breaks confirmation.
      frame(2, 2, 0.8)
      pose.sample(undefined, '', aspect, now += dt)
      frame(2, 2, 0.8)
      now += 300
      frame(2, 2, 0.8)
      expect('open,close')
      frame(2, 2, 0.8)
      expect('open,close,open')
      // A slow fist never crosses a single-frame threshold. The thumb
      // touches first and the half-closed hand may pause for a while.
      for (let i = 1; i <= 15; i++) frame(2 - i * 0.05, 2 - i * 0.04, Math.max(0.2, 0.8 - i * 0.05))
      for (let i = 0; i < 8; i++) frame(1.25, 1.4, 0.18)
      expect('open,close,open')
      frame(0.94, 0.8, 0.18)
      frame(0.94, 0.8, 0.18)
      expect('open,close,open,close')

      // An abrupt curl followed by a pause must not become a delayed pinch.
      events.length = 0
      frame(2, 2, 0.8)
      frame(2, 2, 0.8)
      for (let i = 0; i < 8; i++) frame(1.3, 1.37, 0.2)
      expect('open')
      frame(0.94, 0.8, 0.18)
      frame(0.94, 0.8, 0.18)
      expect('open,close')

      // The thumb and index can meet a frame before the other fingers fold.
      events.length = 0
      frame(2, 2, 0.8)
      frame(2, 2, 0.8)
      frame(1.54, 2, 0.22)
      if (dt <= 50) frame(1.35, 2, 0.19)
      frame(1.27, 1.39, 0.19)
      frame(1.18, 1.31, 0.17)
      frame(0.94, 0.8, 0.18)
      frame(0.94, 0.8, 0.18)
      expect('open,close')

      // Holding a deliberate pinch after a wide open palm still works.
      frame(2, 2, 0.8)
      frame(2, 2, 0.8)
      frame(1.54, 2, 0.22)
      for (let i = 0; i < Math.ceil(85 / dt); i++) frame(1.27, 2, 0.19)
      expect('open,close,open,pinch')
    }
  }
}
