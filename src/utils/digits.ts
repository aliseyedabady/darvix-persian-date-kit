const PERSIAN = '۰۱۲۳۴۵۶۷۸۹'
const LATIN = '0123456789'

/** Convert Latin digits in `value` to Persian digits. */
export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN[Number(digit)] ?? digit)
}

/** Convert Persian / Arabic-Indic digits in `value` to Latin digits. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => LATIN[digit.charCodeAt(0) - '۰'.charCodeAt(0)] ?? digit)
    .replace(/[٠-٩]/g, (digit) => LATIN[digit.charCodeAt(0) - '٠'.charCodeAt(0)] ?? digit)
}
