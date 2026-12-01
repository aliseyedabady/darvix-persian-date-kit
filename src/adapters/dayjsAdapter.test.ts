import { describe, expect, it } from 'vitest'
import {
  formatJalali,
  fromJalaliParts,
  getJalaliMonthDayCount,
  isJalaliLeapYear,
  toJalaliParts,
} from './dayjsAdapter'

describe('fromJalaliParts', () => {
  it('converts a valid Jalali date to local noon', () => {
    const date = fromJalaliParts({ jy: 1403, jm: 1, jd: 1 })
    expect(date.getHours()).toBe(12)
    expect(date.getMinutes()).toBe(0)
    expect(date.getFullYear()).toBe(2024)
    expect(date.getMonth()).toBe(2)
    expect(date.getDate()).toBe(20)
  })

  it('rejects out-of-range month', () => {
    expect(() => fromJalaliParts({ jy: 1403, jm: 13, jd: 1 })).toThrow(
      /Invalid Jalali date parts/,
    )
    expect(() => fromJalaliParts({ jy: 1403, jm: 0, jd: 1 })).toThrow(
      /Invalid Jalali date parts/,
    )
  })

  it('rejects overflowed day without silently rolling over', () => {
    expect(() => fromJalaliParts({ jy: 1403, jm: 12, jd: 40 })).toThrow(
      /Invalid Jalali date parts/,
    )
    expect(() => fromJalaliParts({ jy: 1403, jm: 7, jd: 31 })).toThrow(
      /Invalid Jalali date parts/,
    )
  })

  it('accepts Esfand 30 in a leap year', () => {
    expect(isJalaliLeapYear(1403)).toBe(true)
    expect(getJalaliMonthDayCount(1403, 12)).toBe(30)
    const date = fromJalaliParts({ jy: 1403, jm: 12, jd: 30 })
    expect(date.getFullYear()).toBe(2025)
    expect(date.getMonth()).toBe(2)
    expect(date.getDate()).toBe(20)
  })

  it('rejects Esfand 30 in a non-leap year', () => {
    expect(isJalaliLeapYear(1402)).toBe(false)
    expect(() => fromJalaliParts({ jy: 1402, jm: 12, jd: 30 })).toThrow(
      /Invalid Jalali date parts/,
    )
  })
})

describe('toJalaliParts / formatJalali', () => {
  it('formats Nowruz 1403', () => {
    const parts = toJalaliParts(new Date(2024, 2, 20, 12, 0, 0, 0))
    expect(parts).toEqual({ jy: 1403, jm: 1, jd: 1 })
    expect(formatJalali(parts)).toBe('1403/01/01')
  })
})
