import { describe, expect, it } from '@jest/globals'
import { type KpiQuery, combineKpiQueries, toKpiFigure } from './kpi-figure'

const loaded = <TData>(data: TData): KpiQuery<TData> => ({
  data,
  isLoading: false,
  isError: false,
})
const loading: KpiQuery<number> = { data: undefined, isLoading: true, isError: false }
const failed: KpiQuery<number> = { data: undefined, isLoading: false, isError: true }
const idle: KpiQuery<number> = { data: undefined, isLoading: false, isError: false }

const double = (value: number) => value * 2

describe('toKpiFigure', () => {
  it('reads the number from loaded data', () => {
    expect(toKpiFigure(loaded(21), double)).toBe(42)
  })

  it('keeps a genuine zero', () => {
    expect(toKpiFigure(loaded(0), double)).toBe(0)
  })

  it('tells a failure from data that is loading or was never requested', () => {
    expect(toKpiFigure(failed, double)).toBe('failed')
    expect(toKpiFigure(loading, double)).toBe('missing')
    expect(toKpiFigure(idle, double)).toBe('missing')
  })

  it('keeps the last known number when a background refresh fails', () => {
    expect(toKpiFigure({ data: 21, isLoading: false, isError: true }, double)).toBe(42)
  })
})

describe('combineKpiQueries', () => {
  const sum = ([first, second]: [number, number]) => first + second

  it('has data once both queries do', () => {
    expect(toKpiFigure(combineKpiQueries(loaded(1), loaded(0)), sum)).toBe(1)
    expect(toKpiFigure(combineKpiQueries(loaded(1), loading), sum)).toBe('missing')
  })

  it('fails when either query fails, once nothing is still loading', () => {
    expect(toKpiFigure(combineKpiQueries(loaded(1), failed), sum)).toBe('failed')
    expect(toKpiFigure(combineKpiQueries(failed, loaded(1)), sum)).toBe('failed')
    expect(toKpiFigure(combineKpiQueries(failed, loading), sum)).toBe('missing')
  })
})
