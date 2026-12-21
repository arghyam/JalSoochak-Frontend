import { describe, it, expect } from '@jest/globals'
import { formatReadingDelta } from './reading-delta'

describe('formatReadingDelta', () => {
  it('prefixes an increase with a plus sign', () => {
    expect(formatReadingDelta(150, 300500)).toBe('+300350')
  })

  it('keeps the minus sign on a decrease', () => {
    expect(formatReadingDelta(200, 150.25)).toBe('-49.75')
  })

  it('shows no sign when the reading is unchanged', () => {
    expect(formatReadingDelta(120, 120)).toBe('0')
  })

  it('removes floating-point noise', () => {
    expect(formatReadingDelta(0.1, 0.3)).toBe('+0.2')
    expect(formatReadingDelta(1.005, 1)).toBe('-0.005')
  })

  it('keeps the precision of readings written in exponent form', () => {
    expect(formatReadingDelta(0.0000001, 0.0000002)).toBe('+0.0000001')
    expect(formatReadingDelta(0.00000015, 0.0000001)).toBe('-0.00000005')
  })

  it('formats at the 100-digit limit of toFixed', () => {
    expect(formatReadingDelta(0, 1e-100)).toBe(`+0.${'0'.repeat(99)}1`)
  })

  it('falls back to exponent form beyond 100 decimals instead of throwing', () => {
    expect(formatReadingDelta(0, 1e-101)).toBe('+1e-101')
    expect(formatReadingDelta(5e-324, 0)).toBe('-5e-324')
    expect(formatReadingDelta(0.1, 1.2345e-97)).toBe('-0.1')
    expect(formatReadingDelta(1e-101, 1e-101)).toBe('0')
    expect(formatReadingDelta(1e-300, 1e300)).toBe('+1e+300')
  })

  it('removes floating-point noise beyond 100 decimals', () => {
    expect(3e-101 - 1e-101).not.toBe(2e-101)
    expect(formatReadingDelta(1e-101, 3e-101)).toBe('+2e-101')
    expect(formatReadingDelta(3e-101, 1e-101)).toBe('-2e-101')
  })

  it('uses the precision of the more precise reading', () => {
    expect(formatReadingDelta(100.5, 100.25)).toBe('-0.25')
    expect(formatReadingDelta(100.125, 101)).toBe('+0.875')
  })
})
