/** Counts decimal places, including those of values String() writes in exponent form ("1e-7"). */
function countDecimals(value: number): number {
  const [mantissa, exponent = '0'] = String(value).split('e')
  const fractionDigits = mantissa.split('.')[1]?.length ?? 0
  return Math.max(0, fractionDigits - Number(exponent))
}

/** `Number.prototype.toFixed` throws above this many digits. */
const MAX_FIXED_DIGITS = 100

/**
 * `next - previous` as a signed string at the inputs' precision, so float noise never shows
 * (0.3 - 0.1 gives "+0.2", not "+0.19999999999999998"). Precision beyond `toFixed`'s range falls
 * back to JavaScript's shortest form, which is exponent form for tiny values.
 */
export function formatReadingDelta(previous: number, next: number): string {
  const precision = Math.max(countDecimals(previous), countDecimals(next))
  const difference = next - previous
  if (precision > MAX_FIXED_DIGITS) return `${difference > 0 ? '+' : ''}${difference}`
  const delta = Number(difference.toFixed(precision))
  return `${delta > 0 ? '+' : ''}${delta.toFixed(precision)}`
}
