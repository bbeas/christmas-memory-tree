import './style.css'
import {
  createIcons,
  Palette,
  CircleHelp,
  ImagePlus,
  Mouse,
  Hand,
  Images,
  X,
  MoveHorizontal,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  PencilLine,
  Trash2,
  TreePine,
} from 'lucide'
import { AlbumGestures, type TapZone } from './album-gestures'
import { FingerTurn } from './finger-turn'
import { createOrbit } from './orbit'
import { createTree, measure } from './scene'
import { album, loadAlbum, addPhoto, updateNote, removePhoto } from './album'
import { playMusic, stopMusic } from './music'

const $ = <T extends HTMLElement = HTMLButtonElement>(selector: string) =>
  document.querySelector<T>(selector)!
const world = $('#world')
const themeButton = $('#theme')
const themeKey = 'luminous-memories.theme'
const themes = Array.from(world.querySelectorAll<HTMLElement>('.paper[data-bg]'))

function initialThemeIndex() {
  const id = new URLSearchParams(location.search).get('bg')
  const preview = themes.findIndex(theme => theme.dataset.bg === id)
  if (preview >= 0) return preview
  try {
    const saved = localStorage.getItem(themeKey)
    return Math.max(0, themes.findIndex(theme => theme.dataset.bg === saved))
  } catch {
    return 0
  }
}

let themeIndex = initialThemeIndex()
function applyTheme() {
  themes.forEach((theme, i) => theme.classList.toggle('active', i === themeIndex))
  const next = themes[(themeIndex + 1) % themes.length]
  themeButton.title = `切换主题 · ${next.dataset.name}`
  themeButton.setAttribute('aria-label', themeButton.title)
  $('meta[name="theme-color"]').setAttribute('content', themes[themeIndex].dataset.color!)
}

applyTheme()
themeButton.onclick = () => {
  themeIndex = (themeIndex + 1) % themes.length
  applyTheme()
  const theme = themes[themeIndex].dataset.bg!
  const url = new URL(location.href)
  if (url.searchParams.has('bg')) {
    url.searchParams.set('bg', theme)
    history.replaceState(history.state, '', url)
  }
  try {
    localStorage.setItem(themeKey, theme)
  } catch {
    // The current page still supports switching when storage is blocked.
  }
}

const igniteButton = $('#ignite')
const manual = $('#manual')
const gestures = $('#gestures')
const cameraButton = $('#camera')
const tutorial = $('#tutorial')
const tutorialStep = $('#tutorial-step')
type TutorialAction = 'turn' | 'open'
let tutorialAction: TutorialAction | undefined
let visiblePrompt: 'ignite' | TutorialAction | undefined
const promptPause = 1000
const promptFade = { duration: 300, easing: 'ease-in-out' }
let promptReadyAt = 0
let promptTimer: number | undefined
let fadingOut = false
const scatter = $('#scatter')
let ignition = 0
let ignitionStart: number | undefined
const viewer = $<HTMLDialogElement>('#viewer'),
  help = $<HTMLDialogElement>('#instructions')
const note = $<HTMLDialogElement>('#note'),
  confirmDelete = $<HTMLDialogElement>('#confirm')
const files = $<HTMLInputElement>('#files')
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const fingerTurn = new FingerTurn()
const scene = createTree($('#tree'), $('#lights'))
const orbit = createOrbit(openPhoto, reduced)
const albumGestures = new AlbumGestures({
  ignite,
  tapHint: showTapHint,
  steer: orbit.steer,
  stop: orbit.stop,
  pinch() {
    if (viewer.open) closePhoto()
    else if (!orbit.openFocused()) message('先把照片转到前方，亮起后再捏合')
  },
  page(delta) {
    if (album().length > 1) openPhoto(index + delta)
  },
})
let layout = measure()
let expanded = false,
  progress = 0,
  turn = 0
let index = 0,
  cameraActive = false
let camera: AbortController | undefined

const iconSet = {
  Palette,
  CircleHelp,
  ImagePlus,
  Mouse,
  Hand,
  Images,
  X,
  MoveHorizontal,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  PencilLine,
  Trash2,
  TreePine,
}
createIcons({ icons: iconSet })
const sky = document.createElement('div')
sky.className = 'sky'
world.prepend(sky)
for (let i = 0; i < Math.min(104, innerWidth * 0.094); i++) {
  const dot = document.createElement('i')
  const size = 0.9 + Math.random() ** 3 * 3.1
  dot.className = 'mote'
  dot.style.cssText = `width:${size}px;height:${size}px;left:${Math.random() * 100}%;opacity:${Math.random() * 0.65 + 0.14};animation-duration:${23 + Math.random() * 33}s;animation-delay:-${Math.random() * 60}s`
  sky.append(dot)
}
function resize() {
  layout = measure()
  scene.resize(layout)
  orbit.resize(layout)
}
window.addEventListener('resize', resize)
function refresh() {
  scene.setPhotos(album().length)
  orbit.rebuild(index)
}
let drag: { id: number; x: number; y: number; angle: number; moved: boolean } | undefined
let suppressClick = false
world.onpointerdown = (e) => {
  if (world.inert || drag || e.button !== 0) return
  fingerTurn.reset()
  albumGestures.reset()
  orbit.stop()
  suppressClick = false
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: turn, moved: false }
}
world.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  if (!e.buttons) return endDrag(e)
  const dx = e.clientX - drag.x
  const dy = e.clientY - drag.y
  if (!drag.moved && (expanded ? Math.hypot(dx, dy) : Math.abs(dx)) < 5) return
  drag.moved = true
  world.setPointerCapture(e.pointerId)
  if (expanded) {
    orbit.drag(dx / layout.galaxy.radiusX, dy / layout.galaxy.radiusY, e.timeStamp)
    drag.x = e.clientX
    drag.y = e.clientY
  } else turn = drag.angle + dx * 0.009
}
function endDrag(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  suppressClick = drag.moved
  drag = undefined
  orbit.release(e.timeStamp)
}
window.addEventListener('pointerup', endDrag)
window.addEventListener('pointercancel', endDrag)
world.addEventListener('lostpointercapture', (e) => {
  if (e.target === world) endDrag(e)
})
world.addEventListener(
  'click',
  (e) => {
    if (suppressClick && e.detail) {
      e.stopPropagation()
      return
    }
    if (world.inert || expanded || files.disabled) return
    const i = scene.hit(e.clientX, e.clientY)
    if (i >= 0) {
      orbit.select(i)
      setExpanded(true)
    }
  },
  true,
)
world.addEventListener('pointermove', (e) => {
  world.classList.toggle(
    'over-light',
    !world.inert && !expanded && !drag && scene.hit(e.clientX, e.clientY) >= 0,
  )
})
function ignite() {
  if (ignitionStart !== undefined || gestureBlocked()) return
  ignitionStart = performance.now()
  fingerTurn.reset()
  albumGestures.reset()
  hint()
}
igniteButton.onclick = ignite
manual.onclick = () => {
  if (camera) stopCamera()
  ignite()
}

function finishLighting() {
  if (cameraActive) tutorialAction = 'turn'
  world.inert = false
  scatter.hidden = scatter.disabled = false
  hint()
}

let last = 0
function animate(now: number) {
  requestAnimationFrame(animate)
  const dt = Math.min(0.08, (now - last) * 0.001)
  last = now
  if (help.open) return
  if (viewer.open) {
    // Keep the landing position in sync after paging or resizing, while
    // leaving the star field still for the rest of the viewing time.
    if (!viewer.inert && orbit.advance(0, 1, layout))
      scene.draw(reduced ? 0 : now * 0.001, turn, 1, true)
    return
  }
  if (world.inert && ignitionStart !== undefined) {
    ignition = reduced ? 1 : Math.max(0, Math.min(1, (now - ignitionStart) / 1250))
    if (ignition === 1) finishLighting()
  }
  turn += fingerTurn.advance(dt, reduced)
  if (tutorialAction === 'turn' && Math.abs(turn) >= 0.24) {
    tutorialAction = 'open'
    hint()
  }
  progress = reduced
    ? Number(expanded)
    : Math.max(0, Math.min(1, progress + dt * (expanded ? 0.78 : -0.99)))
  const p = progress * progress * (3 - 2 * progress)
  const moved = orbit.advance(dt, p, layout)
  // While waiting for a tap, keep the dim tree still so camera frames get priority.
  const waitingForTap = !!camera && ignitionStart === undefined
  scene.draw(reduced || waitingForTap ? 0 : now * 0.001, turn, p, moved, ignition)
}
requestAnimationFrame(animate)

function updateTutorial() {
  if (fadingOut) return
  clearTimeout(promptTimer)
  const next = cameraActive && ignitionStart === undefined ? 'ignite' : tutorialAction
  if (next === visiblePrompt) return

  if (visiblePrompt) {
    // Start the pause when the text disappears, in parallel with the tree lighting up.
    const hide = () => {
      igniteButton.hidden = tutorialStep.hidden = true
      visiblePrompt = undefined
      fadingOut = false
      promptReadyAt = performance.now() + promptPause
      updateTutorial()
    }
    if (reduced || !cameraActive) return hide()
    fadingOut = true
    igniteButton.inert = true
    const opacity = getComputedStyle(tutorial).opacity
    tutorial.getAnimations().forEach((animation) => animation.cancel())
    const fade = tutorial.animate([{ opacity }, { opacity: 0 }], { ...promptFade, fill: 'forwards' })
    fade.onfinish = () => {
      hide()
      fade.cancel()
    }
    return
  }

  if (!next) return
  const delay = promptReadyAt - performance.now()
  if (delay > 0) {
    // Recheck the current action after the pause in case the user moved ahead.
    promptTimer = window.setTimeout(updateTutorial, delay)
    return
  }
  visiblePrompt = next
  igniteButton.inert = false
  igniteButton.hidden = next !== 'ignite'
  tutorialStep.hidden = next === 'ignite'
  if (next !== 'ignite') tutorialStep.textContent = next === 'turn' ? '左右移动食指' : '张开手掌'
  if (!reduced) tutorial.animate({ opacity: [0, 1] }, promptFade)
}

async function dismissIntro(signal: AbortSignal) {
  if (ignitionStart === undefined) {
    if (!reduced) {
      gestures.inert = true
      const fade = gestures.animate({ opacity: [1, 0] }, { ...promptFade, fill: 'forwards' })
      // Anchor to the click so synchronous audio setup cannot delay the fade clock.
      fade.startTime = performance.now()
      const cancel = () => fade.cancel()
      signal.addEventListener('abort', cancel, { once: true })
      try {
        await fade.finished
      } catch {
        // Camera access failed or the user chose manual entry during the fade.
        return
      } finally {
        signal.removeEventListener('abort', cancel)
        gestures.inert = false
        fade.cancel()
      }
    }
    promptReadyAt = performance.now() + promptPause
  }
  $('#camera span').textContent = '取消开启'
  hint()
}

function hint() {
  $('#viewer-guide').hidden = !cameraActive
  const waiting = ignitionStart === undefined
  const starting = waiting && !camera
  gestures.classList.toggle('start', starting)
  if (starting) cameraButton.setAttribute('aria-describedby', 'privacy')
  else cameraButton.removeAttribute('aria-describedby')
  manual.hidden = !waiting || cameraActive
  updateTutorial()
  $('.hint').hidden = world.inert || !!tutorialAction
  if (world.inert || tutorialAction) return
  $('#guide').textContent = cameraActive
    ? expanded
      ? '左右翻掌或上下移动 · 捏合放大 · 握拳收起'
      : '食指左右移动旋转 · 张掌展开回忆'
    : expanded
      ? '自由拖动旋转 · 点击前方亮起的照片放大'
      : '拖动旋转圣诞树 · 点击灯光展开回忆'
  $('.hint svg').style.display = expanded || cameraActive ? 'none' : ''
}
function setExpanded(open: boolean) {
  if (world.inert) return
  fingerTurn.reset()
  albumGestures.reset()
  if (open) tutorialAction = undefined
  expanded = open
  world.classList.toggle('expanded', open)
  world.classList.remove('over-light')
  orbit.show(open)
  scatter.innerHTML = open
    ? '<i data-lucide="tree-pine"></i><span>收起回忆</span>'
    : '<i data-lucide="images"></i><span>展开回忆</span>'
  createIcons({ icons: iconSet })
  hint()
}
scatter.onclick = () => setExpanded(!expanded)
$('#help').onclick = () => {
  fingerTurn.reset()
  help.showModal()
}
const musicButton = $('#music')
// Undefined until the first playback. An explicit mute survives camera restarts.
let playing: boolean | undefined
function setMusic(on: boolean) {
  if (on === playing) return
  if (on) {
    try {
      playMusic()
    } catch {
      message('当前浏览器无法播放音乐')
      return
    }
  } else stopMusic()
  playing = on
  musicButton.setAttribute('aria-pressed', String(playing))
  musicButton.title = playing ? '静音' : '播放音乐'
  musicButton.setAttribute('aria-label', musicButton.title)
}
musicButton.onclick = () => setMusic(!playing)
document.querySelectorAll<HTMLElement>('.panel .dismiss').forEach((button) => {
  button.onclick = () => button.closest('dialog')!.close()
})
$('#viewer .dismiss').onclick = closePhoto
viewer.onclick = (e) => {
  if (e.target === viewer) closePhoto()
}
viewer.oncancel = (event) => {
  event.preventDefault()
  closePhoto()
}

async function closePhoto() {
  if (!viewer.open || viewer.inert) return
  if (reduced) return viewer.close()

  // Flush a page change that arrived in the same frame as the pinch.
  if (orbit.advance(0, 1, layout)) scene.draw(last * 0.001, turn, 1, true)
  const card = document.querySelector('.card.front')?.getBoundingClientRect()
  const figure = $('figure')
  const style = getComputedStyle(figure)
  const start = { opacity: style.opacity, transform: style.transform }
  figure.getAnimations().forEach((animation) => animation.cancel())
  const dx = card ? card.x + card.width / 2 - layout.w / 2 : 0
  const dy = card ? card.y + card.height / 2 - layout.h / 2 : 0
  const scale = card
    ? Math.min(0.85, card.width / figure.offsetWidth, card.height / figure.offsetHeight)
    : 0.65
  const end = `translate(${dx}px, ${dy}px) scale(${scale}) rotate(-5deg)`

  viewer.inert = true
  const exit = figure.animate([start, { opacity: 0, transform: end }], {
    duration: 320,
    easing: 'cubic-bezier(.4, 0, .2, 1)',
    fill: 'forwards',
  })
  try {
    await exit.finished
  } finally {
    viewer.close()
    viewer.inert = false
    exit.cancel()
  }
}
function showTapHint(state: TapZone) {
  if (world.inert || state === 'ignite') return
  const hints = {
    idle: '竖起食指，在左右两侧向前轻点',
    center: '左侧上一张 · 右侧下一张 · 捏合返回',
    prev: '向前轻点看上一张 · 捏合返回',
    next: '向前轻点看下一张 · 捏合返回',
  }
  viewer.dataset.tapZone = state
  $('#viewer-guide').textContent = album().length < 2 ? '捏合返回' : hints[state]
}

function openPhoto(n: number) {
  if (files.disabled) return
  const direction = viewer.open ? Math.sign(n - index) : 0
  index = (n + album().length) % album().length
  if (viewer.open) orbit.select(index)
  const photo = album()[index]
  const img = $<HTMLImageElement>('#full')
  img.src = photo.url
  img.alt = '回忆照片 ' + (index + 1)
  $('figcaption').textContent = photo.note
  $('#count').textContent = index + 1 + ' / ' + album().length
  $('#edit').hidden = $('#remove').hidden = !photo.blob
  $('#edit span').textContent = photo.note ? '改留言' : '写留言'
  $('#next').hidden = $('#prev').hidden = album().length < 2
  if (!viewer.open) {
    showTapHint('idle')
    albumGestures.reset()
    viewer.showModal()
  }
  if (!reduced) {
    const figure = $('figure')
    figure.getAnimations().forEach((animation) => animation.cancel())
    const from = direction
      ? `perspective(950px) translateX(${direction * 24}%) rotateY(${direction * 32}deg) scale(.92)`
      : 'scale(.72) rotate(-6deg)'
    figure.animate(
      [
        { opacity: 0.2, transform: from },
        { opacity: 1, transform: 'rotate(-1deg)' },
      ],
      { duration: 360, easing: 'ease-out' },
    )
  }
}
$('#prev').onclick = () => openPhoto(index - 1)
$('#next').onclick = () => openPhoto(index + 1)
window.onkeydown = (e) => {
  if (viewer.inert || files.disabled || note.open || confirmDelete.open || help.open) return
  if (expanded && !viewer.open && e.key === 'Enter' && !document.activeElement?.closest('button'))
    orbit.openFocused()
  if (e.key === 'Escape' && !viewer.open && expanded) setExpanded(false)
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const delta = e.key === 'ArrowLeft' ? -1 : 1
    if (viewer.open) openPhoto(index + delta)
    else if (expanded) orbit.step(delta)
  }
}
let messageTimeout: number
function message(text: string) {
  const label = $('#message')
  label.textContent = text
  label.hidden = false
  clearTimeout(messageTimeout)
  messageTimeout = window.setTimeout(() => (label.hidden = true), 4200)
}
$('#add').onclick = () => files.click()
files.onchange = async () => {
  const list = Array.from(files.files ?? [])
  files.value = ''
  files.disabled = true
  $('#add').disabled = true
  $('#pages').inert = true
  $('#add span').textContent = '添加中…'
  let failed = 0
  for (const file of list.reverse()) {
    try {
      await addPhoto(file)
    } catch {
      failed++
    }
  }
  index = 0
  refresh()
  files.disabled = false
  $('#pages').inert = false
  $('#add').disabled = false
  $('#add span').textContent = '添加照片'
  message(failed ? `${failed} 张未能添加，请检查图片格式和存储空间` : '照片已添加，仅保存在此浏览器')
}
$('#edit').onclick = () => {
  $('textarea').value = album()[index].note
  note.showModal()
  $('textarea').focus()
}
$('form').onsubmit = async (e) => {
  e.preventDefault()
  try {
    await updateNote(album()[index], $('textarea').value.trim())
    note.close()
    openPhoto(index)
    refresh()
  } catch {
    window.alert('保存失败，请检查浏览器存储空间。')
  }
}
$('#remove').onclick = () => confirmDelete.showModal()
$('#delete').onclick = async () => {
  $('#delete').disabled = true
  try {
    await removePhoto(album()[index])
    confirmDelete.close()
    index = Math.min(index, album().length - 1)
    viewer.close()
    refresh()
  } catch {
    window.alert('移除失败，请重试。')
  }
  $('#delete').disabled = false
}

function gestureBlocked() {
  return (
    viewer.inert ||
    document.hidden ||
    files.disabled ||
    !!drag ||
    help.open ||
    note.open ||
    confirmDelete.open
  )
}

function albumMode() {
  if (gestureBlocked()) return 'off'
  if (world.inert) return ignitionStart === undefined ? 'unlit' : 'off'
  if (!expanded || progress < 0.9) return 'off'
  return viewer.open ? 'viewer' : 'sky'
}

function point(x: number | null, now: number) {
  if (world.inert || expanded || progress > 0 || gestureBlocked()) {
    fingerTurn.reset()
    return
  }
  fingerTurn.sample(x, now)
}

function toggleFromHand(open: boolean) {
  if (!viewer.open && !gestureBlocked() && open !== expanded) setExpanded(open)
}

function stopCamera() {
  if (cameraActive && !drag) orbit.stop()
  camera?.abort()
  fingerTurn.reset()
  camera = undefined
  cameraActive = false
  tutorialAction = undefined
  $('#camera span').textContent = '开启手势'
  cameraButton.classList.remove('tracking')
  cameraButton.setAttribute('aria-pressed', 'false')
  hint()
}
function cameraError() {
  stopCamera()
  message('手势识别未能启动，可继续使用点击操作')
}
cameraButton.onclick = async () => {
  if (camera) return stopCamera()
  if (!navigator.mediaDevices?.getUserMedia)
    return message('请使用 HTTPS 或 localhost 打开网站以使用摄像头')
  camera = new AbortController()
  const signal = camera.signal
  const intro = dismissIntro(signal)
  // Keep playback inside the user gesture, before awaiting camera permission.
  if (playing === undefined) setMusic(true)
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 640, height: 480 },
      audio: false,
    })
    const release = () => stream.getTracks().forEach((track) => track.stop())
    if (signal.aborted) return release()
    signal.addEventListener('abort', release, { once: true })
    stream.getVideoTracks()[0].onended = () => {
      if (!signal.aborted) stopCamera()
    }
    const hands = await import('./hands')
    // Keep model initialization off the fade's critical path.
    await intro
    if (signal.aborted) return
    await hands.start(
      stream,
      {
        album: albumGestures,
        mode: albumMode,
        paused: () => gestureBlocked() || (world.inert && ignitionStart !== undefined),
        tracking: (detected) => cameraButton.classList.toggle('tracking', detected),
        point,
        setExpanded: toggleFromHand,
        error: cameraError,
      },
      signal,
    )
    if (signal.aborted) return
    cameraActive = true
    $('#camera span').textContent = '关闭手势'
    cameraButton.setAttribute('aria-pressed', 'true')
    hint()
  } catch (error) {
    if (signal.aborted) return
    if (!(error instanceof DOMException)) console.error(error)
    stopCamera()
    message(
      error instanceof DOMException && error.name === 'NotAllowedError'
        ? world.inert
          ? '摄像头权限未开启，可选择「不用摄像头，直接点亮」'
          : '摄像头权限未开启，仍可点击「展开回忆」'
        : '无法启动摄像头或手势识别，请检查设备后重试',
    )
  }
}
function resetInput() {
  // A tab or window switch can swallow pointerup and leave gestures locked out.
  if (drag) {
    drag = undefined
    suppressClick = true
    orbit.release(performance.now())
    orbit.stop()
  }
  fingerTurn.reset()
  albumGestures.reset()
}
window.addEventListener('blur', resetInput)
document.addEventListener('visibilitychange', resetInput)
window.addEventListener('pagehide', stopCamera)
hint()
resize()
$('#add').disabled = true
loadAlbum()
  .catch(() => message('浏览器本地存储不可用，正在展示示例照片'))
  .finally(() => {
    refresh()
    $('#add').disabled = false
  })
