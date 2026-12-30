import { renderHook } from '@testing-library/react'
import { describe, expect, it } from '@jest/globals'
import type {
  AverageSchemeRegularityResponse,
  AverageWaterSupplyPerRegionResponse,
  NationalDashboardResponse,
  SchemeRegularityPeriodicResponse,
  WaterQuantityPeriodicResponse,
} from '../types'
import type { KpiQuery } from '../utils/kpi-figure'
import {
  type CentralDashboardKpiQueries,
  useCentralDashboardKpis,
} from './use-central-dashboard-kpis'

const emptyNationalResponse: NationalDashboardResponse = {
  startDate: '2026-03-01',
  endDate: '2026-03-30',
  daysInRange: 30,
  stateWiseQuantityPerformance: [],
  stateWiseRegularity: [],
  stateWiseReadingSubmissionRate: [],
  overallOutageReasonDistribution: {},
}

const idle = { data: undefined, isLoading: false, isError: false }
const loading = { data: undefined, isLoading: true, isError: false }
const failed = { data: undefined, isLoading: false, isError: true }
const loaded = <TData>(data: TData): KpiQuery<TData> => ({
  data,
  isLoading: false,
  isError: false,
})

const IDLE_QUERIES: CentralDashboardKpiQueries = {
  averageWaterSupply: idle,
  continuousSchemes: idle,
  criticalSchemes: idle,
  currentRegularity: idle,
  currentWaterSupply: idle,
  leafSchemeRegularity: idle,
  leafWaterQuantity: idle,
  national: idle,
  previousContinuousSchemes: idle,
  previousLeafSchemeQuantity: idle,
  previousLeafSchemeRegularity: idle,
  previousLeafWaterQuantity: idle,
  previousNational: idle,
  previousRegularity: idle,
  previousWaterSupply: idle,
}

type Level = 'national' | 'region' | 'leaf'

const renderKpis = (level: Level, queries: Partial<CentralDashboardKpiQueries>) =>
  renderHook(() =>
    useCentralDashboardKpis({
      averagePersonsPerHousehold: 5,
      isCentralLandingView: level === 'national',
      isHierarchyLeafSelected: level === 'leaf',
      kpiQueries: { ...IDLE_QUERIES, ...queries },
      nationalDefaultAverageMembersPerHousehold: 5,
      previousAnalyticsRange: { startDate: '2026-01-30', endDate: '2026-02-28' },
    })
  ).result.current

/** A region response whose own totals give 3 MLD and 1,200 LPCD, or 0 without litres. */
const buildWaterSupply = (
  totalWaterSuppliedLiters = 90_000_000
): AverageWaterSupplyPerRegionResponse => ({
  tenantId: 1,
  stateCode: 'AS',
  parentLgdLevel: 2,
  parentDepartmentLevel: 0,
  startDate: '2026-03-01',
  endDate: '2026-03-30',
  daysInRange: 30,
  schemeCount: 1,
  childRegionCount: 0,
  currentRegion: {
    lgdId: 4,
    departmentId: null,
    title: null,
    totalHouseholdCount: 600,
    totalAchievedFhtcCount: 500,
    totalWaterSuppliedLiters,
    schemeCount: 1,
    avgWaterSupplyPerScheme: totalWaterSuppliedLiters,
    totalSuppliedFhtcDays: 15_000,
  },
  schemes: [],
  childRegions: [],
})

const REGULARITY: AverageSchemeRegularityResponse = {
  lgdId: 1,
  parentDepartmentId: 0,
  parentLgdLevel: 2,
  parentDepartmentLevel: 0,
  scope: 'current',
  startDate: '2026-03-01',
  endDate: '2026-03-30',
  daysInRange: 30,
  schemeCount: 1,
  totalSupplyDays: 30,
  averageRegularity: 1,
  childRegionCount: 0,
  childRegions: [],
}

const LEAF_SCHEME_REGULARITY: SchemeRegularityPeriodicResponse = {
  lgdId: 1,
  departmentId: 0,
  schemeCount: 1,
  scale: 'day',
  startDate: '2026-03-01',
  endDate: '2026-03-02',
  periodCount: 2,
  metrics: [
    {
      periodStartDate: '2026-03-01',
      periodEndDate: '2026-03-01',
      totalSupplyDays: 1,
      totalWaterQuantity: 50_000,
      averageRegularity: 1,
    },
    {
      periodStartDate: '2026-03-02',
      periodEndDate: '2026-03-02',
      totalSupplyDays: 1,
      totalWaterQuantity: 50_000,
      averageRegularity: 1,
    },
  ],
}

const LEAF_WATER_QUANTITY: WaterQuantityPeriodicResponse = {
  lgdId: 1,
  departmentId: 0,
  scale: 'day',
  startDate: '2026-03-01',
  endDate: '2026-03-02',
  periodCount: 2,
  metrics: [
    {
      periodStartDate: '2026-03-01',
      periodEndDate: '2026-03-01',
      householdCount: 100,
      achievedFhtcCount: 100,
      plannedFhtcCount: 100,
      totalSuppliedFhtcDays: 100,
    },
    {
      periodStartDate: '2026-03-02',
      periodEndDate: '2026-03-02',
      householdCount: 100,
      achievedFhtcCount: 100,
      plannedFhtcCount: 100,
      totalSuppliedFhtcDays: 100,
    },
  ],
}

describe('useCentralDashboardKpis', () => {
  it('derives national water and regularity KPIs from national dashboard payloads', () => {
    const nationalResponse: NationalDashboardResponse = {
      ...emptyNationalResponse,
      stateWiseQuantityPerformance: [
        {
          tenantId: 1,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 1,
          supplyDaysInEfficientRange: 30,
          totalHouseholdCount: 100,
          totalAchievedFhtcCount: 500,
          totalWaterSuppliedLiters: 90_000_000,
          avgWaterSupplyPerScheme: 90_000_000,
          totalSuppliedFhtcDays: 15_000,
        },
      ],
      stateWiseRegularity: [
        {
          tenantId: 1,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 1,
          totalSupplyDays: 30,
          regularSchemeCount: 1,
          averageRegularity: 1,
        },
      ],
    }

    const kpis = renderKpis('national', {
      national: loaded(nationalResponse),
      previousNational: loaded(emptyNationalResponse),
    })

    expect(kpis.currentWaterSupplyKpis).toEqual({
      quantityMld: 3,
      quantityLpcd: 1200,
    })
    expect(kpis.currentRegularityKpi).toBe(100)
    expect(kpis.comparisonDays).toBe(30)
  })

  it('derives leaf water and regularity KPIs from periodic payloads', () => {
    const kpis = renderKpis('leaf', {
      leafSchemeRegularity: loaded(LEAF_SCHEME_REGULARITY),
      leafWaterQuantity: loaded(LEAF_WATER_QUANTITY),
    })

    expect(kpis.currentWaterSupplyKpis).toEqual({
      quantityMld: 0.05,
      quantityLpcd: 100,
    })
    expect(kpis.currentRegularityKpi).toBe(100)
  })

  it('prefers current water-supply KPI payload when it has supplied-water data', () => {
    const kpis = renderKpis('region', {
      averageWaterSupply: loaded(buildWaterSupply(30_000_000)),
      currentRegularity: loaded(REGULARITY),
      currentWaterSupply: loaded(buildWaterSupply()),
    })

    expect(kpis.currentWaterSupplyKpis).toEqual({
      quantityMld: 3,
      quantityLpcd: 1200,
    })
    expect(kpis.currentRegularityKpi).toBe(100)
  })

  it('leaves every figure missing until its data loads', () => {
    const missingWaterSupply = { quantityMld: 'missing', quantityLpcd: 'missing' }

    ;(['national', 'region', 'leaf'] as const).forEach((level) => {
      expect(renderKpis(level, { national: loading, currentWaterSupply: loading })).toEqual({
        comparisonDays: 30,
        continuousSchemesCount: 'missing',
        criticalSchemesCount: 'missing',
        currentRegularityKpi: 'missing',
        currentWaterSupplyKpis: missingWaterSupply,
        previousContinuousSchemesCount: 'missing',
        previousRegularityKpi: 'missing',
        previousWaterSupplyKpis: missingWaterSupply,
      })
    })
  })

  it('marks both national periods on their own', () => {
    const kpis = renderKpis('national', {
      national: loaded(emptyNationalResponse),
      previousNational: failed,
    })

    expect(kpis.currentWaterSupplyKpis).toEqual({ quantityMld: 0, quantityLpcd: 0 })
    expect(kpis.currentRegularityKpi).toBe(0)
    expect(kpis.previousWaterSupplyKpis).toEqual({ quantityMld: 'failed', quantityLpcd: 'failed' })
    expect(kpis.previousRegularityKpi).toBe('failed')
  })

  it('reads the scheme counts and keeps a failed one apart from zero', () => {
    const counts = {
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      list: false,
      page: null,
      limit: null,
      schemes: null,
    }
    const kpis = renderKpis('region', {
      continuousSchemes: loaded({ ...counts, continuousSchemeCount: 0 }),
      criticalSchemes: failed,
      previousContinuousSchemes: loaded({ ...counts, continuousSchemeCount: 12 }),
    })

    expect(kpis.continuousSchemesCount).toBe(0)
    expect(kpis.previousContinuousSchemesCount).toBe(12)
    expect(kpis.criticalSchemesCount).toBe('failed')
  })

  describe('region water supply', () => {
    const readCurrentMld = (queries: Partial<CentralDashboardKpiQueries>) =>
      renderKpis('region', queries).currentWaterSupplyKpis.quantityMld

    it('falls back to the child-region response when the own one fails', () => {
      expect(
        readCurrentMld({
          averageWaterSupply: loaded(buildWaterSupply()),
          currentWaterSupply: failed,
        })
      ).toBe(3)
    })

    it('keeps an own zero when the child-region response fails', () => {
      expect(
        readCurrentMld({
          averageWaterSupply: failed,
          currentWaterSupply: loaded(buildWaterSupply(0)),
        })
      ).toBe(0)
    })

    it('fails only once neither response can still arrive', () => {
      expect(readCurrentMld({ averageWaterSupply: loading, currentWaterSupply: failed })).toBe(
        'missing'
      )
      expect(readCurrentMld({ averageWaterSupply: failed, currentWaterSupply: failed })).toBe(
        'failed'
      )
      // The state level never requests its own response.
      expect(readCurrentMld({ averageWaterSupply: failed })).toBe('failed')
    })
  })

  it('fails only the leaf LPCD when the tap-connection days fail', () => {
    const kpis = renderKpis('leaf', {
      leafSchemeRegularity: loaded(LEAF_SCHEME_REGULARITY),
      leafWaterQuantity: failed,
      previousLeafSchemeQuantity: loaded(LEAF_SCHEME_REGULARITY),
      previousLeafSchemeRegularity: loaded(LEAF_SCHEME_REGULARITY),
      previousLeafWaterQuantity: failed,
    })

    expect(kpis.currentWaterSupplyKpis).toEqual({ quantityMld: 0.05, quantityLpcd: 'failed' })
    expect(kpis.previousWaterSupplyKpis).toEqual({ quantityMld: 0.05, quantityLpcd: 'failed' })
    expect(kpis.currentRegularityKpi).toBe(100)
    expect(kpis.previousRegularityKpi).toBe(100)
  })
})
