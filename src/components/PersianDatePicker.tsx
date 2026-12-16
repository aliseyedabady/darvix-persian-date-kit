import * as React from "react";
import { createPortal } from "react-dom";
import { toJalali, formatJalaliWithTime } from "../utils/toJalali";
import {
  formatGregorianDate,
  parseGregorianText,
  parseGregorianTextWithTime,
  parseJalaliText,
  parseJalaliTextWithTime,
} from "../utils/toGregorian";
import {
  addDays,
  addGregorianMonths,
  addJalaliMonths,
  buildGregorianMonthGrid,
  buildJalaliMonthGrid,
  compareDays,
  getGregorianMonthLength,
  isSameDay,
  isWithinRange,
  type CalendarDayCell,
} from "../utils/calendarGrid";
import { fromJalaliParts, toJalaliParts } from "../adapters/dayjsAdapter";
import { toPersianDigits } from "../utils/digits";
import { usePopoverPosition } from "../utils/usePopoverPosition";
import { TimePicker } from "./_TimePicker";
import { YearScroller, buildYearList } from "./_YearScroller";
import { setTime } from "../utils/timeUtils";
import type {
  BasePickerProps,
  BasePickerClasses,
  CalendarSystem,
  TimePickerConfig,
} from "../types/shared";

export type PersianDatePickerClasses = Partial<
  BasePickerClasses & {
    daySelected: string;
  }
>;

export type PersianDatePickerProps = BasePickerProps & {
  value: Date | null | Date[];
  onChange: (date: Date | null | Date[]) => void;
  placeholder?: string;
  multiple?: boolean;
  maxSelections?: number;
  timePicker?: TimePickerConfig;
  classes?: PersianDatePickerClasses;
  /**
   * Show/hide the calendar button (default: `true`).
   */
  showCalendarButton?: boolean;
  /**
   * Custom calendar icon. If not provided, default calendar icon is used.
   */
  calendarIcon?: React.ReactNode;
};

function cx(...parts: Array<string | undefined | false>) {
  return parts.filter(Boolean).join(" ");
}

function defaultFormatValue(
  date: Date,
  calendar: CalendarSystem,
  timeConfig?: { enabled: boolean; format?: "HH:mm" | "HH:mm:ss" }
) {
  if (calendar === "gregorian") {
    const datePart = formatGregorianDate(date);
    if (!timeConfig?.enabled) return datePart;
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    if (timeConfig.format === "HH:mm:ss") {
      const ss = String(date.getSeconds()).padStart(2, "0");
      return `${datePart} ${hh}:${mm}:${ss}`;
    }
    return `${datePart} ${hh}:${mm}`;
  }
  if (timeConfig?.enabled) {
    return formatJalaliWithTime(date, timeConfig.format);
  }
  return toJalali(date).formatted;
}

function defaultParseValue(
  text: string,
  calendar: CalendarSystem,
  timeConfig?: { enabled: boolean; format?: "HH:mm" | "HH:mm:ss" }
) {
  if (calendar === "gregorian") {
    if (timeConfig?.enabled) {
      return parseGregorianTextWithTime(text, {
        allowLooseSeparators: true,
        timeFormat: timeConfig.format,
      });
    }
    return parseGregorianText(text, { allowLooseSeparators: true });
  }
  if (timeConfig?.enabled) {
    return parseJalaliTextWithTime(text, {
      allowLooseSeparators: true,
      timeFormat: timeConfig.format,
    });
  }
  return parseJalaliText(text, { allowLooseSeparators: true });
}

function normalizeInputValue(
  next: Date,
  minDate?: Date,
  maxDate?: Date
): Date | null {
  if (!isWithinRange(next, minDate, maxDate)) return null;
  return next;
}

/** View month: year/month in the active calendar (jy/jm names kept for jalali). */
function getInitialViewMonth(
  value: Date | null,
  calendar: CalendarSystem
): { jy: number; jm: number } {
  const base = value ?? new Date();
  if (calendar === "gregorian") {
    return { jy: base.getFullYear(), jm: base.getMonth() + 1 };
  }
  const p = toJalaliParts(base);
  return { jy: p.jy, jm: p.jm };
}

function getToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function PersianDatePicker(props: PersianDatePickerProps) {
  const {
    value,
    onChange,
    minDate,
    maxDate,
    disabled,
    placeholder,
    open: openProp,
    onOpenChange,
    mode = "popover",
    calendar = "jalali",
    theme = "light",
    popover,
    multiple = false,
    maxSelections,
    timePicker,
    formatValue,
    parseValue,
    weekdays,
    monthLabels,
    renderMonthLabel,
    persianDigits = false,
    yearRange,
    trigger,
    prevIcon,
    nextIcon,
    showCalendarButton = false,
    calendarIcon,
    className,
    classes,
  } = props;

  const isGregorian = calendar === "gregorian";

  const formatNum = React.useCallback(
    (value: string | number) =>
      persianDigits ? toPersianDigits(value) : String(value),
    [persianDigits]
  );

  // Disable time picker in multiple mode
  const effectiveTimePicker = multiple ? undefined : timePicker;

  // Normalize timePicker config
  const timeConfig = React.useMemo(() => {
    if (multiple) return { enabled: false };
    if (typeof effectiveTimePicker === 'boolean') {
      return effectiveTimePicker ? { enabled: true } : { enabled: false };
    }
    return effectiveTimePicker ?? { enabled: false };
  }, [effectiveTimePicker, multiple]);

  // Create formatValue and parseValue with timeConfig
  const effectiveFormatValue = React.useCallback(
    (date: Date) => {
      if (formatValue) {
        return formatValue(date);
      }
      const formatted = defaultFormatValue(date, calendar, timeConfig);
      return persianDigits ? toPersianDigits(formatted) : formatted;
    },
    [calendar, formatValue, persianDigits, timeConfig]
  );

  const effectiveParseValue = React.useCallback(
    (text: string) => {
      if (parseValue) {
        return parseValue(text);
      }
      return defaultParseValue(text, calendar, timeConfig);
    },
    [calendar, parseValue, timeConfig]
  );

  const themeClass =
    theme === "dark"
      ? "dvx-pdp--theme-dark"
      : theme === "auto"
      ? "dvx-pdp--theme-auto"
      : undefined;

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const calendarRef = React.useRef<HTMLDivElement | null>(null);
  const isEditingRef = React.useRef(false);
  const [mounted, setMounted] = React.useState(false);
  const anchorRef = trigger ? triggerRef : inputRef;

  const [openUncontrolled, setOpenUncontrolled] = React.useState(false);
  const open = mode === "inline" ? true : openProp ?? openUncontrolled;

  const setOpen = React.useCallback(
    (next: boolean) => {
      onOpenChange?.(next);
      if (mode === "inline") return;
      if (openProp === undefined) setOpenUncontrolled(next);
    },
    [mode, onOpenChange, openProp]
  );

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const getInitialDate = React.useCallback(() => {
    if (multiple) {
      return Array.isArray(value) && value.length > 0 ? value[0] : getToday();
    }
    return (value as Date | null) ?? getToday();
  }, [value, multiple]);

  const [viewMonth, setViewMonth] = React.useState(() =>
    getInitialViewMonth(getInitialDate(), calendar)
  );
  const [focusedDate, setFocusedDate] = React.useState<Date>(() => {
    return getInitialDate();
  });
  // Format value for display
  const formatValueForDisplay = React.useCallback((val: Date | null | Date[]) => {
    if (multiple) {
      const dates = Array.isArray(val) ? val : [];
      if (dates.length === 0) return "";
      if (dates.length === 1) return effectiveFormatValue(dates[0]);
      if (dates.length <= 3) {
        return dates.map(d => effectiveFormatValue(d)).join(", ");
      }
      return `${dates.length} روز انتخاب شده`;
    }
    return val ? effectiveFormatValue(val as Date) : "";
  }, [multiple, effectiveFormatValue]);

  const [text, setText] = React.useState<string>(() =>
    formatValueForDisplay(value)
  );
  const [panel, setPanel] = React.useState<"days" | "years" | "months">("days");
  const [pendingYear, setPendingYear] = React.useState<number>(
    () => getInitialViewMonth(getInitialDate(), calendar).jy
  );

  // Keep input text in sync with controlled value (unless the user is actively editing).
  React.useEffect(() => {
    if (isEditingRef.current) return;
    setText(formatValueForDisplay(value));
    // For multiple mode, use first date or today for view month
    const anchorDate = multiple
      ? (Array.isArray(value) && value.length > 0 ? value[0] : getToday())
      : (value as Date | null) ?? getToday();
    setViewMonth(getInitialViewMonth(anchorDate, calendar));
    setFocusedDate(anchorDate);
    const jy = getInitialViewMonth(anchorDate, calendar).jy;
    setPendingYear(jy);
  }, [value, formatValueForDisplay, multiple, calendar]);

  // Close on outside click (SSR-safe because effect only runs on client).
  React.useEffect(() => {
    if (mode !== "popover") return;
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const root = rootRef.current;
      const pop = popoverRef.current;
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (root?.contains(target)) return;
      if (pop?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [mode, open, setOpen]);

  // Focus calendar container when opened so arrow keys work immediately.
  React.useEffect(() => {
    if (!open) return;
    calendarRef.current?.focus();
  }, [open]);

  const popoverOpts = popover ?? {};
  const usePortal = popoverOpts.portal ?? true;
  const { style: popoverStyle } = usePopoverPosition(
    mode === "popover" && open,
    anchorRef,
    popoverRef,
    {
      gutter: popoverOpts.gutter,
      padding: popoverOpts.padding,
      // If we're not using a portal, `absolute` would require offset-parent math.
      // Force `fixed` so we can clamp reliably to the viewport.
      strategy: usePortal ? popoverOpts.strategy : "fixed",
      placements: popoverOpts.placements,
      align: popoverOpts.align ?? "end",
    }
  );

  const monthLabel = React.useMemo(() => {
    if (renderMonthLabel) return renderMonthLabel(viewMonth.jy, viewMonth.jm);
    if (monthLabels && monthLabels.length === 12) {
      const m = monthLabels[viewMonth.jm - 1] ?? formatNum(viewMonth.jm);
      return `${m} ${formatNum(viewMonth.jy)}`;
    }
    return `${formatNum(viewMonth.jy)} / ${formatNum(viewMonth.jm)}`;
  }, [formatNum, monthLabels, renderMonthLabel, viewMonth.jm, viewMonth.jy]);

  const weekdayLabels = React.useMemo(() => {
    if (weekdays && weekdays.length === 7) return weekdays;
    // Default to numeric headers to avoid hardcoded locale strings.
    return ["1", "2", "3", "4", "5", "6", "7"];
  }, [weekdays]);

  const grid = React.useMemo(
    () =>
      isGregorian
        ? buildGregorianMonthGrid({
            year: viewMonth.jy,
            month: viewMonth.jm,
            weekStartsOn: 0,
          })
        : buildJalaliMonthGrid({
            jy: viewMonth.jy,
            jm: viewMonth.jm,
            weekStartsOn: 6,
          }),
    [isGregorian, viewMonth.jm, viewMonth.jy]
  );

  // Normalize value for single/multiple mode
  const selectedDates = React.useMemo((): Date[] => {
    if (multiple) {
      return Array.isArray(value) ? value : [];
    }
    return value ? [value as Date] : [];
  }, [value, multiple]);

  const selected = multiple ? null : (value as Date | null) ?? null;
  const today = React.useMemo(() => getToday(), []);

  function setViewByAnchor(anchor: Date) {
    setViewMonth(getInitialViewMonth(anchor, calendar));
  }

  function openCalendar() {
    if (disabled) return;
    setOpen(true);
    const anchor = multiple
      ? (selectedDates.length > 0 ? selectedDates[0] : focusedDate ?? today)
      : (selected ?? focusedDate ?? today);
    setViewByAnchor(anchor);
    setPanel("days");
    const jy = getInitialViewMonth(anchor, calendar).jy;
    setPendingYear(jy);
  }

  function closeCalendar() {
    setOpen(false);
    setPanel("days");
    if (!trigger) inputRef.current?.focus();
    else triggerRef.current?.focus();
  }

  function commitFromText(nextText: string) {
    // In multiple mode, don't allow text input (only calendar selection)
    if (multiple) {
      setText(formatValueForDisplay(value));
      return;
    }

    const trimmed = nextText.trim();
    if (!trimmed) {
      onChange(null);
      return;
    }

    const parsed = effectiveParseValue(trimmed);
    if (!parsed) {
      // Invalid: revert to controlled value on blur.
      setText(selected ? effectiveFormatValue(selected as Date) : trimmed);
      return;
    }

    const next = normalizeInputValue(parsed, minDate, maxDate);
    if (!next) {
      setText(selected ? effectiveFormatValue(selected as Date) : trimmed);
      return;
    }

    onChange(next);
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      openCalendar();
      return;
    }
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        closeCalendar();
      }
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      commitFromText(text);
      return;
    }
  }

  function onCalendarKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (disabled) return;

    if (e.key === "Escape") {
      e.preventDefault();
      closeCalendar();
      return;
    }

    if (panel !== "days") {
      // Keep it simple: keyboard navigation is implemented for the day grid only.
      return;
    }

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setFocusedDate((d) => addDays(d, -1));
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setFocusedDate((d) => addDays(d, 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedDate((d) => addDays(d, -7));
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedDate((d) => addDays(d, 7));
      return;
    }
    if (e.key === "PageUp") {
      e.preventDefault();
      navigateMonth(-1);
      return;
    }
    if (e.key === "PageDown") {
      e.preventDefault();
      navigateMonth(1);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!isWithinRange(focusedDate, minDate, maxDate)) return;
      
      if (multiple) {
        // Toggle selection in multiple mode
        const currentDates = selectedDates;
        const isSelected = currentDates.some(d => isSameDay(d, focusedDate));
        
        if (isSelected) {
          // Remove from selection
          const newDates = currentDates.filter((d): d is Date => !isSameDay(d, focusedDate));
          onChange(newDates as Date | null | Date[]);
          setText(formatValueForDisplay(newDates));
        } else {
          // Add to selection (check maxSelections limit)
          if (maxSelections && currentDates.length >= maxSelections) {
            return; // Don't add if limit reached
          }
          const newDates = [...currentDates, focusedDate].sort((a, b) => a.getTime() - b.getTime());
          onChange(newDates as Date | null | Date[]);
          setText(formatValueForDisplay(newDates));
        }
        // Don't close calendar in multiple mode
      } else {
        // Single selection mode
        let dateToSet = focusedDate;
        const singleValue = value as Date | null;
        if (timeConfig.enabled && singleValue) {
          dateToSet = setTime(focusedDate, singleValue.getHours(), singleValue.getMinutes(), singleValue.getSeconds());
        } else if (timeConfig.enabled && timeConfig.defaultTime) {
          dateToSet = setTime(focusedDate, timeConfig.defaultTime.hour, timeConfig.defaultTime.minute, timeConfig.defaultTime.second);
        }
        onChange(dateToSet);
        setText(effectiveFormatValue(dateToSet));
      closeCalendar();
      }
    }
  }

  React.useEffect(() => {
    // Keep the visible month aligned with keyboard focus when crossing month boundaries.
    // Note: this effect must *not* fight explicit month navigation (prev/next buttons).
    if (!open) return;
    const next = getInitialViewMonth(focusedDate, calendar);
    setViewMonth((m) =>
      m.jy === next.jy && m.jm === next.jm ? m : next
    );
  }, [calendar, focusedDate, open]);

  function selectCell(cell: CalendarDayCell) {
    if (disabled) return;
    if (!isWithinRange(cell.gregorian, minDate, maxDate)) return;
    
    if (multiple) {
      // Toggle selection in multiple mode
      const currentDates = selectedDates;
      const isSelected = currentDates.some(d => isSameDay(d, cell.gregorian));
      
      if (isSelected) {
        // Remove from selection
        const newDates = currentDates.filter((d): d is Date => !isSameDay(d, cell.gregorian));
        onChange(newDates as Date | null | Date[]);
        setText(formatValueForDisplay(newDates));
      } else {
        // Add to selection (check maxSelections limit)
        if (maxSelections && currentDates.length >= maxSelections) {
          return; // Don't add if limit reached
        }
        const newDates = [...currentDates, cell.gregorian].sort((a, b) => a.getTime() - b.getTime());
        onChange(newDates as Date | null | Date[]);
        setText(formatValueForDisplay(newDates));
      }
    setFocusedDate(cell.gregorian);
      // Don't close calendar in multiple mode
    } else {
      // Single selection mode
      let dateToSet = cell.gregorian;
      const singleValue = value as Date | null;
      if (timeConfig.enabled && singleValue) {
        dateToSet = setTime(cell.gregorian, singleValue.getHours(), singleValue.getMinutes(), singleValue.getSeconds());
      } else if (timeConfig.enabled && timeConfig.defaultTime) {
        dateToSet = setTime(cell.gregorian, timeConfig.defaultTime.hour, timeConfig.defaultTime.minute, timeConfig.defaultTime.second);
      }
      onChange(dateToSet);
      setText(effectiveFormatValue(dateToSet));
      setFocusedDate(dateToSet);
      setOpen(false);
      if (!trigger) inputRef.current?.focus();
      else triggerRef.current?.focus();
    }
  }

  function isCellDisabled(cell: CalendarDayCell) {
    if (disabled) return true;
    return !isWithinRange(cell.gregorian, minDate, maxDate);
  }

  function navigateMonth(delta: -1 | 1) {
    if (isGregorian) {
      const anchor = new Date(viewMonth.jy, viewMonth.jm - 1, 1);
      const nextMonthAnchor = addGregorianMonths(anchor, delta);
      const nextView = getInitialViewMonth(nextMonthAnchor, "gregorian");
      setViewMonth(nextView);

      setFocusedDate((curr) => {
        const currIsInView =
          curr.getFullYear() === viewMonth.jy &&
          curr.getMonth() + 1 === viewMonth.jm;
        return currIsInView
          ? addGregorianMonths(curr, delta)
          : nextMonthAnchor;
      });
      return;
    }

    const anchor = fromJalaliParts({
      jy: viewMonth.jy,
      jm: viewMonth.jm,
      jd: 1,
    });
    const nextMonthAnchor = addJalaliMonths(anchor, delta);
    const nextMonthParts = toJalaliParts(nextMonthAnchor);
    setViewMonth({ jy: nextMonthParts.jy, jm: nextMonthParts.jm });

    setFocusedDate((curr) => {
      const currParts = toJalaliParts(curr);
      const currIsInView =
        currParts.jy === viewMonth.jy && currParts.jm === viewMonth.jm;
      return currIsInView ? addJalaliMonths(curr, delta) : nextMonthAnchor;
    });
  }

  function goPrevMonth() {
    navigateMonth(-1);
  }

  function goNextMonth() {
    navigateMonth(1);
  }

  function getRangeForYear(year: number): {
    start: Date;
    endExclusive: Date;
  } {
    if (isGregorian) {
      return {
        start: new Date(year, 0, 1),
        endExclusive: new Date(year + 1, 0, 1),
      };
    }
    const start = fromJalaliParts({ jy: year, jm: 1, jd: 1 });
    const endExclusive = fromJalaliParts({ jy: year + 1, jm: 1, jd: 1 });
    return { start, endExclusive };
  }

  function getRangeForMonth(
    year: number,
    month: number
  ): { start: Date; endExclusive: Date } {
    if (isGregorian) {
      return {
        start: new Date(year, month - 1, 1),
        endExclusive:
          month === 12
            ? new Date(year + 1, 0, 1)
            : new Date(year, month, 1),
      };
    }
    const start = fromJalaliParts({ jy: year, jm: month, jd: 1 });
    const next =
      month === 12 ? { jy: year + 1, jm: 1 } : { jy: year, jm: month + 1 };
    const endExclusive = fromJalaliParts({ jy: next.jy, jm: next.jm, jd: 1 });
    return { start, endExclusive };
  }

  function rangeIntersectsPickerLimits(range: {
    start: Date;
    endExclusive: Date;
  }) {
    // Intersects if rangeEndExclusive > min AND rangeStart <= max
    if (minDate && compareDays(range.endExclusive, minDate) <= 0) return false;
    if (maxDate && compareDays(range.start, maxDate) > 0) return false;
    return true;
  }

  function calendarYearOf(date: Date): number {
    if (isGregorian) return date.getFullYear();
    return toJalaliParts(date).jy;
  }

  const yearList = React.useMemo(() => {
    return buildYearList({
      centerYear: pendingYear,
      years: yearRange?.years,
      minYear: yearRange?.min,
      maxYear: yearRange?.max,
      pad: yearRange?.pad,
      boundMin: minDate ? calendarYearOf(minDate) : undefined,
      boundMax: maxDate ? calendarYearOf(maxDate) : undefined,
    });
    // calendarYearOf depends on isGregorian which tracks calendar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pendingYear,
    minDate,
    maxDate,
    isGregorian,
    yearRange?.years,
    yearRange?.min,
    yearRange?.max,
    yearRange?.pad,
  ]);

  function toggleMonthYearPanel() {
    if (panel === "days") {
      setPanel("years");
      setPendingYear(viewMonth.jy);
    } else {
      setPanel("days");
    }
  }

  function selectYear(jy: number) {
    setPendingYear(jy);
    setPanel("months");
  }

  function shiftPendingYear(delta: number) {
    const next = pendingYear + delta;
    if (!rangeIntersectsPickerLimits(getRangeForYear(next))) return;
    setPendingYear(next);
  }

  function selectMonth(jm: number) {
    const nextView = { jy: pendingYear, jm };
    setViewMonth(nextView);
    setFocusedDate(() => {
      if (isGregorian) {
        const currentDay = focusedDate.getDate();
        const maxDay = getGregorianMonthLength(nextView.jy, nextView.jm);
        return new Date(
          nextView.jy,
          nextView.jm - 1,
          Math.min(currentDay, maxDay),
          12,
          0,
          0,
          0
        );
      }
      const currentDay = toJalaliParts(focusedDate).jd;
      try {
        return fromJalaliParts({
          jy: nextView.jy,
          jm: nextView.jm,
          jd: currentDay,
        });
      } catch {
        return fromJalaliParts({ jy: nextView.jy, jm: nextView.jm, jd: 1 });
      }
    });
    setPanel("days");
  }

  const calendarUi = (
    <div
      ref={calendarRef}
      tabIndex={-1}
      className="dvx-pdp__calendar"
      onKeyDown={onCalendarKeyDown}
    >
      {panel === "years" ? null : (
        <div className={cx("dvx-pdp__header", classes?.header)}>
          <button
            type="button"
            className={cx("dvx-pdp__nav", classes?.navButton)}
            onClick={
              panel === "days" ? goPrevMonth : () => shiftPendingYear(-1)
            }
            aria-label={panel === "days" ? "Previous month" : "Previous year"}
          >
            {prevIcon ?? "‹"}
          </button>
          <button
            type="button"
            className={cx("dvx-pdp__monthLabel", classes?.monthLabel)}
            onClick={toggleMonthYearPanel}
            aria-label="Choose month and year"
          >
            {panel === "days" ? monthLabel : formatNum(pendingYear)}
          </button>
          <button
            type="button"
            className={cx("dvx-pdp__nav", classes?.navButton)}
            onClick={
              panel === "days" ? goNextMonth : () => shiftPendingYear(1)
            }
            aria-label={panel === "days" ? "Next month" : "Next year"}
          >
            {nextIcon ?? "›"}
          </button>
        </div>
      )}

      {panel === "days" ? (
        <>
        <div className={cx("dvx-pdp__grid", classes?.grid)}>
          <div className="dvx-pdp__weekdays" aria-hidden="true">
            {weekdayLabels.map((w, idx) => (
              <div
                key={idx}
                className={cx("dvx-pdp__weekday", classes?.weekday)}
              >
                {w}
              </div>
            ))}
          </div>

          <div className="dvx-pdp__days">
            {grid.map((row, r) => (
              <div className="dvx-pdp__row" key={r}>
                {row.map((cell) => {
                  const cellDisabled = isCellDisabled(cell);
                  const isSelected = multiple
                    ? selectedDates.some(d => isSameDay(cell.gregorian, d))
                    : selected
                    ? isSameDay(cell.gregorian, selected)
                    : false;
                  const isToday = isSameDay(cell.gregorian, today);
                  const isFocused = isSameDay(cell.gregorian, focusedDate);

                  return (
                    <button
                      key={cell.gregorian.toISOString()}
                      type="button"
                      className={cx(
                        "dvx-pdp__day",
                        classes?.day,
                        !cell.inCurrentMonth &&
                          cx("dvx-pdp__day--outside", classes?.dayOutside),
                        cellDisabled &&
                          cx("dvx-pdp__day--disabled", classes?.dayDisabled),
                        isSelected &&
                          cx("dvx-pdp__day--selected", classes?.daySelected),
                        isToday && cx("dvx-pdp__day--today", classes?.dayToday),
                        isFocused && "dvx-pdp__day--focused"
                      )}
                      disabled={cellDisabled}
                      onClick={() => selectCell(cell)}
                      onMouseEnter={() => {
                        // Prevent accidental month switching when hovering the leading/trailing days
                        // from adjacent months (they are rendered in the grid).
                        if (cell.inCurrentMonth) setFocusedDate(cell.gregorian);
                      }}
                      aria-pressed={isSelected}
                    >
                      {formatNum(
                        isGregorian
                          ? cell.gregorian.getDate()
                          : cell.jalali.jd
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
          {timeConfig.enabled && !multiple && (() => {
            // Ensure we have a date value for TimePicker (only in single mode)
            const singleValue = value as Date | null;
            const timePickerValue = singleValue ?? (() => {
              const today = new Date();
              if (timeConfig.defaultTime) {
                return setTime(today, timeConfig.defaultTime.hour, timeConfig.defaultTime.minute, timeConfig.defaultTime.second);
              }
              return today;
            })();
            
            return (
              <TimePicker
                value={timePickerValue}
                onChange={(newDate) => {
                  onChange(newDate);
                  setText(effectiveFormatValue(newDate));
                }}
                format={timeConfig.format}
                showSeconds={timeConfig.showSeconds}
                hourStep={timeConfig.hourStep}
                minuteStep={timeConfig.minuteStep}
                secondStep={timeConfig.secondStep}
                variant={timeConfig.variant}
                disabled={disabled}
                classes={{
                  root: classes?.timePicker,
                  column: classes?.timeColumn,
                  item: classes?.timeItem,
                  itemSelected: classes?.timeItemSelected,
                  highlight: classes?.timeHighlight,
                  separator: classes?.timeSeparator,
                  label: classes?.timeLabel,
                  dropdown: classes?.timeDropdown,
                  dropdownTrigger: classes?.timeDropdownTrigger,
                  dropdownInput: classes?.timeDropdownInput,
                  dropdownList: classes?.timeDropdownList,
                  dropdownOption: classes?.timeDropdownOption,
                  dropdownOptionSelected: classes?.timeDropdownOptionSelected,
                }}
              />
            );
          })()}
        </>
      ) : panel === "years" ? (
        <div className="dvx-pdp__panel">
          <YearScroller
            years={yearList}
            value={pendingYear}
            onSelect={selectYear}
            isYearEnabled={(jy) =>
              rangeIntersectsPickerLimits(getRangeForYear(jy))
            }
            formatYear={formatNum}
            disabled={disabled}
            columns={yearRange?.columns ?? 3}
          />
        </div>
      ) : (
        <div className="dvx-pdp__panel">
          <div className="dvx-pdp__panelGrid">
            {Array.from({ length: 12 }).map((_, i) => {
              const jm = i + 1;
              const enabled = rangeIntersectsPickerLimits(
                getRangeForMonth(pendingYear, jm)
              );
              const isActive =
                pendingYear === viewMonth.jy && jm === viewMonth.jm;
              const monthText =
                monthLabels && monthLabels.length === 12
                  ? monthLabels[jm - 1] ?? String(jm)
                  : String(jm);
              return (
                <button
                  key={jm}
                  type="button"
                  className={cx(
                    "dvx-pdp__cell",
                    isActive && "dvx-pdp__cell--active"
                  )}
                  disabled={!enabled}
                  onClick={() => selectMonth(jm)}
                >
                  {monthText}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const triggerNode = (() => {
    if (!trigger) return null;
    const triggerProps = trigger.props as {
      disabled?: boolean;
      onClick?: (event: React.MouseEvent<HTMLElement>) => void;
      ref?: React.Ref<HTMLElement>;
    };
    return React.cloneElement(trigger, {
      ref: mergeRefs(triggerProps.ref, triggerRef),
      disabled: Boolean(disabled || triggerProps.disabled),
      "aria-haspopup": "dialog",
      "aria-expanded": open,
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        triggerProps.onClick?.(event);
        if (disabled || event.defaultPrevented) return;
        if (open) setOpen(false);
        else openCalendar();
      },
    } as never);
  })();

  return (
    <div
      ref={rootRef}
      className={cx(
        "dvx-pdp",
        themeClass,
        mode === "inline" && "dvx-pdp--inline",
        trigger && "dvx-pdp--trigger",
        className,
        classes?.root
      )}
      dir="rtl"
    >
      {mode === "inline" ? null : triggerNode ? (
        triggerNode
      ) : (
        <div className={cx("dvx-pdp__control", classes?.control)}>
          <input
            ref={inputRef}
            className={cx("dvx-pdp__input", classes?.input)}
            disabled={disabled}
            readOnly={multiple}
            placeholder={placeholder}
            inputMode={multiple ? undefined : "numeric"}
            autoComplete="off"
            value={text}
            onChange={(e) => {
              if (!multiple) setText(e.target.value);
            }}
            onClick={() => {
              if (!open) openCalendar();
            }}
            onFocus={() => {
              if (!multiple) isEditingRef.current = true;
            }}
            onBlur={() => {
              if (!multiple) {
                isEditingRef.current = false;
                commitFromText(text);
              }
            }}
            onKeyDown={onInputKeyDown}
            aria-haspopup="dialog"
            aria-expanded={open}
          />
          {showCalendarButton && (
            <button
              type="button"
              className={cx("dvx-pdp__button", classes?.button)}
              onClick={() => (open ? setOpen(false) : openCalendar())}
              disabled={disabled}
              aria-label="Open calendar"
            >
              {calendarIcon || (
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v13A2.5 2.5 0 0 1 19.5 22h-15A2.5 2.5 0 0 1 2 19.5v-13A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1Zm0 6H4v11.5c0 .276.224.5.5.5h15c.276 0 .5-.224.5-.5V8H7Zm-2.5-2c-.276 0-.5.224-.5.5V6h16v.5c0-.276-.224-.5-.5-.5H4.5Z"
                  />
                </svg>
              )}
            </button>
          )}
        </div>
      )}

      {mode === "inline" ? (
        calendarUi
      ) : open ? (
        usePortal && mounted ? (
          createPortal(
            <div
              ref={popoverRef}
              className={cx(
                "dvx-pdp",
                "dvx-pdp__popover",
                "dvx-pdp__popover--portal",
                themeClass,
                classes?.popover
              )}
              data-dvx-datepicker-popover=""
              dir="rtl"
              style={{ ...popoverStyle, right: "auto", bottom: "auto" }}
              role="dialog"
              aria-modal="false"
            >
              {calendarUi}
            </div>,
            document.body
          )
        ) : (
          <div
            ref={popoverRef}
            className={cx("dvx-pdp__popover", classes?.popover)}
            style={{ ...popoverStyle, right: "auto", bottom: "auto" }}
            role="dialog"
            aria-modal="false"
          >
            {calendarUi}
          </div>
        )
      ) : null}
    </div>
  );
}

function mergeRefs<T>(
  ...refs: Array<React.Ref<T> | undefined>
): React.RefCallback<T> {
  return (value) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === "function") ref(value);
      else (ref as React.MutableRefObject<T | null>).current = value;
    }
  };
}
