import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import { PerformanceChartCard } from '../screens/performance-chart-card'
import type { DashboardWidgetProps } from './dashboard-widget-props'
import { useChartViewBy } from './use-chart-view-by'
import { WIDGET_CARD_HEIGHT } from './widget-card'
import { getViewByAriaLabel, getWidgetErrorMessage } from './widget-labels'

/** Quantity against demand by child region, or quantity over time; over time only at a leaf. */
export function QuantityPerformanceWidget({
  level,
  options,
  data,
}: DashboardWidgetProps<'QUANTITY_PERFORMANCE'>) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])
  const {
    geography,
    timeTrend,
    timeTrendUnit,
    isTimeTrendAwaitingParams,
    timeScale,
    onTimeScaleChange,
  } = data.quantity
  const { isTimeOnly, viewBy, setViewBy } = useChartViewBy({
    level,
    options,
    fallbackTimeScale: 'day',
    onTimeScaleChange,
  })

  return (
    <PerformanceChartCard
      title={t('performanceCharts.quantity.title', { defaultValue: 'Quantity Performance' })}
      tooltipContent={glossary.quantityPerformance}
      viewByAriaLabel={getViewByAriaLabel('quantity', level, t)}
      viewBy={viewBy}
      onViewByChange={setViewBy}
      hideViewBySelect={isTimeOnly}
      metric="quantity"
      data={geography.data}
      isGeographyLoading={geography.isLoading}
      isGeographyError={geography.isError}
      timeTrendData={timeTrend.data}
      isTimeTrendLoading={timeTrend.isLoading}
      isTimeTrendError={timeTrend.isError}
      isTimeTrendAwaitingParams={isTimeTrendAwaitingParams}
      errorMessage={getWidgetErrorMessage(t)}
      entityLabel={data.childEntityLabel}
      yAxisLabel={t('performanceCharts.quantity.yAxisLabel', { defaultValue: 'Quantity' })}
      // In LPCD the time trend shares the geography axis label.
      timeYAxisLabel={
        timeTrendUnit === 'litres'
          ? t('performanceCharts.quantity.timeYAxisLabel', { defaultValue: 'Quantity (Litres)' })
          : undefined
      }
      seriesName={t('performanceCharts.quantity.seriesName', { defaultValue: 'Quantity' })}
      showAreaLine
      areaSeriesName={t('performanceCharts.quantity.areaSeriesName', { defaultValue: 'Demand' })}
      timeXAxisLabel={t('performanceCharts.viewBy.time', { defaultValue: 'Time' })}
      cardHeight={WIDGET_CARD_HEIGHT}
      quantityTimeScaleTab={timeScale}
      onQuantityTimeScaleTabChange={onTimeScaleChange}
      dateFormat={data.chartDateFormat}
    />
  )
}
