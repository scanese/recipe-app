export type UnitSystem = 'metric' | 'us'

const FRACTIONS: ReadonlyArray<readonly [number, string]> = [
  [0, ''],
  [1 / 8, '1/8'],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [1 / 2, '1/2'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [1, ''],
]

const PLURALS: Record<string, string> = {
  clove: 'cloves',
  cup: 'cups',
  piece: 'pieces',
  slice: 'slices',
  can: 'cans',
  bunch: 'bunches',
  pinch: 'pinches',
}

/** Units offered in the editor. Anything else can still be typed in. */
export const COMMON_UNITS = [
  'g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'oz', 'lb', 'fl oz',
  'clove', 'piece', 'slice', 'pinch', 'bunch', 'can',
]

const near = (a: number, b: number, tolerance = 1e-6) => Math.abs(a - b) <= tolerance

/** 1.5 -> "1 1/2". Adds "about" when the nearest kitchen fraction is over 5% off. */
export function formatFraction(value: number): string {
  if (value <= 0) return '0'
  let whole = Math.floor(value + 1e-9)
  const rest = value - whole
  let best = FRACTIONS[0]
  for (const candidate of FRACTIONS) {
    if (Math.abs(rest - candidate[0]) < Math.abs(rest - best[0])) best = candidate
  }
  // A real amount must never be shown as nothing.
  if (whole === 0 && best[0] === 0) best = FRACTIONS[1]
  const rounded = whole + best[0]
  if (best[0] === 1) whole += 1
  const label = [whole > 0 ? String(whole) : '', best[1]].filter(Boolean).join(' ')
  return Math.abs(rounded - value) / value > 0.05 ? `about ${label}` : label
}

/** Decimals with sensible kitchen precision and no trailing zeros. */
export function formatDecimal(value: number): string {
  const digits = value >= 10 ? 0 : value >= 1 ? 1 : 2
  return String(Math.max(Number(value.toFixed(digits)), value > 0 ? 0.01 : 0))
}

const trim2 = (value: number) => String(Number(value.toFixed(2)))

function formatGrams(g: number) {
  return Math.round(g) >= 1000 ? `${trim2(g / 1000)} kg` : `${formatDecimal(g)} g`
}

function formatMillilitres(ml: number) {
  return Math.round(ml) >= 1000 ? `${trim2(ml / 1000)} l` : `${formatDecimal(ml)} ml`
}

function formatOunces(oz: number) {
  if (oz >= 16) return `${trim2(oz / 16)} lb`
  return `${oz >= 10 ? Number(oz.toFixed(1)) : formatDecimal(oz)} oz`
}

const G_PER_OZ = 28.349523
const ML_PER_FL_OZ = 29.573530
const ML_PER_CUP = 236.588237

function withUnit(value: number, unit: string) {
  const label = formatFraction(value)
  const plural = !near(value, 1) && value > 1 && !/^(about )?1$/.test(label)
  return `${label} ${plural ? (PLURALS[unit] ?? unit) : unit}`.trim()
}

/** Picks the spoon a cook would reach for: 1/4 tbsp becomes 3/4 tsp, 6 tsp becomes 2 tbsp. */
function formatSpoons(value: number, unit: 'tsp' | 'tbsp') {
  if (unit === 'tbsp' && value < 1 && !near(value, 0.5)) {
    value *= 3
    unit = 'tsp'
  } else if (unit === 'tsp' && value >= 3 && near((value / 3) * 2, Math.round((value / 3) * 2))) {
    value /= 3
    unit = 'tbsp'
  }
  if (unit === 'tsp' && value < 0.1) return 'a pinch'
  return withUnit(value, unit)
}

function formatUsVolume(ml: number) {
  if (ml >= ML_PER_CUP / 4 - 1) return withUnit(ml / ML_PER_CUP, 'cup')
  const tsp = ml / (ML_PER_FL_OZ / 6)
  return tsp >= 3 ? withUnit(tsp / 3, 'tbsp') : formatSpoons(tsp, 'tsp')
}

const UNIT_ALIASES: Record<string, string> = {
  gram: 'g', grams: 'g', gr: 'g', kilo: 'kg', litre: 'l', liter: 'l', tablespoon: 'tbsp',
  tablespoons: 'tbsp', teaspoon: 'tsp', teaspoons: 'tsp', cups: 'cup', cloves: 'clove',
  pieces: 'piece', slices: 'slice', cans: 'can', ounce: 'oz', ounces: 'oz', pound: 'lb',
  pounds: 'lb', lbs: 'lb',
}

/** Returns a readable quantity such as "1 1/2 tbsp", or "" when there is no set amount. */
export function formatQuantity(amount: number | null, rawUnit: string, system: UnitSystem = 'metric'): string {
  if (amount === null) return ''
  const typed = rawUnit.trim()
  const lower = typed.toLowerCase()
  const unit = UNIT_ALIASES[lower] ?? lower

  let grams: number | null = null
  let ml: number | null = null
  switch (unit) {
    case 'g': grams = amount; break
    case 'kg': grams = amount * 1000; break
    case 'oz': grams = amount * G_PER_OZ; break
    case 'lb': grams = amount * G_PER_OZ * 16; break
    case 'ml': ml = amount; break
    case 'l': ml = amount * 1000; break
    case 'fl oz': ml = amount * ML_PER_FL_OZ; break
    case 'cup': ml = amount * ML_PER_CUP; break
    case 'tsp':
    case 'tbsp':
      return formatSpoons(amount, unit)
  }
  if (grams !== null) return system === 'us' ? formatOunces(grams / G_PER_OZ) : formatGrams(grams)
  if (ml !== null) return system === 'us' ? formatUsVolume(ml) : formatMillilitres(ml)
  return withUnit(amount, unit in PLURALS ? unit : typed)
}

/** Reads "1.5", "1,5", "1/2", "1 1/2" or "1½". Empty is null; anything unreadable is undefined. */
export function parseAmount(input: string): number | null | undefined {
  const vulgar: Record<string, string> = {
    '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8',
  }
  const text = input.replace(/[½⅓⅔¼¾⅛]/g, (c) => ` ${vulgar[c]}`).trim()
  if (text === '') return null
  if (/^\d+([.,]\d+)?$|^[.,]\d+$/.test(text)) {
    const value = Number(text.replace(',', '.'))
    return value > 0 ? value : undefined
  }
  const match = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(text)
  if (!match) return undefined
  const value = Number(match[1] ?? 0) + Number(match[2]) / Number(match[3])
  return Number.isFinite(value) && value > 0 ? value : undefined
}

/** Amount for an edit field: exact enough to round-trip, but never "0.3333333333". */
export function amountToInput(amount: number | null): string {
  if (amount === null) return ''
  const whole = Math.floor(amount)
  for (const [fraction, label] of FRACTIONS) {
    if (label && near(amount - whole, fraction, 1e-9)) return whole > 0 ? `${whole} ${label}` : label
  }
  return String(amount)
}

export function formatTemperature(celsius: number, system: UnitSystem = 'metric'): string {
  if (system === 'metric') return `${celsius} °C`
  const f = (celsius * 9) / 5 + 32
  return `${celsius > 100 ? Math.round(f / 5) * 5 : Math.round(f)} °F`
}

/** Converts temperatures written inside step text, so text and badges always agree. */
export function localiseStepText(text: string, system: UnitSystem = 'metric'): string {
  return text.replace(/(\d+(?:\.\d+)?)\s?°?\s?C\b/g, (_, n: string) => formatTemperature(Number(n), system))
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  const h = Math.floor(s / 3600)
  const mm = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`
}

/** Reads "3:30", "1:05:00" or plain minutes ("6"). Empty is null; unreadable is undefined. */
export function parseClock(input: string): number | null | undefined {
  const text = input.trim()
  if (text === '') return null
  let seconds: number
  if (/^\d+([.,]\d+)?$/.test(text)) seconds = Math.round(Number(text.replace(',', '.')) * 60)
  else if (/^\d+:[0-5]\d(:[0-5]\d)?$/.test(text)) {
    seconds = text.split(':').reduce((total, part) => total * 60 + Number(part), 0)
  } else return undefined
  return seconds > 0 ? seconds : undefined
}

/** Local calendar date, not UTC: a late dinner should not be dated tomorrow. */
export function todayIso(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(price)
}
