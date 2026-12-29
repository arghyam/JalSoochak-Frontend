import type { WidgetQueryState } from '../components/widgets/dashboard-widget-props'

export type KpiQuery<TData> = WidgetQueryState<TData | undefined>

/**
 * A KPI's number, or why it has none: `failed` when its request failed, `missing` while it loads
 * or when the region has no data to give. Never 0 for either, which would read as a real result.
 */
export type KpiFigure = number | 'failed' | 'missing'

/** Loaded data wins, so a failed background refresh keeps the last known number. */
export const toKpiFigure = <TData>(
  { data, isLoading, isError }: KpiQuery<TData>,
  read: (data: TData) => number
): KpiFigure => {
  if (data !== undefined) return read(data)
  return isError && !isLoading ? 'failed' : 'missing'
}

/** Two queries a figure needs together: it has data only once both do. */
export const combineKpiQueries = <TFirst, TSecond>(
  first: KpiQuery<TFirst>,
  second: KpiQuery<TSecond>
): KpiQuery<[TFirst, TSecond]> => ({
  data:
    first.data !== undefined && second.data !== undefined ? [first.data, second.data] : undefined,
  isLoading: first.isLoading || second.isLoading,
  isError: first.isError || second.isError,
})
