import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { renderHook } from '@testing-library/react'
import { useTenantPublicConfigQuery } from '../services/query/use-tenant-public-config-query'
import type { StateUtOption } from '../types'
import { useCentralDashboardTenantConfig } from './use-central-dashboard-tenant-config'

jest.mock('../services/query/use-tenant-public-config-query', () => ({
  useTenantPublicConfigQuery: jest.fn(),
}))

const mockUseTenantPublicConfigQuery = useTenantPublicConfigQuery as jest.Mock

const ASSAM: StateUtOption = {
  value: 'assam',
  label: 'Assam',
  tenantId: 18,
  tenantCode: 'AS',
  status: 'ACTIVE',
}

type TenantConfigParams = Parameters<typeof useCentralDashboardTenantConfig>[0]

const STATE_LEVEL: TenantConfigParams = {
  locationSearchStates: [ASSAM],
  selectedState: 'assam',
  isDepartmentTabActive: false,
  effectiveSelectedDepartmentState: '',
  isVillageSelected: false,
  isGramPanchayatSelected: false,
  isBlockSelected: false,
  isDistrictSelected: false,
  isDepartmentDivisionSelected: false,
  isDepartmentCircleSelected: false,
  isDepartmentZoneSelected: false,
}

const readHasResolvedConfig = (params: Partial<TenantConfigParams> = {}) =>
  renderHook(() => useCentralDashboardTenantConfig({ ...STATE_LEVEL, ...params })).result.current
    .hasResolvedTenantPublicConfig

describe('useCentralDashboardTenantConfig hasResolvedTenantPublicConfig', () => {
  beforeEach(() => {
    mockUseTenantPublicConfigQuery.mockReset()
  })

  it('is resolved with no tenant, which has no config to wait for', () => {
    mockUseTenantPublicConfigQuery.mockReturnValue({ data: undefined, isPending: true })

    expect(readHasResolvedConfig({ selectedState: '' })).toBe(true)
  })

  it('is unresolved while the first load is pending', () => {
    mockUseTenantPublicConfigQuery.mockReturnValue({
      data: undefined,
      isPending: true,
      isLoading: true,
      isFetching: true,
    })

    expect(readHasResolvedConfig()).toBe(false)
  })

  it('stays resolved while a loaded config refetches in the background', () => {
    mockUseTenantPublicConfigQuery.mockReturnValue({
      data: { dashboardLayout: null },
      isPending: false,
      isLoading: false,
      isFetching: true,
    })

    expect(readHasResolvedConfig()).toBe(true)
  })

  it('is resolved after the load finally fails, so the built-in layout draws', () => {
    mockUseTenantPublicConfigQuery.mockReturnValue({
      data: undefined,
      isPending: false,
      isLoading: false,
      isFetching: false,
      isError: true,
    })

    expect(readHasResolvedConfig()).toBe(true)
  })
})
