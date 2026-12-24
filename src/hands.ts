import type { AlbumGestures, AlbumMode } from './album-gestures'
import { HandPose } from './hand-pose'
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
  if (__CARD__) {
    // The offline bundle carries the loader, WASM and hand model in that order.
    const resources = document.querySelectorAll('script.gesture-resource')
    return Promise.all(Array.from(resources, async (element, index) => {
      const raw = atob(element.textContent!)
      const bytes = new Uint8Array(raw.length)
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      const type = ['text/javascript', 'application/wasm', 'application/octet-stream'][index]
      return new Response(stream, { headers: { 'Content-Type': type } }).blob()
    }))
  }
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
  const pose = new HandPose()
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
      pose.reset()
      return
    }
    if (now - last < frameInterval - 1 || video.readyState < 2 || previousFrame === video.currentTime)
      return
    previousFrame = video.currentTime
    // Re-anchor after a dropped frame without requiring a fast device to confirm a pose.
    if (now - last > 350) controls.point(null, now)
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
      const aspect = video.videoWidth / video.videoHeight
      const { name, expanded } = pose.sample(points, best?.score >= 0.5 ? best.categoryName : '', aspect, now)
      const indexX = points && name === 'Pointing_Up' ? 1 - points[8].x : null
      controls.album.sample(controls.mode(), points, name, aspect, now, indexX)
      controls.point(indexX, now)
      if (expanded !== undefined) controls.setExpanded(expanded)
    } catch (error) {
      console.error(error)
      controls.error()
    }
  }
  if (!signal.aborted) frame = requestAnimationFrame(read)
}
