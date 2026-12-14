import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { useCentralDashboardFilters } from './use-central-dashboard-filters'
import { CENTRAL_DASHBOARD_FILTER_STORAGE_KEY } from '../utils/central-dashboard-helpers'

const mockNavigate = jest.fn()
const mockUseParams = jest.fn(() => ({}))
const mockUseSearchParams = jest.fn(() => [new URLSearchParams(), jest.fn()])
const mockUseLocation = jest.fn(() => ({ pathname: '/', search: '', hash: '', state: null }))
const mockIsSingleTenantMode = jest.fn(() => false)
const mockTrackEvent = jest.fn()

jest.mock('react-router-dom', () => ({
  ...jest.requireActual<typeof import('react-router-dom')>('react-router-dom'),
  useNavigate: () => mockNavigate,
  useParams: () => mockUseParams(),
  useSearchParams: () => mockUseSearchParams(),
  useLocation: () => mockUseLocation(),
}))

jest.mock('@/config/server-config', () => ({
  isSingleTenantMode: () => mockIsSingleTenantMode(),
}))

jest.mock('@/shared/lib/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))

describe('useCentralDashboardFilters', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mockNavigate.mockReset()
    mockUseParams.mockReset()
    mockUseSearchParams.mockReset()
    mockUseLocation.mockReset()
    mockIsSingleTenantMode.mockReset()
    mockTrackEvent.mockReset()
    mockUseParams.mockReturnValue({})
    mockUseSearchParams.mockReturnValue([new URLSearchParams(), jest.fn()])
    mockUseLocation.mockReturnValue({ pathname: '/', search: '', hash: '', state: null })
    mockIsSingleTenantMode.mockReturnValue(false)
  })

  it('derives administrative selection from slug and URL hierarchy params', () => {
    mockUseParams.mockReturnValue({ stateSlug: 'as' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('district=101:9101:district&block=201:9201:block'),
      jest.fn(),
    ])

    const { result } = renderHook(() =>
      useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
    )

    expect(result.current.selectedState).toBe('assam')
    expect(result.current.selectedDistrict).toBe('101:9101:district')
    expect(result.current.selectedBlock).toBe('201:9201:block')
    expect(result.current.filterTabIndex).toBe(0)
    expect(result.current.effectiveTrailIndex).toBe(2)
    expect(result.current.isBlockSelected).toBe(true)
    expect(result.current.activeHierarchySelectedBlock).toBe('201:9201:block')
  })

  it('derives department tab selection from department URL params', () => {
    mockUseParams.mockReturnValue({ stateSlug: 'as' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('departmentZone=10:100:zone&departmentCircle=20:200:circle'),
      jest.fn(),
    ])

    const { result } = renderHook(() =>
      useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
    )

    expect(result.current.filterTabIndex).toBe(1)
    expect(result.current.selectedDepartmentState).toBe('assam')
    expect(result.current.selectedDepartmentZone).toBe('10:100:zone')
    expect(result.current.selectedDepartmentCircle).toBe('20:200:circle')
    expect(result.current.isDepartmentCircleSelected).toBe(true)
    expect(result.current.hierarchyType).toBe('DEPARTMENT')
  })

  it('navigates with cleared lower administrative filters when district changes', () => {
    mockUseParams.mockReturnValue({ stateSlug: 'as' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('district=old&block=old-block&tab=administrative'),
      jest.fn(),
    ])

    const { result } = renderHook(() =>
      useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
    )

    act(() => {
      result.current.handleDistrictChange('101:9101:district')
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/as',
      search: '?district=101%3A9101%3Adistrict&tab=administrative',
    })
  })

  it('keeps the selected tenant locked when clearing filters in single-tenant mode', () => {
    mockIsSingleTenantMode.mockReturnValue(true)

    const { result } = renderHook(() =>
      useCentralDashboardFilters({
        durationDateFormat: 'DD/MM/YYYY',
        singleTenantOverride: {
          value: 'assam',
          label: 'Assam',
          tenantId: 1,
          tenantCode: 'AS',
        },
      })
    )

    act(() => {
      result.current.handleClearFilters()
    })

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/',
      search: '',
    })
    expect(result.current.selectedState).toBe('assam')
  })

  it('persists selected filters using the same storage key', () => {
    mockUseParams.mockReturnValue({ stateSlug: 'as' })
    mockUseSearchParams.mockReturnValue([
      new URLSearchParams('district=101:9101:district&tab=administrative'),
      jest.fn(),
    ])

    renderHook(() => useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' }))

    expect(
      JSON.parse(window.localStorage.getItem(CENTRAL_DASHBOARD_FILTER_STORAGE_KEY) ?? '{}')
    ).toMatchObject({
      selectedState: 'assam',
      selectedDistrict: '101:9101:district',
      filterTabIndex: 0,
    })
  })

  it('keeps the duration save-day marker fixed when unrelated filters change across midnight', () => {
    jest.useFakeTimers()
    try {
      // Day 1, just before midnight: the user opens the dashboard and picks a range.
      jest.setSystemTime(new Date('2026-07-22T23:59:00'))

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.handleSelectedDurationChange({
          startDate: '01/07/2026',
          endDate: '22/07/2026',
        })
      })

      expect(
        JSON.parse(window.localStorage.getItem(CENTRAL_DASHBOARD_FILTER_STORAGE_KEY) ?? '{}')
          .durationSavedOn
      ).toBe('2026-07-22')

      // The dashboard is left open; the day rolls over and an unrelated filter changes.
      jest.setSystemTime(new Date('2026-07-23T00:01:00'))

      act(() => {
        result.current.setSelectedScheme('jal-jeevan-mission')
      })

      // The marker must still point at the day the range was chosen so the stale
      // selection is reset on the next reload instead of being treated as fresh.
      expect(
        JSON.parse(window.localStorage.getItem(CENTRAL_DASHBOARD_FILTER_STORAGE_KEY) ?? '{}')
          .durationSavedOn
      ).toBe('2026-07-22')
    } finally {
      jest.useRealTimers()
    }
  })

  it('re-resolves a preset-derived duration when the day changes in an already-open tab', () => {
    jest.useFakeTimers()
    try {
      jest.setSystemTime(new Date('2026-08-08T10:00:00'))

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      // 8 Aug: "Yesterday" resolves to 7 Aug.
      act(() => {
        result.current.handleSelectedDurationChange({
          startDate: '2026-08-07',
          endDate: '2026-08-07',
          presetId: 'yesterday',
        })
      })

      expect(result.current.effectiveSelectedDuration).toEqual({
        startDate: '2026-08-07',
        endDate: '2026-08-07',
        presetId: 'yesterday',
      })

      // The tab is never reloaded; the clock moves to 10 Aug.
      jest.setSystemTime(new Date('2026-08-10T10:00:00'))
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      // A preset is a rule, so it must now mean 9 Aug rather than staying on 7 Aug.
      expect(result.current.effectiveSelectedDuration).toEqual({
        startDate: '2026-08-09',
        endDate: '2026-08-09',
        presetId: 'yesterday',
      })
      expect(
        JSON.parse(window.localStorage.getItem(CENTRAL_DASHBOARD_FILTER_STORAGE_KEY) ?? '{}')
          .durationSavedOn
      ).toBe('2026-08-10')
    } finally {
      jest.useRealTimers()
    }
  })

  it('clamps a re-resolved this-week duration to today instead of running into the future', () => {
    jest.useFakeTimers()
    try {
      // Saturday 8 Aug. "This week" is Mon 3 - Sun 9, trimmed to today when applied.
      jest.setSystemTime(new Date('2026-08-08T10:00:00'))

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.handleSelectedDurationChange({
          startDate: '2026-08-03',
          endDate: '2026-08-08',
          presetId: 'this-week',
        })
      })

      // Wednesday 12 Aug: the week is now Mon 10 - Sun 16, whose end is four days ahead.
      jest.setSystemTime(new Date('2026-08-12T10:00:00'))
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      expect(result.current.effectiveSelectedDuration).toEqual({
        startDate: '2026-08-10',
        endDate: '2026-08-12',
        presetId: 'this-week',
      })
    } finally {
      jest.useRealTimers()
    }
  })

  it('clamps a re-resolved this-month duration to today instead of running into the future', () => {
    jest.useFakeTimers()
    try {
      jest.setSystemTime(new Date('2026-08-08T10:00:00'))

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.handleSelectedDurationChange({
          startDate: '2026-08-01',
          endDate: '2026-08-08',
          presetId: 'this-month',
        })
      })

      // The month still ends 31 Aug, so re-resolution must trim it back to today.
      jest.setSystemTime(new Date('2026-08-12T10:00:00'))
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      expect(result.current.effectiveSelectedDuration).toEqual({
        startDate: '2026-08-01',
        endDate: '2026-08-12',
        presetId: 'this-month',
      })
    } finally {
      jest.useRealTimers()
    }
  })

  it('expires a manually chosen duration when the day changes in an already-open tab', () => {
    jest.useFakeTimers()
    try {
      jest.setSystemTime(new Date('2026-08-08T10:00:00'))

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.handleSelectedDurationChange({
          startDate: '2026-08-01',
          endDate: '2026-08-07',
        })
      })

      expect(result.current.effectiveSelectedDuration).not.toBeNull()

      jest.setSystemTime(new Date('2026-08-10T10:00:00'))
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      // A typed range has no rule to re-resolve, so it expires exactly as a reload would
      // expire it and the dashboard falls back to the current-day default.
      expect(result.current.effectiveSelectedDuration).toBeNull()
    } finally {
      jest.useRealTimers()
    }
  })

  it('leaves the duration untouched while the day is unchanged', () => {
    jest.useFakeTimers()
    try {
      jest.setSystemTime(new Date('2026-08-08T10:00:00'))

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.handleSelectedDurationChange({
          startDate: '2026-08-07',
          endDate: '2026-08-07',
          presetId: 'yesterday',
        })
      })

      // Same day, so revisiting the tab must not disturb the selection.
      jest.setSystemTime(new Date('2026-08-08T12:00:00'))
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      expect(result.current.effectiveSelectedDuration).toEqual({
        startDate: '2026-08-07',
        endDate: '2026-08-07',
        presetId: 'yesterday',
      })
    } finally {
      jest.useRealTimers()
    }
  })

  describe('habitation, the sixth LGD level', () => {
    const lgdChain = {
      district: '101:9101:district',
      block: '201:9201:block',
      gramPanchayat: '301:9301:gp',
      village: '401:9401:village',
    }
    const habitation = '501:9501:habitation'
    const renderAt = (search: string) => {
      mockUseParams.mockReturnValue({ stateSlug: 'as' })
      mockUseSearchParams.mockReturnValue([new URLSearchParams(search), jest.fn()])
      return renderHook(() => useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' }))
    }
    const atHabitation = new URLSearchParams({
      ...lgdChain,
      habitation,
      tab: 'administrative',
    }).toString()
    const lastNavigatedSearch = () => (mockNavigate.mock.lastCall?.[0] as { search: string }).search

    it('reads the habitation as the leaf under a selected village', () => {
      const { result } = renderAt(atHabitation)

      expect(result.current.selectedHabitation).toBe(habitation)
      expect(result.current.effectiveSelectedHabitation).toBe(habitation)
      expect(result.current.effectiveTrailIndex).toBe(5)
      expect(result.current.isVillageSelected).toBe(true)
      expect(result.current.isHabitationSelected).toBe(true)
      expect(result.current.isHierarchyLeafSelected).toBe(true)
      expect(result.current.activeLeafSelection).toBe(habitation)
    })

    it('ignores a habitation without a selected village', () => {
      const { village: _village, ...withoutVillage } = lgdChain
      const { result } = renderAt(new URLSearchParams({ ...withoutVillage, habitation }).toString())

      expect(result.current.selectedHabitation).toBe('')
      expect(result.current.isHabitationSelected).toBe(false)
      expect(result.current.isHierarchyLeafSelected).toBe(false)
      expect(result.current.activeLeafSelection).toBe('')
    })

    it('keeps the village as the leaf when the trail stops at it', () => {
      const { result } = renderAt(atHabitation)

      act(() => {
        result.current.setActiveTrailIndex(4)
      })

      expect(result.current.selectedHabitation).toBe(habitation)
      expect(result.current.effectiveSelectedHabitation).toBe('')
      expect(result.current.isHabitationSelected).toBe(false)
      expect(result.current.isHierarchyLeafSelected).toBe(true)
      expect(result.current.activeLeafSelection).toBe(lgdChain.village)
    })

    it('selects a habitation under the selected village', () => {
      const { result } = renderAt(new URLSearchParams({ ...lgdChain }).toString())

      act(() => {
        result.current.setSelectedScheme('scheme-1')
      })
      act(() => {
        result.current.handleHabitationChange(habitation)
      })

      expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/as', search: `?${atHabitation}` })
      expect(result.current.selectedScheme).toBe('')
    })

    type Filters = ReturnType<typeof useCentralDashboardFilters>
    it.each<[string, (filters: Filters) => void]>([
      ['a state change', (filters) => filters.handleStateChange('punjab')],
      ['a district change', (filters) => filters.handleDistrictChange('102:9102:district')],
      ['a block change', (filters) => filters.handleBlockChange('202:9202:block')],
      ['a gram panchayat change', (filters) => filters.handleGramPanchayatChange('302:9302:gp')],
      ['a village change', (filters) => filters.handleVillageChange('402:9402:village')],
      ['a switch to the departmental tab', (filters) => filters.handleFilterTabChange(1)],
      ['clearing the filters', (filters) => filters.handleClearFilters()],
      ['dropping the village', (filters) => filters.clearSelectionFrom('village')],
    ])('drops the habitation on %s', (_name, change) => {
      const { result } = renderAt(atHabitation)

      act(() => {
        change(result.current)
      })

      expect(mockNavigate).toHaveBeenCalled()
      expect(lastNavigatedSearch()).not.toContain('habitation')
    })

    it('saves the habitation', () => {
      renderAt(atHabitation)

      expect(
        JSON.parse(window.localStorage.getItem(CENTRAL_DASHBOARD_FILTER_STORAGE_KEY) ?? '{}')
      ).toMatchObject({ selectedVillage: lgdChain.village, selectedHabitation: habitation })
    })

    it('restores a saved habitation into the URL', () => {
      window.localStorage.setItem(
        CENTRAL_DASHBOARD_FILTER_STORAGE_KEY,
        JSON.stringify({
          filterTabIndex: 0,
          selectedState: 'assam',
          selectedDistrict: lgdChain.district,
          selectedBlock: lgdChain.block,
          selectedGramPanchayat: lgdChain.gramPanchayat,
          selectedVillage: lgdChain.village,
          selectedHabitation: habitation,
        })
      )

      renderHook(() => useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' }))

      expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/as', search: `?${atHabitation}` })
      expect(mockTrackEvent).not.toHaveBeenCalled()
    })
  })

  describe('department village, the sixth departmental level', () => {
    const departmentChain = {
      departmentZone: '10:100:zone',
      departmentCircle: '20:200:circle',
      departmentDivision: '30:300:division',
      departmentSubdivision: '40:400:subdivision',
      departmentVillage: '50:500:village',
    }

    it('reads the department village as the leaf from the URL', () => {
      mockUseParams.mockReturnValue({ stateSlug: 'pb' })
      mockUseSearchParams.mockReturnValue([new URLSearchParams(departmentChain), jest.fn()])

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      expect(result.current.selectedDepartmentVillage).toBe(departmentChain.departmentVillage)
      expect(result.current.isDepartmentVillageSelected).toBe(true)
      expect(result.current.isHierarchyLeafSelected).toBe(true)
      expect(result.current.activeLeafSelection).toBe(departmentChain.departmentVillage)
    })

    it('restores a saved department village into the URL', () => {
      window.localStorage.setItem(
        CENTRAL_DASHBOARD_FILTER_STORAGE_KEY,
        JSON.stringify({
          filterTabIndex: 1,
          selectedDepartmentState: 'punjab',
          selectedDepartmentZone: departmentChain.departmentZone,
          selectedDepartmentCircle: departmentChain.departmentCircle,
          selectedDepartmentDivision: departmentChain.departmentDivision,
          selectedDepartmentSubdivision: departmentChain.departmentSubdivision,
          selectedDepartmentVillage: departmentChain.departmentVillage,
        })
      )

      renderHook(() => useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' }))

      expect(mockNavigate).toHaveBeenCalledWith({
        pathname: '/pb',
        search: `?${new URLSearchParams(departmentChain).toString()}`,
      })
    })
  })

  describe('clearSelectionFrom', () => {
    it('drops an administrative level and the ones below it, in place and unreported', () => {
      mockUseParams.mockReturnValue({ stateSlug: 'as' })
      mockUseSearchParams.mockReturnValue([
        new URLSearchParams(
          'district=101:9101:district&block=201:9201:block&gramPanchayat=301:9301:gp&tab=administrative'
        ),
        jest.fn(),
      ])

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.setSelectedScheme('scheme-1')
      })
      act(() => {
        result.current.clearSelectionFrom('block')
      })

      expect(mockNavigate).toHaveBeenCalledWith(
        { pathname: '/as', search: '?district=101%3A9101%3Adistrict&tab=administrative' },
        { replace: true }
      )
      expect(result.current.selectedScheme).toBe('')
      expect(mockTrackEvent).not.toHaveBeenCalled()
    })

    it('keeps the administrative tab when the shallowest level is dropped', () => {
      mockUseParams.mockReturnValue({ stateSlug: 'as' })
      mockUseSearchParams.mockReturnValue([
        new URLSearchParams('district=101:9101:district&block=201:9201:block'),
        jest.fn(),
      ])

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.clearSelectionFrom('district')
      })

      expect(mockNavigate).toHaveBeenCalledWith(
        { pathname: '/as', search: '?tab=administrative' },
        { replace: true }
      )
    })

    it('drops department levels from the URL', () => {
      mockUseParams.mockReturnValue({ stateSlug: 'as' })
      mockUseSearchParams.mockReturnValue([
        new URLSearchParams(
          'departmentZone=10:100:zone&departmentCircle=20:200:circle&departmentDivision=30:300:division'
        ),
        jest.fn(),
      ])

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.clearSelectionFrom('departmentCircle')
      })

      expect(mockNavigate).toHaveBeenCalledWith(
        { pathname: '/as', search: '?departmentZone=10%3A100%3Azone' },
        { replace: true }
      )
      expect(mockTrackEvent).not.toHaveBeenCalled()
    })

    it('drops department levels restored from storage, which are not in the URL', () => {
      window.localStorage.setItem(
        CENTRAL_DASHBOARD_FILTER_STORAGE_KEY,
        JSON.stringify({
          filterTabIndex: 1,
          selectedDepartmentZone: '10:100:zone',
          selectedDepartmentCircle: '20:200:circle',
          selectedDepartmentDivision: '30:300:division',
        })
      )

      const { result } = renderHook(() =>
        useCentralDashboardFilters({
          durationDateFormat: 'DD/MM/YYYY',
          singleTenantOverride: { value: 'punjab', label: 'Punjab', tenantId: 3, tenantCode: 'PB' },
        })
      )

      expect(result.current.selectedDepartmentCircle).toBe('20:200:circle')

      act(() => {
        result.current.clearSelectionFrom('departmentCircle')
      })

      expect(result.current.selectedDepartmentZone).toBe('10:100:zone')
      expect(result.current.selectedDepartmentCircle).toBe('')
      expect(result.current.selectedDepartmentDivision).toBe('')
      expect(mockNavigate).toHaveBeenCalledWith(
        { pathname: '/', search: '?departmentZone=10%3A100%3Azone' },
        { replace: true }
      )
    })

    it('keeps the departmental state of a restored selection the URL does not carry yet', () => {
      window.localStorage.setItem(
        CENTRAL_DASHBOARD_FILTER_STORAGE_KEY,
        JSON.stringify({
          filterTabIndex: 1,
          selectedDepartmentState: 'punjab',
          selectedDepartmentZone: '10:100:zone',
          selectedDepartmentCircle: '20:200:circle',
        })
      )

      const { result } = renderHook(() =>
        useCentralDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })
      )

      act(() => {
        result.current.clearSelectionFrom('departmentCircle')
      })

      expect(mockNavigate).toHaveBeenLastCalledWith(
        { pathname: '/pb', search: '?departmentZone=10%3A100%3Azone' },
        { replace: true }
      )
    })
  })
})
