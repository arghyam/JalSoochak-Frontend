import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockGet: jest.Mock = jest.fn()

jest.mock('@/shared/lib/axios', () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  },
  publicApiClient: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}))

describe('dashboardApi.getNationalDashboard', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('unwraps wrapped national dashboard data when the backend already returns stateWise arrays', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          startDate: '2026-03-03',
          endDate: '2026-04-01',
          daysInRange: 30,
          stateWiseQuantityPerformance: [
            {
              tenantId: 17,
              stateCode: 'AS',
              stateTitle: 'Assam',
              schemeCount: 17412,
              totalHouseholdCount: 0,
              totalAchievedFhtcCount: 2150302458,
              totalPlannedFhtcCount: 4022202,
              totalWaterSuppliedLiters: 9571163978,
              avgWaterSupplyPerScheme: 549687.8003,
            },
          ],
          stateWiseRegularity: [],
          stateWiseReadingSubmissionRate: [],
          overallOutageReasonDistribution: {},
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getNationalDashboard({
      startDate: '2026-03-03',
      endDate: '2026-04-01',
    })

    expect(response).toEqual({
      startDate: '2026-03-03',
      endDate: '2026-04-01',
      daysInRange: 30,
      stateWiseQuantityPerformance: [
        {
          tenantId: 17,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 17412,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 2150302458,
          totalPlannedFhtcCount: 4022202,
          totalWaterSuppliedLiters: 9571163978,
          avgWaterSupplyPerScheme: 549687.8003,
        },
      ],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    })
  })

  it('handles direct NationalDashboardResponse', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        startDate: '2026-03-03',
        endDate: '2026-04-01',
        daysInRange: 30,
        stateWiseQuantityPerformance: [
          {
            tenantId: 17,
            stateCode: 'AS',
            stateTitle: 'Assam',
            schemeCount: 17412,
            totalHouseholdCount: 0,
            totalAchievedFhtcCount: 2150302458,
            totalPlannedFhtcCount: 4022202,
            totalWaterSuppliedLiters: 9571163978,
            avgWaterSupplyPerScheme: 549687.8003,
          },
        ],
        stateWiseRegularity: [],
        stateWiseReadingSubmissionRate: [],
        overallOutageReasonDistribution: {},
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getNationalDashboard({
      startDate: '2026-03-03',
      endDate: '2026-04-01',
    })

    expect(response).toEqual({
      startDate: '2026-03-03',
      endDate: '2026-04-01',
      daysInRange: 30,
      stateWiseQuantityPerformance: [
        {
          tenantId: 17,
          stateCode: 'AS',
          stateTitle: 'Assam',
          schemeCount: 17412,
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 2150302458,
          totalPlannedFhtcCount: 4022202,
          totalWaterSuppliedLiters: 9571163978,
          avgWaterSupplyPerScheme: 549687.8003,
        },
      ],
      stateWiseRegularity: [],
      stateWiseReadingSubmissionRate: [],
      overallOutageReasonDistribution: {},
    })
  })

  it('throws when the wrapped national dashboard response is missing data', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(
      dashboardApi.getNationalDashboard({
        startDate: '2026-03-03',
        endDate: '2026-04-01',
      })
    ).rejects.toThrow('Invalid national dashboard response: missing data payload')
  })
})

describe('dashboardApi.getSchemeRegularityPeriodic', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('sends tenant_id in periodic scheme regularity requests', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        lgdId: 544,
        departmentId: 0,
        schemeCount: 3,
        scale: 'day',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        periodCount: 1,
        metrics: [],
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    await dashboardApi.getSchemeRegularityPeriodic({
      tenantId: 16,
      lgdId: 544,
      startDate: '2026-03-25',
      endDate: '2026-03-26',
      scale: 'day',
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/scheme-regularity/periodic', {
      params: {
        tenant_id: 16,
        start_date: '2026-03-25',
        end_date: '2026-03-26',
        scale: 'day',
        lgd_id: 544,
        department_id: undefined,
      },
    })
  })
})

describe('dashboardApi.getReadingSubmissionRate', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('sends tenant_id in reading submission rate requests', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        parentLgdId: 10,
        parentDepartmentId: 0,
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        scope: 'child',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        daysInRange: 2,
        schemeCount: 3,
        totalSubmissionDays: 2,
        readingSubmissionRate: 66.7,
        childRegionCount: 0,
        childRegions: [],
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    await dashboardApi.getReadingSubmissionRate({
      tenantId: 16,
      parentLgdId: 10,
      scope: 'child',
      startDate: '2026-03-25',
      endDate: '2026-03-26',
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/reading-submission-rate', {
      params: {
        tenant_id: 16,
        parent_lgd_id: 10,
        parent_department_id: undefined,
        scope: 'child',
        start_date: '2026-03-25',
        end_date: '2026-03-26',
      },
    })
  })
})

describe('dashboardApi.getOutageReasons', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('sends tenant_id in outage reasons requests', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        lgdId: 10,
        departmentId: 0,
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        parentLgdLevel: 1,
        parentDepartmentLevel: 0,
        outageReasonSchemeCount: {},
        childRegionCount: 0,
        childRegions: [],
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    await dashboardApi.getOutageReasons({
      tenantId: 16,
      parentLgdId: 10,
      startDate: '2026-03-25',
      endDate: '2026-03-26',
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/outage-reasons', {
      params: {
        tenant_id: 16,
        start_date: '2026-03-25',
        end_date: '2026-03-26',
        parent_lgd_id: 10,
        parent_department_id: undefined,
      },
    })
  })
})

describe('dashboardApi.getOutageReasonsPeriodic', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('sends tenant_id in outage reasons periodic requests', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        lgdId: 10,
        departmentId: 0,
        scale: 'day',
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        periodCount: 1,
        metrics: [],
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    await dashboardApi.getOutageReasonsPeriodic({
      tenantId: 16,
      lgdId: 10,
      startDate: '2026-03-25',
      endDate: '2026-03-26',
      scale: 'day',
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/outage-reasons/periodic', {
      params: {
        tenant_id: 16,
        start_date: '2026-03-25',
        end_date: '2026-03-26',
        scale: 'day',
        lgd_id: 10,
        department_id: undefined,
      },
    })
  })
})

describe('dashboardApi.getSubmissionStatus', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('sends tenant_id in submission status requests', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        startDate: '2026-03-25',
        endDate: '2026-03-26',
        schemeCount: 3,
        compliantSubmissionCount: 2,
        anomalousSubmissionCount: 1,
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    await dashboardApi.getSubmissionStatus({
      tenantId: 16,
      lgdId: 10,
      startDate: '2026-03-25',
      endDate: '2026-03-26',
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/submission-status', {
      params: {
        tenant_id: 16,
        start_date: '2026-03-25',
        end_date: '2026-03-26',
        lgd_id: 10,
        department_id: undefined,
      },
    })
  })
})

describe('dashboardApi.getDashboardData', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('keeps api reading compliance for block dashboards when the backend provides it', async () => {
    const apiReadingCompliance = [
      {
        id: 'po-2',
        name: 'Operator 2',
        village: 'Village 2',
        lastSubmission: '2026-01-02',
        readingAt: '2026-01-02',
        readingValue: '456',
      },
    ]

    mockGet.mockImplementation(async () => ({
      data: {
        level: 'block',
        entityId: 'block-1',
        kpis: {
          totalSchemes: 1,
          totalRuralHouseholds: 2,
          functionalTapConnections: 3,
        },
        mapData: [],
        demandSupply: [],
        readingSubmissionStatus: [],
        readingCompliance: apiReadingCompliance,
        pumpOperators: [],
        waterSupplyOutages: [],
        topPerformers: [],
        worstPerformers: [],
        regularityData: [],
        continuityData: [],
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getDashboardData({
      level: 'block',
      entityId: 'block-1',
    })

    expect(response.readingCompliance).toEqual(apiReadingCompliance)
  })

  it('keeps api reading compliance for village dashboards', async () => {
    const apiReadingCompliance = [
      {
        id: 'po-1',
        name: 'Operator 1',
        village: 'Village 1',
        lastSubmission: '2026-01-01',
        readingAt: '2026-01-01',
        readingValue: '123',
      },
    ]

    mockGet.mockImplementation(async () => ({
      data: {
        level: 'village',
        entityId: 'village-1',
        kpis: {
          totalSchemes: 1,
          totalRuralHouseholds: 2,
          functionalTapConnections: 3,
        },
        mapData: [],
        demandSupply: [],
        readingSubmissionStatus: [],
        readingCompliance: apiReadingCompliance,
        pumpOperators: [],
        waterSupplyOutages: [],
        topPerformers: [],
        worstPerformers: [],
        regularityData: [],
        continuityData: [],
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getDashboardData({
      level: 'village',
      entityId: 'village-1',
    })

    expect(response.readingCompliance).toEqual(apiReadingCompliance)
  })

  it('normalizes missing reading compliance to an empty array for gram-panchayat dashboards', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        level: 'gram-panchayat',
        entityId: 'gp-1',
        kpis: {
          totalSchemes: 1,
          totalRuralHouseholds: 2,
          functionalTapConnections: 3,
        },
        mapData: [],
        demandSupply: [],
        readingSubmissionStatus: [],
        pumpOperators: [],
        waterSupplyOutages: [],
        topPerformers: [],
        worstPerformers: [],
        regularityData: [],
        continuityData: [],
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getDashboardData({
      level: 'gram-panchayat',
      entityId: 'gp-1',
    })

    expect(response.readingCompliance).toEqual([])
  })
})

describe('dashboardApi.getNationalSchemeRegularityPeriodic', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('unwraps wrapped national periodic analytics responses', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          schemeCount: 10,
          scale: 'day',
          startDate: '2026-01-01',
          endDate: '2026-01-31',
          periodCount: 1,
          metrics: [
            {
              periodStartDate: '2026-01-01',
              periodEndDate: '2026-01-01',
              averageRegularity: 0.74,
            },
          ],
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getNationalSchemeRegularityPeriodic({
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      scale: 'day',
    })

    expect(response).toEqual({
      schemeCount: 10,
      scale: 'day',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      periodCount: 1,
      metrics: [
        {
          periodStartDate: '2026-01-01',
          periodEndDate: '2026-01-01',
          averageRegularity: 0.74,
        },
      ],
    })
  })
})

describe('dashboardApi analytics normalization', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('normalizes departmental average water supply child region aliases', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          tenantId: 17,
          stateCode: 'AS',
          parentLgdLevel: 0,
          parentDepartmentLevel: 2,
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 1,
          childRegionCount: 1,
          schemes: [],
          childRegions: [
            {
              childLgdId: 110,
              childLgdTitle: 'Guwahati Circle',
              schemeCount: 2,
              totalAchievedFhtcCount: 150,
              totalWaterSuppliedLiters: 55_200_000,
              avgWaterSupplyPerScheme: 55.2,
            },
          ],
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getAverageWaterSupplyPerRegion({
      tenantId: 17,
      parentDepartmentId: 601,
      scope: 'child',
      startDate: '2026-03-01',
      endDate: '2026-03-30',
    })

    expect(response.childRegions[0]).toEqual(
      expect.objectContaining({
        lgdId: 110,
        title: 'Guwahati Circle',
      })
    )
  })

  it('normalizes departmental average regularity child region aliases', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          lgdId: 0,
          parentDepartmentId: 601,
          parentLgdLevel: 0,
          parentDepartmentLevel: 2,
          scope: 'child',
          startDate: '2026-03-01',
          endDate: '2026-03-30',
          daysInRange: 30,
          schemeCount: 2,
          totalSupplyDays: 10,
          averageRegularity: 0,
          childRegionCount: 1,
          childRegions: [
            {
              childLgdId: 110,
              childLgdTitle: 'Guwahati Circle',
              schemeCount: 2,
              totalSupplyDays: 10,
              averageRegularity: 16.8,
            },
          ],
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getAverageSchemeRegularity({
      tenantId: 10,
      parentDepartmentId: 601,
      scope: 'child',
      startDate: '2026-03-01',
      endDate: '2026-03-30',
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/scheme-regularity/average', {
      params: {
        tenant_id: 10,
        parent_lgd_id: undefined,
        parent_department_id: 601,
        scope: 'child',
        start_date: '2026-03-01',
        end_date: '2026-03-30',
      },
    })

    expect(response.childRegions[0]).toEqual(
      expect.objectContaining({
        lgdId: 110,
        title: 'Guwahati Circle',
      })
    )
  })

  it('normalizes tenant_data payloads for departmental regions', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          tenantId: 10,
          stateCode: 'MP',
          parentLgdLevel: 1,
          parentDepartmentLevel: null,
          childBoundaryCount: 1,
          averageSchemeRegularity: 0.75,
          readingSubmissionRate: 0.84,
          childRegions: [
            {
              lgdId: 110,
              departmentId: null,
              parentLgdId: 101,
              parentDepartmentId: null,
              lgdLevel: 2,
              schemeCount: 2,
              title: 'Child Region Title',
              lgdCode: 'C110',
            },
          ],
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getTenantBoundaries({
      tenantId: 10,
      parentDepartmentId: 601,
      startDate: '2026-03-01',
      endDate: '2026-03-30',
    })

    expect(response.childRegions[0]).toEqual(
      expect.objectContaining({
        lgdId: 110,
        title: 'Child Region Title',
        lgdCode: 'C110',
        childDepartmentId: undefined,
        childLgdId: 110,
        childLgdTitle: 'Child Region Title',
      })
    )
  })

  it('fetches tenant boundary geojson from tenant_boundaries endpoint', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          tenantId: 10,
          stateCode: 'MP',
          parentLgdLevel: 1,
          parentDepartmentLevel: null,
          childBoundaryCount: 2,
          childRegionCount: 1,
          parentBoundaryGeoJson:
            '{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,1],[0,1],[0,0]]]}',
          childRegions: [
            {
              lgdId: 110,
              departmentId: null,
              parentLgdId: 101,
              parentDepartmentId: null,
              lgdLevel: 2,
              title: 'Child Region Title',
              lgdCode: 'C110',
              boundaryGeoJson:
                '{"type":"Polygon","coordinates":[[[0,0],[0.5,0],[0.5,0.5],[0,0.5],[0,0]]]}',
            },
          ],
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getTenantBoundaryGeoJson({
      tenantId: 10,
      parentLgdId: 101,
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/tenant_boundaries', {
      params: {
        tenant_id: 10,
        parent_lgd_id: 101,
        parent_department_id: undefined,
      },
    })

    expect(response.parsedParentBoundaryGeoJson).toEqual({
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
          [0, 0],
        ],
      ],
    })
    expect(response.childRegions[0]).toEqual(
      expect.objectContaining({
        lgdId: 110,
        title: 'Child Region Title',
        parsedBoundaryGeoJson: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [0.5, 0],
              [0.5, 0.5],
              [0, 0.5],
              [0, 0],
            ],
          ],
        },
      })
    )
  })
})

describe('dashboardApi.getOnboardedRegions', () => {
  const onboardedRegions = {
    tenantId: 3,
    parentLgdId: 1,
    parentDepartmentId: null,
    phasedRollout: true,
    onboardedChildIds: [12, 15],
  }

  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('sends the tenant and the LGD parent, and unwraps the envelope', async () => {
    mockGet.mockImplementation(async () => ({ data: { success: true, data: onboardedRegions } }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getOnboardedRegions({ tenantId: 3, parentLgdId: 1 })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/onboarded-regions', {
      params: {
        tenant_id: 3,
        parent_lgd_id: 1,
        parent_department_id: undefined,
      },
    })
    expect(response).toEqual(onboardedRegions)
  })

  it('sends a department parent and accepts an unwrapped payload', async () => {
    const departmentRegions = {
      ...onboardedRegions,
      parentLgdId: null,
      parentDepartmentId: 7,
      phasedRollout: false,
      onboardedChildIds: null,
    }
    mockGet.mockImplementation(async () => ({ data: departmentRegions }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getOnboardedRegions({ tenantId: 3, parentDepartmentId: 7 })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/onboarded-regions', {
      params: {
        tenant_id: 3,
        parent_lgd_id: undefined,
        parent_department_id: 7,
      },
    })
    expect(response).toEqual(departmentRegions)
  })

  it('fails instead of inventing a list when the payload is missing', async () => {
    mockGet.mockImplementation(async () => ({ data: null }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getOnboardedRegions({ tenantId: 3, parentLgdId: 1 })).rejects.toThrow(
      'Invalid onboarded regions analytics response: payload is missing'
    )
  })

  it('fails when the envelope has no data', async () => {
    mockGet.mockImplementation(async () => ({ data: { success: true, data: null } }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getOnboardedRegions({ tenantId: 3, parentLgdId: 1 })).rejects.toThrow(
      'Invalid onboarded regions analytics response: wrapped payload is missing data'
    )
  })

  it('propagates a 404 for a parent that is not onboarded', async () => {
    const notFound = Object.assign(new Error('Request failed with status code 404'), {
      response: {
        status: 404,
        data: { status: 404, error: 'Not Found', message: 'Region not found' },
      },
    })
    mockGet.mockImplementation(async () => {
      throw notFound
    })

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getOnboardedRegions({ tenantId: 3, parentLgdId: 99 })).rejects.toBe(
      notFound
    )
  })
})

describe('dashboardApi.getNationalDashboardDistrictBoundaries', () => {
  const polygon = {
    type: 'Polygon',
    coordinates: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ],
  }
  const district = {
    tenantId: 3,
    lgdId: 12,
    tenantStatus: 1,
    stateCode: 'PB',
    stateTitle: 'Punjab',
    title: 'Alpha',
  }

  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('asks for every district at once and parses each boundary, object or string', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          nationalBoundary: JSON.stringify(polygon),
          lgdLevel2Boundaries: [
            { ...district, boundary: polygon },
            { ...district, lgdId: 13, title: 'Beta', boundary: JSON.stringify(polygon) },
            { ...district, lgdId: 14, title: 'Gamma', boundary: null },
          ],
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getNationalDashboardDistrictBoundaries()

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/national/dashboard/boundary/district')
    expect(response).toEqual({
      nationalBoundary: polygon,
      lgdLevel2Boundaries: [
        { ...district, boundary: polygon },
        { ...district, lgdId: 13, title: 'Beta', boundary: polygon },
        { ...district, lgdId: 14, title: 'Gamma', boundary: null },
      ],
    })
  })

  it('reads a missing district list as none', async () => {
    mockGet.mockImplementation(async () => ({ data: { success: true, data: {} } }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getNationalDashboardDistrictBoundaries()).resolves.toEqual({
      nationalBoundary: null,
      lgdLevel2Boundaries: [],
    })
  })

  it('fails when the payload is missing', async () => {
    mockGet.mockImplementation(async () => ({ data: null }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getNationalDashboardDistrictBoundaries()).rejects.toThrow(
      'Invalid national district boundary analytics response: payload is missing'
    )
  })
})

describe('dashboardApi.getNationalOnboardedDistricts', () => {
  const onboardedDistricts = {
    phasedRollout: true,
    tenants: [
      { tenantId: 3, onboardedDistrictIds: [12, 15] },
      { tenantId: 7, onboardedDistrictIds: [40] },
    ],
  }

  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('asks for every tenant at once and unwraps the envelope', async () => {
    mockGet.mockImplementation(async () => ({ data: { success: true, data: onboardedDistricts } }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getNationalOnboardedDistricts()

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/national/onboarded-districts')
    expect(response).toEqual(onboardedDistricts)
  })

  it('accepts an unwrapped payload with the rollout off', async () => {
    mockGet.mockImplementation(async () => ({ data: { phasedRollout: false, tenants: null } }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getNationalOnboardedDistricts()).resolves.toEqual({
      phasedRollout: false,
      tenants: null,
    })
  })

  it('fails instead of inventing a list when the payload is missing', async () => {
    mockGet.mockImplementation(async () => ({ data: null }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getNationalOnboardedDistricts()).rejects.toThrow(
      'Invalid national onboarded districts analytics response: payload is missing'
    )
  })

  it('accepts tenants whose district ids are missing or null', async () => {
    const payload = {
      phasedRollout: true,
      tenants: [{ tenantId: 3 }, { tenantId: 7, onboardedDistrictIds: null }],
    }
    mockGet.mockImplementation(async () => ({ data: { success: true, data: payload } }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getNationalOnboardedDistricts()).resolves.toEqual(payload)
  })

  it.each([
    ['missing', { tenants: [] }],
    ['not a boolean', { phasedRollout: 'true', tenants: [] }],
  ])('fails when phasedRollout is %s', async (_case, payload) => {
    mockGet.mockImplementation(async () => ({ data: { success: true, data: payload } }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getNationalOnboardedDistricts()).rejects.toThrow(
      'Invalid national onboarded districts analytics response: phasedRollout is not a boolean'
    )
  })

  it.each([
    ['missing', { phasedRollout: true }],
    ['not an array', { phasedRollout: true, tenants: { tenantId: 3 } }],
    ['holding a null entry', { phasedRollout: true, tenants: [null] }],
    [
      'holding a non-numeric tenantId',
      { phasedRollout: true, tenants: [{ tenantId: '3', onboardedDistrictIds: [12] }] },
    ],
    [
      'holding non-iterable district ids',
      { phasedRollout: true, tenants: [{ tenantId: 3, onboardedDistrictIds: 12 }] },
    ],
    [
      'holding a non-array district-id value',
      { phasedRollout: true, tenants: [{ tenantId: 3, onboardedDistrictIds: '12' }] },
    ],
    [
      'holding non-numeric district ids',
      { phasedRollout: true, tenants: [{ tenantId: 3, onboardedDistrictIds: ['12'] }] },
    ],
  ])('fails when tenants is %s', async (_case, payload) => {
    mockGet.mockImplementation(async () => ({ data: { success: true, data: payload } }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(dashboardApi.getNationalOnboardedDistricts()).rejects.toThrow(
      'Invalid national onboarded districts analytics response: tenants is malformed'
    )
  })
})

describe('dashboardApi.getAverageWaterSupplyPerRegion', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('unwraps wrapped average water supply per region data', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          tenantId: 17,
          stateCode: 'AS',
          parentLgdLevel: 1,
          parentDepartmentLevel: null,
          startDate: '2026-03-03',
          endDate: '2026-04-01',
          daysInRange: 30,
          schemeCount: null,
          childRegionCount: 1,
          schemes: [],
          childRegions: [
            {
              lgdId: 2,
              departmentId: null,
              title: 'Bajali',
              totalHouseholdCount: 0,
              totalAchievedFhtcCount: 49495,
              totalPlannedFhtcCount: 61827,
              totalWaterSuppliedLiters: 108842160,
              schemeCount: 214,
              avgWaterSupplyPerScheme: 508608.2243,
            },
          ],
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getAverageWaterSupplyPerRegion({
      tenantId: 17,
      startDate: '2026-03-03',
      endDate: '2026-04-01',
    })

    expect(response).toEqual({
      tenantId: 17,
      stateCode: 'AS',
      parentLgdLevel: 1,
      parentDepartmentLevel: null,
      startDate: '2026-03-03',
      endDate: '2026-04-01',
      daysInRange: 30,
      schemeCount: null,
      childRegionCount: 1,
      schemes: [],
      childRegions: [
        {
          lgdId: 2,
          departmentId: null,
          title: 'Bajali',
          totalHouseholdCount: 0,
          totalAchievedFhtcCount: 49495,
          totalPlannedFhtcCount: 61827,
          totalWaterSuppliedLiters: 108842160,
          schemeCount: 214,
          avgWaterSupplyPerScheme: 508608.2243,
        },
      ],
    })
  })
})

describe('state dashboard analytics wrappers', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('unwraps wrapped average scheme regularity data', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: {
          lgdId: 17,
          parentDepartmentId: 0,
          parentLgdLevel: 1,
          parentDepartmentLevel: 0,
          scope: 'child',
          startDate: '2026-03-03',
          endDate: '2026-04-01',
          daysInRange: 30,
          schemeCount: 214,
          totalSupplyDays: 4280,
          averageRegularity: 66.7,
          childRegionCount: 1,
          childRegions: [],
        },
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getAverageSchemeRegularity({
      tenantId: 17,
      parentLgdId: 17,
      scope: 'child',
      startDate: '2026-03-03',
      endDate: '2026-04-01',
    })

    expect(response).toEqual({
      lgdId: 17,
      parentDepartmentId: 0,
      parentLgdLevel: 1,
      parentDepartmentLevel: 0,
      scope: 'child',
      startDate: '2026-03-03',
      endDate: '2026-04-01',
      daysInRange: 30,
      schemeCount: 214,
      totalSupplyDays: 4280,
      averageRegularity: 66.7,
      childRegionCount: 1,
      childRegions: [],
    })
  })

  it('throws when a wrapped analytics payload is missing data', async () => {
    mockGet.mockImplementation(async () => ({
      data: {
        success: true,
        data: undefined,
      },
    }))

    const { dashboardApi } = await import('./dashboard-api')

    await expect(
      dashboardApi.getAverageSchemeRegularity({
        tenantId: 17,
        parentLgdId: 17,
        scope: 'child',
        startDate: '2026-03-03',
        endDate: '2026-04-01',
      })
    ).rejects.toThrow(
      'Invalid average scheme regularity analytics response: wrapped payload is missing data'
    )
  })
})

describe('dashboardApi.getTenantPublicConfig', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('maps config envelope and defaults when keys missing', async () => {
    mockGet.mockResolvedValueOnce({ data: { data: { configs: {} } } } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getTenantPublicConfig(5)
    expect(mockGet).toHaveBeenCalledWith('/api/v1/tenants/5/config/public')
    expect(res.averageMembersPerHousehold).toBe(0)
    expect(res.dateFormatScreen).toEqual({
      dateFormat: null,
      timeFormat: null,
      timezone: null,
    })
    expect(res.dateFormatTable).toEqual({
      dateFormat: null,
      timeFormat: null,
      timezone: null,
    })
    expect(res.displayDepartmentMapLevels).toEqual([true, true, true, true, true, true])
    expect(res.displayDepartmentMaps).toBe(true)
    expect(res.displayMapLgdLevels).toEqual([true, true, true, true, true, true])
    expect(res.dashboardLayout).toBeNull()
  })

  it("reads the tenant's dashboard layout", async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: {
          configs: {
            DASHBOARD_LAYOUT: {
              version: 1,
              levels: {
                LGD_1: { useDefault: true },
                DEPARTMENT_2: {
                  rows: [{ columns: 2, widgets: [{ type: 'SCHEME_STATUS' }] }],
                },
              },
            },
          },
        },
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getTenantPublicConfig(5)
    expect(res.dashboardLayout).toEqual({
      version: 1,
      levels: {
        LGD_1: { useDefault: true },
        DEPARTMENT_2: {
          rows: [{ columns: 2, widgets: [{ type: 'SCHEME_STATUS', options: {} }] }],
        },
      },
    })
  })

  it('reads a dashboard layout of an unknown version as none, with a warning', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockGet.mockResolvedValueOnce({
      data: { data: { configs: { DASHBOARD_LAYOUT: { version: 2, levels: {} } } } },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getTenantPublicConfig(5)
    expect(res.dashboardLayout).toBeNull()
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Tenant 5: version'))
    warnSpy.mockRestore()
  })

  it('reads average members and date format from configs', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: {
          configs: {
            AVERAGE_MEMBERS_PER_HOUSEHOLD: { value: '5' },
            DATE_FORMAT_SCREEN: {
              dateFormat: 'dd/MM/yyyy',
              timeFormat: null,
              timezone: 'Asia/Kolkata',
            },
            DATE_FORMAT_TABLE: {
              dateFormat: 'MM/DD/YYYY',
              timeFormat: 'HH:mm',
              timezone: 'Asia/Kolkata',
            },
            DISPLAY_DEPARTMENT_MAP: { value: 'FALSE' },
            DISPLAY_DEPARTMENT_MAP_LEVEL_1: { value: 'TRUE' },
            DISPLAY_DEPARTMENT_MAP_LEVEL_2: { value: 'FALSE' },
            DISPLAY_DEPARTMENT_MAP_LEVEL_3: { value: 'TRUE' },
            DISPLAY_MAP_LGD_LEVEL_1: { value: 'TRUE' },
            DISPLAY_MAP_LGD_LEVEL_2: { value: 'TRUE' },
            DISPLAY_MAP_LGD_LEVEL_3: { value: 'FALSE' },
            DISPLAY_MAP_LGD_LEVEL_4: { value: 'TRUE' },
          },
        },
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getTenantPublicConfig(9)
    expect(res.averageMembersPerHousehold).toBe(5)
    expect(res.dateFormatScreen.dateFormat).toBe('dd/MM/yyyy')
    expect(res.dateFormatTable.dateFormat).toBe('MM/DD/YYYY')
    expect(res.displayDepartmentMaps).toBe(false)
    expect(res.displayDepartmentMapLevels).toEqual([true, false, false, false, false, false])
    expect(res.displayMapLgdLevels).toEqual([true, true, false, false, false, false])
  })
})

describe('dashboardApi.getNationalDashboardBoundaries', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('unwraps wrapped boundary payload', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          nationalBoundary: null,
          stateWiseBoundaries: [],
        },
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getNationalDashboardBoundaries()
    expect(res.stateWiseBoundaries).toEqual([])
  })
})

describe('dashboardApi.getWaterQuantityPeriodic', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('unwraps wrapped periodic water quantity response', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          lgdId: 1,
          departmentId: 0,
          scale: 'day',
          startDate: 'a',
          endDate: 'b',
          periodCount: 2,
          metrics: [],
        },
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getWaterQuantityPeriodic({
      tenantId: 7,
      startDate: 'a',
      endDate: 'b',
      scale: 'day',
      lgdId: 1,
    })
    expect(res.periodCount).toBe(2)
  })

  it('sends tenant_id, which the endpoint requires', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          lgdId: 0,
          departmentId: 201,
          scale: 'week',
          startDate: 'a',
          endDate: 'b',
          periodCount: 0,
          metrics: [],
        },
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    await dashboardApi.getWaterQuantityPeriodic({
      tenantId: 7,
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      scale: 'week',
      departmentId: 201,
    })
    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/water-quantity/periodic', {
      params: {
        tenant_id: 7,
        start_date: '2026-01-01',
        end_date: '2026-01-31',
        scale: 'week',
        lgd_id: undefined,
        department_id: 201,
      },
    })
  })
})

describe('dashboardApi.getContinuousSchemes', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('requests count-only continuous schemes and unwraps the response', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          continuousSchemeCount: 5714,
          list: false,
          page: null,
          limit: null,
          startDate: '2026-03-01',
          endDate: '2026-03-05',
          daysInRange: 5,
          schemes: null,
        },
      },
    } as never)

    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getContinuousSchemes({
      tenantId: 17,
      lgdId: 1,
      startDate: '2026-03-01',
      endDate: '2026-03-05',
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/continuous-schemes', {
      params: {
        tenant_id: 17,
        lgd_id: 1,
        department_id: undefined,
        start_date: '2026-03-01',
        end_date: '2026-03-05',
        list: false,
        page: undefined,
        limit: undefined,
      },
    })
    expect(res.continuousSchemeCount).toBe(5714)
  })

  it('throws when wrapped continuous schemes payload is missing data', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: undefined,
      },
    } as never)

    const { dashboardApi } = await import('./dashboard-api')

    await expect(
      dashboardApi.getContinuousSchemes({
        tenantId: 17,
        lgdId: 1,
        startDate: '2026-03-01',
        endDate: '2026-03-05',
      })
    ).rejects.toThrow(
      'Invalid continuous schemes analytics response: wrapped payload is missing data'
    )
  })
})

describe('dashboardApi.getCriticalSchemes', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('requests count-only critical schemes and unwraps the response', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          criticalSchemeCount: 5714,
          list: false,
          page: null,
          limit: null,
          schemes: null,
        },
      },
    } as never)

    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getCriticalSchemes({
      tenantId: 17,
      lgdId: 1,
      startDate: '2026-03-01',
      endDate: '2026-03-05',
    })

    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/critical-schemes', {
      params: {
        tenant_id: 17,
        lgd_id: 1,
        department_id: undefined,
        start_date: '2026-03-01',
        end_date: '2026-03-05',
        list: false,
        page: undefined,
        limit: undefined,
      },
    })
    expect(res.criticalSchemeCount).toBe(5714)
  })

  it('throws when wrapped critical schemes payload is missing data', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: undefined,
      },
    } as never)

    const { dashboardApi } = await import('./dashboard-api')

    await expect(
      dashboardApi.getCriticalSchemes({
        tenantId: 17,
        lgdId: 1,
        startDate: '2026-03-01',
        endDate: '2026-03-05',
      })
    ).rejects.toThrow(
      'Invalid critical schemes analytics response: wrapped payload is missing data'
    )
  })
})

describe('dashboardApi.getSchemePerformance', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('sends page_number and limit and unwraps wrapped payload', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          parentLgdId: 10,
          parentDepartmentId: 0,
          parentLgdCName: '',
          parentDepartmentCName: '',
          parentLgdTitle: '',
          parentDepartmentTitle: '',
          startDate: 's',
          endDate: 'e',
          daysInRange: 1,
          workStatusCounts: [{ code: 1, label: 'Ongoing', count: 2 }],
          operatingStatusCounts: [{ code: 1, label: 'Operative', count: 2 }],
          totalCount: 25,
          topSchemeCount: 1,
          topSchemes: [],
        },
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getSchemePerformance({
      tenantId: 10,
      parentLgdId: 2,
      startDate: 's',
      endDate: 'e',
      pageNumber: 2,
      limit: 15,
    })
    expect(mockGet).toHaveBeenCalledWith('/api/v1/analytics/schemes/dashboard', {
      params: {
        tenant_id: 10,
        parent_lgd_id: 2,
        parent_department_id: undefined,
        start_date: 's',
        end_date: 'e',
        page_number: 2,
        limit: 15,
        sort_by: 'reportingRate',
        sort_dir: 'desc',
      },
    })
    expect(res.workStatusCounts).toEqual([{ code: 1, label: 'Ongoing', count: 2 }])
    expect(res.totalCount).toBe(25)
  })

  it('falls back to empty scheme status buckets when the response payload is nullish', async () => {
    mockGet.mockResolvedValueOnce({ data: null } as never)
    const { dashboardApi } = await import('./dashboard-api')

    const res = await dashboardApi.getSchemePerformance({
      tenantId: 10,
      startDate: 's',
      endDate: 'e',
    })

    expect(res.workStatusCounts).toEqual([])
    expect(res.operatingStatusCounts).toEqual([])
    expect(res.totalCount).toBe(0)
  })
})

describe('dashboardApi pump operator endpoints', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('getPumpOperatorDetails normalizes missedSubmissionDays from array length', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        status: 200,
        message: 'ok',
        data: {
          id: 1,
          uuid: 'u',
          name: 'n',
          email: 'e',
          phoneNumber: 'p',
          status: 1,
          schemeId: 9,
          schemeName: 'S',
          schemeLatitude: null,
          schemeLongitude: null,
          lastSubmissionAt: null,
          firstSubmissionDate: null,
          totalDaysSinceFirstSubmission: null,
          submittedDays: 0,
          reportingRatePercent: null,
          missedSubmissionDays: ['2026-01-01', '2026-01-02'],
        },
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getPumpOperatorDetails({
      pumpOperatorUuid: '3f1a9c22-5b7e-4d38-9a10-8c4b2e6f0d71',
      tenant_code: 'TN',
    })
    expect(mockGet).toHaveBeenCalledWith(
      '/api/v1/pumpoperator/pump-operators/by-uuid/3f1a9c22-5b7e-4d38-9a10-8c4b2e6f0d71',
      {
        params: { tenantCode: 'TN' },
      }
    )
    expect(res.data.missedSubmissionDays).toBe(2)
  })

  it('getPumpOperatorsByScheme returns response data', async () => {
    const payload = { status: 200, message: 'ok', data: [] }
    mockGet.mockResolvedValueOnce({ data: payload } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getPumpOperatorsByScheme({
      tenant_code: 'TN',
      scheme_id: 3,
    })
    expect(mockGet).toHaveBeenCalledWith('/api/v1/pumpoperator/pump-operators/by-scheme', {
      params: { tenantCode: 'TN', schemeId: 3 },
    })
    expect(res).toEqual(payload)
  })

  it('getReadingCompliance uses by-scheme path when scheme_id set', async () => {
    const body = { status: 200, message: 'ok', data: { content: [], totalElements: 0 } }
    mockGet.mockResolvedValueOnce({ data: body } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getReadingCompliance({
      tenant_code: 'TN',
      scheme_id: 99,
      page: 1,
      size: 20,
    })
    expect(mockGet).toHaveBeenCalledWith(
      '/api/v1/pumpoperator/pump-operators/by-scheme/reading-compliance',
      { params: { tenantCode: 'TN', schemeId: 99, page: 1, size: 20 } }
    )
    expect(res).toEqual(body)
  })

  it('getReadingCompliance stays scheme-scoped when scheme_id absent', async () => {
    const body = { status: 200, message: 'ok', data: { content: [], totalElements: 0 } }
    mockGet.mockResolvedValueOnce({ data: body } as never)
    const { dashboardApi } = await import('./dashboard-api')
    // The unscoped /pump-operators/reading-compliance variant listed every operator in the tenant
    // and is authenticated now, so this call stays on the scheme-scoped path even with no scheme.
    await dashboardApi.getReadingCompliance({ tenant_code: 'TN' })
    expect(mockGet).toHaveBeenCalledWith(
      '/api/v1/pumpoperator/pump-operators/by-scheme/reading-compliance',
      {
        params: { tenantCode: 'TN', schemeId: undefined, page: 0, size: 50 },
      }
    )
  })
})

describe('dashboardApi.getDashboardData validation', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
    mockGet.mockReset()
  })

  it('throws when entityId missing', async () => {
    const { dashboardApi } = await import('./dashboard-api')
    await expect(dashboardApi.getDashboardData({ level: 'block', entityId: '' })).rejects.toThrow(
      /entityId is required/
    )
    expect(mockGet).not.toHaveBeenCalled()
  })

  it('throws when payload is not valid dashboard data', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        level: 'block',
        entityId: 'b1',
        kpis: {},
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    await expect(dashboardApi.getDashboardData({ level: 'block', entityId: 'b1' })).rejects.toThrow(
      /invalid payload/
    )
  })
})

describe('dashboardApi.getTenants', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
    mockGet.mockReset()
  })

  it('aggregates a single page of tenants', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        content: [{ id: 1, name: 'A' }],
        totalElements: 1,
      },
    } as never)
    const { dashboardApi } = await import('./dashboard-api')
    const res = await dashboardApi.getTenants()
    expect(mockGet).toHaveBeenCalledWith('/api/v1/tenants', { params: { page: 0, size: 10 } })
    expect(res.content).toHaveLength(1)
    expect(res.totalElements).toBe(1)
  })

  it('aggregates nested data.data tenant containers across multiple pages', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: {
            data: {
              content: [{ uuid: 'u1', name: 'A', status: 'ACTIVE' }],
              totalElements: 2,
            },
          },
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          data: {
            data: {
              content: [{ uuid: 'u2', name: 'B', status: 'ACTIVE' }],
              totalElements: 2,
            },
          },
        },
      } as never)

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getTenants()
    expect(response.totalElements).toBe(2)
    expect(response.content?.map((item) => item.uuid)).toEqual(['u1', 'u2'])
  })
})

describe('dashboardApi additional normalization branches', () => {
  beforeEach(() => {
    jest.resetModules()
    jest.clearAllMocks()
  })

  it('throws when national dashboard payload is not an object', async () => {
    mockGet.mockResolvedValueOnce({ data: null } as never)
    const { dashboardApi } = await import('./dashboard-api')
    await expect(
      dashboardApi.getNationalDashboard({ startDate: '2026-01-01', endDate: '2026-01-31' })
    ).rejects.toThrow('Invalid national dashboard response: expected an object payload')
  })

  it('normalizes invalid state and national boundary values to null', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        nationalBoundary: 'not-geojson',
        stateWiseBoundaries: [{ stateCode: 'AS', boundary: 'bad-value' }],
      },
    } as never)

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getNationalDashboardBoundaries()

    expect(response.nationalBoundary).toBeNull()
    expect(response.stateWiseBoundaries[0]).toEqual(
      expect.objectContaining({ stateCode: 'AS', boundary: null })
    )
  })

  it('parses stringified GeoJSON national dashboard boundaries', async () => {
    const nationalBoundary = { type: 'Polygon', coordinates: [] }
    const stateBoundary = { type: 'MultiPolygon', coordinates: [] }

    mockGet.mockResolvedValueOnce({
      data: {
        nationalBoundary: JSON.stringify(nationalBoundary),
        stateWiseBoundaries: [{ stateCode: 'AS', boundary: JSON.stringify(stateBoundary) }],
      },
    } as never)

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getNationalDashboardBoundaries()

    expect(response.nationalBoundary).toEqual(nationalBoundary)
    expect(response.stateWiseBoundaries[0]).toEqual(
      expect.objectContaining({ stateCode: 'AS', boundary: stateBoundary })
    )
  })

  it('parses stringified GeoJSON from wrapped national dashboard boundary payloads', async () => {
    const nationalBoundary = { type: 'Polygon', coordinates: [] }
    const stateBoundary = { type: 'MultiPolygon', coordinates: [] }

    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          nationalBoundary: JSON.stringify(nationalBoundary),
          stateWiseBoundaries: [{ stateCode: 'AS', boundary: JSON.stringify(stateBoundary) }],
        },
      },
    } as never)

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getNationalDashboardBoundaries()

    expect(response.nationalBoundary).toEqual(nationalBoundary)
    expect(response.stateWiseBoundaries[0]).toEqual(
      expect.objectContaining({ stateCode: 'AS', boundary: stateBoundary })
    )
  })

  it('normalizes numeric and null missedSubmissionDays values', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: { status: 200, message: 'ok', data: { missedSubmissionDays: 7 } },
      } as never)
      .mockResolvedValueOnce({
        data: { status: 200, message: 'ok', data: { missedSubmissionDays: null } },
      } as never)
    const { dashboardApi } = await import('./dashboard-api')

    const numeric = await dashboardApi.getPumpOperatorDetails({
      pumpOperatorUuid: '11111111-1111-4111-8111-111111111111',
      tenant_code: 'TN',
    })
    const nullable = await dashboardApi.getPumpOperatorDetails({
      pumpOperatorUuid: '22222222-2222-4222-8222-222222222222',
      tenant_code: 'TN',
    })

    expect(numeric.data.missedSubmissionDays).toBe(7)
    expect(nullable.data.missedSubmissionDays).toBeNull()
  })

  it('tries hierarchy aliases and falls back from invalid hierarchy errors', async () => {
    const invalidHierarchyError = {
      isAxiosError: true,
      response: { status: 400, data: { type: 'invalid-hierarchy' } },
      message: 'invalid-hierarchy',
    }
    mockGet
      .mockRejectedValueOnce(invalidHierarchyError as never)
      .mockResolvedValueOnce({ data: { data: { hierarchyType: 'DEPARTMENT' } } } as never)

    const { dashboardApi } = await import('./dashboard-api')
    const response = await dashboardApi.getTenantLocationHierarchy({
      tenantId: 5,
      hierarchyType: 'DEPT',
    })

    expect(response).toEqual({ data: { hierarchyType: 'DEPARTMENT' } })
    expect(mockGet).toHaveBeenCalledWith('/api/v1/tenants/5/location-hierarchy/DEPARTMENT')
    expect(mockGet).toHaveBeenCalledWith('/api/v1/tenants/5/location-hierarchy/DEPARTMENTAL')
  })
})
