import dayjs from 'dayjs'
import jalalidayImport from 'jalaliday/dayjs'

// CJS/ESM interop: some resolvers expose the plugin on `.default`.
const jalaliday =
  typeof jalalidayImport === 'function'
    ? jalalidayImport
    : (jalalidayImport as { default: typeof jalalidayImport }).default

dayjs.extend(jalaliday)

export type JalaliParts = { jy: number; jm: number; jd: number }

export type FormatJalaliOptions = {
  separator?: string
}

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function pad4(n: number) {
  return String(n).padStart(4, '0')
}

/**
 * Jalali leap-year detection (jalaali-js / jalaliday `jalCal` algorithm).
 * `leap === 0` means the year is leap (Esfand has 30 days).
 */
const JALALI_BREAKS: number[] = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192,
  2262, 2324, 2394, 2456, 3178,
]

function div(a: number, b: number) {
  return ~~(a / b)
}

function mod(a: number, b: number) {
  return a - ~~(a / b) * b
}

export function isJalaliLeapYear(jy: number): boolean {
  const bl = JALALI_BREAKS.length
  let jp = JALALI_BREAKS[0]!
  let jump = 0
  let n = 0

  if (jy < jp || jy >= JALALI_BREAKS[bl - 1]!) {
    throw new Error(`Invalid Jalali year: ${jy}`)
  }

  for (let i = 1; i < bl; i += 1) {
    const jm = JALALI_BREAKS[i]!
    jump = jm - jp
    if (jy < jm) break
    jp = jm
  }

  n = jy - jp
  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33
  }

  let leap = mod(mod(n + 1, 33) - 1, 4)
  if (leap === -1) leap = 4
  return leap === 0
}

export function getJalaliMonthDayCount(jy: number, jm: number): number {
  if (jm <= 6) return 31
  if (jm <= 11) return 30
  return isJalaliLeapYear(jy) ? 30 : 29
}

export function toJalaliParts(gregorian: Date): JalaliParts {
  const d = dayjs(gregorian).calendar('jalali')
  return { jy: d.year(), jm: d.month() + 1, jd: d.date() }
}

export function fromJalaliParts(parts: JalaliParts): Date {
  const { jy, jm, jd } = parts

  // Reject out-of-range month/day before dayjs can overflow into adjacent months.
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) {
    throw new Error(`Invalid Jalali date parts: ${jy}-${jm}-${jd}`)
  }
  if (jm < 1 || jm > 12 || jd < 1) {
    throw new Error(`Invalid Jalali date parts: ${pad4(jy)}-${pad2(jm)}-${pad2(jd)}`)
  }

  const maxDay = getJalaliMonthDayCount(jy, jm)
  if (jd > maxDay) {
    throw new Error(`Invalid Jalali date parts: ${pad4(jy)}-${pad2(jm)}-${pad2(jd)}`)
  }

  const ymd = `${pad4(jy)}-${pad2(jm)}-${pad2(jd)}`
  const d = dayjs(ymd, { jalali: true }).calendar('gregory').startOf('day')

  // If parsing fails, dayjs returns an invalid date; surface it early.
  if (!d.isValid()) {
    throw new Error(`Invalid Jalali date parts: ${ymd}`)
  }

  const date = d.toDate()
  // Use noon local time so the calendar day is stable across timezones and DST.
  // Otherwise date-only parsing can be interpreted as UTC midnight and show as
  // the previous day in timezones behind UTC (e.g. Americas).
  date.setHours(12, 0, 0, 0)
  return date
}

export function formatJalali(parts: JalaliParts, opts: FormatJalaliOptions = {}): string {
  const sep = opts.separator ?? '/'
  return `${pad4(parts.jy)}${sep}${pad2(parts.jm)}${sep}${pad2(parts.jd)}`
}
