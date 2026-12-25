const copy = {
  recipient: ['你', 'You'],
  signature: ['北北', 'Beibei'],
  greeting: ['愿你圣诞有光，岁末有暖，来年有盼。', 'Here’s to cozy nights and bright days ahead.'],
  customize: ['定制贺卡', 'Personalise your card'],
  cardLanguage: ['贺卡语言', 'Language'],
  to: ['收件人', 'To'],
  from: ['署名', 'From'],
  wish: ['祝福语', 'Message'],
  cardPhotos: ['照片', 'Photos'],
  preview: ['预览', 'Preview'],
  language: ['EN', '中'],
  switchLanguage: ['Switch to English', '切换到中文'],
  enable: ['开启手势', 'Enable gestures'],
  disable: ['关闭手势', 'Disable gestures'],
  starting: ['正在开启手势… 点击取消', 'Starting… Click to cancel'],
  cameraInfo: ['开启手势需要使用摄像头，识别仅在本机进行。', 'Gestures use your camera. Recognition runs on this device.'],
  privacy: ['我们不会保存或上传画面和手势数据。', 'We never save or upload video or gesture data.'],
  manual: ['不用摄像头，直接点亮', 'Light the tree without a camera'],
  light: ['点亮圣诞树', 'Light the tree'],
  tap: ['伸出食指轻点', 'Tap toward the camera with your index finger'],
  turn: ['左右移动食指', 'Move your index finger left and right'],
  open: ['张开手掌', 'Open your hand'],
  play: ['播放音乐', 'Play music'],
  mute: ['静音', 'Mute music'],
  pattern: ['切换主题 · 松绿星纹', 'Switch theme · Pine & Stars'],
  mist: ['切换主题 · 暖光胶片', 'Switch theme · Warm Film'],
  winter: ['切换主题 · 雪夜木屋', 'Switch theme · Snowy Cabin'],
  gilt: ['切换主题 · 墨夜流金', 'Switch theme · Midnight Gilt'],
  help: ['操作指南', 'How to play'],
  exportHtml: ['导出 HTML', 'Export HTML'],
  exporting: ['正在导出…', 'Exporting…'],
  exportAdd: ['请先添加自己的照片，再导出 HTML 贺卡。', 'Add your own photos before exporting the HTML card.'],
  exportError: ['导出失败，请检查网络和可用空间后重试。', 'Could not export. Check your connection and available space, then try again.'],
  samples: ['示例照片不会随贺卡导出。', 'Sample photos are excluded from your card.'],
  add: ['添加照片', 'Add photos'],
  adding: ['添加中…', 'Adding…'],
  memories: ['树上的回忆', 'Memories on the tree'],
  photo: ['照片 {n}', 'Photo {n}'],
  expand: ['展开相册', 'Open album'],
  collapse: ['收起相册', 'Back to the tree'],
  skyHands: ['上下左右平移手掌 · 捏合放大 · 握拳收起', 'Move your open hand · Pinch to view · Make a fist to return'],
  treeHands: ['食指左右移动旋转 · 张掌展开相册', 'Move your finger to rotate · Open your hand to open the album'],
  skyDrag: ['自由拖动旋转 · 点击前方亮起的照片放大', 'Drag to rotate · Select the highlighted photo to view it'],
  treeDrag: ['拖动旋转圣诞树 · 点击灯光展开相册', 'Drag to rotate · Select a light to open the album'],
  bringForward: ['先把照片转到前方，亮起后再捏合', 'Bring a photo to the front, then pinch when it lights up.'],
  idle: ['竖起食指，在左右两侧向前轻点', 'Tap forward with your index finger on either side'],
  center: ['左侧上一张 · 右侧下一张 · 捏合返回', 'Left for previous · Right for next · Pinch to return'],
  prev: ['向前轻点看上一张 · 捏合返回', 'Tap for previous · Pinch to return'],
  next: ['向前轻点看下一张 · 捏合返回', 'Tap for next · Pinch to return'],
  return: ['捏合返回', 'Pinch to return'],
  previous: ['上一张', 'Previous photo'],
  nextPhoto: ['下一张', 'Next photo'],
  close: ['关闭', 'Close'],
  closePhoto: ['关闭照片', 'Close photo'],
  removePhoto: ['删除照片', 'Delete photo'],
  note: ['留言', 'Note'],
  write: ['写留言', 'Add note'],
  edit: ['改留言', 'Edit note'],
  handwritten: ['手写留言', 'Handwritten note'],
  placeholder: ['写下这一刻的回忆（可选）', 'Write a memory (optional)'],
  cancel: ['取消', 'Cancel'],
  save: ['保存', 'Save'],
  confirm: ['删除这张照片？', 'Delete this photo?'],
  confirmMany: ['删除选中的 {n} 张照片？', 'Delete {n} selected photos?'],
  removal: ['将从此浏览器删除照片和留言，无法撤销。', 'Photos and notes will be deleted from this browser. This cannot be undone.'],
  remove: ['删除', 'Delete'],
  removeSelected: ['删除 ({n})', 'Delete ({n})'],
  controls: ['手势操作', 'Hand gestures'],
  point: ['竖起食指左右移动', 'Move your index finger sideways'],
  pointAction: ['旋转圣诞树', 'Turn the tree'],
  palm: ['张开手掌', 'Open your hand'],
  wave: ['上下左右平移手掌', 'Move your hand up, down, left or right'],
  waveAction: ['旋转相册', 'Rotate the album'],
  pinch: ['拇指与食指捏合', 'Pinch your thumb and index finger'],
  pinchAction: ['放大选中照片或退出', 'Enlarge the selected photo or exit'],
  fist: ['握拳', 'Make a fist'],
  howTo: [
    '掌心朝向镜头，上下左右平移手掌即可旋转相册。照片亮起时捏合，其他手指自然伸展。看大图时只竖起食指，在画面左侧四分之一向镜头轻点看上一张，右侧四分之一看下一张，中间区域不翻页。指尖收回后可在同一侧继续轻点。再次捏合返回相册。摄像头画面仅在此设备上处理。',
    'Keep your palm facing the camera as you move your hand. Pinch to open a highlighted photo, keeping your other fingers extended. Tap forward with your index finger in the left quarter for the previous photo or the right quarter for the next. The middle half is inactive. Pull back to tap again on the same side. Pinch to return. Camera images stay on this device.',
  ],
  myPhotos: ['我的照片', 'Your photos'],
  storage: [
    '点击右上角的铅笔图标，填写收件人、署名和祝福语，选择语言并添加照片。打开单张照片可以写留言。设置和照片保存在当前浏览器。点击「导出 HTML」即可保存离线贺卡。',
    'Use the pencil icon in the upper right to personalise your message, choose a language and add photos. Open a photo to write a note. Your changes stay in this browser. Choose Export HTML to save an offline card.',
  ],
  audioError: ['当前浏览器无法播放音乐', 'This browser could not play music.'],
  overLimit: ['相册已满，已跳过 {n} 张照片。', 'Album full. Skipped {n} photo(s).'],
  addPartial: ['{n} 张未能添加，请检查相册剩余名额和图片格式。', 'Could not add {n} photo(s). Check the album limit and image formats.'],
  addError: ['{n} 张未能添加，请检查图片格式和存储空间', 'Failed to add {n} image(s). Check the format and available storage.'],
  added: ['照片已添加，仅保存在此浏览器', 'Photos added and saved only in this browser.'],
  saveError: ['保存失败，请检查浏览器存储空间。', 'Could not save the note. Check your browser storage.'],
  removeError: ['删除失败，请重试。', 'Could not delete the selection. Please try again.'],
  gestureError: ['手势识别未能启动，可继续使用点击操作', 'Gestures unavailable. You can still click or tap.'],
  insecure: ['请使用 HTTPS 或 localhost 打开网站以使用摄像头', 'Use HTTPS or localhost to access the camera.'],
  deniedStart: ['摄像头权限未开启，可选择「不用摄像头，直接点亮」', 'Camera access denied. Choose “Light the tree without a camera”.'],
  denied: ['摄像头权限未开启，仍可点击「展开相册」', 'Camera access denied. You can still select “Open album”.'],
  cameraError: ['无法启动摄像头或手势识别，请检查设备后重试', 'Could not start the camera or gestures. Check your device and try again.'],
  storageError: ['浏览器本地存储不可用，正在展示示例照片', 'Browser storage unavailable. Showing sample photos.'],
} as const

export type TextKey = keyof typeof copy
const storageKey = 'luminous-memories.language'
let english = document.documentElement.lang === 'en'
try {
  if (!__CARD__) english = localStorage.getItem(storageKey) !== 'zh-CN'
} catch {
  // The switch also works when local storage is unavailable.
}

export function t(key: TextKey, count?: number) {
  const text = copy[key][english ? 1 : 0]
  return count === undefined ? text : text.replace('{n}', String(count))
}

// Keep the active key with the element so switching languages never has to
// restart a tutorial, recreate the photo cards or change camera state.
export function setText(el: HTMLElement, key: TextKey, count?: number) {
  el.dataset.text = key
  if (count !== undefined) el.dataset.count = String(count)
  else delete el.dataset.count
  el.textContent = t(key, count)
}

export function setLabel(el: HTMLElement, key: TextKey, count?: number) {
  el.dataset.label = key
  if (count !== undefined) el.dataset.count = String(count)
  const label = t(key, count)
  el.setAttribute('aria-label', label)
  if (el.hasAttribute('title')) el.title = label
}

function translate() {
  document.documentElement.lang = english ? 'en' : 'zh-CN'
  document.querySelectorAll<HTMLElement>('[data-text]').forEach((el) => {
    const { text, count } = el.dataset
    el.textContent = t(text as TextKey, count ? Number(count) : undefined)
  })
  document.querySelectorAll<HTMLElement>('[data-label]').forEach((el) => {
    const { label, count } = el.dataset
    setLabel(el, label as TextKey, count ? Number(count) : undefined)
  })
  document.querySelector<HTMLTextAreaElement>('#note textarea')!.placeholder = t('placeholder')
}

translate()
export function setLanguage(language: string) {
  english = language === 'en'
  translate()
  try {
    if (!__CARD__) localStorage.setItem(storageKey, document.documentElement.lang)
  } catch {
    // Keep the selection for this visit.
  }
}
