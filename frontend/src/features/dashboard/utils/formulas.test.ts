import { runInThisContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals'
import type {
  AverageSchemeRegularityResponse,
  AverageWaterSupplyPerRegionResponse,
  EntityPerformance,
  NationalDashboardResponse,
  ReadingSubmissionStatusData,
  ReadingSubmissionRateResponse,
  SchemePerformanceResponse,
  SubmissionStatusResponse,
  WaterSupplyOutageData,
} from '../types'
import {
  calculateAverageRegularityPercent,
  calculateDemandMld,
  calculatePercentChange,
  calculateReadingSubmissionRatePercent,
  calculateQuantityMld,
  calculateQuantityLpcd,
  getRegularityKpi,
  getWaterSupplyKpis,
  getWaterSupplyKpisFromNationalDashboard,
  getWaterSupplyKpisFromPeriodic,
  getRegularityKpiFromPeriodic,
  hasWaterSupplyData,
  mapOutageReasonsFromNationalDashboard,
  mapSchemePerformanceToTable,
  mapSchemePerformanceToSchemeStatus,
  mapTenantBoundariesToPerformance,
  mapReadingSubmissionStatusFromAnalytics,
  mapReadingSubmissionRateFromAnalytics,
  mapReadingSubmissionRateFromNationalDashboard,
  mapQuantityPerformanceFromAnalytics,
  mapQuantityPerformanceFromNationalDashboard,
  mapRegularityPerformanceFromAnalytics,
  mapRegularityPerformanceFromNationalDashboard,
  mapOverallPerformanceFromAnalytics,
  mapOverallPerformanceFromNationalDashboard,
  resolveDaysInRange,
} from './formulas'

describe('dashboard formulas', () => {
  it('resolves days in range from payload value first', () => {
    expect(resolveDaysInRange(7, '2026-03-01', '2026-03-30')).toBe(7)
  })

  it('falls back to inclusive date difference for days in range', () => {
    expect(resolveDaysInRange(0, '2026-03-01', '2026-03-07')).toBe(7)
  })

  it.each([
    ['reversed', '2026-03-07', '2026-03-01'],
    ['malformed', '2026-03', '2026-03-07'],
    ['missing', undefined, undefined],
  ])('falls back to 30 days when the range is %s', (_, startDate, endDate) => {
    expect(resolveDaysInRange(undefined, startDate, endDate)).toBe(30)
  })

  describe('in a timezone with daylight saving', () => {
    // Jest gives tests a copy of process.env, and only the real one changes the timezone.
    const { env } = runInThisContext('process') as NodeJS.Process
    const originalTimezone = env.TZ

    beforeEach(() => {
      env.TZ = 'America/New_York'
    })

    afterEach(() => {
      if (originalTimezone === undefined) {
        delete env.TZ
      } else {
        env.TZ = originalTimezone
      }
    })

    it.each([
      ['clocks go forward', '2026-03-01', '2026-03-31', 31],
      ['clocks go back', '2026-11-01', '2026-11-30', 30],
    ])('counts every calendar day when %s', (_, startDate, endDate, expectedDays) => {
      const offsetAt = (date: string) => new Date(`${date}T00:00:00`).getTimezoneOffset()
      expect(offsetAt(startDate)).not.toBe(offsetAt(endDate))

      expect(resolveDaysInRange(undefined, startDate, endDate)).toBe(expectedDays)
    })
  })

  it('calculates quantity in MLD from liters and day range', () => {
    expect(calculateQuantityMld(90_000_000, 30)).toBe(3)
  })

  it('calculates quantity in LPCD from liters, supplied FHTC-days, and P', () => {
    expect(calculateQuantityLpcd(90_000_000, 15_000, 5)).toBe(1200)
  })

  it.each([
    ['supplied FHTC-days is 0', 90_000_000, 0, 5],
    ['supplied FHTC-days is negative', 90_000_000, -1, 5],
    ['supplied FHTC-days is not finite', 90_000_000, Number.NaN, 5],
    ['liters is 0', 0, 15_000, 5],
    ['persons per household is 0', 90_000_000, 15_000, 0],
  ])('returns 0 LPCD instead of dividing when %s', (_, liters, suppliedFhtcDays, persons) => {
    expect(calculateQuantityLpcd(liters, suppliedFhtcDays, persons)).toBe(0)
  })

  it('reports 0 LPCD from scheme rows because they carry no totalSuppliedFhtcDays', () => {
    const response: AverageWaterSupplyPerRegionResponse = {
      tenantId: 17,
      stateCode: 'AS',
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 1,
      childRegionCount: 0,
      schemes: [
        {
          schemeId: 1,
          schemeName: 'Scheme A',
          householdCount: 600,
          totalAchievedFhtcCount: 500,
          totalWaterSuppliedLiters: 90_000_000,
          supplyDays: 30,
          avgLitersPerHousehold: 0,
        },
      ],
      childRegions: [],
    }

    expect(getWaterSupplyKpis(response, 5)).toEqual({
      quantityMld: 3,
      quantityLpcd: 0,
    })
  })

  it('uses currentRegion directly for KPI totals when present, ignoring childRegions sum', () => {
    const response: AverageWaterSupplyPerRegionResponse = {
      tenantId: 17,
      stateCode: 'AS',
      parentLgdLevel: 2,
      parentDepartmentLevel: 0,
      startDate: '2026-01-01',
      endDate: '2026-06-28',
      daysInRange: 179,
      schemeCount: 312,
      childRegionCount: 2,
      currentRegion: {
        lgdId: 4,
        departmentId: null,
        title: null,
        totalHouseholdCount: 124500,
        totalAchievedFhtcCount: 118200,
        totalWaterSuppliedLiters: 1_062_300_000,
        totalPlannedFhtcCount: 130000,
        schemeCount: 312,
        avgWaterSupplyPerScheme: 3_404_166.67,
        totalSuppliedFhtcDays: 15_000_000,
      },
      schemes: [],
      childRegions: [
        {
          lgdId: 41,
          departmentId: 0,
          title: 'Block A',
          totalHouseholdCount: 60000,
          totalAchievedFhtcCount: 50000,
          totalWaterSuppliedLiters: 400_000_000,
          totalPlannedFhtcCount: 65000,
          schemeCount: 150,
          avgWaterSupplyPerScheme: 2_666_666,
          totalSuppliedFhtcDays: 7_000_000,
        },
        {
          lgdId: 42,
          departmentId: 0,
          title: 'Block B',
          totalHouseholdCount: 64500,
          totalAchievedFhtcCount: 68200,
          totalWaterSuppliedLiters: 662_300_000,
          totalPlannedFhtcCount: 65000,
          schemeCount: 162,
          avgWaterSupplyPerScheme: 4_088_271,
          totalSuppliedFhtcDays: 9_000_000,
        },
      ],
    }

    // currentRegion values, not sum of childRegions
    expect(getWaterSupplyKpis(response, 5)).toEqual({
      quantityMld: Number((1_062_300_000 / 179 / 1_000_000).toFixed(2)),
      quantityLpcd: Number((1_062_300_000 / (15_000_000 * 5)).toFixed(1)),
    })
  })

  it('sums childRegions supplied FHTC-days when currentRegion omits totalSuppliedFhtcDays', () => {
    const response: AverageWaterSupplyPerRegionResponse = {
      tenantId: 17,
      stateCode: 'AS',
      parentLgdLevel: 2,
      parentDepartmentLevel: 0,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 2,
      childRegionCount: 2,
      currentRegion: {
        lgdId: 4,
        departmentId: null,
        title: null,
        totalHouseholdCount: 1000,
        totalAchievedFhtcCount: 1000,
        totalWaterSuppliedLiters: 90_000_000,
        schemeCount: 2,
        avgWaterSupplyPerScheme: 0,
      },
      childRegions: [
        {
          lgdId: 41,
          departmentId: 0,
          title: 'Block A',
          totalHouseholdCount: 500,
          totalWaterSuppliedLiters: 40_000_000,
          schemeCount: 1,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 6_000,
        },
        {
          lgdId: 42,
          departmentId: 0,
          title: 'Block B',
          totalHouseholdCount: 500,
          totalWaterSuppliedLiters: 50_000_000,
          schemeCount: 1,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 9_000,
        },
      ],
    }

    expect(getWaterSupplyKpis(response, 5)).toEqual({
      quantityMld: 3,
      quantityLpcd: 1200,
    })
  })

  it('reports 0 LPCD when no region carries totalSuppliedFhtcDays, regardless of FHTC counts', () => {
    const response: AverageWaterSupplyPerRegionResponse = {
      tenantId: 17,
      stateCode: 'AS',
      parentLgdLevel: 2,
      parentDepartmentLevel: 0,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 1,
      childRegionCount: 1,
      currentRegion: {
        lgdId: 4,
        departmentId: null,
        title: null,
        totalHouseholdCount: 500,
        totalAchievedFhtcCount: 500,
        totalWaterSuppliedLiters: 90_000_000,
        schemeCount: 1,
        avgWaterSupplyPerScheme: 0,
        totalSuppliedFhtcDays: null,
      },
      childRegions: [
        {
          lgdId: 41,
          departmentId: 0,
          title: 'Block A',
          totalHouseholdCount: 500,
          totalAchievedFhtcCount: 500,
          totalWaterSuppliedLiters: 90_000_000,
          schemeCount: 1,
          avgWaterSupplyPerScheme: 0,
        },
      ],
    }

    expect(getWaterSupplyKpis(response, 5)).toEqual({
      quantityMld: 3,
      quantityLpcd: 0,
    })
  })

  it('calculates demand in MLD from FHTC count, persons, and liters per person', () => {
    expect(calculateDemandMld(500, 5, 50)).toBe(0.13)
  })

  it('calculates village KPI totals using totalWaterQuantity from scheme-regularity and summed totalSuppliedFhtcDays from water-quantity', () => {
    expect(
      getWaterSupplyKpisFromPeriodic(
        {
          lgdId: 19501,
          departmentId: 0,
          schemeCount: 1,
          scale: 'day',
          startDate: '2026-02-25',
          endDate: '2026-02-26',
          periodCount: 2,
          metrics: [
            {
              periodStartDate: '2026-02-25',
              periodEndDate: '2026-02-25',
              totalSupplyDays: 1,
              totalWaterQuantity: 41_243,
              averageRegularity: 1,
            },
            {
              periodStartDate: '2026-02-26',
              periodEndDate: '2026-02-26',
              totalSupplyDays: 1,
              totalWaterQuantity: 50_100,
              averageRegularity: 1,
            },
          ],
        },
        {
          lgdId: 19501,
          departmentId: 0,
          scale: 'day',
          startDate: '2026-02-25',
          endDate: '2026-02-26',
          periodCount: 2,
          metrics: [
            {
              periodStartDate: '2026-02-25',
              periodEndDate: '2026-02-25',
              householdCount: 0,
              achievedFhtcCount: 501,
              plannedFhtcCount: 448,
              totalSuppliedFhtcDays: 400,
            },
            {
              periodStartDate: '2026-02-26',
              periodEndDate: '2026-02-26',
              householdCount: 0,
              achievedFhtcCount: 500,
              plannedFhtcCount: 448,
              totalSuppliedFhtcDays: 500,
            },
          ],
        }
      )
    ).toEqual({
      quantityMld: 0.05,
      // 91_343 L / (900 FHTC-days × 5)
      quantityLpcd: 20.3,
    })
  })

  it('reports 0 village LPCD when buckets carry no supplied FHTC-days (missing or 0), ignoring FHTC counts', () => {
    expect(
      getWaterSupplyKpisFromPeriodic(
        {
          lgdId: 19501,
          departmentId: 0,
          schemeCount: 1,
          scale: 'day',
          startDate: '2026-02-25',
          endDate: '2026-02-26',
          periodCount: 2,
          metrics: [
            {
              periodStartDate: '2026-02-25',
              periodEndDate: '2026-02-25',
              totalSupplyDays: 1,
              totalWaterQuantity: 41_243,
              averageRegularity: 1,
            },
            {
              periodStartDate: '2026-02-26',
              periodEndDate: '2026-02-26',
              totalSupplyDays: 1,
              totalWaterQuantity: 50_100,
              averageRegularity: 1,
            },
          ],
        },
        {
          lgdId: 19501,
          departmentId: 0,
          scale: 'day',
          startDate: '2026-02-25',
          endDate: '2026-02-26',
          periodCount: 2,
          metrics: [
            {
              periodStartDate: '2026-02-25',
              periodEndDate: '2026-02-25',
              householdCount: 0,
              totalAchievedFhtcCount: 501,
              achievedFhtcCount: 5,
              plannedFhtcCount: 448,
            },
            {
              periodStartDate: '2026-02-26',
              periodEndDate: '2026-02-26',
              householdCount: 0,
              totalAchievedFhtcCount: 500,
              achievedFhtcCount: 5,
              plannedFhtcCount: 448,
              totalSuppliedFhtcDays: 0,
            },
          ],
        }
      )
    ).toEqual({
      quantityMld: 0.05,
      quantityLpcd: 0,
    })
  })

  it('skips metrics with invalid dates in both scheme-regularity and water-quantity responses', () => {
    expect(
      getWaterSupplyKpisFromPeriodic(
        {
          lgdId: 19501,
          departmentId: 0,
          schemeCount: 1,
          scale: 'day',
          startDate: '2026-02-25',
          endDate: '2026-02-26',
          periodCount: 2,
          metrics: [
            {
              periodStartDate: '',
              periodEndDate: '',
              totalSupplyDays: 0,
              totalWaterQuantity: 999_999,
              averageRegularity: 1,
            },
            {
              periodStartDate: '2026-02-26',
              periodEndDate: '2026-02-26',
              totalSupplyDays: 1,
              totalWaterQuantity: 50_100,
              averageRegularity: 1,
            },
          ],
        },
        {
          lgdId: 19501,
          departmentId: 0,
          scale: 'day',
          startDate: '2026-02-25',
          endDate: '2026-02-26',
          periodCount: 2,
          metrics: [
            {
              periodStartDate: '',
              periodEndDate: '',
              householdCount: 0,
              totalAchievedFhtcCount: 999,
              achievedFhtcCount: 999,
              plannedFhtcCount: 448,
              totalSuppliedFhtcDays: 9_999,
            },
            {
              periodStartDate: '2026-02-26',
              periodEndDate: '2026-02-26',
              householdCount: 0,
              totalAchievedFhtcCount: 500,
              achievedFhtcCount: 500,
              plannedFhtcCount: 448,
              totalSuppliedFhtcDays: 500,
            },
          ],
        }
      )
    ).toEqual({
      quantityMld: 0.05,
      quantityLpcd: 20,
    })
  })

  it('calculates village regularity KPI from periodic regularity metrics', () => {
    expect(
      getRegularityKpiFromPeriodic({
        lgdId: 19501,
        departmentId: 0,
        schemeCount: 1,
        scale: 'day',
        startDate: '2026-02-25',
        endDate: '2026-02-26',
        periodCount: 2,
        metrics: [
          {
            periodStartDate: '2026-02-25',
            periodEndDate: '2026-02-25',
            totalSupplyDays: 1,
            averageRegularity: 100,
          },
          {
            periodStartDate: '2026-02-26',
            periodEndDate: '2026-02-26',
            totalSupplyDays: 0,
            averageRegularity: 0,
          },
        ],
      })
    ).toBe(50)
  })

  it('calculates state KPI totals from child regions when scheme rows are absent', () => {
    const response: AverageWaterSupplyPerRegionResponse = {
      tenantId: 17,
      stateCode: 'AS',
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      startDate: '2026-02-17',
      endDate: '2026-03-18',
      daysInRange: 30,
      schemeCount: 0,
      childRegionCount: 2,
      schemes: [],
      childRegions: [
        {
          lgdId: 2,
          departmentId: 0,
          title: 'Bajali',
          totalHouseholdCount: 0,
          totalWaterSuppliedLiters: 216_834_394,
          schemeCount: 214,
          avgWaterSupplyPerScheme: 0,
        },
        {
          lgdId: 3,
          departmentId: 0,
          title: 'Baksa',
          totalHouseholdCount: 0,
          totalWaterSuppliedLiters: 469_808_868,
          schemeCount: 523,
          avgWaterSupplyPerScheme: 0,
        },
      ],
    }

    expect(getWaterSupplyKpis(response, 5)).toEqual({
      quantityMld: 22.89,
      quantityLpcd: 0,
    })
  })

  it('prefers child region totals for KPIs when both schemes and childRegions are present', () => {
    const response: AverageWaterSupplyPerRegionResponse = {
      tenantId: 17,
      stateCode: 'AS',
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 1,
      childRegionCount: 1,
      schemes: [
        {
          schemeId: 1,
          schemeName: 'Scheme A',
          householdCount: 600,
          totalAchievedFhtcCount: 0,
          totalWaterSuppliedLiters: 90_000_000,
          supplyDays: 30,
          avgLitersPerHousehold: 0,
        },
      ],
      childRegions: [
        {
          lgdId: 1,
          departmentId: 0,
          title: 'Region A',
          totalHouseholdCount: 600,
          totalAchievedFhtcCount: 500,
          totalWaterSuppliedLiters: 90_000_000,
          schemeCount: 1,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 15_000,
        },
      ],
    }

    expect(getWaterSupplyKpis(response, 5)).toEqual({
      quantityMld: 3,
      quantityLpcd: 1200,
    })
  })

  it('treats child-region water quantity totals as usable KPI data', () => {
    const response: AverageWaterSupplyPerRegionResponse = {
      tenantId: 17,
      stateCode: 'AS',
      parentLgdLevel: 0,
      parentDepartmentLevel: 2,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 0,
      childRegionCount: 2,
      schemes: [],
      childRegions: [
        {
          lgdId: 1,
          departmentId: 11,
          title: 'Division A',
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 8000,
          totalWaterSuppliedLiters: 120_000_000,
          schemeCount: 1,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 240_000,
        },
        {
          lgdId: 2,
          departmentId: 12,
          title: 'Division B',
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 12000,
          totalWaterSuppliedLiters: 210_000_000,
          schemeCount: 1,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 360_000,
        },
      ],
    }

    expect(hasWaterSupplyData(response)).toBe(true)
    expect(getWaterSupplyKpis(response, 5)).toEqual({
      quantityMld: 11,
      quantityLpcd: 110,
    })
  })

  it('calculates national KPI LPCD from summed state totalSuppliedFhtcDays, counting a missing value as 0', () => {
    const response: NationalDashboardResponse = {
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      stateWiseQuantityPerformance: [
        {
          tenantId: 17,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 10,
          supplyDaysInEfficientRange: 0,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 1_000,
          totalWaterSuppliedLiters: 60_000_000,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 10_000,
        },
        {
          tenantId: 18,
          stateCode: 'MP',
          stateTitle: 'Madhya Pradesh',
          schemeCount: 10,
          supplyDaysInEfficientRange: 0,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 1_000,
          totalWaterSuppliedLiters: 30_000_000,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 5_000,
        },
        {
          tenantId: 19,
          stateCode: 'TG',
          stateTitle: 'Telangana',
          schemeCount: 10,
          supplyDaysInEfficientRange: 0,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 1_000,
          totalWaterSuppliedLiters: 0,
          avgWaterSupplyPerScheme: 0,
        },
      ],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    }

    expect(getWaterSupplyKpisFromNationalDashboard(response, 5)).toEqual({
      quantityMld: 3,
      // 90_000_000 L / (15_000 FHTC-days × 5)
      quantityLpcd: 1200,
    })
  })

  it('calculates average regularity percent from regular schemes and total schemes', () => {
    expect(calculateAverageRegularityPercent(15, 30)).toBe(50)
    expect(calculateAverageRegularityPercent(7, 10)).toBe(70)
    expect(calculateAverageRegularityPercent(0, 10)).toBe(0)
    expect(calculateAverageRegularityPercent(5, 0)).toBe(0)
  })

  it('preserves regularity precision when calculating percentage change', () => {
    const createRegularityResponse = (
      averageRegularity: number
    ): AverageSchemeRegularityResponse => ({
      lgdId: 1,
      parentDepartmentId: 0,
      parentLgdLevel: 0,
      parentDepartmentLevel: 0,
      scope: 'current',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      daysInRange: 31,
      schemeCount: 17394,
      totalSupplyDays: 0,
      averageRegularity,
      childRegionCount: 0,
      childRegions: [],
    })
    const previousRegularity = getRegularityKpi(createRegularityResponse(0.0022))
    const currentRegularity = getRegularityKpi(createRegularityResponse(0.0456))

    expect(previousRegularity).toBeCloseTo(0.22)
    expect(currentRegularity).toBeCloseTo(4.56)
    expect(calculatePercentChange(currentRegularity, previousRegularity)).toBe(1972.7)
  })

  it('calculates reading submission rate percent from submission days, schemes, and day range', () => {
    expect(calculateReadingSubmissionRatePercent(45, 3, 30)).toBe(50)
  })

  it('maps quantity analytics response into chart data with fallback metadata', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'alpha',
        name: 'Region Alpha',
        coverage: 72,
        regularity: 65,
        continuity: 0,
        quantity: 0,
        compositeScore: 68,
        status: 'good',
      },
    ]
    const response: AverageWaterSupplyPerRegionResponse = {
      tenantId: 16,
      stateCode: 'TG',
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 2,
      childRegionCount: 1,
      schemes: [],
      childRegions: [
        {
          lgdId: 100,
          departmentId: 0,
          title: 'REGION ALPHA',
          totalHouseholdCount: 1000,
          totalAchievedFhtcCount: 500,
          totalWaterSuppliedLiters: 90_000_000,
          schemeCount: 2,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 15_000,
        },
      ],
    }

    expect(mapQuantityPerformanceFromAnalytics(response, fallbackData)).toEqual([
      {
        ...fallbackData[0],
        name: 'Region Alpha',
        coverage: 50,
        quantity: 1200,
      },
    ])
  })

  it('does not use reading submission rate as a quantity fallback for tenant boundary maps', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childDepartmentId: 10,
              childDepartmentTitle: 'Region Alpha',
              readingSubmissionRate: 0.72,
              averageSchemeRegularity: 0.15,
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
          ],
        },
        []
      )
    ).toEqual([
      expect.objectContaining({
        name: 'Region Alpha',
        regularity: 15,
        quantity: -1,
        compositeScore: 48,
      }),
    ])
  })

  it('prefers tenant boundary averageSchemeRegularity over fallback regularity for map regions', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childDepartmentId: 10,
              childDepartmentTitle: 'Region Alpha',
              averageSchemeRegularity: 0.75,
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
          ],
        },
        [
          {
            id: '10',
            name: 'Region Alpha',
            coverage: 5,
            regularity: 4.5,
            continuity: 0,
            quantity: 16.6,
            compositeScore: 0,
            status: 'needs-attention',
          },
        ]
      )
    ).toEqual([
      expect.objectContaining({
        id: '10',
        name: 'Region Alpha',
        regularity: 75,
      }),
    ])
  })

  it('does not fall back to overall performance regularity when tenant boundary regularity is missing', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childDepartmentId: 10,
              childDepartmentTitle: 'Region Alpha',
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
          ],
        },
        [
          {
            id: '10',
            name: 'Region Alpha',
            coverage: 5,
            regularity: 91,
            continuity: 0,
            quantity: 16.6,
            compositeScore: 0,
            status: 'needs-attention',
          },
        ]
      )
    ).toEqual([
      expect.objectContaining({
        id: '10',
        name: 'Region Alpha',
        regularity: -1,
      }),
    ])
  })

  it('preserves 0% regularity for zero regular schemes when mapping tenant boundary regions', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childDepartmentId: 10,
              childDepartmentTitle: 'Region Alpha',
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
          ],
        },
        [
          {
            id: '10',
            name: 'Region Alpha',
            coverage: 5,
            regularity: 91,
            continuity: 0,
            quantity: 16.6,
            compositeScore: 0,
            status: 'needs-attention',
          },
        ],
        [],
        {
          lgdId: 0,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          scope: 'child',
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 1,
          totalSupplyDays: 0,
          averageRegularity: 0,
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 0,
              departmentId: 10,
              title: 'Region Alpha',
              schemeCount: 1,
              totalSupplyDays: 0,
              regularSchemeCount: 0,
              averageRegularity: 0.75,
            },
          ],
        }
      )
    ).toEqual([
      expect.objectContaining({
        id: '10',
        name: 'Region Alpha',
        regularity: 0,
      }),
    ])
  })

  it('uses water quantity region-wise analytics when mapping tenant boundary quantity percent', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childDepartmentId: 10,
              childDepartmentTitle: 'Region Alpha',
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
          ],
        },
        [],
        [],
        {
          lgdId: 0,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          scope: 'child',
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 1,
          totalSupplyDays: 0,
          averageRegularity: 0,
          childRegionCount: 0,
          childRegions: [],
        },
        {
          parentLgdId: 0,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 0,
              departmentId: 10,
              title: 'Region Alpha',
              householdCount: 150,
              achievedFhtcCount: 120,
              plannedFhtcCount: 150,
              waterQuantity: 8200,
              supplyDaysInEfficientRange: 45,
            },
          ],
        },
        {
          tenantId: 17,
          stateCode: 'AS',
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 2,
          childRegionCount: 1,
          schemes: [],
          childRegions: [
            {
              lgdId: 0,
              departmentId: 10,
              title: 'Region Alpha',
              totalHouseholdCount: 0,
              totalWaterSuppliedLiters: 0,
              schemeCount: 2,
              avgWaterSupplyPerScheme: 0,
            },
          ],
        }
      )
    ).toEqual([
      expect.objectContaining({
        id: '10',
        name: 'Region Alpha',
        quantity: 75,
      }),
    ])
  })

  it('shows no data for tenant boundary quantity when the water supply scheme count is zero', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childDepartmentId: 10,
              childDepartmentTitle: 'Region Alpha',
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
          ],
        },
        [],
        [],
        undefined,
        {
          parentLgdId: 0,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 0,
              departmentId: 10,
              title: 'Region Alpha',
              householdCount: 0,
              achievedFhtcCount: 0,
              plannedFhtcCount: 0,
              waterQuantity: 0,
              supplyDaysInEfficientRange: 0,
            },
          ],
        },
        {
          tenantId: 17,
          stateCode: 'AS',
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: null,
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 0,
              departmentId: 10,
              title: 'Region Alpha',
              totalHouseholdCount: 0,
              totalWaterSuppliedLiters: 0,
              schemeCount: 0,
              avgWaterSupplyPerScheme: 0,
            },
          ],
        }
      )
    ).toEqual([
      expect.objectContaining({
        id: '10',
        name: 'Region Alpha',
        quantity: -1,
      }),
    ])
  })

  it('shows no data for tenant boundary quantity when the water supply response is missing', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childDepartmentId: 10,
              childDepartmentTitle: 'Region Alpha',
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
          ],
        },
        [],
        [],
        undefined,
        {
          parentLgdId: 0,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-01',
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 0,
              departmentId: 10,
              title: 'Region Alpha',
              householdCount: 0,
              achievedFhtcCount: 0,
              plannedFhtcCount: 0,
              waterQuantity: 8200,
              supplyDaysInEfficientRange: 45,
            },
          ],
        }
      )
    ).toEqual([
      expect.objectContaining({
        id: '10',
        name: 'Region Alpha',
        quantity: -1,
      }),
    ])
  })

  it('scales tenant boundary quantity by the water supply window, not the widened regularity window', () => {
    // Backend behaviour for a single-date request: water-quantity/region-wise reports the
    // requested day and no daysInRange, while scheme-regularity/average silently widens the
    // window to the trailing 30 days. Cachar: 640 supply days over 1821 schemes in 1 day.
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 1,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childLgdId: 7,
              childLgdTitle: 'Cachar',
              boundaryGeoJson: null,
            },
          ],
        },
        [],
        [],
        {
          lgdId: 1,
          parentDepartmentId: null,
          parentLgdLevel: 1,
          parentDepartmentLevel: null,
          scope: 'child',
          startDate: '2026-08-08',
          endDate: '2026-09-06',
          daysInRange: 30,
          schemeCount: 35820,
          totalSupplyDays: 553488,
          regularSchemeCount: 8053,
          averageRegularity: 0.2248,
          thresholdPercent: 90,
          thresholdDays: 27,
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 7,
              departmentId: null,
              title: 'Cachar',
              schemeCount: 1821,
              totalSupplyDays: 31524,
              regularSchemeCount: 458,
              averageRegularity: 0.2515,
            },
          ],
        },
        {
          parentLgdId: 1,
          parentDepartmentId: null,
          parentLgdLevel: 1,
          parentDepartmentLevel: null,
          startDate: '2026-09-06',
          endDate: '2026-09-06',
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 7,
              departmentId: null,
              title: 'Cachar',
              householdCount: 0,
              achievedFhtcCount: 405598,
              plannedFhtcCount: 431349,
              waterQuantity: 672276807,
              supplyDaysInEfficientRange: 640,
            },
          ],
        },
        {
          tenantId: 1,
          stateCode: 'AS',
          parentLgdLevel: 1,
          parentDepartmentLevel: null,
          startDate: '2026-09-06',
          endDate: '2026-09-06',
          daysInRange: 1,
          schemeCount: null,
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 7,
              departmentId: null,
              title: 'Cachar',
              totalHouseholdCount: 0,
              totalAchievedFhtcCount: 405598,
              totalPlannedFhtcCount: 431349,
              totalWaterSuppliedLiters: 672276807,
              schemeCount: 1821,
              avgWaterSupplyPerScheme: 369180.0148,
            },
          ],
        }
      )
    ).toEqual([
      expect.objectContaining({
        id: '7',
        name: 'Cachar',
        quantity: 35.1,
        regularity: 25.2,
      }),
    ])
  })

  it('falls back to the water supply date range when its daysInRange is unusable', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 1,
          childRegions: [
            {
              childDepartmentId: 10,
              childDepartmentTitle: 'Region Alpha',
              boundaryGeoJson: null,
            },
          ],
        },
        [],
        [],
        undefined,
        {
          parentLgdId: 0,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-07',
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 0,
              departmentId: 10,
              title: 'Region Alpha',
              householdCount: 0,
              achievedFhtcCount: 0,
              plannedFhtcCount: 0,
              waterQuantity: 0,
              supplyDaysInEfficientRange: 14,
            },
          ],
        },
        {
          tenantId: 17,
          stateCode: 'AS',
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          startDate: '2026-03-01',
          endDate: '2026-03-07',
          daysInRange: 0,
          schemeCount: null,
          childRegionCount: 1,
          childRegions: [
            {
              lgdId: 0,
              departmentId: 10,
              title: 'Region Alpha',
              totalHouseholdCount: 0,
              totalWaterSuppliedLiters: 0,
              schemeCount: 4,
              avgWaterSupplyPerScheme: 0,
            },
          ],
        }
      )
    ).toEqual([
      expect.objectContaining({
        id: '10',
        name: 'Region Alpha',
        quantity: 50,
      }),
    ])
  })

  it('matches tenant boundary regions to overall performance rows by department id before index', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 2,
          childRegions: [
            {
              childDepartmentId: 601,
              childDepartmentTitle: 'Region 1',
              averageSchemeRegularity: 0.14,
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
            {
              childDepartmentId: 602,
              childDepartmentTitle: 'Region 2',
              averageSchemeRegularity: 0.12,
              averagePerformanceScore: 0.44,
              boundaryGeoJson: null,
            },
          ],
        },
        [
          {
            id: '602',
            name: 'Karbi Anglong Autonomous Council',
            coverage: 5,
            regularity: 12,
            continuity: 0,
            quantity: 16.6,
            compositeScore: 0,
            status: 'needs-attention',
          },
          {
            id: '601',
            name: 'Dhac(Haflong) Zone',
            coverage: 3,
            regularity: 14,
            continuity: 0,
            quantity: 36.6,
            compositeScore: 0,
            status: 'needs-attention',
          },
        ],
        [
          { locationId: 601, label: 'Dhac(Haflong) Zone' },
          { locationId: 602, label: 'Karbi Anglong Autonomous Council' },
        ]
      )
    ).toEqual([
      expect.objectContaining({
        id: '601',
        name: 'Dhac(Haflong) Zone',
        coverage: 3,
        regularity: 14,
        quantity: -1,
      }),
      expect.objectContaining({
        id: '602',
        name: 'Karbi Anglong Autonomous Council',
        coverage: 5,
        regularity: 12,
        quantity: -1,
      }),
    ])
  })

  it('matches tenant boundary regions by location option id before falling back to index', () => {
    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'AS',
          childBoundaryCount: 2,
          childRegions: [
            {
              childDepartmentTitle: 'Region 1',
              averageSchemeRegularity: 0.14,
              averagePerformanceScore: 0.48,
              boundaryGeoJson: null,
            },
            {
              childDepartmentTitle: 'Region 2',
              averageSchemeRegularity: 0.12,
              averagePerformanceScore: 0.44,
              boundaryGeoJson: null,
            },
          ],
        },
        [
          {
            id: '602',
            name: 'Karbi Anglong Autonomous Council',
            coverage: 5,
            regularity: 12,
            continuity: 0,
            quantity: 16.6,
            compositeScore: 0,
            status: 'needs-attention',
          },
          {
            id: '601',
            name: 'Dhac(Haflong) Zone',
            coverage: 3,
            regularity: 14,
            continuity: 0,
            quantity: 36.6,
            compositeScore: 0,
            status: 'needs-attention',
          },
        ],
        [
          { locationId: 601, label: 'Dhac(Haflong) Zone' },
          { locationId: 602, label: 'Karbi Anglong Autonomous Council' },
        ]
      )
    ).toEqual([
      expect.objectContaining({
        id: '601',
        name: 'Dhac(Haflong) Zone',
        coverage: 3,
        regularity: 14,
        quantity: -1,
      }),
      expect.objectContaining({
        id: '602',
        name: 'Karbi Anglong Autonomous Council',
        coverage: 5,
        regularity: 12,
        quantity: -1,
      }),
    ])
  })

  it('draws a region that fails the onboarded check without metrics, from its own boundary', () => {
    const notOnboardedGeometry = {
      type: 'Polygon' as const,
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    }

    expect(
      mapTenantBoundariesToPerformance(
        {
          tenantId: 17,
          stateCode: 'PB',
          childBoundaryCount: 2,
          childRegions: [
            // Listed first, so the index-based fallbacks below would hand it Alpha's row.
            {
              childLgdId: 13,
              childLgdTitle: 'Beta',
              averageSchemeRegularity: 0.9,
              averagePerformanceScore: 0.6,
              boundaryGeoJson: notOnboardedGeometry,
            },
            {
              childLgdId: 12,
              childLgdTitle: 'Alpha',
              averageSchemeRegularity: 0.5,
              boundaryGeoJson: null,
            },
          ],
        },
        [
          {
            id: '12',
            name: 'Alpha',
            coverage: 5,
            regularity: 50,
            continuity: 0,
            quantity: 16.6,
            compositeScore: 0,
            status: 'needs-attention',
          },
        ],
        [{ locationId: 12, label: 'Alpha' }],
        undefined,
        undefined,
        undefined,
        (region) => region.childLgdId === 12
      )
    ).toEqual([
      {
        id: '13',
        name: 'Beta',
        coverage: 0,
        regularity: -1,
        continuity: 0,
        quantity: -1,
        compositeScore: 0,
        status: 'needs-attention',
        boundaryGeoJson: notOnboardedGeometry,
      },
      expect.objectContaining({ id: '12', name: 'Alpha', coverage: 5, regularity: 50 }),
    ])
  })

  it('maps national quantity response using achieved FHTC count for demand when available', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'assam',
        name: 'Assam',
        coverage: 0,
        regularity: 0,
        continuity: 0,
        quantity: 0,
        compositeScore: 68,
        status: 'good',
      },
    ]
    const response: NationalDashboardResponse = {
      startDate: '2026-02-24',
      endDate: '2026-03-25',
      daysInRange: 30,
      stateWiseQuantityPerformance: [
        {
          tenantId: 17,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 17412,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 2_150_302_458,
          totalPlannedFhtcCount: 4_022_202,
          totalWaterSuppliedLiters: 15_706_406_504,
          supplyDaysInEfficientRange: 0,
          avgWaterSupplyPerScheme: 902044.9405,
        },
      ],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    }

    expect(mapQuantityPerformanceFromNationalDashboard(response, fallbackData)).toEqual([
      expect.objectContaining({
        name: 'Assam',
        coverage: 50,
        quantity: 0,
      }),
    ])
  })

  it('maps national quantity response using per-state demand inputs when provided', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'assam',
        name: 'Assam',
        coverage: 0,
        regularity: 0,
        continuity: 0,
        quantity: 0,
        compositeScore: 68,
        status: 'good',
      },
    ]
    const response: NationalDashboardResponse = {
      startDate: '2026-02-24',
      endDate: '2026-03-25',
      daysInRange: 30,
      stateWiseQuantityPerformance: [
        {
          tenantId: 17,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 17412,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 4_000,
          totalPlannedFhtcCount: 4_022_202,
          totalWaterSuppliedLiters: 15_706_406_504,
          avgWaterSupplyPerScheme: 902044.9405,
          supplyDaysInEfficientRange: 0,
          totalSuppliedFhtcDays: 120_000,
        },
      ],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    }

    expect(
      mapQuantityPerformanceFromNationalDashboard(response, fallbackData, 5, 55, () => ({
        averagePersonsPerHousehold: 10,
        litersPerPersonPerDay: 60,
      }))
    ).toEqual([
      expect.objectContaining({
        name: 'Assam',
        coverage: 60,
        quantity: 13088.7,
      }),
    ])
  })

  const fallbackData: EntityPerformance[] = [
    {
      id: 'alpha',
      name: 'Region Alpha',
      coverage: 72,
      regularity: 65,
      continuity: 0,
      quantity: 0,
      compositeScore: 68,
      status: 'good',
    },
  ]

  it.each([
    ['response is undefined', undefined],
    [
      'response has childRegions: []',
      {
        tenantId: 16,
        stateCode: 'TG',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        startDate: '2026-03-01',
        endDate: '2026-03-30',
        daysInRange: 30,
        schemeCount: 0,
        childRegionCount: 0,
        schemes: [],
        childRegions: [],
      } satisfies AverageWaterSupplyPerRegionResponse,
    ],
  ])(
    'intentionally returns an empty array for quantity analytics when %s, even if fallback data exists',
    (_, response) => {
      expect(mapQuantityPerformanceFromAnalytics(response, fallbackData)).toEqual([])
    }
  )

  it('maps regularity analytics response into chart data with fallback metadata', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'alpha',
        name: 'Region Alpha',
        coverage: 72,
        regularity: 0,
        continuity: 0,
        quantity: 4,
        compositeScore: 68,
        status: 'good',
      },
    ]
    const response: AverageSchemeRegularityResponse = {
      lgdId: 100,
      parentDepartmentId: 0,
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      scope: 'child',
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 3,
      totalSupplyDays: 45,
      averageRegularity: 0,
      childRegionCount: 1,
      childRegions: [
        {
          lgdId: 100,
          departmentId: 0,
          title: 'REGION ALPHA',
          schemeCount: 3,
          totalSupplyDays: 45,
          regularSchemeCount: 2,
          averageRegularity: 0,
        },
      ],
    }

    expect(mapRegularityPerformanceFromAnalytics(response, fallbackData)).toEqual([
      {
        ...fallbackData[0],
        name: 'Region Alpha',
        regularity: 66.7,
      },
    ])
  })

  it('falls back to averageRegularity when a child region scheme count is null', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'alpha',
        name: 'Region Alpha',
        coverage: 72,
        regularity: 0,
        continuity: 0,
        quantity: 4,
        compositeScore: 68,
        status: 'good',
      },
    ]
    const response: AverageSchemeRegularityResponse = {
      lgdId: 100,
      parentDepartmentId: 0,
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      scope: 'child',
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 3,
      totalSupplyDays: 45,
      averageRegularity: 0,
      childRegionCount: 1,
      childRegions: [
        {
          lgdId: 100,
          departmentId: 0,
          title: 'REGION ALPHA',
          // Invalid scheme count forces the averageRegularity fallback.
          schemeCount: null as unknown as number,
          totalSupplyDays: 45,
          regularSchemeCount: 2,
          averageRegularity: 0.8,
        },
      ],
    }

    expect(mapRegularityPerformanceFromAnalytics(response, fallbackData)).toEqual([
      {
        ...fallbackData[0],
        name: 'Region Alpha',
        regularity: 80,
      },
    ])
  })

  it('returns an empty array for regularity analytics when child regions are unavailable', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'alpha',
        name: 'Region Alpha',
        coverage: 72,
        regularity: 61,
        continuity: 0,
        quantity: 4,
        compositeScore: 68,
        status: 'good',
      },
    ]

    expect(mapRegularityPerformanceFromAnalytics(undefined, fallbackData)).toEqual([])
  })

  it('returns an empty array for national regularity performance when analytics are unavailable', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'alpha',
        name: 'Region Alpha',
        coverage: 72,
        regularity: 61,
        continuity: 0,
        quantity: 4,
        compositeScore: 68,
        status: 'good',
      },
    ]

    expect(mapRegularityPerformanceFromNationalDashboard(undefined, fallbackData)).toEqual([])
  })

  it('maps overall performance rows from quantity and regularity child responses', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'alpha',
        name: 'Region Alpha',
        coverage: 0,
        regularity: 0,
        continuity: 0,
        quantity: 0,
        compositeScore: 68,
        status: 'good',
      },
    ]
    const waterResponse: AverageWaterSupplyPerRegionResponse = {
      tenantId: 16,
      stateCode: 'TG',
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 2,
      childRegionCount: 1,
      schemes: [],
      childRegions: [
        {
          lgdId: 100,
          departmentId: 0,
          title: 'Region Alpha',
          totalHouseholdCount: 1000,
          totalAchievedFhtcCount: 500,
          totalWaterSuppliedLiters: 90_000_000,
          schemeCount: 2,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 15_000,
        },
      ],
    }
    const regularityResponse: AverageSchemeRegularityResponse = {
      lgdId: 100,
      parentDepartmentId: 0,
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      scope: 'child',
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 3,
      totalSupplyDays: 45,
      averageRegularity: 0,
      childRegionCount: 1,
      childRegions: [
        {
          lgdId: 100,
          departmentId: 0,
          title: 'Region Alpha',
          schemeCount: 3,
          totalSupplyDays: 45,
          regularSchemeCount: 2,
          averageRegularity: 0,
        },
      ],
    }

    expect(
      mapOverallPerformanceFromAnalytics(waterResponse, regularityResponse, fallbackData, 5)
    ).toEqual([
      {
        id: '100',
        name: 'Region Alpha',
        coverage: 3,
        quantity: 1200,
        regularity: 66.7,
        continuity: 0,
        compositeScore: 0,
        status: 'needs-attention',
        households: 500,
      },
    ])
  })

  it('falls back to a zero household count when the region omits totalAchievedFhtcCount', () => {
    const waterResponse: AverageWaterSupplyPerRegionResponse = {
      tenantId: 16,
      stateCode: 'TG',
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 1,
      childRegionCount: 1,
      schemes: [],
      childRegions: [
        {
          lgdId: 100,
          departmentId: 0,
          title: 'Region Alpha',
          totalHouseholdCount: 1000,
          totalWaterSuppliedLiters: 90_000_000,
          schemeCount: 1,
          avgWaterSupplyPerScheme: 0,
        },
      ],
    }

    expect(mapOverallPerformanceFromAnalytics(waterResponse, undefined, [], 5)[0]?.households).toBe(
      0
    )
  })

  it('maps national overall performance households from totalAchievedFhtcCount', () => {
    const response: NationalDashboardResponse = {
      startDate: '2026-02-24',
      endDate: '2026-03-25',
      daysInRange: 30,
      stateWiseQuantityPerformance: [
        {
          tenantId: 17,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 17412,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 97_681,
          totalPlannedFhtcCount: 98_358,
          totalWaterSuppliedLiters: 15_706_406_504,
          supplyDaysInEfficientRange: 0,
          avgWaterSupplyPerScheme: 902044.9405,
        },
      ],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    }

    expect(mapOverallPerformanceFromNationalDashboard(response, [], 5)).toEqual([
      expect.objectContaining({
        name: 'Assam',
        households: 97_681,
      }),
    ])
  })

  it('maps national overall performance LPCD from totalSuppliedFhtcDays, and 0 when it is absent', () => {
    const response: NationalDashboardResponse = {
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      stateWiseQuantityPerformance: [
        {
          tenantId: 17,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 10,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 500,
          totalWaterSuppliedLiters: 90_000_000,
          supplyDaysInEfficientRange: 0,
          avgWaterSupplyPerScheme: 0,
          totalSuppliedFhtcDays: 15_000,
        },
        {
          tenantId: 18,
          stateCode: 'MP',
          stateTitle: 'Madhya Pradesh',
          schemeCount: 10,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 500,
          totalWaterSuppliedLiters: 90_000_000,
          supplyDaysInEfficientRange: 0,
          avgWaterSupplyPerScheme: 0,
        },
      ],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    }

    expect(mapOverallPerformanceFromNationalDashboard(response, [], 5)).toEqual([
      expect.objectContaining({ name: 'Assam', coverage: 3, quantity: 1200, households: 500 }),
      expect.objectContaining({
        name: 'Madhya Pradesh',
        coverage: 3,
        quantity: 0,
        households: 500,
      }),
    ])
  })

  it('falls back to the national household count when achieved FHTC is missing', () => {
    const response: NationalDashboardResponse = {
      startDate: '2026-02-24',
      endDate: '2026-03-25',
      daysInRange: 30,
      stateWiseQuantityPerformance: [
        {
          tenantId: 17,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 17412,
          totalHouseholdCount: 12_500,
          totalWaterSuppliedLiters: 15_706_406_504,
          supplyDaysInEfficientRange: 0,
          avgWaterSupplyPerScheme: 902044.9405,
        },
      ],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    }

    expect(mapOverallPerformanceFromNationalDashboard(response, [], 5)[0]?.households).toBe(12_500)
  })

  it('normalizes inconsistent API casing in overall performance names', () => {
    const waterResponse: AverageWaterSupplyPerRegionResponse = {
      tenantId: 18,
      stateCode: 'AS',
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 1,
      childRegionCount: 1,
      schemes: [],
      childRegions: [
        {
          lgdId: 101,
          departmentId: 0,
          title: 'CHARAIDEO',
          totalHouseholdCount: 100,
          totalAchievedFhtcCount: 100,
          totalWaterSuppliedLiters: 30_000_000,
          schemeCount: 1,
          avgWaterSupplyPerScheme: 0,
        },
      ],
    }
    const regularityResponse: AverageSchemeRegularityResponse = {
      lgdId: 101,
      parentDepartmentId: 0,
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      scope: 'child',
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 1,
      totalSupplyDays: 15,
      averageRegularity: 0,
      childRegionCount: 1,
      childRegions: [
        {
          lgdId: 101,
          departmentId: 0,
          title: 'CHARAIDEO',
          schemeCount: 1,
          totalSupplyDays: 15,
          regularSchemeCount: 1,
          averageRegularity: 0,
        },
      ],
    }

    expect(
      mapOverallPerformanceFromAnalytics(waterResponse, regularityResponse, [], 5)[0]?.name
    ).toBe('Charaideo')
  })

  it('normalizes inconsistent API casing in scheme performance table rows', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 1,
          parentDepartmentId: 0,
          parentLgdCName: 'state',
          parentDepartmentCName: '',
          parentLgdTitle: 'Assam',
          parentDepartmentTitle: '',
          startDate: '2026-03-14',
          endDate: '2026-03-14',
          daysInRange: 1,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 101,
              schemeName: 'AICHARA PARA PWSS',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 30,
              reportingRate: 82,
              totalWaterSupplied: 4500,
              immediateParentLgdId: 11,
              immediateParentLgdCName: 'village',
              immediateParentLgdTitle: 'UTTAR PUB PAKA',
              immediateParentDepartmentId: 12,
              immediateParentDepartmentCName: 'block',
              immediateParentDepartmentTitle: 'KALAIGAON',
            },
          ],
        },
        []
      )
    ).toEqual([
      {
        id: 'scheme-performance-101-0',
        name: 'Aichara Para Pwss',
        village: 'Uttar Pub Paka',
        block: 'Kalaigaon',
        reportingRate: 82,
        photoCompliance: 0,
        waterSupplied: 4500,
      },
    ])
  })

  it('maps scheme performance rows to blocks using a district hierarchy lookup when needed', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 1,
          parentDepartmentId: 0,
          parentLgdCName: 'district',
          parentDepartmentCName: '',
          parentLgdTitle: 'Barpeta',
          parentDepartmentTitle: '',
          startDate: '2026-03-14',
          endDate: '2026-03-14',
          daysInRange: 1,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 201,
              schemeName: 'Village Linked Scheme',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 30,
              reportingRate: 75,
              totalWaterSupplied: 3200,
              immediateParentLgdId: 9001,
              immediateParentLgdCName: 'village',
              immediateParentLgdTitle: 'MAIRAMARA',
              immediateParentDepartmentId: 0,
              immediateParentDepartmentCName: '',
              immediateParentDepartmentTitle: '',
            },
          ],
        },
        [],
        {
          blockTitleByParentId: {
            idLookup: {},
            lgdLookup: {
              9001: 'KALAIGAON',
            },
          },
        }
      )
    ).toEqual([
      {
        id: 'scheme-performance-201-0',
        name: 'Village Linked Scheme',
        village: 'Mairamara',
        block: 'Kalaigaon',
        reportingRate: 75,
        photoCompliance: 0,
        waterSupplied: 3200,
      },
    ])
  })

  it('maps scheme performance rows to blocks using immediate parent department id lookup', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 1,
          parentDepartmentId: 0,
          parentLgdCName: 'district',
          parentDepartmentCName: '',
          parentLgdTitle: 'Barpeta',
          parentDepartmentTitle: '',
          startDate: '2026-03-14',
          endDate: '2026-03-14',
          daysInRange: 1,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 211,
              schemeName: 'Department Mapped Scheme',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 30,
              reportingRate: 76,
              totalWaterSupplied: 4200,
              immediateParentLgdId: 9901,
              immediateParentLgdCName: 'village',
              immediateParentLgdTitle: 'Some Village',
              immediateParentDepartmentId: 7001,
              immediateParentDepartmentCName: 'block',
              immediateParentDepartmentTitle: '',
            },
          ],
        },
        [],
        {
          blockTitleByParentId: {
            idLookup: {
              7001: 'KALAIGAON',
            },
            lgdLookup: {},
          },
        }
      )
    ).toEqual([
      {
        id: 'scheme-performance-211-0',
        name: 'Department Mapped Scheme',
        village: 'Some Village',
        block: 'Kalaigaon',
        reportingRate: 76,
        photoCompliance: 0,
        waterSupplied: 4200,
      },
    ])
  })

  it('converts ratio reporting rates into percentages for table display', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 1,
          parentDepartmentId: 0,
          parentLgdCName: 'district',
          parentDepartmentCName: '',
          parentLgdTitle: 'Barpeta',
          parentDepartmentTitle: '',
          startDate: '2026-03-14',
          endDate: '2026-03-14',
          daysInRange: 1,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 212,
              schemeName: 'Ratio Reporting Scheme',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 30,
              reportingRate: 0.9333,
              totalWaterSupplied: 4200,
              immediateParentLgdId: 9902,
              immediateParentLgdCName: 'village',
              immediateParentLgdTitle: 'Some Village',
              immediateParentDepartmentId: 7002,
              immediateParentDepartmentCName: 'block',
              immediateParentDepartmentTitle: '',
            },
          ],
        },
        []
      )
    ).toEqual([
      {
        id: 'scheme-performance-212-0',
        name: 'Ratio Reporting Scheme',
        village: 'Some Village',
        block: null,
        reportingRate: 93.33,
        photoCompliance: 0,
        waterSupplied: 4200,
      },
    ])
  })

  it('uses departmental hierarchy titles when requested', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 0,
          parentDepartmentId: 500,
          parentLgdCName: '',
          parentDepartmentCName: 'zone',
          parentLgdTitle: '',
          parentDepartmentTitle: 'Zone A',
          startDate: '2026-03-14',
          endDate: '2026-03-14',
          daysInRange: 1,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 213,
              schemeName: 'Department Scheme',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 30,
              reportingRate: 0.75,
              totalWaterSupplied: 1234,
              immediateParentLgdId: 101,
              immediateParentLgdCName: 'village',
              immediateParentLgdTitle: 'Lgd Village Name',
              immediateParentDepartmentId: 9001,
              immediateParentDepartmentCName: 'circle',
              immediateParentDepartmentTitle: 'Department Circle Name',
            },
          ],
        },
        [],
        {
          useDepartmentHierarchyTitles: true,
          parentLgdTitleById: {
            idLookup: { 9001: 'Circle Lookup Name' },
            lgdLookup: {},
          },
          blockTitleByParentId: {
            idLookup: { 9001: 'Circle Lookup Name' },
            lgdLookup: {},
          },
        }
      )
    ).toEqual([
      {
        id: 'scheme-performance-213-0',
        name: 'Department Scheme',
        village: 'Circle Lookup Name',
        block: 'Circle Lookup Name',
        reportingRate: 75,
        photoCompliance: 0,
        waterSupplied: 1234,
      },
    ])
  })

  it('maps departmental scheme rows to the next ladder child region from tenant boundaries', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 0,
          parentDepartmentId: 8,
          parentLgdCName: '',
          parentDepartmentCName: 'Sub-division',
          parentLgdTitle: '',
          parentDepartmentTitle: 'Tangla',
          parentLgdLevel: null,
          parentDepartmentLevel: 2,
          startDate: '2026-03-30',
          endDate: '2026-04-28',
          daysInRange: 30,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 214,
              schemeName: 'CORRAMORE MPWSS POINT - IV 18296',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 12,
              reportingRate: 0.4,
              totalWaterSupplied: 15395802,
              immediateParentLgdId: 0,
              immediateParentLgdCName: '',
              immediateParentLgdTitle: '',
              immediateParentDepartmentId: 423,
              immediateParentDepartmentCName: 'Division',
              immediateParentDepartmentTitle: 'Tangla Division',
              immediateParentDepartmentLevel: 4,
              departmentLadder: {
                level_1: 1,
                level_2: 8,
                level_3: 20,
                level_4: 423,
                level_5: 530,
              },
            },
          ],
        },
        [],
        {
          useDepartmentHierarchyTitles: true,
          blockTitleByParentId: {
            idLookup: { 20: 'BTAD Circle' },
            lgdLookup: {},
          },
          parentLgdTitleById: {
            idLookup: { 20: 'BTAD Circle' },
            lgdLookup: {},
          },
        }
      )
    ).toEqual([
      {
        id: 'scheme-performance-214-0',
        name: 'Corramore Mpwss Point - Iv 18296',
        village: 'Btad Circle',
        block: 'Btad Circle',
        reportingRate: 40,
        photoCompliance: 0,
        waterSupplied: 15395802,
      },
    ])
  })

  it('maps LGD scheme rows to the next ladder child region from tenant boundaries', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 9,
          parentDepartmentId: 0,
          parentLgdCName: 'district',
          parentDepartmentCName: '',
          parentLgdTitle: 'Udalguri',
          parentDepartmentTitle: '',
          parentLgdLevel: 2,
          parentDepartmentLevel: null,
          startDate: '2026-03-30',
          endDate: '2026-04-28',
          daysInRange: 30,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 215,
              schemeName: 'LGD Linked Scheme',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 12,
              reportingRate: 0.5,
              totalWaterSupplied: 9000,
              immediateParentLgdId: 27476,
              immediateParentLgdCName: 'village',
              immediateParentLgdTitle: 'Some Village',
              immediateParentDepartmentId: 423,
              immediateParentDepartmentCName: 'Division',
              immediateParentDepartmentTitle: 'Tangla Division',
              lgdLadder: {
                level_1: 1,
                level_2: 9,
                level_3: 88,
                level_4: 864,
                level_5: 27476,
              },
            },
          ],
        },
        [],
        {
          blockTitleByParentId: {
            idLookup: {},
            lgdLookup: { 88: 'Kalaigaon Block' },
          },
        }
      )
    ).toEqual([
      {
        id: 'scheme-performance-215-0',
        name: 'Lgd Linked Scheme',
        village: 'Kalaigaon Block',
        block: 'Kalaigaon Block',
        reportingRate: 50,
        photoCompliance: 0,
        waterSupplied: 9000,
      },
    ])
  })

  it('maps scheme performance rows to panchayats using a block hierarchy lookup when needed', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 1,
          parentDepartmentId: 0,
          parentLgdCName: 'block',
          parentDepartmentCName: '',
          parentLgdTitle: 'Barpeta',
          parentDepartmentTitle: '',
          startDate: '2026-03-14',
          endDate: '2026-03-14',
          daysInRange: 1,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 202,
              schemeName: 'Village Linked Scheme',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 30,
              reportingRate: 75,
              totalWaterSupplied: 3200,
              immediateParentLgdId: 9002,
              immediateParentLgdCName: 'village',
              immediateParentLgdTitle: 'MAIRAMARA',
              immediateParentDepartmentId: 0,
              immediateParentDepartmentCName: '',
              immediateParentDepartmentTitle: '',
            },
          ],
        },
        [],
        {
          parentLgdTitleById: {
            idLookup: {},
            lgdLookup: {
              9002: 'UTTAR PAKA',
            },
          },
        }
      )
    ).toEqual([
      {
        id: 'scheme-performance-202-0',
        name: 'Village Linked Scheme',
        village: 'Uttar Paka',
        block: null,
        reportingRate: 75,
        photoCompliance: 0,
        waterSupplied: 3200,
      },
    ])
  })

  it('keeps id and lgd lookup keys isolated when resolving scheme hierarchy titles', () => {
    expect(
      mapSchemePerformanceToTable(
        {
          parentLgdId: 1,
          parentDepartmentId: 0,
          parentLgdCName: 'block',
          parentDepartmentCName: '',
          parentLgdTitle: 'Barpeta',
          parentDepartmentTitle: '',
          startDate: '2026-03-14',
          endDate: '2026-03-14',
          daysInRange: 1,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
          totalCount: 1,
          topSchemeCount: 1,
          topSchemes: [
            {
              schemeId: 203,
              schemeName: 'Collision Check Scheme',
              workStatus: { code: 1, label: 'Ongoing' },
              operatingStatus: { code: 1, label: 'Operative' },
              submissionDays: 30,
              reportingRate: 80,
              totalWaterSupplied: 3200,
              immediateParentLgdId: 9003,
              immediateParentLgdCName: 'village',
              immediateParentLgdTitle: 'FALLBACK VILLAGE',
              immediateParentDepartmentId: 0,
              immediateParentDepartmentCName: '',
              immediateParentDepartmentTitle: '',
            },
          ],
        },
        [],
        {
          parentLgdTitleById: {
            idLookup: {
              9003: 'WRONG INTERNAL ID TITLE',
            },
            lgdLookup: {
              9003: 'CORRECT LGD TITLE',
            },
          },
        }
      )
    ).toEqual([
      {
        id: 'scheme-performance-203-0',
        name: 'Collision Check Scheme',
        village: 'Correct Lgd Title',
        block: null,
        reportingRate: 80,
        photoCompliance: 0,
        waterSupplied: 3200,
      },
    ])
  })

  it('passes suppliedLgdLocations through to suppliedLocations on each row', () => {
    const result = mapSchemePerformanceToTable(
      {
        parentLgdId: 1,
        parentDepartmentId: 0,
        parentLgdCName: 'district',
        parentDepartmentCName: '',
        parentLgdTitle: 'Assam',
        parentDepartmentTitle: '',
        startDate: '2026-03-14',
        endDate: '2026-03-14',
        daysInRange: 1,
        workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
        operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
        totalCount: 1,
        topSchemeCount: 1,
        topSchemes: [
          {
            schemeId: 301,
            schemeName: 'Multi Location Scheme',
            workStatus: { code: 1, label: 'Ongoing' },
            operatingStatus: { code: 1, label: 'Operative' },
            submissionDays: 30,
            reportingRate: 0.75,
            totalWaterSupplied: 5000,
            immediateParentLgdId: 118,
            immediateParentLgdCName: 'Block',
            immediateParentLgdTitle: 'Tengakhat',
            immediateParentDepartmentId: 0,
            immediateParentDepartmentCName: '',
            immediateParentDepartmentTitle: '',
            suppliedLgdLocations: [
              { lgdId: 118, lgdCName: 'Block', title: 'Tengakhat', lgdLevel: 3 },
              { lgdId: 119, lgdCName: 'Block', title: 'Doomdooma', lgdLevel: 3 },
            ],
          },
        ],
      },
      []
    )
    expect(result[0].suppliedLocations).toEqual([
      { lgdId: 118, lgdCName: 'Block', title: 'Tengakhat', lgdLevel: 3 },
      { lgdId: 119, lgdCName: 'Block', title: 'Doomdooma', lgdLevel: 3 },
    ])
  })

  it('sets suppliedLocations to undefined when suppliedLgdLocations is absent or empty', () => {
    const result = mapSchemePerformanceToTable(
      {
        parentLgdId: 1,
        parentDepartmentId: 0,
        parentLgdCName: 'district',
        parentDepartmentCName: '',
        parentLgdTitle: 'Assam',
        parentDepartmentTitle: '',
        startDate: '2026-03-14',
        endDate: '2026-03-14',
        daysInRange: 1,
        workStatusCounts: [{ code: 1, label: 'Ongoing', count: 1 }],
        operatingStatusCounts: [{ code: 1, label: 'Operative', count: 0 }],
        totalCount: 1,
        topSchemeCount: 1,
        topSchemes: [
          {
            schemeId: 302,
            schemeName: 'No Location Scheme',
            workStatus: { code: 1, label: 'Ongoing' },
            operatingStatus: { code: 1, label: 'Operative' },
            submissionDays: 20,
            reportingRate: 0.5,
            totalWaterSupplied: 2000,
            immediateParentLgdId: 10,
            immediateParentLgdCName: 'Block',
            immediateParentLgdTitle: 'Someblock',
            immediateParentDepartmentId: 0,
            immediateParentDepartmentCName: '',
            immediateParentDepartmentTitle: '',
            suppliedLgdLocations: [],
          },
        ],
      },
      []
    )
    expect(result[0].suppliedLocations).toBeUndefined()
  })

  it('maps reading submission rate analytics response into chart data with fallback metadata', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'alpha',
        name: 'Region Alpha',
        coverage: 72,
        regularity: 0,
        continuity: 0,
        quantity: 4,
        compositeScore: 68,
        status: 'good',
      },
    ]
    const response: ReadingSubmissionRateResponse = {
      parentLgdId: 100,
      parentDepartmentId: 0,
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      scope: 'child',
      startDate: '2026-03-01',
      endDate: '2026-03-30',
      daysInRange: 30,
      schemeCount: 3,
      totalSubmissionDays: 45,
      readingSubmissionRate: 50,
      childRegionCount: 1,
      childRegions: [
        {
          lgdId: 100,
          departmentId: 0,
          title: 'Region Alpha',
          schemeCount: 3,
          totalSubmissionDays: 45,
          readingSubmissionRate: 87.5,
        },
      ],
    }

    expect(mapReadingSubmissionRateFromAnalytics(response, fallbackData)).toEqual([
      {
        ...fallbackData[0],
        regularity: 50,
      },
    ])
  })

  it('uses a zero-valued outage distribution instead of fallback data', () => {
    const fallbackData: WaterSupplyOutageData[] = [
      {
        label: 'Fallback',
        electricityFailure: 2,
        pipelineLeak: 1,
        pumpFailure: 3,
        valveIssue: 4,
        sourceDrying: 5,
      },
    ]
    const response: NationalDashboardResponse = {
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      daysInRange: 31,
      stateWiseQuantityPerformance: [],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {
        electrical_failure: 0,
        pipeline_leak: 0,
        pump_failure: 0,
        valve_issue: 0,
        source_drying: 0,
      },
    }

    expect(mapOutageReasonsFromNationalDashboard(response, fallbackData)).toEqual([
      {
        label: 'Outages',
        reasons: {
          electrical_failure: 0,
          pipeline_leak: 0,
          pump_failure: 0,
          valve_issue: 0,
          source_drying: 0,
        },
        electricityFailure: 0,
        pipelineLeak: 0,
        pumpFailure: 0,
        valveIssue: 0,
        sourceDrying: 0,
      },
    ])
  })

  it('returns an empty submission-rate dataset when analytics data is unavailable', () => {
    const fallbackData: EntityPerformance[] = [
      {
        id: 'fallback',
        name: 'Fallback Region',
        coverage: 10,
        regularity: 20,
        continuity: 30,
        quantity: 40,
        compositeScore: 50,
        status: 'good',
      },
    ]

    expect(mapReadingSubmissionRateFromAnalytics(undefined, fallbackData)).toEqual([])
    expect(mapReadingSubmissionRateFromNationalDashboard(undefined, fallbackData)).toEqual([])
  })

  it('returns an empty outage-reasons dataset when national data is unavailable', () => {
    const fallbackData: WaterSupplyOutageData[] = [
      {
        label: 'Fallback',
        electricityFailure: 2,
        pipelineLeak: 1,
        pumpFailure: 3,
        valveIssue: 4,
        sourceDrying: 5,
      },
    ]

    expect(mapOutageReasonsFromNationalDashboard(undefined, fallbackData)).toEqual([])
  })

  it('returns an empty outage-reasons dataset when the national aggregate is empty', () => {
    const fallbackData: WaterSupplyOutageData[] = [
      {
        label: 'Fallback',
        electricityFailure: 2,
        pipelineLeak: 1,
        pumpFailure: 3,
        valveIssue: 4,
        sourceDrying: 5,
      },
    ]
    const response: NationalDashboardResponse = {
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      daysInRange: 31,
      stateWiseQuantityPerformance: [],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    }

    expect(mapOutageReasonsFromNationalDashboard(response, fallbackData)).toEqual([])
  })

  it('returns an empty submission-status dataset when analytics data is unavailable', () => {
    const fallbackData: ReadingSubmissionStatusData[] = [
      { label: 'Compliant Submissions', value: 7 },
      { label: 'Anomalous Submissions', value: 5 },
    ]

    expect(mapReadingSubmissionStatusFromAnalytics(undefined, fallbackData)).toEqual([])
  })

  describe('mapSchemePerformanceToSchemeStatus', () => {
    const baseResponse: SchemePerformanceResponse = {
      parentLgdId: 1,
      parentDepartmentId: 0,
      parentLgdCName: 'state',
      parentDepartmentCName: '',
      parentLgdTitle: 'Assam',
      parentDepartmentTitle: '',
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      daysInRange: 31,
      workStatusCounts: [],
      operatingStatusCounts: [],
      totalCount: 0,
      topSchemeCount: 0,
      topSchemes: [],
    }

    it('returns empty buckets and a zero total when the response is undefined', () => {
      expect(mapSchemePerformanceToSchemeStatus(undefined)).toEqual({
        workStatusCounts: [],
        operatingStatusCounts: [],
        totalCount: 0,
      })
    })

    it('passes both dimensions through with the response total', () => {
      const response: SchemePerformanceResponse = {
        ...baseResponse,
        workStatusCounts: [{ code: 1, label: 'Ongoing', count: 4 }],
        operatingStatusCounts: [{ code: 1, label: 'Operative', count: 4 }],
        totalCount: 4,
      }

      expect(mapSchemePerformanceToSchemeStatus(response)).toEqual({
        workStatusCounts: [{ code: 1, label: 'Ongoing', count: 4 }],
        operatingStatusCounts: [{ code: 1, label: 'Operative', count: 4 }],
        totalCount: 4,
      })
    })

    it('re-sorts an out-of-order payload ascending by code with Unknown last', () => {
      const response: SchemePerformanceResponse = {
        ...baseResponse,
        workStatusCounts: [
          { code: null, label: 'Unknown', count: 1 },
          { code: 2, label: 'Completed', count: 2 },
          { code: 1, label: 'Ongoing', count: 3 },
        ],
        totalCount: 6,
      }

      expect(
        mapSchemePerformanceToSchemeStatus(response).workStatusCounts.map((b) => b.code)
      ).toEqual([1, 2, null])
    })

    it('drops malformed buckets rather than passing them through', () => {
      const response = {
        ...baseResponse,
        workStatusCounts: [
          { code: 1, label: 'Ongoing', count: Number.NaN },
          { code: 2, label: 'Completed', count: -1 },
          { code: 3, label: 'Not Started' },
          { code: 4, label: 'Handed Over', count: 5 },
        ],
        totalCount: 5,
      } as unknown as SchemePerformanceResponse

      expect(mapSchemePerformanceToSchemeStatus(response).workStatusCounts).toEqual([
        { code: 4, label: 'Handed Over', count: 5 },
      ])
    })

    it('coerces a non-numeric code to null rather than dropping the bucket', () => {
      const response = {
        ...baseResponse,
        operatingStatusCounts: [{ code: 'not-a-number', label: 'Odd', count: 3 }],
      } as unknown as SchemePerformanceResponse

      expect(mapSchemePerformanceToSchemeStatus(response).operatingStatusCounts).toEqual([
        { code: null, label: 'Odd', count: 3 },
      ])
    })

    it('treats a missing or non-array dimension as empty rather than throwing', () => {
      const response = {
        ...baseResponse,
        workStatusCounts: undefined,
      } as unknown as SchemePerformanceResponse

      expect(mapSchemePerformanceToSchemeStatus(response).workStatusCounts).toEqual([])
    })

    it('falls back to summing operating status counts when totalCount is not finite', () => {
      const response = {
        ...baseResponse,
        operatingStatusCounts: [
          { code: 0, label: 'Non-Operative', count: 2 },
          { code: 1, label: 'Operative', count: 3 },
        ],
        totalCount: Number.NaN,
      } as unknown as SchemePerformanceResponse

      expect(mapSchemePerformanceToSchemeStatus(response).totalCount).toBe(5)
    })

    it('falls back to summing operating status counts when totalCount is negative', () => {
      const response = {
        ...baseResponse,
        operatingStatusCounts: [
          { code: 0, label: 'Non-Operative', count: 2 },
          { code: 1, label: 'Operative', count: 3 },
        ],
        totalCount: -1,
      } as unknown as SchemePerformanceResponse

      expect(mapSchemePerformanceToSchemeStatus(response).totalCount).toBe(5)
    })

    it('keeps one dimension empty while the other is populated', () => {
      const response: SchemePerformanceResponse = {
        ...baseResponse,
        workStatusCounts: [],
        operatingStatusCounts: [{ code: 1, label: 'Operative', count: 2 }],
        totalCount: 2,
      }

      const result = mapSchemePerformanceToSchemeStatus(response)
      expect(result.workStatusCounts).toEqual([])
      expect(result.operatingStatusCounts).toEqual([{ code: 1, label: 'Operative', count: 2 }])
    })
  })

  it('returns no reading submission status slices when api counts are both zero', () => {
    const fallbackData: ReadingSubmissionStatusData[] = [
      { label: 'Compliant Submissions', value: 7 },
      { label: 'Anomalous Submissions', value: 5 },
    ]
    const response: SubmissionStatusResponse = {
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      schemeCount: 0,
      compliantSubmissionCount: 0,
      anomalousSubmissionCount: 0,
    }

    expect(mapReadingSubmissionStatusFromAnalytics(response, fallbackData)).toEqual([])
  })
})
