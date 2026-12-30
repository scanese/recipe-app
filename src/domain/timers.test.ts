import { describe, expect, it } from 'vitest'
import { addTime, createTimer, overdueMs, pauseTimer, remainingSeconds, resumeTimer, timerState } from './timers'

const T0 = 1_800_000_000_000
const sec = (n: number) => T0 + n * 1000
const fry = createTimer({ id: 'a', name: 'First fry, batch 1', seconds: 360 }, T0)

describe('timers', () => {
  it('counts down from the clock', () => {
    expect(remainingSeconds(fry, T0)).toBe(360)
    expect(remainingSeconds(fry, sec(1))).toBe(359)
    expect(timerState(fry, sec(359.9))).toBe('running')
    expect(remainingSeconds(fry, sec(359.9))).toBe(1)
    expect(timerState(fry, sec(360))).toBe('finished')
  })

  it('is right after a long gap with no ticks, as when the app is in the background', () => {
    expect(remainingSeconds(fry, sec(200))).toBe(160)
    expect(timerState(fry, sec(480))).toBe('finished')
    expect(overdueMs(fry, sec(480))).toBe(120_000)
  })

  it('survives being saved and loaded after a reload', () => {
    const restored = JSON.parse(JSON.stringify(fry))
    expect(remainingSeconds(restored, sec(100))).toBe(260)
  })

  it('holds its time while paused', () => {
    const paused = pauseTimer(fry, sec(60))
    expect(timerState(paused, sec(9999))).toBe('paused')
    expect(remainingSeconds(paused, sec(9999))).toBe(300)
    const resumed = resumeTimer(paused, sec(1000))
    expect(remainingSeconds(resumed, sec(1010))).toBe(290)
  })

  it('cannot pause a finished timer', () => {
    expect(pauseTimer(fry, sec(400))).toBe(fry)
  })

  it('adds time while running, paused or finished', () => {
    expect(remainingSeconds(addTime(fry, 60_000, sec(10)), sec(10))).toBe(410)
    expect(remainingSeconds(addTime(pauseTimer(fry, sec(60)), 60_000, sec(70)), sec(500))).toBe(360)
    expect(remainingSeconds(addTime(fry, 60_000, sec(500)), sec(500))).toBe(60)
  })

  it('runs several timers independently', () => {
    const sauce = createTimer({ id: 'b', name: 'Sauce', seconds: 90 }, sec(30))
    expect([fry, sauce].map((t) => remainingSeconds(t, sec(60)))).toEqual([300, 60])
    expect([fry, sauce].map((t) => timerState(t, sec(120)))).toEqual(['running', 'finished'])
  })
})
