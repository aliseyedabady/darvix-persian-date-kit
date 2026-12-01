import * as React from 'react'
import { createPortal } from 'react-dom'
import { formatTime, parseTime, setTime } from '../utils/timeUtils'
import { usePopoverPosition } from '../utils/usePopoverPosition'
import type { PopoverConfig, TimePickerClasses, TimePickerVariant } from '../types/shared'
import { TimePicker } from './_TimePicker'

const TIME_BASE = new Date(2000, 0, 1, 0, 0, 0, 0)

export type PersianTimePickerClasses = TimePickerClasses & {
  root?: string
  control?: string
  input?: string
  button?: string
  popover?: string
  clearButton?: string
}

export type PersianTimePickerProps = {
  /**
   * Controlled time value as `"HH:mm"` or `"HH:mm:ss"` (depending on `format`).
   * Prefer string values for form/API fields (attendance, shifts, …).
   */
  value: string | null
  onChange: (value: string | null) => void
  /**
   * Output / display format. Default: `'HH:mm'`
   */
  format?: 'HH:mm' | 'HH:mm:ss'
  /**
   * - `inline`: picker is always visible (best for tables / dense forms)
   * - `popover`: text input + popover panel
   *
   * Default: `'inline'`
   */
  mode?: 'inline' | 'popover'
  /**
   * UI variant for the picker controls.
   * - `dropdown`: compact editable fields (default — good for tables)
   * - `wheel`: iOS-style scroll columns
   */
  variant?: TimePickerVariant
  /**
   * Show hour/minute labels under controls. Default: `true` for wheel, `false` for dropdown.
   */
  showLabels?: boolean
  /**
   * Compact density for table cells / dense UIs.
   */
  compact?: boolean
  hourStep?: number
  minuteStep?: number
  secondStep?: number
  /**
   * Used when `value` is null and the user opens/changes the picker.
   */
  defaultTime?: { hour: number; minute: number; second?: number }
  disabled?: boolean
  placeholder?: string
  clearable?: boolean
  /**
   * When `value` is empty and the picker is enabled, write `defaultTime` into
   * the controlled state once so the UI default is not "display-only".
   * Default: `true`
   */
  commitDefaultWhenEmpty?: boolean
  theme?: 'light' | 'dark' | 'auto'
  popover?: PopoverConfig
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  classes?: PersianTimePickerClasses
}

function cx(...parts: Array<string | undefined | false>) {
  return parts.filter(Boolean).join(' ')
}

function timeStringToDate(
  value: string | null,
  fallback: { hour: number; minute: number; second?: number }
): Date {
  const parsed = value ? parseTime(value) : null
  if (parsed) {
    return setTime(TIME_BASE, parsed.hour, parsed.minute, parsed.second ?? 0)
  }
  return setTime(
    TIME_BASE,
    fallback.hour,
    fallback.minute,
    fallback.second ?? 0
  )
}

function dateToTimeString(date: Date, format: 'HH:mm' | 'HH:mm:ss'): string {
  return formatTime(date, format)
}

export function PersianTimePicker(props: PersianTimePickerProps) {
  const {
    value,
    onChange,
    format = 'HH:mm',
    mode = 'inline',
    variant = 'dropdown',
    showLabels,
    compact = false,
    hourStep = 1,
    minuteStep = 1,
    secondStep = 1,
    defaultTime = { hour: 8, minute: 0 },
    disabled = false,
    placeholder = format === 'HH:mm:ss' ? 'HH:mm:ss' : 'HH:mm',
    clearable = false,
    commitDefaultWhenEmpty = true,
    theme = 'light',
    popover,
    open: openProp,
    onOpenChange,
    className,
    classes,
  } = props

  const resolvedShowLabels =
    showLabels ?? (variant === 'wheel' ? true : !compact)

  const rootRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const popoverRef = React.useRef<HTMLDivElement>(null)
  const [openUncontrolled, setOpenUncontrolled] = React.useState(false)
  const [text, setText] = React.useState(value ?? '')
  const [mounted, setMounted] = React.useState(false)
  const isEditingRef = React.useRef(false)
  const wasDisabledRef = React.useRef(disabled)
  const onChangeRef = React.useRef(onChange)
  onChangeRef.current = onChange

  const open = mode === 'inline' ? true : openProp ?? openUncontrolled
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (mode === 'inline') return
      onOpenChange?.(next)
      if (openProp === undefined) setOpenUncontrolled(next)
    },
    [mode, onOpenChange, openProp]
  )

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    if (!isEditingRef.current) {
      setText(value ?? '')
    }
  }, [value])

  // Keep controlled state in sync with the visible default clock.
  React.useEffect(() => {
    const previouslyDisabled = wasDisabledRef.current
    wasDisabledRef.current = disabled

    if (!commitDefaultWhenEmpty || disabled) return
    if (value != null && String(value).trim() !== '') return

    const mountedWhileEnabled = !previouslyDisabled && !disabled
    const justEnabled = previouslyDisabled && !disabled
    if (!mountedWhileEnabled && !justEnabled) return

    const next = dateToTimeString(
      setTime(
        TIME_BASE,
        defaultTime.hour,
        defaultTime.minute,
        defaultTime.second ?? 0
      ),
      format
    )
    onChangeRef.current(next)
  }, [
    commitDefaultWhenEmpty,
    disabled,
    value,
    format,
    defaultTime.hour,
    defaultTime.minute,
    defaultTime.second,
  ])

  const dateValue = React.useMemo(
    () => timeStringToDate(value, defaultTime),
    [value, defaultTime.hour, defaultTime.minute, defaultTime.second]
  )

  const usePortal = popover?.portal ?? true
  const { style: popoverStyle } = usePopoverPosition(
    mode === 'popover' && open,
    inputRef,
    popoverRef,
    {
      gutter: popover?.gutter,
      padding: popover?.padding,
      strategy: popover?.strategy,
      placements: popover?.placements,
      align: popover?.align ?? 'start',
    }
  )

  React.useEffect(() => {
    if (mode !== 'popover' || !open || disabled) return
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node
      if (rootRef.current?.contains(target)) return
      if (popoverRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [mode, open, disabled, setOpen])

  function emitDate(next: Date) {
    onChange(dateToTimeString(next, format))
  }

  function commitFromText(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed) {
      onChange(null)
      setText('')
      return
    }
    const parsed = parseTime(trimmed)
    if (!parsed) {
      setText(value ?? '')
      return
    }
    const next = setTime(
      TIME_BASE,
      parsed.hour,
      parsed.minute,
      format === 'HH:mm:ss' ? parsed.second ?? 0 : 0
    )
    const formatted = dateToTimeString(next, format)
    onChange(formatted)
    setText(formatted)
  }

  const themeClass =
    theme === 'dark'
      ? 'dvx-pdp--dark'
      : theme === 'auto'
        ? 'dvx-pdp--auto'
        : 'dvx-pdp--light'

  const pickerUi = (
    <TimePicker
      value={dateValue}
      onChange={emitDate}
      format={format}
      showSeconds={format === 'HH:mm:ss'}
      hourStep={hourStep}
      minuteStep={minuteStep}
      secondStep={secondStep}
      variant={variant}
      showLabels={resolvedShowLabels}
      standalone
      disabled={disabled}
      defaultTime={defaultTime}
      classes={{
        column: classes?.column,
        item: classes?.item,
        itemSelected: classes?.itemSelected,
        highlight: classes?.highlight,
        separator: classes?.separator,
        label: classes?.label,
        dropdown: classes?.dropdown,
        dropdownTrigger: classes?.dropdownTrigger,
        dropdownInput: classes?.dropdownInput,
        dropdownList: classes?.dropdownList,
        dropdownOption: classes?.dropdownOption,
        dropdownOptionSelected: classes?.dropdownOptionSelected,
      }}
    />
  )

  return (
    <div
      ref={rootRef}
      className={cx(
        'dvx-pdp',
        'dvx-ptp',
        themeClass,
        mode === 'inline' && 'dvx-pdp--inline',
        compact && 'dvx-ptp--compact',
        className,
        classes?.root
      )}
      dir="rtl"
    >
      {mode === 'inline' ? (
        pickerUi
      ) : (
        <>
          <div className={cx('dvx-pdp__control', classes?.control)}>
            <input
              ref={inputRef}
              className={cx('dvx-pdp__input', classes?.input)}
              disabled={disabled}
              placeholder={placeholder}
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              value={text}
              dir="ltr"
              onChange={(e) => {
                setText(e.target.value)
                isEditingRef.current = true
              }}
              onClick={() => {
                if (!open) setOpen(true)
              }}
              onFocus={() => {
                isEditingRef.current = true
                if (!open) setOpen(true)
              }}
              onBlur={() => {
                isEditingRef.current = false
                commitFromText(text)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitFromText(text)
                  setOpen(false)
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setText(value ?? '')
                  setOpen(false)
                }
              }}
              aria-haspopup="dialog"
              aria-expanded={open}
            />
            {clearable && value && !disabled ? (
              <button
                type="button"
                className={cx('dvx-pdp__button', classes?.clearButton)}
                aria-label="پاک کردن زمان"
                onClick={() => {
                  onChange(null)
                  setText('')
                }}
              >
                ×
              </button>
            ) : (
              <button
                type="button"
                className={cx('dvx-pdp__button', classes?.button)}
                disabled={disabled}
                aria-label="انتخاب زمان"
                onClick={() => setOpen(!open)}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.4 3.2 1.9-.8 1.3L11 13V7h2v5.4Z"
                  />
                </svg>
              </button>
            )}
          </div>

          {open
            ? usePortal && mounted
              ? createPortal(
                  <div
                    ref={popoverRef}
                    className={cx(
                      'dvx-pdp',
                      'dvx-ptp',
                      'dvx-pdp__popover',
                      'dvx-pdp__popover--portal',
                      themeClass,
                      compact && 'dvx-ptp--compact',
                      classes?.popover
                    )}
                    data-dvx-timepicker-popover=""
                    dir="rtl"
                    style={{ ...popoverStyle, right: 'auto', bottom: 'auto' }}
                    role="dialog"
                    aria-modal="false"
                  >
                    {pickerUi}
                  </div>,
                  document.body
                )
              : (
                  <div
                    ref={popoverRef}
                    className={cx(
                      'dvx-pdp__popover',
                      compact && 'dvx-ptp--compact',
                      classes?.popover
                    )}
                    style={{ ...popoverStyle, right: 'auto', bottom: 'auto' }}
                    role="dialog"
                    aria-modal="false"
                  >
                    {pickerUi}
                  </div>
                )
            : null}
        </>
      )}
    </div>
  )
}
