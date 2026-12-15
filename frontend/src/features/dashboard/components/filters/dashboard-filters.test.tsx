import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { useState } from 'react'
import type { ComponentProps } from 'react'
import i18n from '@/app/i18n'
import type { SearchableSelectOption } from '@/shared/components/common'
import { renderWithProviders } from '@/test/render-with-providers'
import { DashboardFilters } from './dashboard-filters'

const emptyOptions: SearchableSelectOption[] = []
const mockUseLocationSearchQuery = jest.fn()
const mockUseLocationHierarchyQuery = jest.fn()
const mockUseLocationChildrenQuery = jest.fn()
const mockUseOnboardedRegionsQuery = jest.fn()
const rolloutOff = {
  data: {
    tenantId: 0,
    parentLgdId: null,
    parentDepartmentId: null,
    phasedRollout: false,
    onboardedChildIds: null,
  },
}

jest.mock('../../services/query/use-location-search-query', () => ({
  useLocationSearchQuery: (...args: unknown[]) => mockUseLocationSearchQuery(...args),
}))

jest.mock('../../services/query/use-location-hierarchy-query', () => ({
  useLocationHierarchyQuery: (...args: unknown[]) => mockUseLocationHierarchyQuery(...args),
}))

jest.mock('../../services/query/use-location-children-query', () => ({
  useLocationChildrenQuery: (...args: unknown[]) => mockUseLocationChildrenQuery(...args),
}))

jest.mock('../../services/query/use-onboarded-regions-query', () => ({
  useOnboardedRegionsQuery: (...args: unknown[]) => mockUseOnboardedRegionsQuery(...args),
}))

type DashboardFiltersProps = ComponentProps<typeof DashboardFilters>

const renderDashboardFilters = (overrides: Partial<DashboardFiltersProps> = {}) => {
  const defaultProps: DashboardFiltersProps = {
    filterTabIndex: 0,
    onTabChange: jest.fn(),
    onClear: jest.fn(),
    isAdvancedEnabled: true,
    isDepartmentStateSelected: false,
    emptyOptions,
    selectedState: '',
    selectedDistrict: '',
    selectedBlock: '',
    selectedGramPanchayat: '',
    selectedVillage: '',
    selectedHabitation: '',
    selectedScheme: '',
    selectedDuration: null,
    selectedDepartmentState: '',
    selectedDepartmentZone: '',
    selectedDepartmentCircle: '',
    selectedDepartmentDivision: '',
    selectedDepartmentSubdivision: '',
    selectedDepartmentVillage: '',
    districtOptions: emptyOptions,
    blockOptions: emptyOptions,
    gramPanchayatOptions: emptyOptions,
    villageOptions: emptyOptions,
    mockFilterStates: emptyOptions,
    mockFilterSchemes: emptyOptions,
    onStateChange: jest.fn(),
    onDistrictChange: jest.fn(),
    onBlockChange: jest.fn(),
    onGramPanchayatChange: jest.fn(),
    onHabitationChange: jest.fn(),
    setSelectedVillage: jest.fn(),
    setSelectedScheme: jest.fn(),
    setSelectedDuration: jest.fn(),
    onDepartmentStateChange: jest.fn(),
    setSelectedDepartmentZone: jest.fn(),
    setSelectedDepartmentCircle: jest.fn(),
    setSelectedDepartmentDivision: jest.fn(),
    setSelectedDepartmentSubdivision: jest.fn(),
    setSelectedDepartmentVillage: jest.fn(),
  }

  return renderWithProviders(<DashboardFilters {...defaultProps} {...overrides} />)
}

describe('DashboardFilters', () => {
  beforeEach(() => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 36,
        states: [{ value: 'telangana', label: 'Telangana', status: 'ACTIVE' }],
      },
    })
    mockUseLocationHierarchyQuery.mockReturnValue({ data: undefined })
    mockUseLocationChildrenQuery.mockReturnValue({ data: undefined })
    mockUseOnboardedRegionsQuery.mockReturnValue(rolloutOff)
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('keeps duration control enabled even when advanced filters are disabled', () => {
    renderDashboardFilters({
      filterTabIndex: 1,
      isAdvancedEnabled: false,
    })

    const durationButton = screen.getByRole('button', { name: 'Duration' })
    fireEvent.click(durationButton)

    expect(screen.getByText('Quick ranges')).toBeTruthy()
  })

  it('enables clear all filters when only duration is selected', () => {
    renderDashboardFilters({
      selectedDuration: { startDate: '11/03/2026', endDate: '12/03/2026' },
    })

    expect(screen.getByRole('button', { name: 'Clear all filters' }).getAttribute('disabled')).toBe(
      null
    )
  })

  it('shows dashboard duration with a full DD/MM/YYYY year range', () => {
    renderDashboardFilters({
      selectedDuration: { startDate: '2026-03-11', endDate: '2026-03-12' },
      durationDateFormat: 'DD/MM/YYYY',
    })

    expect(screen.getByText('11/03/2026-12/03/2026')).toBeTruthy()
  })

  it('shows the actual current day as the default dashboard duration earlier in the day', () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-05-19T09:00:00'))

    renderDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })

    expect(screen.getByText('19/05/2026')).toBeTruthy()
  })

  it('shows the actual current day as the default dashboard duration later in the day', () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-05-19T19:00:00'))

    renderDashboardFilters({ durationDateFormat: 'DD/MM/YYYY' })

    expect(screen.getByText('19/05/2026')).toBeTruthy()
  })

  it('clears search input text when clear all filters is clicked', () => {
    const onClear = jest.fn()

    renderDashboardFilters({
      onClear,
      selectedDuration: { startDate: '11/03/2026', endDate: '12/03/2026' },
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.change(searchInput, { target: { value: 'kgkjdhskh' } })
    expect((searchInput as HTMLInputElement).value).toBe('kgkjdhskh')

    fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }))

    expect(onClear).toHaveBeenCalledTimes(1)
    expect((searchInput as HTMLInputElement).value).toBe('')
  })

  it('clears search input text when selected location changes externally', () => {
    const Harness = () => {
      const [selectedState, setSelectedState] = useState('')

      return (
        <>
          <button type="button" onClick={() => setSelectedState('bihar')}>
            select bihar
          </button>
          <DashboardFilters
            filterTabIndex={0}
            onTabChange={jest.fn()}
            onClear={jest.fn()}
            isAdvancedEnabled={true}
            isDepartmentStateSelected={false}
            emptyOptions={emptyOptions}
            selectedState={selectedState}
            selectedDistrict=""
            selectedBlock=""
            selectedGramPanchayat=""
            selectedVillage=""
            selectedHabitation=""
            selectedScheme=""
            selectedDuration={null}
            selectedDepartmentState=""
            selectedDepartmentZone=""
            selectedDepartmentCircle=""
            selectedDepartmentDivision=""
            selectedDepartmentSubdivision=""
            selectedDepartmentVillage=""
            districtOptions={emptyOptions}
            blockOptions={emptyOptions}
            gramPanchayatOptions={emptyOptions}
            villageOptions={emptyOptions}
            mockFilterStates={emptyOptions}
            mockFilterSchemes={emptyOptions}
            onStateChange={jest.fn()}
            onDistrictChange={jest.fn()}
            onBlockChange={jest.fn()}
            onGramPanchayatChange={jest.fn()}
            onHabitationChange={jest.fn()}
            setSelectedVillage={jest.fn()}
            setSelectedScheme={jest.fn()}
            setSelectedDuration={jest.fn()}
            onDepartmentStateChange={jest.fn()}
            setSelectedDepartmentZone={jest.fn()}
            setSelectedDepartmentCircle={jest.fn()}
            setSelectedDepartmentDivision={jest.fn()}
            setSelectedDepartmentSubdivision={jest.fn()}
            setSelectedDepartmentVillage={jest.fn()}
          />
        </>
      )
    }

    renderWithProviders(<Harness />)

    const searchInput = screen.getByRole('textbox')
    fireEvent.change(searchInput, { target: { value: 'assam' } })
    expect((searchInput as HTMLInputElement).value).toBe('assam')

    fireEvent.click(screen.getByRole('button', { name: 'select bihar' }))

    expect((searchInput as HTMLInputElement).value).toBe('')
  })

  it('shows districts in breadcrumb search panel when state is already selected', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]

    renderDashboardFilters({
      selectedState: 'telangana',
      districtOptions,
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)

    expect(screen.getByText('Districts (2)')).toBeTruthy()
    expect(screen.getByText('Sangareddy')).toBeTruthy()
    expect(screen.getByText('Ranga Reddy')).toBeTruthy()
  })

  it('keeps breadcrumb dropdown open when an intermediate region is selected', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]
    const blockOptions: SearchableSelectOption[] = [
      { value: 'patancheru', label: 'Patancheru' },
      { value: 'zaheerabad', label: 'Zaheerabad' },
    ]

    function Harness() {
      const [selectedDistrict, setSelectedDistrict] = useState('')

      return (
        <DashboardFilters
          filterTabIndex={0}
          onTabChange={jest.fn()}
          onClear={jest.fn()}
          isAdvancedEnabled={true}
          isDepartmentStateSelected={false}
          emptyOptions={emptyOptions}
          selectedState="telangana"
          selectedDistrict={selectedDistrict}
          selectedBlock=""
          selectedGramPanchayat=""
          selectedVillage=""
          selectedHabitation=""
          selectedScheme=""
          selectedDuration={null}
          selectedDepartmentState=""
          selectedDepartmentZone=""
          selectedDepartmentCircle=""
          selectedDepartmentDivision=""
          selectedDepartmentSubdivision=""
          selectedDepartmentVillage=""
          districtOptions={districtOptions}
          blockOptions={blockOptions}
          gramPanchayatOptions={emptyOptions}
          villageOptions={emptyOptions}
          mockFilterStates={[{ value: 'telangana', label: 'Telangana' }]}
          mockFilterSchemes={emptyOptions}
          onStateChange={jest.fn()}
          onDistrictChange={setSelectedDistrict}
          onBlockChange={jest.fn()}
          onGramPanchayatChange={jest.fn()}
          onHabitationChange={jest.fn()}
          setSelectedVillage={jest.fn()}
          setSelectedScheme={jest.fn()}
          setSelectedDuration={jest.fn()}
          onDepartmentStateChange={jest.fn()}
          setSelectedDepartmentZone={jest.fn()}
          setSelectedDepartmentCircle={jest.fn()}
          setSelectedDepartmentDivision={jest.fn()}
          setSelectedDepartmentSubdivision={jest.fn()}
          setSelectedDepartmentVillage={jest.fn()}
        />
      )
    }

    renderWithProviders(<Harness />)

    fireEvent.focus(screen.getByRole('textbox'))
    expect(screen.getByText('Districts (2)')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Sangareddy' }))

    expect(screen.getByText('Blocks (2)')).toBeTruthy()
    expect(screen.getByText('Patancheru')).toBeTruthy()
    expect(screen.getByText('Zaheerabad')).toBeTruthy()
  })

  it('shows selected district in top breadcrumb path inside search panel', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]

    renderDashboardFilters({
      selectedState: 'telangana',
      selectedDistrict: 'sangareddy',
      districtOptions,
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)

    expect(screen.getByText('All States/UTs')).toBeTruthy()
    expect(screen.getAllByText('Telangana').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Sangareddy').length).toBeGreaterThan(0)
  })

  it('shows the hierarchy level name under each closed breadcrumb chip', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]

    renderDashboardFilters({
      selectedState: 'telangana',
      selectedDistrict: 'sangareddy',
      districtOptions,
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    // The search panel is closed on mount, so the collapsed chips render together
    // with their level captions.
    expect(screen.getByText('Telangana')).toBeTruthy()
    expect(screen.getByText('Sangareddy')).toBeTruthy()
    expect(screen.getByText('State/UT')).toBeTruthy()
    expect(screen.getByText('District')).toBeTruthy()
  })

  it('prefers tenant-specific hierarchy titles for chip level captions', () => {
    mockUseLocationHierarchyQuery.mockReturnValue({
      data: {
        data: {
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Mandal' }] },
          ],
        },
      },
    })

    const districtOptions: SearchableSelectOption[] = [{ value: 'sangareddy', label: 'Sangareddy' }]

    renderDashboardFilters({
      selectedState: 'telangana',
      selectedDistrict: 'sangareddy',
      districtOptions,
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    expect(screen.getByText('Mandal')).toBeTruthy()
    expect(screen.queryByText('District')).toBeNull()
  })

  it('uses department level names for chip captions on the departmental tab', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [
          { value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS', status: 'ACTIVE' },
        ],
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
      const options = args as { parentId?: number } | undefined
      if (options?.parentId === undefined) {
        return { data: { data: [{ id: 101, title: 'Assam', lgdCode: 18 }] } }
      }
      if (options?.parentId === 101) {
        return { data: { data: [{ id: 201, title: 'North Zone' }] } }
      }
      return { data: undefined }
    })

    renderDashboardFilters({
      filterTabIndex: 1,
      isDepartmentStateSelected: true,
      selectedState: 'assam',
      selectedDepartmentState: '101:18:assam',
      selectedDepartmentZone: '201:201:north-zone',
      mockFilterStates: [{ value: 'assam', label: 'Assam' }],
    })

    expect(screen.getByText('North Zone')).toBeTruthy()
    expect(screen.getByText('Zone')).toBeTruthy()
  })

  it('offers only onboarded districts during a phased rollout', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [
          { value: 'punjab', label: 'Punjab', tenantId: 3, tenantCode: 'PB', status: 'ACTIVE' },
        ],
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
      const options = args as { parentId?: number } | undefined
      if (options?.parentId === undefined) {
        return { data: { data: [{ id: 1, title: 'Punjab' }] } }
      }
      if (options?.parentId === 1) {
        return {
          data: {
            data: [
              { id: 12, title: 'Amritsar' },
              { id: 13, title: 'Barnala' },
              { id: 15, title: 'Bathinda' },
            ],
          },
        }
      }
      return { data: undefined }
    })
    mockUseOnboardedRegionsQuery.mockImplementation((args?: unknown) => {
      const { params } = args as { params: { parentLgdId?: number } | null }
      return params?.parentLgdId === 1
        ? {
            data: {
              tenantId: 3,
              parentLgdId: 1,
              parentDepartmentId: null,
              phasedRollout: true,
              onboardedChildIds: [12, 15],
            },
          }
        : { data: undefined }
    })

    renderDashboardFilters({
      selectedState: 'punjab',
      mockFilterStates: [{ value: 'punjab', label: 'Punjab' }],
    })

    fireEvent.focus(screen.getByRole('textbox'))

    expect(mockUseOnboardedRegionsQuery).toHaveBeenCalledWith({
      params: { tenantId: 3, parentLgdId: 1 },
    })
    expect(screen.getByText('Amritsar')).toBeTruthy()
    expect(screen.getByText('Bathinda')).toBeTruthy()
    expect(screen.queryByText('Barnala')).toBeNull()
  })

  it('loads department hierarchy labels when the departmental tab is active', () => {
    mockUseLocationHierarchyQuery.mockReturnValue({
      data: {
        data: {
          hierarchyType: 'department',
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Sub Division' }] },
          ],
        },
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
      const options = args as { parentId?: number } | undefined
      if (options?.parentId === 101) {
        return {
          data: {
            data: [{ id: 201, title: 'North Zone' }],
          },
        }
      }

      if (options?.parentId === undefined) {
        return {
          data: {
            data: [{ id: 101, title: 'Telangana', lgdCode: 36 }],
          },
        }
      }

      return { data: undefined }
    })

    renderDashboardFilters({
      filterTabIndex: 1,
      selectedState: 'telangana',
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    fireEvent.focus(screen.getByRole('textbox'))

    expect(mockUseLocationHierarchyQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({
        hierarchyType: 'DEPARTMENT',
      })
    )
    expect(screen.getByText(/Zones/)).toBeTruthy()
    expect(screen.getByText('North Zone')).toBeTruthy()
  })

  it('advances departmental breadcrumb flow from zone to circle and back', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', status: 'ACTIVE' }],
      },
    })
    mockUseLocationHierarchyQuery.mockReturnValue({
      data: {
        data: {
          hierarchyType: 'department',
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Sub Division' }] },
          ],
        },
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
      const options = args as { parentId?: number } | undefined
      if (options?.parentId === 101) {
        return {
          data: {
            data: [{ id: 201, title: 'North Zone' }],
          },
        }
      }

      if (options?.parentId === 201) {
        return {
          data: {
            data: [{ id: 301, title: 'Guwahati Circle' }],
          },
        }
      }

      if (options?.parentId === undefined) {
        return {
          data: {
            data: [{ id: 101, title: 'Assam', lgdCode: 18 }],
          },
        }
      }

      return { data: undefined }
    })

    function Harness() {
      const [selectedDepartmentState, setSelectedDepartmentState] = useState('assam')
      const [selectedDepartmentZone, setSelectedDepartmentZone] = useState('')
      const [selectedDepartmentCircle, setSelectedDepartmentCircle] = useState('')
      const [selectedDepartmentDivision, setSelectedDepartmentDivision] = useState('')
      const [selectedDepartmentSubdivision, setSelectedDepartmentSubdivision] = useState('')

      const handleDepartmentStateChange = (value: string) => {
        setSelectedDepartmentState(value)
        setSelectedDepartmentZone('')
        setSelectedDepartmentCircle('')
        setSelectedDepartmentDivision('')
        setSelectedDepartmentSubdivision('')
      }

      const handleDepartmentZoneChange = (value: string) => {
        setSelectedDepartmentZone(value)
        setSelectedDepartmentCircle('')
        setSelectedDepartmentDivision('')
        setSelectedDepartmentSubdivision('')
      }

      const handleDepartmentCircleChange = (value: string) => {
        setSelectedDepartmentCircle(value)
        setSelectedDepartmentDivision('')
        setSelectedDepartmentSubdivision('')
      }

      return (
        <DashboardFilters
          filterTabIndex={1}
          onTabChange={jest.fn()}
          onClear={jest.fn()}
          isAdvancedEnabled={true}
          isDepartmentStateSelected={true}
          emptyOptions={emptyOptions}
          selectedState="assam"
          selectedDistrict=""
          selectedBlock=""
          selectedGramPanchayat=""
          selectedVillage=""
          selectedHabitation=""
          selectedScheme=""
          selectedDuration={null}
          selectedDepartmentState={selectedDepartmentState}
          selectedDepartmentZone={selectedDepartmentZone}
          selectedDepartmentCircle={selectedDepartmentCircle}
          selectedDepartmentDivision={selectedDepartmentDivision}
          selectedDepartmentSubdivision={selectedDepartmentSubdivision}
          selectedDepartmentVillage=""
          activeTrailIndex={0}
          districtOptions={emptyOptions}
          blockOptions={emptyOptions}
          gramPanchayatOptions={emptyOptions}
          villageOptions={emptyOptions}
          mockFilterStates={[{ value: 'assam', label: 'Assam' }]}
          mockFilterSchemes={emptyOptions}
          onStateChange={jest.fn()}
          onDistrictChange={jest.fn()}
          onBlockChange={jest.fn()}
          onGramPanchayatChange={jest.fn()}
          onHabitationChange={jest.fn()}
          setSelectedVillage={jest.fn()}
          setSelectedScheme={jest.fn()}
          setSelectedDuration={jest.fn()}
          onDepartmentStateChange={handleDepartmentStateChange}
          onDepartmentZoneChange={handleDepartmentZoneChange}
          onDepartmentCircleChange={handleDepartmentCircleChange}
          setSelectedDepartmentZone={jest.fn()}
          setSelectedDepartmentCircle={jest.fn()}
          setSelectedDepartmentDivision={jest.fn()}
          setSelectedDepartmentSubdivision={jest.fn()}
          setSelectedDepartmentVillage={jest.fn()}
        />
      )
    }

    renderWithProviders(<Harness />)

    fireEvent.focus(screen.getByRole('textbox'))
    expect(screen.getByText(/Zones/)).toBeTruthy()
    fireEvent.click(screen.getByText('North Zone'))

    fireEvent.focus(screen.getByRole('textbox'))
    expect(screen.getByText(/Circles/)).toBeTruthy()
    expect(screen.getByText('Guwahati Circle')).toBeTruthy()
    expect(screen.getAllByText('North Zone').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Breadcrumb: Assam' }))

    expect(screen.getByText(/Zones/)).toBeTruthy()
    expect(screen.queryByText(/Circles/)).toBeNull()
  })

  it('shows departmental empty-state text using the active hierarchy label', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', status: 'ACTIVE' }],
      },
    })
    mockUseLocationHierarchyQuery.mockReturnValue({
      data: {
        data: {
          hierarchyType: 'department',
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Sub Division' }] },
          ],
        },
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
      const options = args as { parentId?: number } | undefined
      if (options?.parentId === 101) {
        return {
          data: {
            data: [{ id: 201, title: 'North Zone' }],
          },
        }
      }

      if (options?.parentId === undefined) {
        return {
          data: {
            data: [{ id: 101, title: 'Assam', lgdCode: 18 }],
          },
        }
      }

      return { data: undefined }
    })

    renderDashboardFilters({
      filterTabIndex: 1,
      isDepartmentStateSelected: true,
      selectedState: 'assam',
      selectedDepartmentState: 'assam',
      mockFilterStates: [{ value: 'assam', label: 'Assam' }],
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'kugkj' } })

    expect(screen.getByText('No zones found')).toBeTruthy()
    expect(screen.queryByText('No districts found')).toBeNull()
  })

  it('uses departmental subdivision selection for the leaf level', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', status: 'ACTIVE' }],
      },
    })
    mockUseLocationHierarchyQuery.mockReturnValue({
      data: {
        data: {
          hierarchyType: 'department',
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Sub Division' }] },
          ],
        },
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
      const options = args as { parentId?: number } | undefined
      if (options?.parentId === 201) {
        return {
          data: {
            data: [{ id: 301, title: 'Guwahati Circle' }],
          },
        }
      }

      if (options?.parentId === 301) {
        return {
          data: {
            data: [{ id: 401, title: 'Nagaon Division' }],
          },
        }
      }

      if (options?.parentId === 401) {
        return {
          data: {
            data: [{ id: 501, title: 'Hojai Sub Division' }],
          },
        }
      }

      if (options?.parentId === undefined) {
        return {
          data: {
            data: [{ id: 201, title: 'North Zone' }],
          },
        }
      }

      return { data: undefined }
    })

    const handleDepartmentSubdivisionChange = jest.fn()

    renderDashboardFilters({
      filterTabIndex: 1,
      isDepartmentStateSelected: true,
      selectedState: 'assam',
      selectedDepartmentState: 'assam',
      selectedDepartmentZone: '201:201:north-zone',
      selectedDepartmentCircle: '301:301:guwahati-circle',
      selectedDepartmentDivision: '401:401:nagaon-division',
      onDepartmentZoneChange: jest.fn(),
      onDepartmentCircleChange: jest.fn(),
      onDepartmentDivisionChange: jest.fn(),
      onDepartmentSubdivisionChange: handleDepartmentSubdivisionChange,
      mockFilterStates: [{ value: 'assam', label: 'Assam' }],
    })

    fireEvent.focus(screen.getByRole('textbox'))

    expect(screen.getByText(/Sub Divisions/)).toBeTruthy()
    fireEvent.click(screen.getByText('Hojai Sub Division'))

    expect(handleDepartmentSubdivisionChange).toHaveBeenCalledWith('501:501:hojai-sub-division')
    expect(screen.queryByText(/Sub Divisions/)).toBeNull()
  })

  it('shows blocks in breadcrumb search panel when district is selected', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]
    const blockOptions: SearchableSelectOption[] = [
      { value: 'patancheru', label: 'Patancheru' },
      { value: 'zaheerabad', label: 'Zaheerabad' },
    ]

    renderDashboardFilters({
      selectedState: 'telangana',
      selectedDistrict: 'sangareddy',
      districtOptions,
      blockOptions,
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)

    expect(screen.getByText('Blocks (2)')).toBeTruthy()
    expect(screen.getByText('Patancheru')).toBeTruthy()
    expect(screen.getByText('Zaheerabad')).toBeTruthy()
  })

  it('shows gram panchayats in breadcrumb search panel when block is selected', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]
    const blockOptions: SearchableSelectOption[] = [
      { value: 'patancheru', label: 'Patancheru' },
      { value: 'zaheerabad', label: 'Zaheerabad' },
    ]
    const gramPanchayatOptions: SearchableSelectOption[] = [
      { value: 'isnapur', label: 'Isnapur' },
      { value: 'rudraram', label: 'Rudraram' },
    ]

    renderDashboardFilters({
      selectedState: 'telangana',
      selectedDistrict: 'sangareddy',
      selectedBlock: 'patancheru',
      districtOptions,
      blockOptions,
      gramPanchayatOptions,
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)

    expect(screen.getByText('Gram Panchayats (2)')).toBeTruthy()
    expect(screen.getByText('Isnapur')).toBeTruthy()
    expect(screen.getByText('Rudraram')).toBeTruthy()
  })

  it('filters malformed API labels from breadcrumb search options', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', tenantId: 10, status: 'ACTIVE' }],
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((options: unknown) => {
      const { parentId } = (options as { parentId?: number }) ?? {}

      if (parentId === undefined) {
        return { data: { data: [{ id: 1, title: 'Assam' }] } }
      }
      if (parentId === 1) {
        return { data: { data: [{ id: 2, title: 'Barpeta' }] } }
      }
      if (parentId === 2) {
        return { data: { data: [{ id: 3, title: 'Chenga' }] } }
      }
      if (parentId === 3) {
        return {
          data: {
            data: [
              { id: 4, title: '<script>alert(1)</Script>s (1)' },
              { id: 5, title: 'Niz Bahari' },
            ],
          },
        }
      }

      return { data: undefined }
    })

    renderDashboardFilters({
      selectedState: 'assam',
      selectedDistrict: '2:barpeta',
      selectedBlock: '3:chenga',
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)

    expect(screen.getByText('Gram Panchayats (1)')).toBeTruthy()
    expect(screen.getByText('Niz Bahari')).toBeTruthy()
    expect(screen.queryByText('<script>alert(1)</Script>s (1)')).toBeNull()
  })

  it('excludes non-ACTIVE tenants from the breadcrumb state options', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 2,
        states: [
          { value: 'assam', label: 'Assam', tenantId: 17, status: 'ACTIVE' },
          { value: 'bihar', label: 'Bihar', tenantId: 18, status: 'INACTIVE' },
        ],
      },
    })

    renderDashboardFilters()

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)

    expect(screen.getByText('Assam')).toBeTruthy()
    expect(screen.queryByText('Bihar')).toBeNull()
  })

  it('resolves the tenant from the slug when department state is hydrated as a stable value', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [
          { value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS', status: 'ACTIVE' },
        ],
      },
    })

    renderDashboardFilters({
      filterTabIndex: 1,
      isDepartmentStateSelected: true,
      selectedState: 'assam',
      selectedDepartmentState: '101:18:assam',
    })

    expect(mockUseLocationChildrenQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 17,
        tenantCode: 'AS',
        hierarchyType: 'DEPARTMENT',
        enabled: true,
      })
    )
  })

  it('clears lower department selections when fallback setter handlers are used', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [
          { value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS', status: 'ACTIVE' },
        ],
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
      const options = args as { parentId?: number } | undefined
      if (options?.parentId === 101) {
        return {
          data: {
            data: [{ id: 201, title: 'North Zone' }],
          },
        }
      }

      if (options?.parentId === undefined) {
        return {
          data: {
            data: [{ id: 101, title: 'Assam', lgdCode: 18 }],
          },
        }
      }

      return { data: undefined }
    })

    const setSelectedDepartmentZone = jest.fn()
    const setSelectedDepartmentCircle = jest.fn()
    const setSelectedDepartmentDivision = jest.fn()
    const setSelectedDepartmentSubdivision = jest.fn()
    const setSelectedDepartmentVillage = jest.fn()

    renderDashboardFilters({
      filterTabIndex: 1,
      isDepartmentStateSelected: true,
      selectedState: 'assam',
      selectedDepartmentState: '101:18:assam',
      setSelectedDepartmentZone,
      setSelectedDepartmentCircle,
      setSelectedDepartmentDivision,
      setSelectedDepartmentSubdivision,
      setSelectedDepartmentVillage,
    })

    fireEvent.focus(screen.getByRole('textbox'))
    fireEvent.click(screen.getByText('North Zone'))

    expect(setSelectedDepartmentZone).toHaveBeenCalledWith('201:201:north-zone')
    expect(setSelectedDepartmentCircle).toHaveBeenCalledWith('')
    expect(setSelectedDepartmentDivision).toHaveBeenCalledWith('')
    expect(setSelectedDepartmentSubdivision).toHaveBeenCalledWith('')
    expect(setSelectedDepartmentVillage).toHaveBeenCalledWith('')
  })

  it('ignores manual active trail control in department mode and uses the deepest selection', () => {
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [
          { value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS', status: 'ACTIVE' },
        ],
      },
    })
    mockUseLocationHierarchyQuery.mockReturnValue({
      data: {
        data: {
          levels: [
            { level: 1, levelName: [{ title: 'State' }] },
            { level: 2, levelName: [{ title: 'Zone' }] },
            { level: 3, levelName: [{ title: 'Circle' }] },
            { level: 4, levelName: [{ title: 'Division' }] },
            { level: 5, levelName: [{ title: 'Village' }] },
          ],
        },
      },
    })
    mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
      const options = args as { parentId?: number } | undefined
      if (options?.parentId === undefined) {
        return {
          data: {
            data: [{ id: 101, title: 'Assam', lgdCode: 18 }],
          },
        }
      }
      if (options?.parentId === 101) {
        return {
          data: {
            data: [{ id: 201, title: 'North Zone' }],
          },
        }
      }
      if (options?.parentId === 201) {
        return {
          data: {
            data: [{ id: 301, title: 'Guwahati Circle' }],
          },
        }
      }
      if (options?.parentId === 301) {
        return {
          data: {
            data: [{ id: 401, title: 'Division 1' }],
          },
        }
      }
      if (options?.parentId === 401) {
        return {
          data: {
            data: [{ id: 501, title: 'Village 1' }],
          },
        }
      }

      return { data: undefined }
    })

    renderDashboardFilters({
      filterTabIndex: 1,
      isDepartmentStateSelected: true,
      selectedState: 'assam',
      selectedDepartmentState: '101:18:assam',
      selectedDepartmentZone: '201:201:north-zone',
      selectedDepartmentCircle: '301:301:guwahati-circle',
      selectedDepartmentDivision: '401:401:division-1',
      selectedDepartmentVillage: '501:501:village-1',
      activeTrailIndex: 1,
      onDepartmentZoneChange: jest.fn(),
      onDepartmentCircleChange: jest.fn(),
      onDepartmentDivisionChange: jest.fn(),
      onDepartmentVillageChange: jest.fn(),
    })

    fireEvent.focus(screen.getByRole('textbox'))

    expect(screen.getByText('Villages (1)')).toBeTruthy()
    expect(screen.getAllByText('Village 1').length).toBeGreaterThan(0)
    expect(screen.queryByText('Circles (1)')).toBeNull()
  })

  it('shows villages in breadcrumb search panel when gram panchayat is selected', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]
    const blockOptions: SearchableSelectOption[] = [
      { value: 'patancheru', label: 'Patancheru' },
      { value: 'zaheerabad', label: 'Zaheerabad' },
    ]
    const gramPanchayatOptions: SearchableSelectOption[] = [
      { value: 'isnapur', label: 'Isnapur' },
      { value: 'rudraram', label: 'Rudraram' },
    ]
    const villageOptions: SearchableSelectOption[] = [
      { value: 'kistareddypet', label: 'Kistareddypet' },
      { value: 'industrial-area', label: 'Industrial Area' },
    ]

    renderDashboardFilters({
      selectedState: 'telangana',
      selectedDistrict: 'sangareddy',
      selectedBlock: 'patancheru',
      selectedGramPanchayat: 'isnapur',
      districtOptions,
      blockOptions,
      gramPanchayatOptions,
      villageOptions,
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)

    expect(screen.getByText('Villages (2)')).toBeTruthy()
    expect(screen.getByText('Kistareddypet')).toBeTruthy()
    expect(screen.getByText('Industrial Area')).toBeTruthy()
  })

  it('closes breadcrumb dropdown when a village is selected', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]
    const blockOptions: SearchableSelectOption[] = [
      { value: 'patancheru', label: 'Patancheru' },
      { value: 'zaheerabad', label: 'Zaheerabad' },
    ]
    const gramPanchayatOptions: SearchableSelectOption[] = [
      { value: 'isnapur', label: 'Isnapur' },
      { value: 'rudraram', label: 'Rudraram' },
    ]
    const villageOptions: SearchableSelectOption[] = [
      { value: 'kistareddypet', label: 'Kistareddypet' },
      { value: 'industrial-area', label: 'Industrial Area' },
    ]

    function Harness() {
      const [selectedVillage, setSelectedVillage] = useState('')

      return (
        <DashboardFilters
          filterTabIndex={0}
          onTabChange={jest.fn()}
          onClear={jest.fn()}
          isAdvancedEnabled={true}
          isDepartmentStateSelected={false}
          emptyOptions={emptyOptions}
          selectedState="telangana"
          selectedDistrict="sangareddy"
          selectedBlock="patancheru"
          selectedGramPanchayat="isnapur"
          selectedVillage={selectedVillage}
          selectedHabitation=""
          selectedScheme=""
          selectedDuration={null}
          selectedDepartmentState=""
          selectedDepartmentZone=""
          selectedDepartmentCircle=""
          selectedDepartmentDivision=""
          selectedDepartmentSubdivision=""
          selectedDepartmentVillage=""
          districtOptions={districtOptions}
          blockOptions={blockOptions}
          gramPanchayatOptions={gramPanchayatOptions}
          villageOptions={villageOptions}
          mockFilterStates={[{ value: 'telangana', label: 'Telangana' }]}
          mockFilterSchemes={emptyOptions}
          onStateChange={jest.fn()}
          onDistrictChange={jest.fn()}
          onBlockChange={jest.fn()}
          onGramPanchayatChange={jest.fn()}
          onHabitationChange={jest.fn()}
          setSelectedVillage={setSelectedVillage}
          setSelectedScheme={jest.fn()}
          setSelectedDuration={jest.fn()}
          onDepartmentStateChange={jest.fn()}
          setSelectedDepartmentZone={jest.fn()}
          setSelectedDepartmentCircle={jest.fn()}
          setSelectedDepartmentDivision={jest.fn()}
          setSelectedDepartmentSubdivision={jest.fn()}
          setSelectedDepartmentVillage={jest.fn()}
        />
      )
    }

    renderWithProviders(<Harness />)

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)
    expect(screen.getByText('Villages (2)')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Kistareddypet' }))

    expect(screen.queryByText('Villages (2)')).toBeNull()
  })

  it('shows child-level options when a breadcrumb item is clicked', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]
    const blockOptions: SearchableSelectOption[] = [
      { value: 'patancheru', label: 'Patancheru' },
      { value: 'zaheerabad', label: 'Zaheerabad' },
    ]
    const gramPanchayatOptions: SearchableSelectOption[] = [
      { value: 'isnapur', label: 'Isnapur' },
      { value: 'rudraram', label: 'Rudraram' },
    ]
    const villageOptions: SearchableSelectOption[] = [
      { value: 'kistareddypet', label: 'Kistareddypet' },
      { value: 'industrial-area', label: 'Industrial Area' },
    ]

    function Harness() {
      const [selectedState, setSelectedState] = useState('telangana')
      const [selectedDistrict, setSelectedDistrict] = useState('sangareddy')
      const [selectedBlock, setSelectedBlock] = useState('patancheru')
      const [selectedGramPanchayat, setSelectedGramPanchayat] = useState('isnapur')
      const [selectedVillage, setSelectedVillage] = useState('kistareddypet')
      const [activeTrailIndex, setActiveTrailIndex] = useState<number | null>(null)

      const handleStateChange = (value: string) => {
        setSelectedState(value)
        setSelectedDistrict('')
        setSelectedBlock('')
        setSelectedGramPanchayat('')
        setSelectedVillage('')
      }

      const handleDistrictChange = (value: string) => {
        setSelectedDistrict(value)
        setSelectedBlock('')
        setSelectedGramPanchayat('')
        setSelectedVillage('')
      }

      const handleBlockChange = (value: string) => {
        setSelectedBlock(value)
        setSelectedGramPanchayat('')
        setSelectedVillage('')
      }

      const handleGramPanchayatChange = (value: string) => {
        setSelectedGramPanchayat(value)
        setSelectedVillage('')
      }

      return (
        <DashboardFilters
          filterTabIndex={0}
          onTabChange={jest.fn()}
          onClear={jest.fn()}
          isAdvancedEnabled={true}
          isDepartmentStateSelected={false}
          emptyOptions={emptyOptions}
          selectedState={selectedState}
          selectedDistrict={selectedDistrict}
          selectedBlock={selectedBlock}
          selectedGramPanchayat={selectedGramPanchayat}
          selectedVillage={selectedVillage}
          selectedHabitation=""
          selectedScheme=""
          selectedDuration={null}
          selectedDepartmentState=""
          selectedDepartmentZone=""
          selectedDepartmentCircle=""
          selectedDepartmentDivision=""
          selectedDepartmentSubdivision=""
          selectedDepartmentVillage=""
          activeTrailIndex={activeTrailIndex}
          districtOptions={selectedState ? districtOptions : emptyOptions}
          blockOptions={selectedDistrict ? blockOptions : emptyOptions}
          gramPanchayatOptions={selectedBlock ? gramPanchayatOptions : emptyOptions}
          villageOptions={selectedGramPanchayat ? villageOptions : emptyOptions}
          mockFilterStates={[{ value: 'telangana', label: 'Telangana' }]}
          mockFilterSchemes={emptyOptions}
          onStateChange={handleStateChange}
          onDistrictChange={handleDistrictChange}
          onBlockChange={handleBlockChange}
          onGramPanchayatChange={handleGramPanchayatChange}
          onHabitationChange={jest.fn()}
          setSelectedVillage={setSelectedVillage}
          setSelectedScheme={jest.fn()}
          setSelectedDuration={jest.fn()}
          onDepartmentStateChange={jest.fn()}
          setSelectedDepartmentZone={jest.fn()}
          setSelectedDepartmentCircle={jest.fn()}
          setSelectedDepartmentDivision={jest.fn()}
          setSelectedDepartmentSubdivision={jest.fn()}
          setSelectedDepartmentVillage={jest.fn()}
          onActiveTrailChange={setActiveTrailIndex}
        />
      )
    }

    renderWithProviders(<Harness />)

    const searchInput = screen.getByRole('textbox') as HTMLInputElement

    fireEvent.focus(searchInput)
    expect(screen.getByText('Villages (2)')).toBeTruthy()

    fireEvent.change(searchInput, { target: { value: 'kist' } })
    expect(searchInput.value).toBe('kist')

    fireEvent.click(screen.getByRole('button', { name: 'Breadcrumb: Patancheru' }))

    expect(searchInput.value).toBe('')
    expect(screen.getByText('Gram Panchayats (2)')).toBeTruthy()
    expect(screen.getAllByText('Isnapur').length).toBeGreaterThan(0)
    expect(screen.getByText('Rudraram')).toBeTruthy()
    expect(screen.queryByText('Villages (2)')).toBeNull()
  })

  it('allows clicking closed breadcrumb chips to navigate to that dashboard level', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]
    const blockOptions: SearchableSelectOption[] = [
      { value: 'patancheru', label: 'Patancheru' },
      { value: 'zaheerabad', label: 'Zaheerabad' },
    ]
    const gramPanchayatOptions: SearchableSelectOption[] = [
      { value: 'isnapur', label: 'Isnapur' },
      { value: 'rudraram', label: 'Rudraram' },
    ]
    const villageOptions: SearchableSelectOption[] = [
      { value: 'kistareddypet', label: 'Kistareddypet' },
      { value: 'industrial-area', label: 'Industrial Area' },
    ]

    function Harness() {
      const [selectedState, setSelectedState] = useState('telangana')
      const [selectedDistrict, setSelectedDistrict] = useState('sangareddy')
      const [selectedBlock, setSelectedBlock] = useState('patancheru')
      const [selectedGramPanchayat, setSelectedGramPanchayat] = useState('isnapur')
      const [selectedVillage, setSelectedVillage] = useState('kistareddypet')
      const [activeTrailIndex, setActiveTrailIndex] = useState<number | null>(null)

      const handleStateChange = (value: string) => {
        setSelectedState(value)
        setSelectedDistrict('')
        setSelectedBlock('')
        setSelectedGramPanchayat('')
        setSelectedVillage('')
      }

      const handleDistrictChange = (value: string) => {
        setSelectedDistrict(value)
        setSelectedBlock('')
        setSelectedGramPanchayat('')
        setSelectedVillage('')
      }

      const handleBlockChange = (value: string) => {
        setSelectedBlock(value)
        setSelectedGramPanchayat('')
        setSelectedVillage('')
      }

      const handleGramPanchayatChange = (value: string) => {
        setSelectedGramPanchayat(value)
        setSelectedVillage('')
      }

      return (
        <DashboardFilters
          filterTabIndex={0}
          onTabChange={jest.fn()}
          onClear={jest.fn()}
          isAdvancedEnabled={true}
          isDepartmentStateSelected={false}
          emptyOptions={emptyOptions}
          selectedState={selectedState}
          selectedDistrict={selectedDistrict}
          selectedBlock={selectedBlock}
          selectedGramPanchayat={selectedGramPanchayat}
          selectedVillage={selectedVillage}
          selectedHabitation=""
          selectedScheme=""
          selectedDuration={null}
          selectedDepartmentState=""
          selectedDepartmentZone=""
          selectedDepartmentCircle=""
          selectedDepartmentDivision=""
          selectedDepartmentSubdivision=""
          selectedDepartmentVillage=""
          activeTrailIndex={activeTrailIndex}
          districtOptions={selectedState ? districtOptions : emptyOptions}
          blockOptions={selectedDistrict ? blockOptions : emptyOptions}
          gramPanchayatOptions={selectedBlock ? gramPanchayatOptions : emptyOptions}
          villageOptions={selectedGramPanchayat ? villageOptions : emptyOptions}
          mockFilterStates={[{ value: 'telangana', label: 'Telangana' }]}
          mockFilterSchemes={emptyOptions}
          onStateChange={handleStateChange}
          onDistrictChange={handleDistrictChange}
          onBlockChange={handleBlockChange}
          onGramPanchayatChange={handleGramPanchayatChange}
          onHabitationChange={jest.fn()}
          setSelectedVillage={setSelectedVillage}
          setSelectedScheme={jest.fn()}
          setSelectedDuration={jest.fn()}
          onDepartmentStateChange={jest.fn()}
          setSelectedDepartmentZone={jest.fn()}
          setSelectedDepartmentCircle={jest.fn()}
          setSelectedDepartmentDivision={jest.fn()}
          setSelectedDepartmentSubdivision={jest.fn()}
          setSelectedDepartmentVillage={jest.fn()}
          onActiveTrailChange={setActiveTrailIndex}
        />
      )
    }

    renderWithProviders(<Harness />)

    expect(screen.getByRole('button', { name: 'Breadcrumb: Patancheru' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Breadcrumb: Sangareddy' }))

    expect(screen.queryByRole('button', { name: 'Breadcrumb: Patancheru' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Breadcrumb: Isnapur' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Breadcrumb: Kistareddypet' })).toBeNull()

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)

    expect(screen.getByText('Blocks (2)')).toBeTruthy()
    expect(screen.queryByText('Gram Panchayats (2)')).toBeNull()
  })

  it('shows tabs from start and enables them after state selection', () => {
    const districtOptions: SearchableSelectOption[] = [
      { value: 'sangareddy', label: 'Sangareddy' },
      { value: 'rangareddy', label: 'Ranga Reddy' },
    ]

    const { rerender } = renderDashboardFilters({
      mockFilterStates: [{ value: 'telangana', label: 'Telangana' }],
    })

    const searchInput = screen.getByRole('textbox')
    fireEvent.focus(searchInput)
    expect(screen.getByTestId('search-dropdown-tabs')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Administrative' }).getAttribute('disabled')).not.toBe(
      null
    )
    expect(screen.getByRole('tab', { name: 'Departmental' }).getAttribute('disabled')).not.toBe(
      null
    )

    rerender(
      <DashboardFilters
        filterTabIndex={0}
        onTabChange={jest.fn()}
        onClear={jest.fn()}
        isAdvancedEnabled={true}
        isDepartmentStateSelected={false}
        emptyOptions={emptyOptions}
        selectedState="telangana"
        selectedDistrict=""
        selectedBlock=""
        selectedGramPanchayat=""
        selectedVillage=""
        selectedHabitation=""
        selectedScheme=""
        selectedDuration={null}
        selectedDepartmentState=""
        selectedDepartmentZone=""
        selectedDepartmentCircle=""
        selectedDepartmentDivision=""
        selectedDepartmentSubdivision=""
        selectedDepartmentVillage=""
        districtOptions={districtOptions}
        blockOptions={emptyOptions}
        gramPanchayatOptions={emptyOptions}
        villageOptions={emptyOptions}
        mockFilterStates={[{ value: 'telangana', label: 'Telangana' }]}
        mockFilterSchemes={emptyOptions}
        onStateChange={jest.fn()}
        onDistrictChange={jest.fn()}
        onBlockChange={jest.fn()}
        onGramPanchayatChange={jest.fn()}
        onHabitationChange={jest.fn()}
        setSelectedVillage={jest.fn()}
        setSelectedScheme={jest.fn()}
        setSelectedDuration={jest.fn()}
        onDepartmentStateChange={jest.fn()}
        setSelectedDepartmentZone={jest.fn()}
        setSelectedDepartmentCircle={jest.fn()}
        setSelectedDepartmentDivision={jest.fn()}
        setSelectedDepartmentSubdivision={jest.fn()}
        setSelectedDepartmentVillage={jest.fn()}
      />
    )

    fireEvent.focus(searchInput)
    expect(screen.getByTestId('search-dropdown-tabs')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Administrative' }).getAttribute('disabled')).toBe(null)
    expect(screen.getByRole('tab', { name: 'Departmental' }).getAttribute('disabled')).toBe(null)
  })

  it('clears district via chip X button in single-tenant mode', () => {
    const onDistrictChange = jest.fn()

    // Override default mock so 'assam' is resolvable as a state label.
    // Without this, findLabel('assam', breadcrumbStateOptions) returns null,
    // fullSelectionTrail = ['Sangareddy'], and slicing removes it entirely.
    mockUseLocationSearchQuery.mockReturnValue({
      data: {
        totalStatesCount: 1,
        states: [{ value: 'assam', label: 'Assam', status: 'ACTIVE' }],
      },
    })

    renderDashboardFilters({
      isSingleTenantMode: true,
      selectedState: 'assam',
      selectedDistrict: 'sangareddy',
      districtOptions: [{ value: 'sangareddy', label: 'Sangareddy' }],
      onDistrictChange,
    })

    // State chip must NOT be visible; district chip must be visible
    expect(screen.queryByRole('button', { name: /Breadcrumb: Assam/i })).toBeNull()
    expect(screen.getByRole('button', { name: /Breadcrumb: Sangareddy/i })).toBeTruthy()

    // Click the X button on the district chip
    fireEvent.click(screen.getByRole('button', { name: /Clear breadcrumb Sangareddy/i }))

    // District must be cleared
    expect(onDistrictChange).toHaveBeenCalledWith('')
  })

  it('does not show district chip when only state is pre-selected in single-tenant mode', () => {
    renderDashboardFilters({
      isSingleTenantMode: true,
      selectedState: 'assam',
      selectedDistrict: '',
    })

    expect(screen.queryByRole('button', { name: /Breadcrumb: Assam/i })).toBeNull()
    expect(screen.queryByTestId('search-trail-closed')).toBeNull()
  })

  describe('in Hindi', () => {
    beforeEach(async () => {
      await i18n.changeLanguage('hi')
    })

    afterEach(async () => {
      cleanup()
      await i18n.changeLanguage('en')
    })

    const twoOptions = (name: string): SearchableSelectOption[] => [
      { value: `${name}-1`, label: `${name} 1` },
      { value: `${name}-2`, label: `${name} 2` },
    ]
    const LEVELS: { level: string; selection: Partial<DashboardFiltersProps>; panel: string }[] = [
      { level: 'state', selection: {}, panel: 'राज्य (1)' },
      { level: 'district', selection: { selectedState: 'telangana' }, panel: 'जिले (2)' },
      {
        level: 'block',
        selection: { selectedState: 'telangana', selectedDistrict: 'district-1' },
        panel: 'ब्लॉक (2)',
      },
      {
        level: 'gram panchayat',
        selection: {
          selectedState: 'telangana',
          selectedDistrict: 'district-1',
          selectedBlock: 'block-1',
        },
        panel: 'ग्राम पंचायतें (2)',
      },
      {
        level: 'village',
        selection: {
          selectedState: 'telangana',
          selectedDistrict: 'district-1',
          selectedBlock: 'block-1',
          selectedGramPanchayat: 'gram-panchayat-1',
        },
        panel: 'गांव (2)',
      },
    ]

    it.each(LEVELS)(
      'shows the translated $level plural as-is when the hierarchy has no title',
      ({ selection, panel }) => {
        renderDashboardFilters({
          districtOptions: twoOptions('district'),
          blockOptions: twoOptions('block'),
          gramPanchayatOptions: twoOptions('gram-panchayat'),
          villageOptions: twoOptions('village'),
          ...selection,
        })
        fireEvent.focus(screen.getByRole('textbox'))

        expect(screen.getByText(panel)).toBeTruthy()
      }
    )
  })

  describe('the sixth level', () => {
    // The same tree serves both hierarchies: the root, then one location per level down to two
    // level-5 locations, the first of which has two level-6 children.
    const CHILDREN_BY_PARENT_ID: Record<number, { id: number; title: string }[]> = {
      101: [{ id: 201, title: 'North' }],
      201: [{ id: 301, title: 'Central' }],
      301: [{ id: 401, title: 'East' }],
      401: [
        { id: 501, title: 'Riverside' },
        { id: 502, title: 'Hilltop' },
      ],
      501: [
        { id: 601, title: 'Lower Hamlet' },
        { id: 602, title: 'Upper Hamlet' },
      ],
    }
    const LOWER_HAMLET = '601:601:lower-hamlet'
    const TABS = [
      {
        tab: 'administrative',
        levelTitles: ['State', 'District', 'Block', 'Gram Panchayat', 'Village'],
        levelFivePanel: 'Villages (2)',
        upToLevelFour: {
          selectedState: 'assam',
          selectedDistrict: '201:201:north',
          selectedBlock: '301:301:central',
          selectedGramPanchayat: '401:401:east',
        },
        levelFive: { selectedVillage: '501:501:riverside' },
        sixthLevel: { selectedHabitation: LOWER_HAMLET },
        fallbackLevelName: 'Habitation',
        fallbackPanel: 'Habitations (2)',
      },
      {
        tab: 'departmental',
        levelTitles: ['State', 'Zone', 'Circle', 'Division', 'Sub Division'],
        levelFivePanel: 'Sub Divisions (2)',
        upToLevelFour: {
          filterTabIndex: 1,
          isDepartmentStateSelected: true,
          selectedState: 'assam',
          selectedDepartmentState: 'assam',
          selectedDepartmentZone: '201:201:north',
          selectedDepartmentCircle: '301:301:central',
          selectedDepartmentDivision: '401:401:east',
        },
        levelFive: { selectedDepartmentSubdivision: '501:501:riverside' },
        sixthLevel: { selectedDepartmentVillage: LOWER_HAMLET },
        fallbackLevelName: 'Village',
        fallbackPanel: 'Villages (2)',
      },
    ] satisfies {
      tab: string
      levelTitles: string[]
      levelFivePanel: string
      upToLevelFour: Partial<DashboardFiltersProps>
      levelFive: Partial<DashboardFiltersProps>
      sixthLevel: Partial<DashboardFiltersProps>
      fallbackLevelName: string
      fallbackPanel: string
    }[]

    const mockHierarchyTitles = (titles: string[]) => {
      mockUseLocationHierarchyQuery.mockReturnValue({
        data: {
          data: {
            levels: titles.map((title, index) => ({ level: index + 1, levelName: [{ title }] })),
          },
        },
      })
    }

    const renderWithHandlers = (props: Partial<DashboardFiltersProps>) => {
      const handlers = {
        setSelectedVillage: jest.fn(),
        onHabitationChange: jest.fn(),
        onDepartmentSubdivisionChange: jest.fn(),
        onDepartmentVillageChange: jest.fn(),
        onActiveTrailChange: jest.fn(),
      }
      renderDashboardFilters({ ...handlers, ...props })
      return handlers
    }

    beforeEach(() => {
      mockUseLocationSearchQuery.mockReturnValue({
        data: {
          totalStatesCount: 1,
          states: [
            { value: 'assam', label: 'Assam', tenantId: 17, tenantCode: 'AS', status: 'ACTIVE' },
          ],
        },
      })
      mockUseLocationChildrenQuery.mockImplementation((args?: unknown) => {
        const { parentId } = (args ?? {}) as { parentId?: number }
        if (parentId === undefined) {
          return { data: { data: [{ id: 101, title: 'Assam', lgdCode: 18 }] } }
        }
        const children = CHILDREN_BY_PARENT_ID[parentId]
        return { data: children ? { data: children } : undefined }
      })
    })

    it.each(TABS)(
      'adds no sixth slot on the $tab tab when the hierarchy has five levels',
      ({ levelTitles, levelFivePanel, upToLevelFour, levelFive, sixthLevel }) => {
        mockHierarchyTitles(levelTitles)

        renderWithHandlers({ ...upToLevelFour, ...levelFive, ...sixthLevel })

        expect(screen.getByRole('button', { name: 'Breadcrumb: Riverside' })).toBeTruthy()
        expect(screen.queryByRole('button', { name: 'Breadcrumb: Lower Hamlet' })).toBeNull()
        expect(mockUseLocationChildrenQuery).not.toHaveBeenCalledWith(
          expect.objectContaining({ parentId: 501 })
        )

        fireEvent.focus(screen.getByRole('textbox'))

        expect(screen.getByText(levelFivePanel)).toBeTruthy()
        expect(screen.queryByText('Lower Hamlet')).toBeNull()
      }
    )

    it.each(TABS)(
      "offers the level-5 selection's children in a sixth slot on the $tab tab",
      ({ tab, levelTitles, upToLevelFour, levelFive }) => {
        mockHierarchyTitles([...levelTitles, 'Hamlet'])

        const handlers = renderWithHandlers({ ...upToLevelFour, ...levelFive })
        fireEvent.focus(screen.getByRole('textbox'))

        expect(screen.getByText('Hamlets (2)')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: 'Lower Hamlet' }))

        const sixthLevelHandler =
          tab === 'administrative'
            ? handlers.onHabitationChange
            : handlers.onDepartmentVillageChange
        expect(sixthLevelHandler).toHaveBeenCalledWith(LOWER_HAMLET)
        // The sixth level is the deepest, so picking one closes the panel.
        expect(screen.queryByText('Hamlets (2)')).toBeNull()
      }
    )

    it.each(TABS)(
      'keeps the panel open after a level-5 pick on the $tab tab when a sixth level follows',
      ({ tab, levelTitles, levelFivePanel, upToLevelFour }) => {
        mockHierarchyTitles([...levelTitles, 'Hamlet'])

        const handlers = renderWithHandlers(upToLevelFour)
        fireEvent.focus(screen.getByRole('textbox'))
        fireEvent.click(screen.getByRole('button', { name: 'Riverside' }))

        const levelFiveHandler =
          tab === 'administrative'
            ? handlers.setSelectedVillage
            : handlers.onDepartmentSubdivisionChange
        expect(levelFiveHandler).toHaveBeenCalledWith('501:501:riverside')
        expect(screen.getByText(levelFivePanel)).toBeTruthy()
      }
    )

    it.each(TABS)(
      "captions the sixth chip with the hierarchy's level-6 name on the $tab tab",
      ({ levelTitles, upToLevelFour, levelFive, sixthLevel, fallbackLevelName }) => {
        mockHierarchyTitles([...levelTitles, 'Hamlet'])

        renderWithHandlers({ ...upToLevelFour, ...levelFive, ...sixthLevel })

        expect(screen.getByRole('button', { name: 'Breadcrumb: Lower Hamlet' })).toBeTruthy()
        expect(screen.getByText('Hamlet')).toBeTruthy()
        expect(screen.queryByText(fallbackLevelName)).toBeNull()
      }
    )

    it.each(TABS)(
      'falls back to the translated level-6 name on the $tab tab',
      ({ levelTitles, upToLevelFour, levelFive, sixthLevel, fallbackLevelName, fallbackPanel }) => {
        mockHierarchyTitles([...levelTitles, ''])

        renderWithHandlers({ ...upToLevelFour, ...levelFive, ...sixthLevel })

        expect(screen.getByText(fallbackLevelName)).toBeTruthy()

        fireEvent.focus(screen.getByRole('textbox'))

        expect(screen.getByText(fallbackPanel)).toBeTruthy()
      }
    )

    describe('in Hindi', () => {
      beforeEach(async () => {
        await i18n.changeLanguage('hi')
      })

      afterEach(async () => {
        cleanup()
        await i18n.changeLanguage('en')
      })

      it.each([
        { ...TABS[0], hindiFallbackPanel: 'बसावटें (2)' },
        { ...TABS[1], hindiFallbackPanel: 'गांव (2)' },
      ])(
        'shows the translated level-6 plural as-is on the $tab tab',
        ({ levelTitles, upToLevelFour, levelFive, hindiFallbackPanel }) => {
          mockHierarchyTitles([...levelTitles, ''])

          renderWithHandlers({ ...upToLevelFour, ...levelFive })
          fireEvent.focus(screen.getByRole('textbox'))

          expect(screen.getByText(hindiFallbackPanel)).toBeTruthy()
        }
      )
    })

    it('drops the habitation when its chip is cleared', () => {
      const [lgd] = TABS
      mockHierarchyTitles([...lgd.levelTitles, 'Hamlet'])

      const handlers = renderWithHandlers({
        ...lgd.upToLevelFour,
        ...lgd.levelFive,
        ...lgd.sixthLevel,
      })
      fireEvent.click(screen.getByRole('button', { name: 'Clear breadcrumb Lower Hamlet' }))

      // Re-selecting the village blanks the habitation below it.
      expect(handlers.setSelectedVillage).toHaveBeenCalledWith('501:501:riverside')
      expect(handlers.onActiveTrailChange).not.toHaveBeenCalled()
    })

    it("keeps the village's view when its chip is clicked without a habitation", () => {
      const [lgd] = TABS
      mockHierarchyTitles([...lgd.levelTitles, 'Hamlet'])

      const handlers = renderWithHandlers({ ...lgd.upToLevelFour, ...lgd.levelFive })
      fireEvent.click(screen.getByRole('button', { name: 'Breadcrumb: Riverside' }))

      expect(handlers.onActiveTrailChange).toHaveBeenCalledWith(4)
      expect(handlers.setSelectedVillage).not.toHaveBeenCalled()
    })

    it('clears the departmental village when its chip is cleared', () => {
      const [, departmental] = TABS
      mockHierarchyTitles([...departmental.levelTitles, 'Hamlet'])

      const handlers = renderWithHandlers({
        ...departmental.upToLevelFour,
        ...departmental.levelFive,
        ...departmental.sixthLevel,
      })
      fireEvent.click(screen.getByRole('button', { name: 'Clear breadcrumb Lower Hamlet' }))

      expect(handlers.onDepartmentVillageChange).toHaveBeenCalledWith('')
    })

    it.each(TABS)(
      'drops the sixth level when its chip is cleared in single-tenant mode on the $tab tab',
      ({ tab, levelTitles, upToLevelFour, levelFive, sixthLevel }) => {
        mockHierarchyTitles([...levelTitles, 'Hamlet'])

        const handlers = renderWithHandlers({
          ...upToLevelFour,
          ...levelFive,
          ...sixthLevel,
          isSingleTenantMode: true,
        })
        fireEvent.click(screen.getByRole('button', { name: 'Clear breadcrumb Lower Hamlet' }))

        // Re-selecting the level-5 location blanks the level-6 one below it.
        const levelFiveHandler =
          tab === 'administrative'
            ? handlers.setSelectedVillage
            : handlers.onDepartmentSubdivisionChange
        expect(levelFiveHandler).toHaveBeenCalledWith('501:501:riverside')
      }
    )

    it('re-selects the departmental village when its chip is clicked in single-tenant mode', () => {
      const [, departmental] = TABS
      mockHierarchyTitles([...departmental.levelTitles, 'Hamlet'])

      const handlers = renderWithHandlers({
        ...departmental.upToLevelFour,
        ...departmental.levelFive,
        ...departmental.sixthLevel,
        isSingleTenantMode: true,
      })
      fireEvent.click(screen.getByRole('button', { name: 'Breadcrumb: Lower Hamlet' }))

      expect(handlers.onDepartmentVillageChange).toHaveBeenCalledWith(LOWER_HAMLET)
    })
  })
})
