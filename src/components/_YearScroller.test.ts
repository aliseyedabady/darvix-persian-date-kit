import { describe, expect, it } from 'vitest'
import { buildYearList } from './_YearScroller'

describe('buildYearList', () => {
  it('builds a padded range around center when min/max omitted', () => {
    const years = buildYearList({ centerYear: 1400, pad: 2 })
    expect(years).toEqual([1398, 1399, 1400, 1401, 1402])
  })

  it('uses explicit min/max', () => {
    expect(buildYearList({ centerYear: 1400, minYear: 1398, maxYear: 1401 })).toEqual([
      1398, 1399, 1400, 1401,
    ])
  })

  it('uses explicit years list and sorts/dedupes', () => {
    expect(
      buildYearList({
        centerYear: 1400,
        years: [1402, 1400, 1400, 1399],
      }),
    ).toEqual([1399, 1400, 1402])
  })

  it('clamps by boundMin/boundMax from minDate/maxDate', () => {
    expect(
      buildYearList({
        centerYear: 1400,
        minYear: 1390,
        maxYear: 1410,
        boundMin: 1398,
        boundMax: 1402,
      }),
    ).toEqual([1398, 1399, 1400, 1401, 1402])
  })

  it('clamps explicit years by bounds', () => {
    expect(
      buildYearList({
        centerYear: 1400,
        years: [1395, 1400, 1405],
        boundMin: 1398,
        boundMax: 1402,
      }),
    ).toEqual([1400])
  })
})
