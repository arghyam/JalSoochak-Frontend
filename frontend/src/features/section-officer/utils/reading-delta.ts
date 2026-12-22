/** Counts decimal places, including those of values String() writes in exponent form ("1e-7"). */
function countDecimals(value: number): number {
  const [mantissa, exponent = '0'] = String(value).split('e')
  const fractionDigits = mantissa.split('.')[1]?.length ?? 0
  return Math.max(0, fractionDigits - Number(exponent))
}

/** `Number.prototype.toFixed` throws above this many digits. */
const MAX_FIXED_DIGITS = 100

/** Moves the decimal point by rewriting the exponent, avoiding the error of multiplying by 10ⁿ. */
function shiftDecimalPoint(value: number, places: number): number {
  const [mantissa, exponent = '0'] = value.toExponential().split('e')
  return Number(`${mantissa}e${Number(exponent) + places}`)
}

/** Rounds as `toFixed(decimals)` would, including beyond its 100-digit limit. */
function roundToDecimals(value: number, decimals: number): number {
  if (decimals <= MAX_FIXED_DIGITS) return Number(value.toFixed(decimals))
  const shift = decimals - MAX_FIXED_DIGITS
  const shifted = shiftDecimalPoint(value, shift)
  // Too large to shift means no digits at this precision, so there is nothing to round.
  if (!Number.isFinite(shifted)) return value
  return shiftDecimalPoint(Number(shifted.toFixed(MAX_FIXED_DIGITS)), -shift)
}

/**
 * `next - previous` as a signed string at the inputs' precision, so float noise never shows
 * (0.3 - 0.1 gives "+0.2", not "+0.19999999999999998"). Beyond `toFixed`'s range the delta is
 * still rounded at that precision but written in JavaScript's shortest form, which is exponent
 * form for tiny values.
 */
export function formatReadingDelta(previous: number, next: number): string {
  const precision = Math.max(countDecimals(previous), countDecimals(next))
  const delta = roundToDecimals(next - previous, precision)
  const digits = precision > MAX_FIXED_DIGITS ? String(delta) : delta.toFixed(precision)
  return `${delta > 0 ? '+' : ''}${digits}`
}
