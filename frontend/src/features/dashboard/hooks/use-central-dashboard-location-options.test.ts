import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import type { OnboardedRegionsQueryParams } from '../types'
import { useCentralDashboardLocationOptions } from './use-central-dashboard-location-options'

const mockUseLocationChildrenQuery = jest.fn()
const mockUseOnboardedRegionsQuery = jest.fn()

jest.mock('../services/query/use-location-children-query', () => ({
  useLocationChildrenQuery: (...args: unknown[]) => mockUseLocationChildrenQuery(...args),
}))

jest.mock('../services/query/use-onboarded-regions-query', () => ({
  useOnboardedRegionsQuery: (...args: unknown[]) => mockUseOnboardedRegionsQuery(...args),
}))

type ChildrenArgs = { parentId?: number }
type OnboardedArgs = { params: OnboardedRegionsQueryParams | null }

const locations = (...entries: Array<[number, string]>) => ({
  data: { data: entries.map(([id, title]) => ({ id, title })) },
})

// Punjab (1) → districts 12, 13, 15 → district 12's blocks 120, 121 → block 120's GPs 1200, 1201
// → GP 1201's villages 12010, 12011 → village 12010's habitations 120100, 120101.
const childrenByParent: Record<string, ReturnType<typeof locations>> = {
  root: locations([1, 'Punjab']),
  1: locations([12, 'Amritsar'], [13, 'Barnala'], [15, 'Bathinda']),
  12: locations([120, 'Ajnala'], [121, 'Attari']),
  120: locations([1200, 'Bhalla Pind'], [1201, 'Chamiari']),
  1201: locations([12010, 'Chamiari Khurd'], [12011, 'Chamiari Kalan']),
  12010: locations([120100, 'Upper Tola'], [120101, 'Lower Tola']),
}

const onboardedByParent: Record<number, number[]> = {
  1: [12, 15],
  12: [120],
  120: [1201],
  1201: [12010],
  12010: [120101],
}

const baseParams = {
  selectedTenant: { value: 'punjab', label: 'Punjab', tenantId: 3, tenantCode: 'PB' },
  hierarchyType: 'LGD' as const,
  hasSixthLevel: false,
  activeHierarchySelectedState: 'punjab',
  activeHierarchySelectedDistrict: '',
  activeHierarchySelectedBlock: '',
  activeHierarchySelectedGramPanchayat: '',
  effectiveSelectedDistrict: '',
  effectiveSelectedBlock: '',
  effectiveSelectedGramPanchayat: '',
  effectiveSelectedVillage: '',
  effectiveSelectedHabitation: '',
  selectedVillage: '',
  selectedDepartmentVillage: '',
  selectedDepartmentSubdivision: '',
  selectedDepartmentDivision: '',
  selectedDepartmentCircle: '',
  selectedDepartmentZone: '',
  effectiveSelectedDepartmentState: '',
  isDepartmentTabActive: false,
  isDepartmentStateSelected: false,
  isDepartmentZoneSelected: false,
  isDepartmentCircleSelected: false,
  isDepartmentDivisionSelected: false,
}

const labels = (options: Array<{ label: string }>) => options.map((option) => option.label)

describe('useCentralDashboardLocationOptions onboarded filtering', () => {
  beforeEach(() => {
    mockUseLocationChildrenQuery.mockReset()
    mockUseOnboardedRegionsQuery.mockReset()
    mockUseLocationChildrenQuery.mockImplementation((args: unknown) => {
      const { parentId } = args as ChildrenArgs
      return childrenByParent[parentId === undefined ? 'root' : String(parentId)] ?? {}
    })
    mockUseOnboardedRegionsQuery.mockImplementation((args: unknown) => {
      const { params } = args as OnboardedArgs
      const parentId = params?.parentLgdId ?? params?.parentDepartmentId
      if (parentId === undefined) return { data: undefined }
      return {
        data: {
          tenantId: 3,
          parentLgdId: params?.parentLgdId ?? null,
          parentDepartmentId: params?.parentDepartmentId ?? null,
          phasedRollout: true,
          onboardedChildIds: onboardedByParent[parentId] ?? [],
        },
      }
    })
  })

  it('keeps only onboarded children at every LGD level below the state', () => {
    const { result } = renderHook(() =>
      useCentralDashboardLocationOptions({
        ...baseParams,
        activeHierarchySelectedDistrict: '12:12:amritsar',
        activeHierarchySelectedBlock: '120:120:ajnala',
      })
    )

    expect(labels(result.current.districtApiOptions)).toEqual(['Amritsar', 'Bathinda'])
    expect(labels(result.current.blockApiOptions)).toEqual(['Ajnala'])
    expect(labels(result.current.gramPanchayatApiOptions)).toEqual(['Chamiari'])
    expect(mockUseOnboardedRegionsQuery).toHaveBeenCalledWith({
      params: { tenantId: 3, parentLgdId: 12 },
    })
  })

  it('asks with department parents on the departmental tab', () => {
    const { result } = renderHook(() =>
      useCentralDashboardLocationOptions({
        ...baseParams,
        hierarchyType: 'DEPARTMENT',
        activeHierarchySelectedState: '1:1:punjab',
        activeHierarchySelectedDistrict: '12:12:north-zone',
        effectiveSelectedDepartmentState: '1:1:punjab',
        selectedDepartmentZone: '12:12:north-zone',
        isDepartmentTabActive: true,
        isDepartmentStateSelected: true,
        isDepartmentZoneSelected: true,
      })
    )

    expect(mockUseOnboardedRegionsQuery).toHaveBeenCalledWith({
      params: { tenantId: 3, parentDepartmentId: 1 },
    })
    expect(mockUseOnboardedRegionsQuery).toHaveBeenCalledWith({
      params: { tenantId: 3, parentDepartmentId: 12 },
    })
    expect(labels(result.current.districtApiOptions)).toEqual(['Amritsar', 'Bathinda'])
    expect(labels(result.current.tenantBoundaryLocationOptions)).toEqual(['Ajnala'])
  })

  it('exposes which regions each LGD level may show', () => {
    const { result } = renderHook(() =>
      useCentralDashboardLocationOptions({
        ...baseParams,
        activeHierarchySelectedDistrict: '12:12:amritsar',
        activeHierarchySelectedBlock: '120:120:ajnala',
        // Ignored on the LGD tab.
        selectedDepartmentSubdivision: '1201:1201:subdivision',
      })
    )
    const { isOnboardedByLevel } = result.current

    expect(Object.keys(isOnboardedByLevel)).toEqual([
      'district',
      'block',
      'gramPanchayat',
      'village',
      'habitation',
    ])
    expect(isOnboardedByLevel.district?.(12)).toBe(true)
    expect(isOnboardedByLevel.district?.(13)).toBe(false)
    expect(isOnboardedByLevel.block?.(121)).toBe(false)
    expect(isOnboardedByLevel.gramPanchayat?.(1201)).toBe(true)
    // No gram panchayat is selected, so there is no parent to ask about.
    expect(isOnboardedByLevel.village).toBeUndefined()
    expect(mockUseOnboardedRegionsQuery).not.toHaveBeenCalledWith({
      params: { tenantId: 3, parentLgdId: 1201 },
    })
  })

  it('exposes which regions each department level may show, down to department villages', () => {
    const { result } = renderHook(() =>
      useCentralDashboardLocationOptions({
        ...baseParams,
        hierarchyType: 'DEPARTMENT',
        activeHierarchySelectedState: '1:1:punjab',
        activeHierarchySelectedDistrict: '12:12:north-zone',
        effectiveSelectedDepartmentState: '1:1:punjab',
        selectedDepartmentZone: '12:12:north-zone',
        selectedDepartmentSubdivision: '1201:1201:subdivision',
        isDepartmentTabActive: true,
        isDepartmentStateSelected: true,
        isDepartmentZoneSelected: true,
      })
    )
    const { isOnboardedByLevel } = result.current

    expect(Object.keys(isOnboardedByLevel)).toEqual([
      'departmentZone',
      'departmentCircle',
      'departmentDivision',
      'departmentSubdivision',
      'departmentVillage',
    ])
    expect(isOnboardedByLevel.departmentZone?.(15)).toBe(true)
    expect(isOnboardedByLevel.departmentCircle?.(121)).toBe(false)
    expect(mockUseOnboardedRegionsQuery).toHaveBeenCalledWith({
      params: { tenantId: 3, parentDepartmentId: 1201 },
    })
    expect(isOnboardedByLevel.departmentVillage?.(12010)).toBe(true)
  })

  it('offers no children while a level is unresolved, but keeps the URL-driven parent id', () => {
    mockUseOnboardedRegionsQuery.mockReturnValue({ data: undefined })

    const { result } = renderHook(() =>
      useCentralDashboardLocationOptions({
        ...baseParams,
        activeHierarchySelectedDistrict: '12:12:amritsar',
        effectiveSelectedDistrict: '12:12:amritsar',
      })
    )

    expect(result.current.districtApiOptions).toEqual([])
    expect(result.current.blockApiOptions).toEqual([])
    expect(result.current.analyticsParentId).toBe(12)
    expect(result.current.isOnboardedByLevel.district).toBeUndefined()
  })

  it('allows every district when the root list stands in for them, once it has loaded', () => {
    const rootListOfDistricts = locations([12, 'Amritsar'], [13, 'Barnala'])
    mockUseLocationChildrenQuery.mockImplementation((args: unknown) =>
      (args as ChildrenArgs).parentId === undefined ? rootListOfDistricts : {}
    )

    const { result, rerender } = renderHook(() => useCentralDashboardLocationOptions(baseParams))

    expect(labels(result.current.districtApiOptions)).toEqual(['Amritsar', 'Barnala'])
    expect(result.current.isOnboardedByLevel.district?.(13)).toBe(true)

    mockUseLocationChildrenQuery.mockReturnValue({ data: undefined })
    rerender()

    expect(result.current.isOnboardedByLevel.district).toBeUndefined()
  })

  describe('habitations', () => {
    // Selected down to the village Chamiari Khurd (12010).
    const villageSelection = {
      ...baseParams,
      activeHierarchySelectedDistrict: '12:12:amritsar',
      activeHierarchySelectedBlock: '120:120:ajnala',
      activeHierarchySelectedGramPanchayat: '1201:1201:chamiari',
      effectiveSelectedDistrict: '12:12:amritsar',
      effectiveSelectedBlock: '120:120:ajnala',
      effectiveSelectedGramPanchayat: '1201:1201:chamiari',
      effectiveSelectedVillage: '12010:12010:chamiari-khurd',
      selectedVillage: '12010:12010:chamiari-khurd',
    }
    const askedAboutVillageChildren = () =>
      mockUseLocationChildrenQuery.mock.calls.some(
        ([args]) => (args as ChildrenArgs).parentId === 12010
      ) ||
      mockUseOnboardedRegionsQuery.mock.calls.some(
        ([args]) => (args as OnboardedArgs).params?.parentLgdId === 12010
      )

    it('offers the onboarded habitations of the selected village when the hierarchy has a level 6', () => {
      const { result } = renderHook(() =>
        useCentralDashboardLocationOptions({ ...villageSelection, hasSixthLevel: true })
      )

      expect(labels(result.current.habitationApiOptions)).toEqual(['Lower Tola'])
      expect(result.current.isOnboardedByLevel.habitation?.(120101)).toBe(true)
      expect(result.current.isOnboardedByLevel.habitation?.(120100)).toBe(false)
      expect(mockUseOnboardedRegionsQuery).toHaveBeenCalledWith({
        params: { tenantId: 3, parentLgdId: 12010 },
      })
    })

    it('resolves the analytics parent to the selected habitation', () => {
      const { result } = renderHook(() =>
        useCentralDashboardLocationOptions({
          ...villageSelection,
          hasSixthLevel: true,
          effectiveSelectedHabitation: '120101:9120101:lower-tola',
        })
      )

      expect(result.current.lgdAnalyticsParentId).toBe(9120101)
      expect(result.current.analyticsParentId).toBe(9120101)
    })

    it('asks nothing about habitations without a level 6, and allows none', () => {
      const { result } = renderHook(() =>
        useCentralDashboardLocationOptions({ ...villageSelection, hasSixthLevel: false })
      )

      expect(askedAboutVillageChildren()).toBe(false)
      expect(result.current.habitationApiOptions).toEqual([])
      expect(result.current.isOnboardedByLevel.habitation?.(120101)).toBe(false)
    })

    it('leaves habitations unresolved until the hierarchy has loaded', () => {
      const { result } = renderHook(() =>
        useCentralDashboardLocationOptions({ ...villageSelection, hasSixthLevel: undefined })
      )

      expect(askedAboutVillageChildren()).toBe(false)
      expect(result.current.habitationApiOptions).toEqual([])
      expect(result.current.isOnboardedByLevel.habitation).toBeUndefined()
    })

    it('asks nothing about habitations on the departmental tab', () => {
      renderHook(() =>
        useCentralDashboardLocationOptions({
          ...villageSelection,
          hierarchyType: 'DEPARTMENT',
          hasSixthLevel: true,
          isDepartmentTabActive: true,
        })
      )

      expect(askedAboutVillageChildren()).toBe(false)
    })
  })

  it('keeps every child while the rollout is off', () => {
    mockUseOnboardedRegionsQuery.mockReturnValue({
      data: {
        tenantId: 3,
        parentLgdId: 1,
        parentDepartmentId: null,
        phasedRollout: false,
        onboardedChildIds: null,
      },
    })

    const { result } = renderHook(() => useCentralDashboardLocationOptions(baseParams))

    expect(labels(result.current.districtApiOptions)).toEqual(['Amritsar', 'Barnala', 'Bathinda'])
  })
})
