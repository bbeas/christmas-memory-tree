import './style.css'
import {
  createIcons,
  Music2,
  Music4,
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
import { AlbumGestures } from './album-gestures'
import { FingerTurn } from './finger-turn'
import { createOrbit } from './orbit'
import { createTree, measure } from './scene'
import { album, loadAlbum, addPhoto, updateNote, removePhoto } from './album'
import { playMusic, stopMusic } from './music'

const $ = <T extends HTMLElement = HTMLButtonElement>(selector: string) =>
  document.querySelector<T>(selector)!
const world = $('#world')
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
  steer: orbit.steer,
  stop: orbit.stop,
  pinch() {
    if (viewer.open) viewer.close()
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
  Music2,
  Music4,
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
  if (drag || e.button !== 0) return
  fingerTurn.reset()
  albumGestures.reset()
  orbit.stop()
  suppressClick = false
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: turn, moved: false }
}
world.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return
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
world.addEventListener(
  'click',
  (e) => {
    if (suppressClick && e.detail) {
      e.stopPropagation()
      return
    }
    if (expanded || files.disabled) return
    const i = scene.hit(e.clientX, e.clientY)
    if (i >= 0) {
      orbit.select(i)
      setExpanded(true)
    }
  },
  true,
)
world.addEventListener('pointermove', (e) => {
  world.classList.toggle('over-light', !expanded && !drag && scene.hit(e.clientX, e.clientY) >= 0)
})
let last = 0
function animate(now: number) {
  requestAnimationFrame(animate)
  const dt = Math.min(0.08, (now - last) * 0.001)
  last = now
  if (viewer.open || help.open) return
  turn += fingerTurn.advance(dt, reduced)
  progress = reduced
    ? Number(expanded)
    : Math.max(0, Math.min(1, progress + dt * (expanded ? 0.78 : -0.99)))
  const p = progress * progress * (3 - 2 * progress)
  const moved = orbit.advance(dt, p, layout)
  scene.draw(reduced ? 0 : now * 0.001, turn, p, moved)
}
requestAnimationFrame(animate)

function hint() {
  $('#viewer-guide').hidden = !cameraActive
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
  fingerTurn.reset()
  albumGestures.reset()
  expanded = open
  world.classList.toggle('expanded', open)
  world.classList.remove('over-light')
  orbit.show(open)
  $('#scatter').innerHTML = open
    ? '<i data-lucide="tree-pine"></i><span>收起回忆</span>'
    : '<i data-lucide="images"></i><span>展开回忆</span>'
  createIcons({ icons: iconSet })
  hint()
}
$('#scatter').onclick = () => setExpanded(!expanded)
$('#help').onclick = () => {
  fingerTurn.reset()
  help.showModal()
}
let playing = false
$('#music').onclick = () => {
  playing = !playing
  if (playing) playMusic()
  else stopMusic()
  const button = $('#music')
  button.setAttribute('aria-pressed', String(playing))
  button.setAttribute('aria-label', playing ? '暂停音乐' : '播放音乐')
  button.innerHTML = playing ? '<i data-lucide="music-4"></i>' : '<i data-lucide="music-2"></i>'
  createIcons({ icons: iconSet })
}
document.querySelectorAll<HTMLElement>('.dismiss').forEach((button) => {
  button.onclick = () => button.closest('dialog')!.close()
})
viewer.onclick = (e) => {
  if (e.target === viewer) viewer.close()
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
  $('#viewer-guide').textContent = album().length < 2 ? '捏合返回' : '左翻下一张 · 右翻上一张 · 捏合返回'
  if (!viewer.open) {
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
  if (files.disabled || note.open || confirmDelete.open || help.open) return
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
  return document.hidden || files.disabled || !!drag || help.open || note.open || confirmDelete.open
}

function albumMode() {
  if (gestureBlocked() || !expanded || progress < 0.9) return 'off'
  return viewer.open ? 'viewer' : 'sky'
}

function point(x: number | null, now: number) {
  if (expanded || progress > 0 || gestureBlocked()) {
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
  $('#camera span').textContent = '开启手势'
  $('#camera').setAttribute('aria-pressed', 'false')
  hint()
}
function cameraError() {
  stopCamera()
  message('手势识别未能启动，可继续使用点击操作')
}
$('#camera').onclick = async () => {
  if (camera) return stopCamera()
  if (!navigator.mediaDevices?.getUserMedia)
    return message('请使用 HTTPS 或 localhost 打开网站以使用摄像头')
  camera = new AbortController()
  const signal = camera.signal
  $('#camera span').textContent = '取消开启'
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
    if (signal.aborted) return
    await hands.start(
      stream,
      { album: albumGestures, mode: albumMode, point, setExpanded: toggleFromHand, error: cameraError },
      signal,
    )
    if (signal.aborted) return
    cameraActive = true
    $('#camera span').textContent = '关闭手势'
    $('#camera').setAttribute('aria-pressed', 'true')
    hint()
  } catch (error) {
    if (signal.aborted) return
    if (!(error instanceof DOMException)) console.error(error)
    stopCamera()
    message(
      error instanceof DOMException && error.name === 'NotAllowedError'
        ? '摄像头权限未开启，仍可点击「展开回忆」'
        : '无法启动摄像头或手势识别，请检查设备后重试',
    )
  }
}
document.addEventListener('visibilitychange', () => {
  fingerTurn.reset()
  albumGestures.reset()
})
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
