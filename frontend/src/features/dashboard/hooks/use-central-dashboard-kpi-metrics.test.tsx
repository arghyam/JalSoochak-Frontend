import { describe, expect, it } from '@jest/globals'
import i18n from '@/app/i18n'
import type { KpiFigure } from '../utils/kpi-figure'
import { buildCentralDashboardKpiMetrics } from './use-central-dashboard-kpi-metrics'

type KpiMetricsParams = Parameters<typeof buildCentralDashboardKpiMetrics>[0]
type KpiMetrics = ReturnType<typeof buildCentralDashboardKpiMetrics>

const readTrendTexts = (metrics: KpiMetrics) =>
  metrics.flatMap((metric) => ('trend' in metric && metric.trend ? [metric.trend.text] : []))

const readValues = (metrics: KpiMetrics) => metrics.map(({ value }) => value)

const buildMetrics = (isCentralLandingView: boolean, overrides: Partial<KpiMetricsParams> = {}) =>
  buildCentralDashboardKpiMetrics({
    comparisonDays: 7,
    currentRegularityKpi: 10,
    currentWaterSupplyKpis: { quantityMld: 10, quantityLpcd: 10 },
    isCentralLandingView,
    numberLocale: 'en-IN',
    previousContinuousSchemesCount: 10,
    previousRegularityKpi: 10,
    previousWaterSupplyKpis: { quantityMld: 10, quantityLpcd: 10 },
    t: i18n.getFixedT('en', 'dashboard'),
    continuousSchemesCount: 10,
    criticalSchemesCount: 0,
    ...overrides,
  })

describe('buildCentralDashboardKpiMetrics', () => {
  it('names each tile after its KPI, in the default order', () => {
    expect(buildMetrics(false).map(({ id }) => id)).toEqual([
      'SCHEMES_SUPPLYING_WATER',
      'QUANTITY_MLD',
      'QUANTITY_LPCD',
      'REGULARITY',
      'CRITICAL_SCHEMES',
    ])
  })

  it('leaves out the scheme counts on the national landing view', () => {
    expect(buildMetrics(true).map(({ id }) => id)).toEqual([
      'QUANTITY_MLD',
      'QUANTITY_LPCD',
      'REGULARITY',
    ])
  })

  it('uses singular day labels for a one-day comparison', () => {
    const metrics = buildCentralDashboardKpiMetrics({
      comparisonDays: 1,
      currentRegularityKpi: 10,
      currentWaterSupplyKpis: {
        quantityMld: 10,
        quantityLpcd: 10,
      },
      isCentralLandingView: false,
      numberLocale: 'en-IN',
      previousContinuousSchemesCount: 10,
      previousRegularityKpi: 10,
      previousWaterSupplyKpis: {
        quantityMld: 10,
        quantityLpcd: 10,
      },
      t: i18n.getFixedT('en', 'dashboard'),
      continuousSchemesCount: 10,
      criticalSchemesCount: 0,
    })

    const trendTexts = readTrendTexts(metrics)

    expect(trendTexts).toHaveLength(4)
    trendTexts.forEach((trendText) => {
      expect(trendText).toContain('previous 1 day')
      expect(trendText).not.toContain('previous 1 days')
    })
  })

  it('localizes KPI comparison trends in Hindi', () => {
    const metrics = buildCentralDashboardKpiMetrics({
      comparisonDays: 129,
      currentRegularityKpi: 10.6,
      currentWaterSupplyKpis: {
        quantityMld: 196.5,
        quantityLpcd: 4.1,
      },
      isCentralLandingView: false,
      numberLocale: 'hi-IN',
      previousContinuousSchemesCount: 0,
      previousRegularityKpi: 3,
      previousWaterSupplyKpis: {
        quantityMld: 47.8,
        quantityLpcd: 1,
      },
      t: i18n.getFixedT('hi', 'dashboard'),
      continuousSchemesCount: 0,
      criticalSchemesCount: 17_394,
    })

    const trendTexts = readTrendTexts(metrics)

    expect(trendTexts[0]).toBe('पिछले 129 दिनों की तुलना में 0%')
    expect(trendTexts[1]).toContain('पिछले 129 दिनों की तुलना में')
    expect(trendTexts[2]).toContain('एलपीसीडी')
    expect(trendTexts[3]).toContain('पिछले 129 दिनों की तुलना में')

    trendTexts.forEach((trendText) => {
      expect(trendText).not.toContain('vs previous')
      expect(trendText).not.toContain('days')
    })
  })

  const currentFigures = (figure: KpiFigure): Partial<KpiMetricsParams> => ({
    continuousSchemesCount: figure,
    criticalSchemesCount: figure,
    currentRegularityKpi: figure,
    currentWaterSupplyKpis: { quantityMld: figure, quantityLpcd: figure },
  })
  const previousFigures = (figure: KpiFigure): Partial<KpiMetricsParams> => ({
    previousContinuousSchemesCount: figure,
    previousRegularityKpi: figure,
    previousWaterSupplyKpis: { quantityMld: figure, quantityLpcd: figure },
  })

  it('shows N/A for a failed figure and a dash for a missing one, without a trend', () => {
    const failed = buildMetrics(false, currentFigures('failed'))
    const missing = buildMetrics(false, currentFigures('missing'))

    expect(readValues(failed)).toEqual(['N/A', 'N/A', 'N/A', 'N/A', 'N/A'])
    expect(readTrendTexts(failed)).toEqual([])
    expect(readValues(missing)).toEqual(['—', '—', '—', '—', '—'])
    expect(readTrendTexts(missing)).toEqual([])
  })

  it('keeps the value but drops the trend when the previous period has no figure', () => {
    ;(['failed', 'missing'] as const).forEach((figure) => {
      const metrics = buildMetrics(false, previousFigures(figure))

      expect(readValues(metrics)).toEqual(['10', '10', '10', '10.0%', '0'])
      expect(readTrendTexts(metrics)).toEqual([])
    })
  })

  it('keeps genuine zeros and the change against a genuine zero', () => {
    expect(readValues(buildMetrics(false, currentFigures(0)))).toEqual(['0', '0', '0', '0.0%', '0'])
    expect(readTrendTexts(buildMetrics(false, previousFigures(0)))).toEqual([
      '+100% vs previous 7 days',
      '+100% vs previous 7 days',
      '+10 LPCD vs previous 7 days',
      '+100% vs previous 7 days',
    ])
  })
})
