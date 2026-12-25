import './style.css'
import { setLabel, setText, t, type TextKey } from './i18n'
import {
  createIcons,
  Palette,
  CircleHelp,
  Download,
  Eye,
  ImagePlus,
  Mouse,
  Hand,
  Images,
  X,
  Pointer,
  ChevronLeft,
  ChevronRight,
  PencilLine,
  Trash2,
  TreePine,
} from 'lucide'
import { AlbumGestures, type TapZone } from './album-gestures'
import { cardText, fitCard, setupCard } from './card-settings'
import { downloadCard } from './export-card'
import { FingerTurn } from './finger-turn'
import { createOrbit } from './orbit'
import { createTree, measure } from './scene'
import { album, loadAlbum, addPhoto, photoLimit, remainingSlots, updateNote, removePhotos, type Photo } from './album'
import { playMusic, playOpeningChime, stopMusic } from './music'

const $ = <T extends HTMLElement = HTMLButtonElement>(selector: string) =>
  document.querySelector<T>(selector)!

// A dialog can restore :focus-visible to its opener even after a tap.
document.addEventListener('pointerdown', () => document.documentElement.classList.add('pointer-input'), true)
document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') document.documentElement.classList.remove('pointer-input')
}, true)

const world = $('#world')
const greeting = $<HTMLDivElement>('.greeting')
const themeButton = $('#theme')
const themeKey = 'luminous-memories.theme'
const themes = Array.from(world.querySelectorAll<HTMLElement>('.paper[data-bg]'))

function initialThemeIndex() {
  if (themeButton.hidden) return themes.findIndex(theme => theme.dataset.bg === 'gilt')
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
  setLabel(themeButton, next.dataset.bg as 'pattern' | 'mist' | 'winter' | 'gilt')
  scene.setGilt(themes[themeIndex].dataset.bg === 'gilt')
  $('meta[name="theme-color"]').setAttribute('content', themes[themeIndex].dataset.color!)
}

function switchTheme() {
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
const manager = $<HTMLDialogElement>('#manager')
const manage = $('#manage')
const exportButton = $('#export')
const removeSelected = $('#remove-selected')
const library = $<HTMLDivElement>('#library')
const managerStatus = $('#manager-status')
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const fingerTurn = new FingerTurn()
const scene = createTree($('#tree'), $('#lights'))
applyTheme()
const orbit = createOrbit(openPhoto, reduced)
const albumGestures = new AlbumGestures({
  ignite,
  tapHint: showTapHint,
  steer: orbit.steer,
  stop: orbit.stop,
  pinch() {
    if (viewer.open) closePhoto()
    else if (!orbit.openFocused()) message('bringForward')
  },
  page(delta) {
    if (album().length > 1) openPhoto(index + delta)
  },
}, matchMedia('(pointer: coarse)').matches)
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
  Download,
  Eye,
  ImagePlus,
  Mouse,
  Hand,
  Images,
  X,
  Pointer,
  ChevronLeft,
  ChevronRight,
  PencilLine,
  Trash2,
  TreePine,
}
createIcons({ icons: iconSet })
if (themeButton.hidden) {
  themes.forEach((theme, i) => { theme.hidden = i !== themeIndex })
} else {
  themeButton.onclick = switchTheme
  createThemeEffects()
}

function createThemeEffects() {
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

  // The film background turns sideways in portrait, so its long axis is always local X.
  const film = $<HTMLDivElement>('.paper[data-bg="mist"]')
  const columns = Math.min(9, Math.ceil(Math.max(innerWidth, innerHeight) / 175))
  const rows = Math.min(6, Math.ceil(Math.min(innerWidth, innerHeight) / 155))
  for (let i = 0; i < columns * rows; i++) {
    const bubble = document.createElement('i')
    const x = (i % columns + 0.1 + Math.random() * 0.8) / columns
    const y = (Math.floor(i / columns) + 0.1 + Math.random() * 0.8) / rows
    const edge = Math.hypot(x - 0.5, y - 0.5)
    bubble.className = 'bubble'
    bubble.style.left = `${100 * x}%`
    bubble.style.top = `${100 * y}%`
    bubble.style.width = `clamp(22px, ${4 + 9 * Math.random()}vmin, 94px)`
    bubble.style.opacity = String((0.06 + Math.random() * 0.11) * Math.min(1, edge * 2.5))
    bubble.style.setProperty('--drift', `${Math.random() * 24 - 12}px`)
    bubble.style.animationDuration = `${6 + Math.random() * 7}s`
    bubble.style.animationDelay = `-${Math.random() * 13}s`
    film.append(bubble)
  }
}

function resize() {
  if (manager.open) {
    document.body.style.setProperty('--preview-scale', String(1 - manager.offsetWidth / innerWidth))
  }
  layout = measure(fitCard())
  scene.resize(layout)
  orbit.resize(layout)
}
window.addEventListener('resize', resize)
void document.fonts.ready.then(resize)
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
  if (manager.open) {
    // Show the lit card without altering the current tutorial or album.
    scene.draw(0, turn, 0, false)
    return
  }
  if (viewer.open) {
    // Keep the landing position in sync after paging or resizing, while
    // leaving the star field still for the rest of the viewing time.
    if (!viewer.inert && orbit.advance(0, 1, layout))
      scene.draw(reduced ? 0 : now * 0.001, turn, 1, true)
    return
  }
  if (world.inert && ignitionStart !== undefined) {
    ignition = reduced ? 1 : Math.max(0, Math.min(1, (now - ignitionStart) / 1250))
    greeting.style.setProperty('--light', String(0.12 + 0.88 * ignition * ignition * (3 - 2 * ignition)))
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
  const origins = p > 0 && p < 1 ? scene.photoOrigins(turn) : undefined
  const moved = orbit.advance(dt, p, layout, origins)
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
  if (next !== 'ignite') setText(tutorialStep, next)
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
  hint()
}

function hint() {
  $('#viewer-guide').hidden = !cameraActive
  const waiting = ignitionStart === undefined
  const showIntro = waiting && !camera
  const loading = !!camera && !cameraActive
  cameraButton.setAttribute('aria-busy', String(loading))
  cameraButton.setAttribute('aria-pressed', String(cameraActive))
  setText($('#camera span'), loading ? 'starting' : cameraActive ? 'disable' : 'enable')
  gestures.classList.toggle('start', showIntro)
  if (showIntro) cameraButton.setAttribute('aria-describedby', 'privacy')
  else cameraButton.removeAttribute('aria-describedby')
  manual.hidden = !waiting || cameraActive
  updateTutorial()
  $('.hint').hidden = world.inert || !!tutorialAction
  if (world.inert || tutorialAction) return
  const guide = cameraActive
    ? expanded ? 'skyHands' : 'treeHands'
    : expanded ? 'skyDrag' : 'treeDrag'
  setText($('#guide'), guide)
  $('.hint svg').style.display = expanded || cameraActive ? 'none' : ''
}
function setExpanded(open: boolean) {
  if (world.inert || open === expanded) return
  if (open && playing) playOpeningChime()
  fingerTurn.reset()
  albumGestures.reset()
  if (open) tutorialAction = undefined
  expanded = open
  world.classList.toggle('expanded', open)
  world.classList.remove('over-light')
  orbit.show(open)
  scatter.innerHTML = `<i data-lucide="${open ? 'tree-pine' : 'images'}"></i><span></span>`
  setText($('#scatter span'), open ? 'collapse' : 'expand')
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
      message('audioError')
      return
    }
  } else stopMusic()
  playing = on
  musicButton.setAttribute('aria-pressed', String(playing))
  setLabel(musicButton, playing ? 'mute' : 'play')
}
musicButton.onclick = () => setMusic(!playing)
document.querySelectorAll<HTMLElement>('.panel .dismiss, #manager .dismiss').forEach((button) => {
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
  viewer.dataset.tapZone = state
  setText($('#viewer-guide'), album().length < 2 ? 'return' : state)
}

function openPhoto(n: number) {
  if (files.disabled) return
  const direction = viewer.open ? Math.sign(n - index) : 0
  index = (n + album().length) % album().length
  if (viewer.open) orbit.select(index)
  const photo = album()[index]
  const img = $<HTMLImageElement>('#full')
  img.src = photo.url
  img.alt = t('photo', index + 1)
  $('figcaption').textContent = photo.note
  $('#count').textContent = index + 1 + ' / ' + album().length
  $('#edit').hidden = $('#remove').hidden = !photo.blob
  setText($('#edit span'), photo.note ? 'edit' : 'write')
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
  if (viewer.inert || files.disabled || note.open || confirmDelete.open || help.open || manager.open) return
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
function message(key: TextKey, count?: number) {
  const label = $('#message')
  setText(label, key, count)
  label.hidden = false
  clearTimeout(messageTimeout)
  messageTimeout = window.setTimeout(() => (label.hidden = true), 4200)
}
setupCard(resize)
if (__CARD__) {
  manage.hidden = exportButton.hidden = true
  $('[data-text="myPhotos"]').hidden = $('[data-text="storage"]').hidden = true
} else {
  enableEditing()
}

function enableEditing() {
  exportButton.onclick = async () => {
    const photos = album().filter(photo => photo.blob)
    if (!photos.length) {
      if (!manager.open) manage.click()
      setText($('#samples'), 'exportAdd')
      $('#add').focus()
      $('#add').scrollIntoView({ block: 'center' })
      return
    }
    exportButton.disabled = true
    exportButton.setAttribute('aria-busy', 'true')
    setLabel(exportButton, 'exporting')
    setText($('#export span'), 'exporting')
    try {
      await downloadCard(photos, cardText)
    } catch {
      if (manager.open) {
        setText(managerStatus, 'exportError')
        managerStatus.hidden = false
        managerStatus.scrollIntoView({ block: 'nearest' })
      } else message('exportError')
    } finally {
      exportButton.disabled = files.disabled
      exportButton.removeAttribute('aria-busy')
      setLabel(exportButton, 'exportHtml')
      setText($('#export span'), 'exportHtml')
    }
  }

  const selected = new Set<Photo>()
  function updateSelection() {
    removeSelected.hidden = !selected.size
    removeSelected.disabled = !selected.size || files.disabled
    setText($('#remove-selected span'), selected.size ? 'removeSelected' : 'remove', selected.size)
  }
  function renderLibrary() {
    selected.clear()
    setText($('#samples'), 'samples')
    managerStatus.hidden = true
    const photos = album().filter(photo => photo.blob)
    $('#samples').hidden = photos.length > 0 || album().length === 0
    $('#capacity').textContent = photos.length + ' / ' + photoLimit
    $('#add').disabled = !remainingSlots()
    library.hidden = removeSelected.hidden = !photos.length
    library.replaceChildren(...photos.map((photo, i) => {
      const tile = document.createElement('button')
      tile.setAttribute('aria-pressed', 'false')
      tile.setAttribute('aria-label', photo.note || t('photo', i + 1))
      const image = document.createElement('img')
      image.alt = ''
      image.loading = 'lazy'
      image.src = photo.preview ?? photo.url
      tile.append(image)
      tile.onclick = () => {
        if (selected.has(photo)) selected.delete(photo)
        else selected.add(photo)
        tile.setAttribute('aria-pressed', String(selected.has(photo)))
        managerStatus.hidden = true
        updateSelection()
      }
      return tile
    }))
    updateSelection()
  }
  manage.onclick = () => {
    resetInput()
    orbit.stop()
    renderLibrary()
    $('.drawer-actions').append(exportButton)
    manager.showModal()
    $('.drawer-body').scrollTop = 0
    resize()
  }
  manager.oncancel = () => { manager.returnValue = '' }
  manager.onclick = event => {
    if (event.target !== manager) return
    const bounds = manager.getBoundingClientRect()
    if (event.clientX < bounds.left || event.clientY < bounds.top) manager.close()
  }
  $('#preview').onclick = () => manager.close('preview')
  manager.onclose = () => {
    $('#message').before(exportButton)
    resize()
    if (manager.returnValue === 'preview') {
      if (world.inert) ignite()
      else if (expanded) setExpanded(false)
    }
    manager.returnValue = ''
    selected.clear()
    library.replaceChildren()
  }
  $('#add').onclick = () => files.click()
  files.onchange = async () => {
    const selectedFiles = Array.from(files.files ?? [])
    if (!selectedFiles.length) return
    // Keep the first files in picker order before reversing for unshift().
    const list = selectedFiles.slice(0, remainingSlots())
    let skipped = selectedFiles.length - list.length
    files.value = ''
    files.disabled = manage.disabled = exportButton.disabled = $('#add').disabled = true
    library.inert = true
    managerStatus.hidden = true
    updateSelection()
    $('#pages').inert = true
    const label = $('#add span')
    setText(label, 'adding')
    let failed = 0
    // Decode one file at a time so high-resolution HEICs don't compete for memory.
    for (const [i, file] of list.reverse().entries()) {
      if (list.length > 1) label.textContent = `${t('adding')} ${i + 1}/${list.length}`
      try {
        if (!await addPhoto(file)) {
          skipped += list.length - i
          break
        }
      } catch {
        failed++
      }
    }
    index = 0
    refresh()
    files.disabled = manage.disabled = $('#add').disabled = false
    exportButton.disabled = exportButton.hasAttribute('aria-busy')
    library.inert = false
    $('#pages').inert = false
    setText(label, 'add')
    const result = skipped ? (failed ? 'addPartial' : 'overLimit') : failed ? 'addError' : 'added'
    const missing = skipped + failed
    if (manager.open) {
      renderLibrary()
      library.scrollTop = 0
      setText(managerStatus, result, missing)
      managerStatus.hidden = false
    } else message(result, missing)
  }
  $('#edit').onclick = () => {
    $('#note textarea').value = album()[index].note
    note.showModal()
    $('#note textarea').focus()
  }
  $('form').onsubmit = async (e) => {
    e.preventDefault()
    try {
      await updateNote(album()[index], $('#note textarea').value.trim())
      note.close()
      openPhoto(index)
      refresh()
    } catch {
      window.alert(t('saveError'))
    }
  }
  let pendingRemoval: Photo[] = []
  function askToDelete(photos: Photo[]) {
    if (!photos.length) return
    pendingRemoval = photos
    setText($('#confirm-title'), photos.length === 1 ? 'confirm' : 'confirmMany', photos.length)
    confirmDelete.showModal()
  }
  $('#remove').onclick = () => askToDelete([album()[index]])
  removeSelected.onclick = () => askToDelete([...selected])
  confirmDelete.oncancel = event => {
    if ($('#delete').disabled) event.preventDefault()
  }
  confirmDelete.onclose = () => { pendingRemoval = [] }
  $('#delete').onclick = async () => {
    $('#delete').disabled = $('#confirm .dismiss').disabled = true
    try {
      await removePhotos(pendingRemoval)
      confirmDelete.close()
      index = Math.max(0, Math.min(index, album().length - 1))
      if (viewer.open) viewer.close()
      if (manager.open) renderLibrary()
      refresh()
    } catch {
      window.alert(t('removeError'))
    } finally {
      $('#delete').disabled = $('#confirm .dismiss').disabled = false
    }
  }
}

function gestureBlocked() {
  return (
    viewer.inert ||
    document.hidden ||
    files.disabled ||
    !!drag ||
    manager.open ||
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
  cameraButton.classList.remove('tracking')
  hint()
}
function cameraError() {
  stopCamera()
  message('gestureError')
}

async function requestCamera(signal: AbortSignal) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: 640, height: 480 },
    audio: false,
  })
  const release = () => stream.getTracks().forEach(track => track.stop())
  if (signal.aborted) return release()
  signal.addEventListener('abort', release, { once: true })
  stream.getVideoTracks()[0].onended = () => {
    if (!signal.aborted) stopCamera()
  }
  return stream
}

cameraButton.onclick = async () => {
  if (camera) return stopCamera()
  if (!navigator.mediaDevices?.getUserMedia)
    return message('insecure')
  camera = new AbortController()
  const signal = camera.signal
  const intro = dismissIntro(signal)
  // Keep playback inside the user gesture, before awaiting camera permission.
  if (playing === undefined) setMusic(true)
  try {
    const [stream, hands] = await Promise.all([requestCamera(signal), import('./hands')])
    if (!stream || signal.aborted) return
    await hands.start(
      stream,
      {
        album: albumGestures,
        mode: albumMode,
        paused: () => !cameraActive || gestureBlocked() || (world.inert && ignitionStart !== undefined),
        tracking: (detected) => cameraButton.classList.toggle('tracking', detected),
        point,
        setExpanded: toggleFromHand,
        error: cameraError,
      },
      signal,
    )
    await intro
    if (signal.aborted) return
    cameraActive = true
    hint()
  } catch (error) {
    if (signal.aborted) return
    if (!(error instanceof DOMException)) console.error(error)
    stopCamera()
    message(
      error instanceof DOMException && error.name === 'NotAllowedError'
        ? world.inert
          ? 'deniedStart'
          : 'denied'
        : 'cameraError',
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
// Skip speculative downloads on metered connections with data saving enabled.
const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
if (!__CARD__ && navigator.mediaDevices && !connection?.saveData) {
  void import('./hands').then(hands => hands.preload()).catch(() => {
    // A failed background download can be retried when the user enables gestures.
  })
}
loadAlbum()
  .catch(() => message('storageError'))
  .finally(() => {
    refresh()
    if (!__CARD__) manage.disabled = exportButton.disabled = false
  })
