import type { AlbumGestures, AlbumMode } from './album-gestures'
import { loadGestureAssets } from './gesture-assets'
import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision'
import simdCode from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import simdBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import basicCode from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url'
import basicBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url'

type Controls = {
  album: AlbumGestures
  mode: () => AlbumMode
  paused: () => boolean
  tracking: (detected: boolean) => void
  point: (x: number | null, now: number) => void
  setExpanded: (open: boolean) => void
  error: () => void
}
const video = document.createElement('video')
video.muted = true
video.playsInline = true
declare const __GESTURE_MODEL_VERSION__: string
let assets: Promise<Blob[]> | undefined
let engine: Promise<GestureRecognizer> | undefined
let frame = 0

async function download() {
  const simd = await FilesetResolver.isSimdSupported()
  const model = import.meta.env.BASE_URL + 'gesture_recognizer.task?v=' + __GESTURE_MODEL_VERSION__
  return loadGestureAssets([simd ? simdCode : basicCode, simd ? simdBinary : basicBinary, model], import.meta.env.PROD)
}

// Warming the files needs neither camera permission nor a running recognizer.
export function preload() {
  return assets ??= download().catch(error => {
    assets = undefined
    throw error
  })
}

async function createRecognizer() {
  const [loader, binary, model] = await preload()
  const wasmLoaderPath = URL.createObjectURL(loader)
  const wasmBinaryPath = URL.createObjectURL(binary)
  try {
    return await GestureRecognizer.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
      baseOptions: { modelAssetBuffer: new Uint8Array(await model.arrayBuffer()) },
      runningMode: 'VIDEO',
      numHands: 1,
    })
  } finally {
    URL.revokeObjectURL(wasmLoaderPath)
    URL.revokeObjectURL(wasmBinaryPath)
    assets = undefined
  }
}

// The engine is shared across camera sessions, including a cancel followed
// immediately by a retry. A failed initialization must not poison the next try.
function prepare() {
  return engine ??= createRecognizer().catch(error => {
    engine = undefined
    throw error
  })
}

export async function start(stream: MediaStream, controls: Controls, signal: AbortSignal) {
  video.srcObject = stream
  signal.addEventListener(
    'abort',
    () => {
      controls.album.reset()
      cancelAnimationFrame(frame)
      video.pause()
      video.srcObject = null
    },
    { once: true },
  )
  const [recognizer] = await Promise.all([prepare(), video.play()])
  // Limit inference to fresh video frames while keeping the render loop independent.
  const frameInterval = 1000 / 30
  let last = -Infinity
  let previousFrame = -1
  let candidate = ''
  let since = 0
  let fired = false
  let lastMatch = -Infinity
  let lastHand = -Infinity
  let tracking = false

  function read(now: number) {
    if (signal.aborted) return
    frame = requestAnimationFrame(read)
    // Tolerate brief occlusion and clear the indicator even if video frames stop.
    if (tracking && now - lastHand > 240) {
      tracking = false
      controls.tracking(false)
    }
    // Do not consume a held pose while a drag, dialog or animation blocks it.
    if (controls.paused()) {
      candidate = ''
      return
    }
    if (now - last < frameInterval - 1 || video.readyState < 2 || previousFrame === video.currentTime)
      return
    previousFrame = video.currentTime
    // Re-anchor after a dropped frame without requiring a fast device to confirm a pose.
    if (now - last > 350) controls.point(null, now)
    if (now - last > 750) candidate = ''
    last = now
    try {
      const data = recognizer.recognizeForVideo(video, now)
      const points = data.landmarks[0]
      if (points) {
        lastHand = now
        if (!tracking) {
          tracking = true
          controls.tracking(true)
        }
      }
      const best = data.gestures[0]?.[0]
      const name = points && best?.score >= 0.5 ? best.categoryName : ''
      const toggle = name === 'Open_Palm' || name === 'Closed_Fist'

      // Keep tracking a lone index finger when its tilt briefly lowers the model score.
      const pointing = points && !toggle && (name === 'Pointing_Up' || isIndexRaised(points))
      const indexX = pointing ? 1 - points[8].x : null
      controls.album.sample(
        controls.mode(),
        points,
        name,
        video.videoWidth / video.videoHeight,
        now,
        indexX,
      )
      controls.point(indexX, now)

      if (!toggle) {
        if (pointing || now - lastMatch > 85) candidate = ''
        return
      }
      lastMatch = now
      if (candidate !== name) {
        candidate = name
        since = now
        fired = false
      }
      if (!fired && now - since >= 90) {
        fired = true
        controls.setExpanded(name === 'Open_Palm')
      }
    } catch (error) {
      console.error(error)
      controls.error()
    }
  }
  if (!signal.aborted) frame = requestAnimationFrame(read)
}

function isIndexRaised(points: { x: number; y: number }[]) {
  const distance = (a: number, b: number) =>
    Math.hypot(
      (points[a].x - points[b].x) * video.videoWidth,
      (points[a].y - points[b].y) * video.videoHeight,
    )
  const palm = distance(0, 9)
  if (!palm || points[8].y >= points[6].y) return false
  const extension = (tip: number) => (distance(0, tip) - distance(0, tip - 2)) / palm
  return extension(8) > 0.28 && [12, 16, 20].every((tip) => extension(tip) < 0.12)
}
