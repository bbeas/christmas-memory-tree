let audio: AudioContext
let timer: number
let chime: GainNode | undefined

function bell(key: number, length: number, gain: number, start = audio.currentTime, output: AudioNode = audio.destination) {
  const tone = audio.createOscillator()
  const amp = audio.createGain()
  tone.frequency.value = 440 * 2 ** ((key - 69) / 12)
  amp.gain.setValueAtTime(0, start)
  amp.gain.linearRampToValueAtTime(gain, start + 0.024)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length)
  tone.connect(amp).connect(output)
  tone.start(start)
  tone.stop(start + length)
}

export function playTreeChime(open: boolean) {
  const now = audio.currentTime
  // Fade the previous phrase if the tree reverses direction mid-animation.
  chime?.gain.setTargetAtTime(0, now, 0.018)
  chime = audio.createGain()
  chime.connect(audio.destination)
  const notes = open ? [79, 84, 88, 91, 96] : [91, 88, 84, 79, 72]
  const offsets = open ? [0, 0.08, 0.19, 0.34, 0.54] : [0, 0.12, 0.22, 0.3, 0.37]
  for (const [i, key] of notes.entries()) {
    const start = now + offsets[i]
    bell(key, open ? 0.85 : 0.7, 0.032 - i * 0.003, start, chime)
    bell(key + 12, 0.32, 0.005, start, chime)
  }
}

export function playMusic() {
  audio ??= new AudioContext()
  void audio.resume()
  let step = 0
  const melody = [76, 79, 83, 86, 81, 79, 76, 74, 72, 76, 79, 83, 81, 76, 74, 71]
  const bass = [48, 43, 45, 41]
  function tick() {
    const key = melody[step]
    bell(key, 3, 0.063)
    bell(key + 12, 1.3, 0.012)
    if (step % 4 === 0) {
      bell(bass[step / 4], 5, 0.07)
      bell(bass[step / 4] + 7, 4, 0.035)
    }
    step = (step + 1) % melody.length
  }
  tick()
  timer = window.setInterval(tick, 710)
}
export function stopMusic() {
  clearInterval(timer)
  chime?.disconnect()
  chime = undefined
  void audio.suspend()
}
