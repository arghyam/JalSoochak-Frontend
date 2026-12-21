/** Counts decimal places, including those of values String() writes in exponent form ("1e-7"). */
function countDecimals(value: number): number {
  const [mantissa, exponent = '0'] = String(value).split('e')
  const fractionDigits = mantissa.split('.')[1]?.length ?? 0
  return Math.max(0, fractionDigits - Number(exponent))
}

/**
 * `next - previous` as a signed string at the inputs' precision, so float noise never shows
 * (0.3 - 0.1 gives "+0.2", not "+0.19999999999999998").
 */
export function formatReadingDelta(previous: number, next: number): string {
  const precision = Math.max(countDecimals(previous), countDecimals(next))
  const delta = Number((next - previous).toFixed(precision))
  return `${delta > 0 ? '+' : ''}${delta.toFixed(precision)}`
}
