import { describe, expect, it } from 'vitest'
import {
  amountToInput, formatClock, formatFraction, formatQuantity, formatTemperature,
  localiseStepText, parseAmount, parseClock, todayIso,
} from './format'

describe('formatQuantity, metric', () => {
  it.each([
    [1.5, 'tbsp', '1 1/2 tbsp'],
    [2.25, 'tsp', '2 1/4 tsp'],
    [4 / 3, 'tbsp', '1 1/3 tbsp'],
    [2.9999999, 'tbsp', '3 tbsp'],
    [0.25, 'tbsp', '3/4 tsp'],
    [0.5, 'tbsp', '1/2 tbsp'],
    [4.5, 'tsp', '1 1/2 tbsp'],
    [4, 'tsp', '4 tsp'],
    [0.05, 'tsp', 'a pinch'],
    [500, 'g', '500 g'],
    [1250, 'g', '1.25 kg'],
    [0.5, 'kg', '500 g'],
    [166.6667, 'g', '167 g'],
    [2.5, 'g', '2.5 g'],
    [999.7, 'ml', '1 l'],
    [3, 'clove', '3 cloves'],
    [1, 'clove', '1 clove'],
    [1.5, 'clove', '1 1/2 cloves'],
    [2, '', '2'],
    [8, 'oz', '227 g'],
    [2, 'Sprigs', '2 Sprigs'],
  ])('%s %s -> %s', (amount, unit, expected) => {
    expect(formatQuantity(amount, unit)).toBe(expected)
  })

  it('shows nothing when there is no set amount', () => {
    expect(formatQuantity(null, 'g')).toBe('')
  })
})

describe('formatQuantity, US', () => {
  it.each([
    [120, 'ml', '1/2 cup'],
    [70, 'g', '2.5 oz'],
    [500, 'g', '1.1 lb'],
    [15, 'ml', '1 tbsp'],
    [1.5, 'tbsp', '1 1/2 tbsp'],
  ])('%s %s -> %s', (amount, unit, expected) => {
    expect(formatQuantity(amount, unit, 'us')).toBe(expected)
  })
})

describe('formatFraction', () => {
  it('never shows a real amount as zero', () => {
    expect(formatFraction(0.01)).toBe('about 1/8')
  })
  it('says when the nearest fraction is a rough match', () => {
    expect(formatFraction(0.42)).toBe('about 1/2')
  })
})

describe('parseAmount', () => {
  it.each([
    ['1.5', 1.5], ['1,5', 1.5], ['1/2', 0.5], ['1 1/2', 1.5], ['1½', 1.5], ['¾', 0.75], ['', null],
    ['abc', undefined], ['0', undefined], ['1/0', undefined], ['-2', undefined],
  ])('%s', (input, expected) => expect(parseAmount(input)).toBe(expected))

  it('round-trips through the edit field', () => {
    for (const n of [0.125, 1 / 3, 1.5, 2.75, 500, 0.37]) expect(parseAmount(amountToInput(n))).toBeCloseTo(n, 9)
  })
})

it('converts temperatures, including inside step text', () => {
  expect(formatTemperature(74, 'us')).toBe('165 °F')
  expect(localiseStepText('Heat to 170 C. Cut 4 cm pieces.')).toBe('Heat to 170 °C. Cut 4 cm pieces.')
  expect(localiseStepText('Heat to 180 °C.', 'us')).toBe('Heat to 355 °F.')
})

it('formats and reads timer lengths', () => {
  expect([210, 90, 3665].map(formatClock)).toEqual(['3:30', '1:30', '1:01:05'])
  expect(['3:30', '6', '1:01:05', '', '3:75', 'x'].map(parseClock)).toEqual([210, 360, 3665, null, undefined, undefined])
})

it('uses the local date', () => {
  expect(todayIso(new Date(2026, 11, 29, 23, 59))).toBe('2026-12-29')
  expect(todayIso(new Date(2026, 11, 30, 0, 1))).toBe('2026-12-30')
})
