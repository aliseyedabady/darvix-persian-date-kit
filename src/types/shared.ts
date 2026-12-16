import type * as React from 'react'

/**
 * Popover positioning options.
 */
export type PopoverConfig = {
  /**
   * Render popover in a portal (default: `true`).
   * Portals help with z-index and overflow issues, but may cause issues in SSR.
   */
  portal?: boolean
  /**
   * Gap between anchor and popover (default: `8`).
   */
  gutter?: number
  /**
   * Minimum padding from viewport edges (default: `8`).
   */
  padding?: number
  /**
   * Positioning strategy: `fixed` (default) or `absolute`.
   */
  strategy?: 'fixed' | 'absolute'
  /**
   * Preferred placements in order (default: `['bottom', 'top', 'left', 'right']`).
   */
  placements?: Array<'bottom' | 'top' | 'left' | 'right'>
  /**
   * Alignment on the cross axis (default: `'end'`).
   */
  align?: 'start' | 'center' | 'end'
}

/**
 * Which calendar the UI grid uses.
 * Values (`value` / `minDate` / `maxDate`) stay Gregorian `Date` either way.
 * - `jalali` (default): Persian / Shamsi month grid
 * - `gregorian`: civil Gregorian month grid
 */
export type CalendarSystem = 'jalali' | 'gregorian'

/**
 * Controls which years appear in the year panel (active calendar years).
 *
 * Precedence:
 * 1. `years` — explicit list
 * 2. `min` / `max` — inclusive range
 * 3. `pad` around the focused year (default `80`) when min/max omitted
 *
 * Results are still clamped by `minDate` / `maxDate` when those props are set.
 */
export type YearRangeConfig = {
  /** Explicit years to show (e.g. `[1400, 1401, 1402]`). */
  years?: number[]
  /** Inclusive minimum year. */
  min?: number
  /** Inclusive maximum year. */
  max?: number
  /**
   * When `min`/`max`/`years` are omitted, show `center ± pad` years.
   * Default: `80`.
   */
  pad?: number
  /**
   * Number of columns in the year grid. Default: `3`.
   */
  columns?: number
}

/**
 * Common props shared between date picker components.
 */
export type BasePickerProps = {
  /**
   * Minimum selectable date (Gregorian).
   */
  minDate?: Date
  /**
   * Maximum selectable date (Gregorian).
   */
  maxDate?: Date
  /**
   * Which years appear in the year picker panel.
   * Years are in the active `calendar` system (Jalali or Gregorian).
   */
  yearRange?: YearRangeConfig
  /**
   * Disable the picker.
   */
  disabled?: boolean
  /**
   * Calendar system for the month grid and default format/parse.
   * Default: `'jalali'`.
   */
  calendar?: CalendarSystem
  /**
   * Control the open state of the calendar popover (popover mode only).
   * If provided, the component becomes controlled for open/close.
   */
  open?: boolean
  /**
   * Callback when open state changes (popover mode only).
   */
  onOpenChange?: (open: boolean) => void
  /**
   * Rendering mode:
   * - `popover`: default input + popover calendar
   * - `inline`: always-visible calendar, no input
   */
  mode?: 'popover' | 'inline'
  /**
   * Theme mode for default stylesheet (default: `'light'`).
   * - `light`: force light theme regardless of OS color scheme
   * - `dark`: force dark theme regardless of OS color scheme
   * - `auto`: follow `prefers-color-scheme`
   *
   * Note: this only affects the bundled `styles.css` variables/classes.
   */
  theme?: 'light' | 'dark' | 'auto'
  /**
   * Popover positioning options (popover mode only).
   */
  popover?: PopoverConfig
  /**
   * Formats a Date for display in inputs.
   * Default: numeric Jalali `YYYY/MM/DD` (no locale month/day names).
   */
  formatValue?: (date: Date) => string
  /**
   * Parses user text into a Gregorian Date.
   * Default: parses numeric Jalali `YYYY/MM/DD` (also accepts loose separators).
   */
  parseValue?: (text: string) => Date | null
  /**
   * Weekday headers. If omitted, numeric headers are used.
   * Provide 7 items matching the calendar grid order.
   */
  weekdays?: string[]
  /**
   * Month labels (index 0 => month 1). If omitted, month numbers are shown.
   * Provide 12 items.
   */
  monthLabels?: string[]
  /**
   * Month label renderer (e.g. supply localized month name).
   * Default: `jy / jm` numeric.
   */
  renderMonthLabel?: (jy: number, jm: number) => React.ReactNode
  /**
   * When true, calendar day/year numbers and the default formatted value
   * use Persian digits (۰-۹).
   */
  persianDigits?: boolean
  /**
   * Custom trigger element that replaces the default text input control.
   * The popover anchors to this element. Click toggles open/close.
   */
  trigger?: React.ReactElement
  /**
   * Custom navigation icons for previous/next month (and year panel paging).
   */
  prevIcon?: React.ReactNode
  nextIcon?: React.ReactNode
  /**
   * Additional CSS class for the root element.
   */
  className?: string
}

/**
 * Time picker UI variant.
 * - `wheel`: scrollable columns (default)
 * - `dropdown`: editable inputs with option lists
 */
export type TimePickerVariant = 'wheel' | 'dropdown'

/**
 * Time picker configuration.
 */
export type TimePickerConfig = {
  enabled: boolean
  format?: 'HH:mm' | 'HH:mm:ss'
  defaultTime?: { hour: number; minute: number; second?: number }
  showSeconds?: boolean
  hourStep?: number
  minuteStep?: number
  secondStep?: number
  /**
   * UI variant: `wheel` (default) or `dropdown`.
   */
  variant?: TimePickerVariant
} | boolean // برای backward compatibility

/**
 * Time picker classes structure for styling customization.
 */
export type TimePickerClasses = {
  root?: string
  column?: string
  item?: string
  itemSelected?: string
  highlight?: string
  separator?: string
  label?: string
  dropdown?: string
  dropdownTrigger?: string
  dropdownInput?: string
  dropdownList?: string
  dropdownOption?: string
  dropdownOptionSelected?: string
}

/**
 * Base classes structure for styling customization.
 */
export type BasePickerClasses = {
  root?: string
  control?: string
  input?: string
  button?: string
  popover?: string
  header?: string
  navButton?: string
  monthLabel?: string
  grid?: string
  weekday?: string
  day?: string
  dayOutside?: string
  dayDisabled?: string
  dayToday?: string
  timePicker?: string
  timeColumn?: string
  timeItem?: string
  timeItemSelected?: string
  timeHighlight?: string
  timeSeparator?: string
  timeLabel?: string
  timeDropdown?: string
  timeDropdownTrigger?: string
  timeDropdownInput?: string
  timeDropdownList?: string
  timeDropdownOption?: string
  timeDropdownOptionSelected?: string
}

