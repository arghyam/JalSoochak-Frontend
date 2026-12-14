import { afterEach, describe, expect, it } from '@jest/globals'
import { renderHook } from '@testing-library/react'
import { normalizeDashboardLayout } from '../services/api/normalizers/dashboard-layout-normalizer'
import type { DashboardLayoutRow } from '../types/dashboard-layout'
import withOutageCharts from '../utils/dashboard-layout/__fixtures__/with-outage-charts-layout.json'
import { DEFAULT_LAYOUTS } from '../utils/dashboard-layout/default-layouts'
import { useCentralDashboardLayout } from './use-central-dashboard-layout'

type LayoutParams = Parameters<typeof useCentralDashboardLayout>[0]

const STATE_LEVEL: LayoutParams = {
  isCentralLandingView: false,
  hierarchyType: 'LGD',
  isHierarchySecondLevelSelected: false,
  isHierarchyThirdLevelSelected: false,
  isHierarchyFourthLevelSelected: false,
  isHierarchyLeafSelected: false,
  isHabitationSelected: false,
  isDepartmentVillageSelected: false,
  dashboardLayout: null,
  hasResolvedTenantPublicConfig: true,
}

const WITH_OUTAGE_CHARTS = normalizeDashboardLayout(withOutageCharts, 18)

const shape = (rows: readonly DashboardLayoutRow[]) =>
  rows.map((row) => row.widgets.map(({ type }) => type).join(' | '))

const renderLayout = (overrides: Partial<LayoutParams> = {}) =>
  renderHook(() => useCentralDashboardLayout({ ...STATE_LEVEL, ...overrides })).result.current

const DEFAULT_APP_CONFIG = window.APP_CONFIG

function showNationalSupplyOutageCharts() {
  if (!DEFAULT_APP_CONFIG) throw new Error('src/test/setup.ts must set window.APP_CONFIG')
  window.APP_CONFIG = { ...DEFAULT_APP_CONFIG, SHOW_NATIONAL_SUPPLY_OUTAGE_CHARTS: true }
}

describe('useCentralDashboardLayout', () => {
  afterEach(() => {
    window.APP_CONFIG = DEFAULT_APP_CONFIG
  })

  it('draws a level without a configured layout from its built-in layout', () => {
    const { layout, isLayoutResolving } = renderLayout({ isHierarchySecondLevelSelected: true })

    expect(isLayoutResolving).toBe(false)
    expect(layout).toEqual({ levelKey: 'LGD_2', rows: DEFAULT_LAYOUTS.LGD_2, source: 'builtIn' })
  })

  it("reads only the data the built-in layout's widgets need", () => {
    const { dataNeeds } = renderLayout({ isHierarchySecondLevelSelected: true })

    expect(dataNeeds.has('schemePerformance')).toBe(true)
    expect(dataNeeds.has('submissionStatus')).toBe(true)
    expect(dataNeeds.has('outageReasons')).toBe(false)
    expect(dataNeeds.has('outageTrend')).toBe(false)
  })

  it("draws the tenant's layout for a level it configures", () => {
    const { layout, dataNeeds } = renderLayout({ dashboardLayout: WITH_OUTAGE_CHARTS })

    expect(layout.source).toBe('tenant')
    expect(shape(layout.rows)).toEqual([
      'KPI_SUMMARY',
      'MAP_PERFORMANCE',
      'REGULARITY_PERFORMANCE',
      'QUANTITY_PERFORMANCE',
      'SUPPLY_OUTAGE_REASONS | SUPPLY_OUTAGE_DISTRIBUTION',
      'READING_SUBMISSION_STATUS | READING_SUBMISSION_RATE',
    ])
    expect(dataNeeds.has('outageReasons')).toBe(true)
    expect(dataNeeds.has('outageTrend')).toBe(true)
  })

  it('waits for the tenant config at a tenant level and needs no data meanwhile', () => {
    const { layout, dataNeeds, isLayoutResolving } = renderLayout({
      hasResolvedTenantPublicConfig: false,
    })

    expect(isLayoutResolving).toBe(true)
    expect(layout.levelKey).toBe('LGD_1')
    expect(dataNeeds.size).toBe(0)
  })

  it('draws the national page at once, whatever the tenant config is doing', () => {
    const { layout, isLayoutResolving, dataNeeds } = renderLayout({
      isCentralLandingView: true,
      hasResolvedTenantPublicConfig: false,
    })

    expect(isLayoutResolving).toBe(false)
    expect(shape(layout.rows)).toEqual([
      'KPI_SUMMARY',
      'MAP_PERFORMANCE',
      'REGULARITY_PERFORMANCE',
      'QUANTITY_PERFORMANCE',
    ])
    expect(dataNeeds.size).toBeGreaterThan(0)
  })

  it('adds the national outage row only when SHOW_NATIONAL_SUPPLY_OUTAGE_CHARTS is on', () => {
    showNationalSupplyOutageCharts()

    const { layout } = renderLayout({ isCentralLandingView: true })

    expect(shape(layout.rows).at(-1)).toBe('SUPPLY_OUTAGE_REASONS | READING_SUBMISSION_RATE')
  })

  it("never applies a tenant's layout to the national page", () => {
    const { layout } = renderLayout({
      isCentralLandingView: true,
      dashboardLayout: WITH_OUTAGE_CHARTS,
    })

    expect(layout).toEqual(expect.objectContaining({ levelKey: 'NATIONAL', source: 'builtIn' }))
  })

  it('draws the departmental level 6 as a leaf', () => {
    const { layout } = renderLayout({
      hierarchyType: 'DEPARTMENT',
      isHierarchySecondLevelSelected: true,
      isHierarchyThirdLevelSelected: true,
      isHierarchyFourthLevelSelected: true,
      isHierarchyLeafSelected: true,
      isDepartmentVillageSelected: true,
    })

    expect(layout).toEqual({
      levelKey: 'DEPARTMENT_6',
      rows: DEFAULT_LAYOUTS.DEPARTMENT_6,
      source: 'builtIn',
    })
  })

  it('draws the LGD level 6 as a leaf', () => {
    const { layout } = renderLayout({
      isHierarchySecondLevelSelected: true,
      isHierarchyThirdLevelSelected: true,
      isHierarchyFourthLevelSelected: true,
      isHierarchyLeafSelected: true,
      isHabitationSelected: true,
    })

    expect(layout).toEqual({ levelKey: 'LGD_6', rows: DEFAULT_LAYOUTS.LGD_6, source: 'builtIn' })
  })
})
