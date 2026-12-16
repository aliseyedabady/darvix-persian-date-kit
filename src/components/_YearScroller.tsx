import * as React from 'react'

const ITEM_HEIGHT = 40
const DEFAULT_VISIBLE_ROWS = 4
const DEFAULT_COLUMNS = 3

export type YearScrollerProps = {
  years: number[]
  value: number
  onSelect: (year: number) => void
  isYearEnabled?: (year: number) => boolean
  formatYear: (year: number) => string
  disabled?: boolean
  /**
   * Number of year columns in the grid (default: `3`).
   */
  columns?: number
  /**
   * How many rows are visible before scrolling (default: `4`).
   */
  visibleRows?: number
}

/**
 * Scrollable year picker rendered as a multi-column grid (default 3 columns).
 */
export function YearScroller(props: YearScrollerProps) {
  const {
    years,
    value,
    onSelect,
    isYearEnabled,
    formatYear,
    disabled = false,
    columns = DEFAULT_COLUMNS,
    visibleRows = DEFAULT_VISIBLE_ROWS,
  } = props

  const scrollerRef = React.useRef<HTMLDivElement>(null)
  const activeRef = React.useRef<HTMLButtonElement>(null)
  const colCount = Math.max(1, Math.floor(columns) || DEFAULT_COLUMNS)

  React.useEffect(() => {
    const el = activeRef.current
    const scroller = scrollerRef.current
    if (!el || !scroller) return
    const top =
      el.offsetTop - scroller.clientHeight / 2 + el.clientHeight / 2
    scroller.scrollTo({ top: Math.max(0, top), behavior: 'auto' })
  }, [value, years, colCount])

  if (years.length === 0) return null

  return (
    <div className="dvx-pdp__yearPanel" role="listbox" aria-label="Choose year">
      <div
        ref={scrollerRef}
        className="dvx-pdp__yearScroller"
        style={{
          height: ITEM_HEIGHT * visibleRows,
          gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
        }}
      >
        {years.map((year) => {
          const enabled = isYearEnabled ? isYearEnabled(year) : true
          const isActive = year === value
          return (
            <button
              key={year}
              ref={isActive ? activeRef : undefined}
              type="button"
              role="option"
              aria-selected={isActive}
              className={
                isActive
                  ? 'dvx-pdp__yearItem dvx-pdp__yearItem--active'
                  : 'dvx-pdp__yearItem'
              }
              disabled={disabled || !enabled}
              onClick={() => onSelect(year)}
              style={{ height: ITEM_HEIGHT }}
            >
              {formatYear(year)}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export type BuildYearListOptions = {
  centerYear: number
  /**
   * Explicit year list in the active calendar. When set, min/max/pad are ignored
   * (still clamped by `boundMin` / `boundMax` when provided).
   */
  years?: number[]
  minYear?: number
  maxYear?: number
  /** Years before/after center when no min/max (default 80). */
  pad?: number
  /** Hard lower bound (e.g. from `minDate`). */
  boundMin?: number
  /** Hard upper bound (e.g. from `maxDate`). */
  boundMax?: number
}

/** Build the year list shown in the year panel. */
export function buildYearList(options: BuildYearListOptions): number[] {
  const pad = options.pad ?? 80

  let years: number[]
  if (options.years && options.years.length > 0) {
    years = Array.from(new Set(options.years.map((y) => Math.trunc(y)))).sort(
      (a, b) => a - b,
    )
  } else {
    let start = options.minYear ?? options.centerYear - pad
    let end = options.maxYear ?? options.centerYear + pad
    if (start > end) {
      const tmp = start
      start = end
      end = tmp
    }
    years = []
    for (let y = start; y <= end; y++) years.push(y)
  }

  const { boundMin, boundMax } = options
  if (boundMin !== undefined || boundMax !== undefined) {
    years = years.filter((y) => {
      if (boundMin !== undefined && y < boundMin) return false
      if (boundMax !== undefined && y > boundMax) return false
      return true
    })
  }

  return years
}
