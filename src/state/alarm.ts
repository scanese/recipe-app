/** Alarm sound made with Web Audio, so there is no sound file to download or cache. */
let ctx: AudioContext | null = null
let loop: ReturnType<typeof setInterval> | null = null

/** Browsers only allow sound after a tap, so this runs on every tap until it works. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  } catch {
    // No audio support: timers still show on screen.
  }
}

/** On iPhones this lets the alarm play when the silent switch is on. */
function setAudioSession(type: 'playback' | 'auto') {
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = type
}

function chime() {
  if (!ctx) return
  if (ctx.state !== 'running') {
    void ctx.resume().catch(() => {})
    return
  }
  const start = ctx.currentTime + 0.02
  ;[880, 1175, 880, 1175].forEach((frequency, i) => {
    const at = start + i * 0.18
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.type = 'triangle'
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.7, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
    osc.connect(gain).connect(ctx!.destination)
    osc.start(at)
    osc.stop(at + 0.17)
  })
}

function ring() {
  chime()
  navigator.vibrate?.([250, 100, 250])
}

export function startAlarm() {
  if (loop) return
  setAudioSession('playback')
  unlockAudio()
  ring()
  loop = setInterval(ring, 1500)
}

export function stopAlarm() {
  if (!loop) return
  clearInterval(loop)
  loop = null
  navigator.vibrate?.(0)
  setAudioSession('auto')
}

export async function testSound() {
  unlockAudio()
  setAudioSession('playback')
  await ctx?.resume().catch(() => {})
  ring()
  setTimeout(() => { if (!loop) setAudioSession('auto') }, 1000)
}
