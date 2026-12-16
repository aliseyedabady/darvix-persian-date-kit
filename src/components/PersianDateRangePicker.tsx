import * as React from "react";
import { createPortal } from "react-dom";
import { toJalali } from "../utils/toJalali";
import {
  formatGregorianDate,
  parseGregorianText,
  parseJalaliText,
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
import { YearScroller, buildYearList } from "./_YearScroller";
import type {
  BasePickerProps,
  BasePickerClasses,
  CalendarSystem,
} from "../types/shared";

export type PersianDateRange = {
  start: Date | null;
  end: Date | null;
};

export type PersianDateRangePickerClasses = Partial<
  BasePickerClasses & {
    dayRangeStart: string;
    dayRangeEnd: string;
    dayInRange: string;
  }
>;

export type PersianDateRangePickerProps = BasePickerProps & {
  value: PersianDateRange;
  onChange: (range: PersianDateRange) => void;
  /**
   * Input layout:
   * - `two`: (default) two inputs (start/end)
   * - `single`: one input showing the range as text (e.g. `start - end`)
   */
  inputVariant?: "two" | "single";
  placeholder?: string;
  rangeSeparator?: string;
  placeholderStart?: string;
  placeholderEnd?: string;
  classes?: PersianDateRangePickerClasses;
};

function cx(...parts: Array<string | undefined | false>) {
  return parts.filter(Boolean).join(" ");
}

function defaultFormatValue(date: Date, calendar: CalendarSystem) {
  if (calendar === "gregorian") return formatGregorianDate(date);
  return toJalali(date).formatted;
}

function defaultParseValue(text: string, calendar: CalendarSystem) {
  if (calendar === "gregorian") {
    return parseGregorianText(text, { allowLooseSeparators: true });
  }
  return parseJalaliText(text, { allowLooseSeparators: true });
}

function getToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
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

function normalizeRange(range: PersianDateRange): PersianDateRange {
  const { start, end } = range;
  if (start && end && compareDays(start, end) > 0) {
    return { start: end, end: start };
  }
  return range;
}

function isBetweenInclusive(d: Date, a: Date, b: Date) {
  const min = compareDays(a, b) <= 0 ? a : b;
  const max = compareDays(a, b) <= 0 ? b : a;
  return compareDays(d, min) >= 0 && compareDays(d, max) <= 0;
}

export function PersianDateRangePicker(props: PersianDateRangePickerProps) {
  const {
    value,
    onChange,
    minDate,
    maxDate,
    disabled,
    inputVariant = "two",
    placeholder,
    rangeSeparator = " - ",
    placeholderStart,
    placeholderEnd,
    open: openProp,
    onOpenChange,
    mode = "popover",
    calendar = "jalali",
    theme = "light",
    popover,
    formatValue,
    parseValue,
    weekdays,
    monthLabels,
    renderMonthLabel,
    persianDigits = false,
    yearRange,
    prevIcon,
    nextIcon,
    className,
    classes,
  } = props;

  const isGregorian = calendar === "gregorian";

  const formatNum = React.useCallback(
    (value: string | number) =>
      persianDigits ? toPersianDigits(value) : String(value),
    [persianDigits]
  );

  const effectiveFormatValue = React.useCallback(
    (date: Date) => {
      if (formatValue) {
        return formatValue(date);
      }
      const formatted = defaultFormatValue(date, calendar);
      return persianDigits ? toPersianDigits(formatted) : formatted;
    },
    [calendar, formatValue, persianDigits]
  );

  const effectiveParseValue = React.useCallback(
    (text: string) => {
      if (parseValue) {
        return parseValue(text);
      }
      return defaultParseValue(text, calendar);
    },
    [calendar, parseValue]
  );

  const themeClass =
    theme === "dark"
      ? "dvx-pdp--theme-dark"
      : theme === "auto"
      ? "dvx-pdp--theme-auto"
      : undefined;

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);
  const inputRangeRef = React.useRef<HTMLInputElement | null>(null);
  const inputStartRef = React.useRef<HTMLInputElement | null>(null);
  const inputEndRef = React.useRef<HTMLInputElement | null>(null);
  const calendarRef = React.useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = React.useState(false);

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

  const [activeField, setActiveField] = React.useState<"start" | "end">(
    "start"
  );
  const [panel, setPanel] = React.useState<"days" | "years" | "months">("days");
  const [pendingYear, setPendingYear] = React.useState<number>(() => {
    const base = value.start ?? value.end ?? getToday();
    return getInitialViewMonth(base, calendar).jy;
  });

  const [viewMonth, setViewMonth] = React.useState(() => {
    const base = value.start ?? value.end ?? getToday();
    return getInitialViewMonth(base, calendar);
  });
  const [focusedDate, setFocusedDate] = React.useState<Date>(
    () => value.start ?? value.end ?? getToday()
  );
  const [hoverDate, setHoverDate] = React.useState<Date | null>(null);

  const [textStart, setTextStart] = React.useState<string>(() =>
    value.start ? effectiveFormatValue(value.start) : ""
  );
  const [textEnd, setTextEnd] = React.useState<string>(() =>
    value.end ? effectiveFormatValue(value.end) : ""
  );
  const [textRange, setTextRange] = React.useState<string>(() => {
    const s = value.start ? effectiveFormatValue(value.start) : "";
    const e = value.end ? effectiveFormatValue(value.end) : "";
    if (!s && !e) return "";
    if (s && !e) return `${s}${rangeSeparator}`;
    return `${s}${rangeSeparator}${e}`;
  });

  // Sync texts from controlled value
  React.useEffect(() => {
    setTextStart(value.start ? effectiveFormatValue(value.start) : "");
    setTextEnd(value.end ? effectiveFormatValue(value.end) : "");
    const s = value.start ? effectiveFormatValue(value.start) : "";
    const e = value.end ? effectiveFormatValue(value.end) : "";
    if (!s && !e) setTextRange("");
    else if (s && !e) setTextRange(`${s}${rangeSeparator}`);
    else setTextRange(`${s}${rangeSeparator}${e}`);
    const base = value.start ?? value.end ?? getToday();
    const nextView = getInitialViewMonth(base, calendar);
    setViewMonth(nextView);
    setFocusedDate(base);
    setPendingYear(nextView.jy);
  }, [calendar, effectiveFormatValue, rangeSeparator, value.end, value.start]);

  // Close on outside click (popover only).
  React.useEffect(() => {
    if (mode !== "popover") return;
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const el = rootRef.current;
      if (!el) return;
      const pop = popoverRef.current;
      if (
        e.target instanceof Node &&
        !el.contains(e.target) &&
        !(pop && pop.contains(e.target))
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [mode, open, setOpen]);

  React.useEffect(() => {
    if (!open) return;
    calendarRef.current?.focus();
  }, [open]);

  const popoverOpts = popover ?? {};
  const usePortal = popoverOpts.portal ?? true;
  const popoverAnchorRef =
    inputVariant === "single"
      ? inputRangeRef
      : activeField === "start"
      ? inputStartRef
      : inputEndRef;
  const { style: popoverStyle } = usePopoverPosition(
    mode === "popover" && open,
    popoverAnchorRef,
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

  React.useEffect(() => {
    if (!open) return;
    const next = getInitialViewMonth(focusedDate, calendar);
    setViewMonth((m) =>
      m.jy === next.jy && m.jm === next.jm ? m : next
    );
  }, [calendar, focusedDate, open]);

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

  function openCalendar(field: "start" | "end") {
    if (disabled) return;
    setActiveField(field);
    setOpen(true);
    const anchor =
      (field === "start" ? value.start : value.end) ??
      value.start ??
      value.end ??
      getToday();
    const nextView = getInitialViewMonth(anchor, calendar);
    setViewMonth(nextView);
    setFocusedDate(anchor);
    setPanel("days");
    setPendingYear(nextView.jy);
  }

  function closeCalendar() {
    setOpen(false);
    setPanel("days");
    if (mode === "popover") {
      if (inputVariant === "single") inputRangeRef.current?.focus();
      else
        (activeField === "start"
          ? inputStartRef
          : inputEndRef
        ).current?.focus();
    }
  }

  function isCellDisabled(cell: CalendarDayCell) {
    if (disabled) return true;
    return !isWithinRange(cell.gregorian, minDate, maxDate);
  }

  function commitFieldText(field: "start" | "end", raw: string) {
    const text = raw.trim();
    if (!text) {
      const next = normalizeRange({ ...value, [field]: null });
      onChange(next);
      return;
    }
    const parsed = effectiveParseValue(text);
    if (!parsed) return;
    if (!isWithinRange(parsed, minDate, maxDate)) return;

    const next = normalizeRange({ ...value, [field]: parsed });
    onChange(next);
  }

  function commitRangeText(raw: string) {
    const text = raw.trim();
    if (!text) {
      onChange({ start: null, end: null });
      return;
    }

    // Extract up to two date-like tokens and parse them using the provided parseValue.
    const tokens = text.match(/\d{4}[^\d]\d{1,2}[^\d]\d{1,2}/g) ?? [];
    const startToken = tokens[0];
    const endToken = tokens[1];
    if (!startToken) return;

    const start = effectiveParseValue(startToken);
    const end = endToken ? effectiveParseValue(endToken) : null;
    if (!start) return;
    if (!isWithinRange(start, minDate, maxDate)) return;
    if (end && !isWithinRange(end, minDate, maxDate)) return;

    onChange(normalizeRange({ start, end }));
  }

  function onCalendarKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (disabled) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeCalendar();
      return;
    }
    if (panel !== "days") return;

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
    if (e.key === "Enter") {
      e.preventDefault();
      if (!isWithinRange(focusedDate, minDate, maxDate)) return;
      selectDate(focusedDate);
    }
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

  function selectDate(date: Date) {
    if (!isWithinRange(date, minDate, maxDate)) return;

    const start = value.start;
    const end = value.end;

    if (!start || (start && end)) {
      onChange({ start: date, end: null });
      setActiveField("end");
      return;
    }

    // start exists and end is null: finalize range
    const next = normalizeRange({ start, end: date });
    onChange(next);

    if (mode === "popover") closeCalendar();
  }

  const previewEnd = value.end ?? hoverDate;
  const showPreview = Boolean(value.start && !value.end && hoverDate);

  function cellClass(cell: CalendarDayCell) {
    const base = cx(
      "dvx-pdp__day",
      classes?.day,
      !cell.inCurrentMonth && cx("dvx-pdp__day--outside", classes?.dayOutside),
      isCellDisabled(cell) &&
        cx("dvx-pdp__day--disabled", classes?.dayDisabled),
      isSameDay(cell.gregorian, getToday()) &&
        cx("dvx-pdp__day--today", classes?.dayToday)
    );

    const start = value.start;
    const endOrPreview = start ? previewEnd : null;
    if (start && isSameDay(cell.gregorian, start)) {
      return cx(base, "dvx-pdp__day--rangeStart", classes?.dayRangeStart);
    }
    if (endOrPreview && value.end && isSameDay(cell.gregorian, value.end)) {
      return cx(base, "dvx-pdp__day--rangeEnd", classes?.dayRangeEnd);
    }
    if (
      start &&
      endOrPreview &&
      (value.end || showPreview) &&
      isBetweenInclusive(cell.gregorian, start, endOrPreview)
    ) {
      return cx(base, "dvx-pdp__day--inRange", classes?.dayInRange);
    }
    return base;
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
              panel === "days"
                ? () => navigateMonth(-1)
                : () => shiftPendingYear(-1)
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
              panel === "days"
                ? () => navigateMonth(1)
                : () => shiftPendingYear(1)
            }
            aria-label={panel === "days" ? "Next month" : "Next year"}
          >
            {nextIcon ?? "›"}
          </button>
        </div>
      )}

      {panel === "days" ? (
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
                  const isFocused = isSameDay(cell.gregorian, focusedDate);
                  return (
                    <button
                      key={`${cell.jalali.jy}-${cell.jalali.jm}-${cell.jalali.jd}`}
                      type="button"
                      className={cx(
                        cellClass(cell),
                        isFocused && "dvx-pdp__day--focused"
                      )}
                      disabled={cellDisabled}
                      onClick={() => selectDate(cell.gregorian)}
                      onMouseEnter={() => {
                        // Avoid month switching on hover of leading/trailing days.
                        if (!cell.inCurrentMonth) return;
                        setFocusedDate(cell.gregorian);
                        if (value.start && !value.end)
                          setHoverDate(cell.gregorian);
                      }}
                      onMouseLeave={() => setHoverDate(null)}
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
                  ? monthLabels[jm - 1] ?? formatNum(jm)
                  : formatNum(jm);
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

  return (
    <div
      ref={rootRef}
      className={cx(
        "dvx-pdp",
        themeClass,
        mode === "inline" && "dvx-pdp--inline",
        className,
        classes?.root
      )}
      dir="rtl"
    >
      {mode === "inline" ? null : (
        <div className={cx("dvx-pdp__control", classes?.control)}>
          {inputVariant === "single" ? (
            <input
              ref={inputRangeRef}
              className={cx("dvx-pdp__input", classes?.input)}
              disabled={disabled}
              placeholder={placeholder}
              inputMode="numeric"
              autoComplete="off"
              value={textRange}
              onChange={(e) => setTextRange(e.target.value)}
              onClick={() => openCalendar(activeField)}
              onBlur={() => commitRangeText(textRange)}
              aria-haspopup="dialog"
              aria-expanded={open}
            />
          ) : (
            <>
          <input
            ref={inputStartRef}
                className={cx("dvx-pdp__input", classes?.input)}
            disabled={disabled}
            placeholder={placeholderStart}
            inputMode="numeric"
            autoComplete="off"
            value={textStart}
            onChange={(e) => setTextStart(e.target.value)}
                onClick={() => openCalendar("start")}
                onBlur={() => commitFieldText("start", textStart)}
            aria-haspopup="dialog"
            aria-expanded={open}
          />
          <input
            ref={inputEndRef}
                className={cx("dvx-pdp__input", classes?.input)}
            disabled={disabled}
            placeholder={placeholderEnd}
            inputMode="numeric"
            autoComplete="off"
            value={textEnd}
            onChange={(e) => setTextEnd(e.target.value)}
                onClick={() => openCalendar("end")}
                onBlur={() => commitFieldText("end", textEnd)}
            aria-haspopup="dialog"
            aria-expanded={open}
          />
            </>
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
