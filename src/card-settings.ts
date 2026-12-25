import { setLanguage, t } from './i18n'

const storageKey = 'luminous-memories.card'
const fields = ['to', 'from', 'wish'] as const
type Field = typeof fields[number]
export type CardText = Partial<Record<Field, string>>

function readCard(): CardText {
  try {
    const raw = __CARD__
      ? document.querySelector('#card-text')?.textContent
      : localStorage.getItem(storageKey)
    const saved = JSON.parse(raw || '{}')
    const values: CardText = {}
    for (const field of fields) {
      if (typeof saved[field] === 'string') values[field] = saved[field]
    }
    return values
  } catch {
    return {}
  }
}

// Only edited fields override the localized defaults. An intentionally blank
// field stays blank, including after changing languages or opening the file.
export const cardText = readCard()
const defaults = { to: 'recipient', from: 'signature', wish: 'greeting' } as const
const value = (field: Field) => cardText[field] ?? t(defaults[field])
const language = () => document.documentElement.lang
const dedication = document.querySelector<HTMLElement>('.dedication')!

// Reserve real space above the tree in portrait, including wrapped wishes.
// Use layout offsets so the scaled desktop preview cannot affect the result.
export function fitCard() {
  if (dedication.hidden) return 0
  const portrait = innerWidth <= innerHeight * 1.2
  const limit = innerHeight * (portrait ? 0.26 : 0.5)
  dedication.style.removeProperty('font-size')
  dedication.classList.remove('compact', 'reflow')
  if (dedication.offsetHeight > limit) {
    dedication.classList.add('compact')
    const size = parseFloat(getComputedStyle(dedication).fontSize)
    const ratio = Math.min(1, Math.sqrt(limit / dedication.offsetHeight))
    dedication.style.fontSize = Math.max(12, Math.floor(size * ratio)) + 'px'
    if (dedication.offsetHeight > limit) dedication.classList.add('reflow')
  }
  return portrait ? dedication.parentElement!.offsetTop + dedication.offsetTop + dedication.offsetHeight : 0
}

function render() {
  const en = language() === 'en'
  const to = value('to').trim()
  const from = value('from').trim()
  const prefix = (name: string, label: string, pattern: RegExp) =>
    !name || pattern.test(name) ? name : label + name

  dedication.querySelector('.recipient')!.textContent = en
    ? prefix(to, 'To ', /^to\s/i) : prefix(to, '亲爱的', /^亲爱的/)
  dedication.querySelector('.signature')!.textContent = en
    ? prefix(from, 'From ', /^from\s/i) : prefix(from, '—— ', /^[-—]/)
  dedication.querySelector('p')!.textContent = value('wish').trim()
  dedication.hidden = !to && !from && !value('wish').trim()
  fitCard()
}

export function setupCard(resize: () => void) {
  render()
  const switcher = document.querySelector<HTMLButtonElement>('#language')!
  if (__CARD__) {
    // The recipient can switch the interface language without editing the card.
    switcher.hidden = false
    switcher.onclick = () => {
      setLanguage(language() === 'en' ? 'zh-CN' : 'en')
      render()
      resize()
    }
    return
  }

  const inputs = {
    to: document.querySelector<HTMLInputElement>('#to')!,
    from: document.querySelector<HTMLInputElement>('#from')!,
    wish: document.querySelector<HTMLTextAreaElement>('#wish')!,
  }
  const languages = document.querySelectorAll<HTMLButtonElement>('[data-lang]')
  function updateCount() {
    document.querySelector('#wish-count')!.textContent = inputs.wish.value.length + ' / ' + inputs.wish.maxLength
  }
  function populate() {
    for (const field of fields) inputs[field].value = value(field)
    for (const button of languages) button.setAttribute('aria-pressed', String(button.dataset.lang === language()))
    updateCount()
  }

  populate()
  for (const button of languages) {
    button.onclick = () => {
      setLanguage(button.dataset.lang!)
      populate()
      render()
    }
  }
  for (const field of fields) {
    inputs[field].oninput = () => {
      cardText[field] = inputs[field].value
      updateCount()
      render()
      try {
        localStorage.setItem(storageKey, JSON.stringify(cardText))
      } catch {
        // Editing and export still work when storage is unavailable.
      }
    }
  }
}
