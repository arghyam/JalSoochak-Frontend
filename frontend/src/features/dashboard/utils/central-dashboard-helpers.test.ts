import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import type { NavigateFunction } from 'react-router-dom'

const mockTrackEvent = jest.fn()

jest.mock('@/shared/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))
import type {
  EntityPerformance,
  NationalDashboardBoundaryResponse,
  NationalDashboardResponse,
  WaterSupplyOutageData,
} from '../types'
import {
  filterNationalDashboardBoundariesByTenantIds,
  filterNationalDashboardByTenantIds,
  findLocationOption,
  getCurrentIsoDate,
  getInitialStoredDuration,
  isActiveTenantStatus,
  mapLocationOptions,
  mapNationalBoundariesToPerformance,
  navigateWithUpdatedFilters,
  parseLocationId,
  resolveLgdAnalyticsParentId,
  sortByMetricDescending,
  sortOutageDistributionByTotalDescending,
  toIsoDate,
  toOutageDistributionData,
  toOutageReasonsData,
  toStateSlug,
} from './central-dashboard-helpers'

const fallbackPerformance: EntityPerformance = {
  id: '9',
  name: 'Fallback State',
  coverage: 10,
  regularity: 20,
  continuity: 30,
  quantity: 40,
  compositeScore: 50,
  status: 'good',
}

describe('central dashboard helpers', () => {
  it('treats only ACTIVE as an active tenant status', () => {
    expect(isActiveTenantStatus('ACTIVE')).toBe(true)
    expect(isActiveTenantStatus('INACTIVE')).toBe(false)
    expect(isActiveTenantStatus('SUSPENDED')).toBe(false)
    expect(isActiveTenantStatus('ONBOARDED')).toBe(false)
    expect(isActiveTenantStatus()).toBe(false)
    expect(isActiveTenantStatus('')).toBe(false)
  })

  it('keeps ISO dates and parses configured display dates', () => {
    expect(toIsoDate('2026-03-01')).toBe('2026-03-01')
    expect(toIsoDate('01/03/2026', 'DD/MM/YYYY')).toBe('2026-03-01')
    expect(toIsoDate('')).toBeUndefined()
    expect(toIsoDate(new Date('2026-03-02T00:00:00'))).toBe('2026-03-02')
  })

  it('returns the stored duration only when it was saved on the current calendar day', () => {
    const storedDuration = {
      startDate: '01/03/2026',
      endDate: '07/03/2026',
    }

    // Saved today -> restored.
    expect(
      getInitialStoredDuration(
        { selectedDuration: storedDuration, durationSavedOn: getCurrentIsoDate() },
        'DD/MM/YYYY'
      )
    ).toBe(storedDuration)

    // Saved on a previous day -> reset to current-date default.
    expect(
      getInitialStoredDuration(
        { selectedDuration: storedDuration, durationSavedOn: '2020-01-01' },
        'DD/MM/YYYY'
      )
    ).toBeNull()

    // No saved-day stamp (legacy blob) -> reset.
    expect(getInitialStoredDuration({ selectedDuration: storedDuration }, 'DD/MM/YYYY')).toBeNull()
  })

  it('returns null for structurally invalid stored durations even when saved today', () => {
    const durationSavedOn = getCurrentIsoDate()

    expect(
      getInitialStoredDuration({
        selectedDuration: {
          startDate: '07/03/2026',
          endDate: '01/03/2026',
        },
        durationSavedOn,
      })
    ).toBeNull()
    expect(
      getInitialStoredDuration({
        selectedDuration: {
          startDate: 'not-a-date',
          endDate: 'not-a-date',
        },
        durationSavedOn,
      })
    ).toBeNull()
  })

  it('maps child locations to stable options and resolves selected options by id or slug', () => {
    const options = mapLocationOptions([
      { id: 101, title: 'north block', lgdCode: 9001 },
      { id: 0, title: 'ignored' },
      { id: 102, title: '  ' },
    ])

    expect(options).toEqual([
      {
        value: '101:9001:north-block',
        label: 'North Block',
        locationId: 101,
        analyticsId: 9001,
      },
      {
        value: '0:0:ignored',
        label: 'Ignored',
        locationId: 0,
        analyticsId: 0,
      },
    ])
    expect(parseLocationId('101:9001:north-block')).toBe(101)
    expect(findLocationOption(options, '101:9001:north-block')).toBe(options[0])
    expect(findLocationOption(options, 'north-block')).toBe(options[0])
  })

  it('resolves LGD analytics parent from deepest selected hierarchy value', () => {
    expect(
      resolveLgdAnalyticsParentId({
        selectedHabitation: '',
        selectedVillage: '',
        selectedGramPanchayat: '301:9301:gp',
        selectedBlock: '201:9201:block',
        selectedDistrict: '101:9101:district',
        habitationOptions: [],
        villageOptions: [],
        gramPanchayatOptions: [],
        blockOptions: [],
        districtOptions: [],
        rootAnalyticsId: 9001,
      })
    ).toBe(9301)

    expect(
      resolveLgdAnalyticsParentId({
        selectedHabitation: '',
        selectedVillage: '',
        selectedGramPanchayat: '',
        selectedBlock: '',
        selectedDistrict: '',
        habitationOptions: [],
        villageOptions: [],
        gramPanchayatOptions: [],
        blockOptions: [],
        districtOptions: [],
        rootAnalyticsId: 9001,
      })
    ).toBe(9001)
  })

  it('resolves the LGD analytics parent to a selected habitation before its village', () => {
    const lgdSelection = {
      selectedVillage: '401:9401:village',
      selectedGramPanchayat: '301:9301:gp',
      selectedBlock: '201:9201:block',
      selectedDistrict: '101:9101:district',
      villageOptions: [],
      gramPanchayatOptions: [],
      blockOptions: [],
      districtOptions: [],
      rootAnalyticsId: 9001,
    }

    expect(
      resolveLgdAnalyticsParentId({
        ...lgdSelection,
        selectedHabitation: '501:9501:habitation',
        habitationOptions: [],
      })
    ).toBe(9501)
    // A value without an analytics id is looked up among the habitation options.
    expect(
      resolveLgdAnalyticsParentId({
        ...lgdSelection,
        selectedHabitation: '501',
        habitationOptions: [
          { value: '501:9601:habitation', label: 'Habitation', locationId: 501, analyticsId: 9601 },
        ],
      })
    ).toBe(9601)
  })

  it('maps national boundaries using fallback performance when tenant id matches', () => {
    const response: NationalDashboardBoundaryResponse = {
      nationalBoundary: null,
      stateWiseBoundaries: [
        {
          tenantId: 9,
          lgdId: 0,
          tenantStatus: 1,
          stateCode: 'AS',
          stateTitle: 'Assam',
          boundary: { type: 'Polygon', coordinates: [] },
        },
      ],
    }

    expect(mapNationalBoundariesToPerformance(response, [fallbackPerformance])).toEqual([
      {
        ...fallbackPerformance,
        name: 'Assam',
        boundaryGeoJson: { type: 'Polygon', coordinates: [] },
      },
    ])
  })

  it('filters national dashboard rows and clears aggregate outage reasons when rows are removed', () => {
    const response: NationalDashboardResponse = {
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      daysInRange: 31,
      stateWiseQuantityPerformance: [
        {
          tenantId: 1,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 1,
          supplyDaysInEfficientRange: 1,
          totalHouseholdCount: 10,
          totalAchievedFhtcCount: 8,
          totalWaterSuppliedLiters: 100,
          avgWaterSupplyPerScheme: 100,
        },
        {
          tenantId: 2,
          stateCode: 'BR',
          stateTitle: 'Bihar',
          schemeCount: 1,
          supplyDaysInEfficientRange: 1,
          totalHouseholdCount: 20,
          totalAchievedFhtcCount: 18,
          totalWaterSuppliedLiters: 200,
          avgWaterSupplyPerScheme: 200,
        },
      ],
      stateWiseRegularity: [
        {
          tenantId: 1,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 1,
          totalSupplyDays: 10,
          regularSchemeCount: 1,
          averageRegularity: 10,
        },
        {
          tenantId: 2,
          stateCode: 'BR',
          stateTitle: 'Bihar',
          schemeCount: 1,
          totalSupplyDays: 20,
          regularSchemeCount: 1,
          averageRegularity: 20,
        },
      ],
      stateWiseReadingSubmissionRate: [
        {
          tenantId: 1,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 1,
          totalSubmissionDays: 10,
          readingSubmissionRate: 10,
        },
        {
          tenantId: 2,
          stateCode: 'BR',
          stateTitle: 'Bihar',
          schemeCount: 1,
          totalSubmissionDays: 20,
          readingSubmissionRate: 20,
        },
      ],
      overallOutageReasonDistribution: { pump_failure: 5 },
    }

    expect(filterNationalDashboardByTenantIds(response, new Set([1]))).toEqual({
      ...response,
      stateWiseQuantityPerformance: [response.stateWiseQuantityPerformance[0]],
      stateWiseRegularity: [response.stateWiseRegularity[0]],
      stateWiseReadingSubmissionRate: [response.stateWiseReadingSubmissionRate[0]],
      overallOutageReasonDistribution: {},
    })
  })

  it('filters national dashboard boundaries by active tenant ids', () => {
    const response: NationalDashboardBoundaryResponse = {
      nationalBoundary: null,
      stateWiseBoundaries: [
        { tenantId: 1, lgdId: 1, tenantStatus: 1, stateCode: 'AS', stateTitle: 'Assam' },
        { tenantId: 2, lgdId: 2, tenantStatus: 1, stateCode: 'BR', stateTitle: 'Bihar' },
      ],
    }

    expect(filterNationalDashboardBoundariesByTenantIds(response, new Set([2]))).toEqual({
      ...response,
      stateWiseBoundaries: [response.stateWiseBoundaries[1]],
    })
  })

  it('maps and sorts outage rows using raw reason totals first', () => {
    const outageRows = toOutageDistributionData([
      {
        title: 'beta',
        outageReasonSchemeCount: {
          pump_failure: 1,
          custom_reason: 10,
        },
      },
      {
        title: 'alpha',
        outageReasonSchemeCount: {
          electrical_failure: 4,
        },
      },
    ])

    expect(outageRows[0]).toEqual({
      label: 'Beta',
      reasons: {
        pump_failure: 1,
        custom_reason: 10,
      },
      electricityFailure: 0,
      pipelineLeak: 0,
      pumpFailure: 1,
      valveIssue: 0,
      sourceDrying: 0,
    })
    expect(sortOutageDistributionByTotalDescending(outageRows).map((row) => row.label)).toEqual([
      'Beta',
      'Alpha',
    ])
  })

  it('sorts performance rows by metric descending and then name', () => {
    const rows: EntityPerformance[] = [
      { ...fallbackPerformance, id: '1', name: 'Beta', quantity: 20 },
      { ...fallbackPerformance, id: '2', name: 'Alpha', quantity: 20 },
      { ...fallbackPerformance, id: '3', name: 'Gamma', quantity: 30 },
    ]

    expect(sortByMetricDescending(rows, 'quantity').map((row) => row.name)).toEqual([
      'Gamma',
      'Alpha',
      'Beta',
    ])
  })

  it('keeps navigation behavior for normal and single-tenant filter updates', () => {
    const navigate = jest.fn() as unknown as NavigateFunction

    navigateWithUpdatedFilters({
      filters: {
        state: 'assam',
        district: '101:9101:district',
        tab: 'administrative',
      },
      navigate,
      searchParamsSnapshot: 'block=old&departmentZone=zone',
      selectedState: '',
    })

    expect(navigate).toHaveBeenCalledWith({
      pathname: '/as',
      search: '?district=101%3A9101%3Adistrict&tab=administrative',
    })

    navigateWithUpdatedFilters({
      filters: {
        state: '',
        district: '101:9101:district',
      },
      navigate,
      searchParamsSnapshot: '',
      selectedState: 'assam',
      singleTenantOverride: true,
    })

    expect(navigate).toHaveBeenLastCalledWith({
      pathname: '/',
      search: '?district=101%3A9101%3Adistrict',
    })
  })

  it('writes the habitation and drops it when an update leaves it out', () => {
    const navigate = jest.fn() as unknown as NavigateFunction

    navigateWithUpdatedFilters({
      filters: {
        state: 'assam',
        district: '101:9101:district',
        block: '201:9201:block',
        gramPanchayat: '301:9301:gp',
        village: '401:9401:village',
        habitation: '501:9501:habitation',
        tab: 'administrative',
      },
      navigate,
      searchParamsSnapshot: '',
      selectedState: 'assam',
    })

    expect(navigate).toHaveBeenCalledWith({
      pathname: '/as',
      search:
        '?district=101%3A9101%3Adistrict&block=201%3A9201%3Ablock&gramPanchayat=301%3A9301%3Agp' +
        '&village=401%3A9401%3Avillage&habitation=501%3A9501%3Ahabitation&tab=administrative',
    })

    navigateWithUpdatedFilters({
      filters: { state: 'assam', district: '101:9101:district', tab: 'administrative' },
      navigate,
      searchParamsSnapshot: 'district=101%3A9101%3Adistrict&habitation=501%3A9501%3Ahabitation',
      selectedState: 'assam',
    })

    expect(navigate).toHaveBeenLastCalledWith({
      pathname: '/as',
      search: '?district=101%3A9101%3Adistrict&tab=administrative',
    })
  })

  it('replaces the current history entry only when asked to', () => {
    const navigate = jest.fn() as unknown as NavigateFunction

    navigateWithUpdatedFilters({
      filters: { state: 'assam', tab: 'administrative' },
      navigate,
      searchParamsSnapshot: 'district=101%3A9101%3Adistrict',
      selectedState: 'assam',
      replace: true,
    })

    expect(navigate).toHaveBeenCalledWith(
      { pathname: '/as', search: '?tab=administrative' },
      { replace: true }
    )
  })

  it('slugifies state names with the same fallback behavior as before', () => {
    expect(toStateSlug(' Jammu & Kashmir ')).toBe('jammu-kashmir')
  })

  it('falls back to explicit outage category totals when reasons are empty', () => {
    const rows: WaterSupplyOutageData[] = [
      {
        label: 'Beta',
        reasons: {},
        electricityFailure: 0,
        pipelineLeak: 0,
        pumpFailure: 2,
        valveIssue: 0,
        sourceDrying: 0,
      },
      {
        label: 'Alpha',
        reasons: {},
        electricityFailure: 0,
        pipelineLeak: 0,
        pumpFailure: 2,
        valveIssue: 0,
        sourceDrying: 0,
      },
    ]

    expect(sortOutageDistributionByTotalDescending(rows).map((row) => row.label)).toEqual([
      'Alpha',
      'Beta',
    ])
    expect(toOutageReasonsData({ electricityFailure: 3 }).electricityFailure).toBe(3)
  })
})

describe('navigateWithUpdatedFilters — drilldown reporting', () => {
  const navigate = jest.fn() as unknown as NavigateFunction

  beforeEach(() => {
    mockTrackEvent.mockClear()
  })

  it('reports the level transition, defaulting the source to the filter dropdowns', () => {
    navigateWithUpdatedFilters({
      filters: { state: 'assam', district: '101:9101:bajali', tab: 'administrative' },
      navigate,
      searchParamsSnapshot: '',
      selectedState: 'assam',
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'state',
      to_level: 'district',
      hierarchy: 'administrative',
      source: 'filter',
    })
  })

  it('reports nothing when the navigation is a programmatic filter restore', () => {
    navigateWithUpdatedFilters({
      filters: { state: 'assam', district: '101:9101:bajali', tab: 'administrative' },
      navigate,
      searchParamsSnapshot: '',
      selectedState: 'assam',
      reportNavigation: false,
    })

    expect(mockTrackEvent).not.toHaveBeenCalled()
    expect(navigate).toHaveBeenCalled()
  })

  it('keeps the departmental hierarchy when drilling up leaves no department param', () => {
    navigateWithUpdatedFilters({
      filters: { state: 'assam', departmentZone: '' },
      navigate,
      searchParamsSnapshot: 'departmentZone=1%3A1%3Alower-assam',
      selectedState: 'assam',
      activeHierarchy: 'departmental',
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'departmentZone',
      to_level: 'state',
      hierarchy: 'departmental',
      source: 'filter',
    })
  })

  it('reports the administrative hierarchy when a clear leaves the departmental tab', () => {
    navigateWithUpdatedFilters({
      filters: {
        state: '',
        district: '',
        block: '',
        gramPanchayat: '',
        village: '',
        departmentZone: '',
        departmentCircle: '',
        departmentDivision: '',
        departmentSubdivision: '',
        departmentVillage: '',
      },
      navigate,
      searchParamsSnapshot: 'departmentZone=1%3A1%3Alower-assam',
      selectedState: 'assam',
      source: 'clear',
      // The tab reset to administrative has not been committed yet when the clear runs.
      activeHierarchy: 'departmental',
      nextHierarchy: 'administrative',
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'departmentZone',
      to_level: 'national',
      hierarchy: 'administrative',
      source: 'clear',
    })
  })

  it('reports the departmental hierarchy when switching to the empty departmental tab', () => {
    navigateWithUpdatedFilters({
      filters: {
        state: 'assam',
        district: '',
        block: '',
        gramPanchayat: '',
        village: '',
        departmentZone: '',
        departmentCircle: '',
        departmentDivision: '',
        departmentSubdivision: '',
        departmentVillage: '',
      },
      navigate,
      searchParamsSnapshot: 'district=101%3A9101%3Abajali&tab=administrative',
      selectedState: 'assam',
      activeHierarchy: 'administrative',
      nextHierarchy: 'departmental',
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'district',
      to_level: 'state',
      hierarchy: 'departmental',
      source: 'filter',
    })
  })

  it('lets an explicit tab=administrative destination override nextHierarchy', () => {
    navigateWithUpdatedFilters({
      filters: { state: 'assam', departmentZone: '', tab: 'administrative' },
      navigate,
      searchParamsSnapshot: 'departmentZone=1%3A1%3Alower-assam',
      selectedState: 'assam',
      activeHierarchy: 'departmental',
      nextHierarchy: 'departmental',
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'departmentZone',
      to_level: 'state',
      hierarchy: 'administrative',
      source: 'filter',
    })
  })

  it('attributes a drilldown to the map when told to', () => {
    navigateWithUpdatedFilters({
      filters: {
        state: 'assam',
        district: '101:9101:bajali',
        block: '39:39:bhabanipur',
        tab: 'administrative',
      },
      navigate,
      searchParamsSnapshot: 'district=101%3A9101%3Abajali',
      selectedState: 'assam',
      source: 'map',
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'district',
      to_level: 'block',
      hierarchy: 'administrative',
      source: 'map',
    })
  })

  it('reports a drill back up as a transition to the shallower level', () => {
    navigateWithUpdatedFilters({
      filters: { state: 'assam', district: '101:9101:bajali', tab: 'administrative' },
      navigate,
      searchParamsSnapshot:
        'district=101%3A9101%3Abajali&block=39%3A39%3Abhabanipur&gramPanchayat=294%3A294%3Achauliabari',
      selectedState: 'assam',
      source: 'breadcrumb',
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'gramPanchayat',
      to_level: 'district',
      hierarchy: 'administrative',
      source: 'breadcrumb',
    })
  })

  it('reports the departmental hierarchy when department params are set', () => {
    navigateWithUpdatedFilters({
      filters: { state: 'assam', departmentZone: '1:1:lower-assam' },
      navigate,
      searchParamsSnapshot: '',
      selectedState: 'assam',
      singleTenantOverride: true,
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'state',
      to_level: 'departmentZone',
      hierarchy: 'departmental',
      source: 'filter',
    })
  })

  it('reports a clear back to the national view in multi-tenant mode', () => {
    navigateWithUpdatedFilters({
      filters: { state: '', district: '', block: '' },
      navigate,
      searchParamsSnapshot: 'district=101%3A9101%3Abajali&block=39%3A39%3Abhabanipur',
      selectedState: 'assam',
      source: 'clear',
    })

    expect(mockTrackEvent).toHaveBeenCalledWith('drilldown', {
      from_level: 'block',
      to_level: 'national',
      hierarchy: 'administrative',
      source: 'clear',
    })
  })

  it('reports before navigating, so the event cannot be lost to an unmount', () => {
    const orderedCalls: string[] = []
    const trackingNavigate = jest.fn(() => {
      orderedCalls.push('navigate')
    }) as unknown as NavigateFunction
    mockTrackEvent.mockImplementation(() => {
      orderedCalls.push('track')
    })

    navigateWithUpdatedFilters({
      filters: { state: 'assam', district: '101:9101:bajali', tab: 'administrative' },
      navigate: trackingNavigate,
      searchParamsSnapshot: '',
      selectedState: 'assam',
    })

    expect(orderedCalls).toEqual(['track', 'navigate'])
    mockTrackEvent.mockReset()
  })
})
