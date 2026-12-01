import { fromJalaliParts, type JalaliParts } from '../adapters/dayjsAdapter'
import { toLatinDigits } from './digits'

export type ParseJalaliTextOptions = {
  /**
   * Accept `YYYY/MM/DD` or `YYYY-MM-DD` (any non-digit separator).
   */
  allowLooseSeparators?: boolean
}

function onlyDigitsOrSep(text: string) {
  return text.replace(/[^\d]+/g, '-')
}

export function toGregorian(parts: JalaliParts): Date {
  return fromJalaliParts(parts)
}

export function parseJalaliText(text: string, opts: ParseJalaliTextOptions = {}): Date | null {
  const cleaned = toLatinDigits(text.trim())
  if (!cleaned) return null

  const normalized = opts.allowLooseSeparators ? onlyDigitsOrSep(cleaned) : cleaned
  const m = normalized.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (!m) return null

  const jy = Number(m[1])
  const jm = Number(m[2])
  const jd = Number(m[3])

  try {
    return fromJalaliParts({ jy, jm, jd })
  } catch {
    return null
  }
}

/**
 * Parses Gregorian `YYYY/MM/DD` (or loose separators) into a local Date at noon.
 */
export function parseGregorianText(
  text: string,
  opts: ParseJalaliTextOptions = {},
): Date | null {
  const cleaned = toLatinDigits(text.trim())
  if (!cleaned) return null

  const normalized = opts.allowLooseSeparators ? onlyDigitsOrSep(cleaned) : cleaned
  const m = normalized.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (!m) return null

  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const date = new Date(year, month - 1, day, 12, 0, 0, 0)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

export function formatGregorianDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}/${m}/${d}`
}

export type ParseJalaliTextWithTimeOptions = ParseJalaliTextOptions & {
  /**
   * Expected time format: 'HH:mm' or 'HH:mm:ss'
   */
  timeFormat?: 'HH:mm' | 'HH:mm:ss'
}

function extractTimeParts(
  cleaned: string,
  timeFormat: 'HH:mm' | 'HH:mm:ss',
): { datePart: string; hour: number; minute: number; second: number } | null {
  const timePattern =
    timeFormat === 'HH:mm:ss' ? /(\d{1,2}):(\d{1,2}):(\d{1,2})/ : /(\d{1,2}):(\d{1,2})/
  const timeMatch = cleaned.match(timePattern)
  if (!timeMatch || timeMatch.index === undefined) return null

  const hour = Number(timeMatch[1])
  const minute = Number(timeMatch[2])
  const second = timeFormat === 'HH:mm:ss' ? Number(timeMatch[3]) : 0

  if (hour < 0 || hour > 23) return null
  if (minute < 0 || minute > 59) return null
  if (second < 0 || second > 59) return null

  return {
    datePart: cleaned.substring(0, timeMatch.index).trim(),
    hour,
    minute,
    second,
  }
}

/**
 * Parses Jalali date text with optional time component.
 * Supports formats like "1403/10/15 14:30" or "1403/10/15 14:30:45"
 */
export function parseJalaliTextWithTime(
  text: string,
  opts: ParseJalaliTextWithTimeOptions = {}
): Date | null {
  const cleaned = toLatinDigits(text.trim())
  if (!cleaned) return null

  const timeFormat = opts.timeFormat ?? 'HH:mm'
  const timeParts = extractTimeParts(cleaned, timeFormat)

  if (timeParts) {
    const normalized = opts.allowLooseSeparators
      ? onlyDigitsOrSep(timeParts.datePart)
      : timeParts.datePart
    const dateMatch = normalized.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
    if (!dateMatch) return null

    const jy = Number(dateMatch[1])
    const jm = Number(dateMatch[2])
    const jd = Number(dateMatch[3])

    try {
      const date = fromJalaliParts({ jy, jm, jd })
      date.setHours(timeParts.hour, timeParts.minute, timeParts.second, 0)
      return date
    } catch {
      return null
    }
  }

  // Fallback to date-only parsing
  return parseJalaliText(text, opts)
}

export type ParseGregorianTextWithTimeOptions = ParseJalaliTextOptions & {
  /**
   * Expected time format: 'HH:mm' or 'HH:mm:ss'
   */
  timeFormat?: 'HH:mm' | 'HH:mm:ss'
}

/**
 * Parses Gregorian date text with optional time component.
 * Supports formats like "2024/03/20 14:30" or "2024/03/20 14:30:45"
 */
export function parseGregorianTextWithTime(
  text: string,
  opts: ParseGregorianTextWithTimeOptions = {},
): Date | null {
  const cleaned = toLatinDigits(text.trim())
  if (!cleaned) return null

  const timeFormat = opts.timeFormat ?? 'HH:mm'
  const timeParts = extractTimeParts(cleaned, timeFormat)

  if (timeParts) {
    const date = parseGregorianText(timeParts.datePart, opts)
    if (!date) return null
    date.setHours(timeParts.hour, timeParts.minute, timeParts.second, 0)
    return date
  }

  return parseGregorianText(text, opts)
}


