import { describe, expect, it } from 'vitest'
import { toJalaliParts } from '../adapters/dayjsAdapter'
import {
  parseGregorianText,
  parseGregorianTextWithTime,
  parseJalaliText,
  parseJalaliTextWithTime,
} from './toGregorian'

describe('parseJalaliText', () => {
  it('parses a valid Jalali date', () => {
    const date = parseJalaliText('1403/01/01')
    expect(date).not.toBeNull()
    expect(toJalaliParts(date!)).toEqual({ jy: 1403, jm: 1, jd: 1 })
  })

  it('returns null for overflowed month/day instead of rolling over', () => {
    expect(parseJalaliText('1403/13/01')).toBeNull()
    expect(parseJalaliText('1403/12/40')).toBeNull()
    expect(parseJalaliText('1403/00/01')).toBeNull()
  })

  it('accepts loose separators and Persian digits', () => {
    const date = parseJalaliText('۱۴۰۳-۱-۱', { allowLooseSeparators: true })
    expect(date).not.toBeNull()
    expect(toJalaliParts(date!)).toEqual({ jy: 1403, jm: 1, jd: 1 })
  })
})

describe('parseJalaliTextWithTime', () => {
  it('parses date with HH:mm', () => {
    const date = parseJalaliTextWithTime('1403/01/01 14:30')
    expect(date).not.toBeNull()
    expect(toJalaliParts(date!)).toEqual({ jy: 1403, jm: 1, jd: 1 })
    expect(date!.getHours()).toBe(14)
    expect(date!.getMinutes()).toBe(30)
    expect(date!.getSeconds()).toBe(0)
  })

  it('parses date with HH:mm:ss', () => {
    const date = parseJalaliTextWithTime('1403/01/01 14:30:45', {
      timeFormat: 'HH:mm:ss',
    })
    expect(date).not.toBeNull()
    expect(date!.getSeconds()).toBe(45)
  })

  it('returns null for invalid Jalali date even when time is valid', () => {
    expect(parseJalaliTextWithTime('1403/13/01 10:00')).toBeNull()
  })
})

describe('parseGregorianText', () => {
  it('parses a valid Gregorian date at noon', () => {
    const date = parseGregorianText('2024/03/20')
    expect(date).not.toBeNull()
    expect(date!.getFullYear()).toBe(2024)
    expect(date!.getMonth()).toBe(2)
    expect(date!.getDate()).toBe(20)
    expect(date!.getHours()).toBe(12)
  })

  it('returns null for invalid Gregorian dates', () => {
    expect(parseGregorianText('2024/02/31')).toBeNull()
    expect(parseGregorianText('2024/13/01')).toBeNull()
  })
})

describe('parseGregorianTextWithTime', () => {
  it('parses Gregorian date with time', () => {
    const date = parseGregorianTextWithTime('2024/03/20 08:15')
    expect(date).not.toBeNull()
    expect(date!.getFullYear()).toBe(2024)
    expect(date!.getMonth()).toBe(2)
    expect(date!.getDate()).toBe(20)
    expect(date!.getHours()).toBe(8)
    expect(date!.getMinutes()).toBe(15)
  })

  it('falls back to date-only when no time is present', () => {
    const date = parseGregorianTextWithTime('2024/03/20')
    expect(date).not.toBeNull()
    expect(date!.getHours()).toBe(12)
  })
})
