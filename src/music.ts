let audio: AudioContext
let timer: number
export function playMusic() {
  audio ??= new AudioContext()
  void audio.resume()
  let step = 0
  const melody = [76, 79, 83, 86, 81, 79, 76, 74, 72, 76, 79, 83, 81, 76, 74, 71]
  const bass = [48, 43, 45, 41]
  function bell(key: number, length: number, gain: number) {
    const tone = audio.createOscillator(),
      amp = audio.createGain()
    const now = audio.currentTime
    tone.frequency.value = 440 * 2 ** ((key - 69) / 12)
    amp.gain.setValueAtTime(0, now)
    amp.gain.linearRampToValueAtTime(gain, now + 0.024)
    amp.gain.exponentialRampToValueAtTime(0.0001, now + length)
    tone.connect(amp).connect(audio.destination)
    tone.start()
    tone.stop(now + length)
  }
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
  void audio.suspend()
}
