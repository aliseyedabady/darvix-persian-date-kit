import { describe, expect, it } from 'vitest'
import {
  buildGregorianMonthGrid,
  buildJalaliMonthGrid,
  getJalaliMonthLength,
} from './calendarGrid'

describe('getJalaliMonthLength', () => {
  it('returns 30 for Esfand in leap year 1403', () => {
    expect(getJalaliMonthLength(1403, 12)).toBe(30)
  })

  it('returns 29 for Esfand in non-leap year 1402', () => {
    expect(getJalaliMonthLength(1402, 12)).toBe(29)
  })

  it('returns 31 for Farvardin', () => {
    expect(getJalaliMonthLength(1403, 1)).toBe(31)
  })
})

describe('buildJalaliMonthGrid', () => {
  it('builds a grid containing Farvardin 1403 days', () => {
    const grid = buildJalaliMonthGrid({ jy: 1403, jm: 1 })
    const days = grid.flat().filter((cell) => cell.inCurrentMonth)
    expect(days).toHaveLength(31)
    expect(days[0]?.jalali).toEqual({ jy: 1403, jm: 1, jd: 1 })
    expect(days.at(-1)?.jalali).toEqual({ jy: 1403, jm: 1, jd: 31 })
  })
})

describe('buildGregorianMonthGrid', () => {
  it('builds a grid containing March 2024 days', () => {
    const grid = buildGregorianMonthGrid({ year: 2024, month: 3 })
    const days = grid.flat().filter((cell) => cell.inCurrentMonth)
    expect(days).toHaveLength(31)
    expect(days[0]?.gregorian.getDate()).toBe(1)
    expect(days.at(-1)?.gregorian.getDate()).toBe(31)
  })
})
