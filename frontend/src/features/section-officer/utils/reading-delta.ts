function countDecimals(value: number): number {
  return String(value).split('.')[1]?.length ?? 0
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
