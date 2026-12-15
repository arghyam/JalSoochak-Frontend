import { useMemo, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { Button, Flex, Text, useMediaQuery } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { DateRangePicker } from '@/shared/components/common'
import type { DateRange, SearchableSelectOption } from '@/shared/components/common'
import { SearchLayout } from '@/shared/components/layout'
import { useLocationSearchQuery } from '../../services/query/use-location-search-query'
import { useLocationChildrenQuery } from '../../services/query/use-location-children-query'
import { useLocationHierarchyQuery } from '../../services/query/use-location-hierarchy-query'
import { computeTrailIndices } from '../../utils/trail-index'
import {
  sanitizeLocationLabel,
  slugify,
  toCapitalizedWords,
} from '../../utils/format-location-label'
import { parseStableLocationValue, toStableLocationValue } from '../../utils/stable-location-value'
import {
  localizeDepartmentHierarchyLabel,
  normalizeHierarchyLabel,
} from '../../utils/hierarchy-label'
import { useDashboardDefaultDateRange } from '../../utils/default-duration'
import { useLocationSearchAnalytics } from '../../hooks/use-location-search-analytics'
import { useOnboardedLocationOptions } from '../../hooks/use-onboarded-location-options'
import { isActiveTenantStatus } from '../../utils/central-dashboard-helpers'
import { hasHierarchyLevel } from '../../utils/location-hierarchy'
import type { HierarchyType } from '../../services/api/dashboard-api'
import type { TenantChildLocation } from '../../services/api/dashboard-api'

type DashboardFiltersProps = {
  filterTabIndex: number
  onTabChange: (index: number) => void
  onClear: () => void
  isAdvancedEnabled: boolean
  isDepartmentStateSelected: boolean
  emptyOptions: SearchableSelectOption[]
  selectedState: string
  selectedDistrict: string
  selectedBlock: string
  selectedGramPanchayat: string
  selectedVillage: string
  /** The LGD habitation, the optional sixth level. */
  selectedHabitation: string
  selectedScheme: string
  selectedDuration: DateRange | null
  durationDateFormat?: string
  selectedDepartmentState: string
  selectedDepartmentZone: string
  selectedDepartmentCircle: string
  selectedDepartmentDivision: string
  selectedDepartmentSubdivision: string
  selectedDepartmentVillage: string
  activeTrailIndex?: number | null
  districtOptions: SearchableSelectOption[]
  blockOptions: SearchableSelectOption[]
  gramPanchayatOptions: SearchableSelectOption[]
  villageOptions: SearchableSelectOption[]
  mockFilterStates?: SearchableSelectOption[]
  mockFilterSchemes?: SearchableSelectOption[]
  isSingleTenantMode?: boolean
  onStateChange: (value: string) => void
  onDistrictChange: (value: string) => void
  onBlockChange: (value: string) => void
  onGramPanchayatChange: (value: string) => void
  onHabitationChange: (value: string) => void
  setSelectedVillage: Dispatch<SetStateAction<string>>
  setSelectedScheme: Dispatch<SetStateAction<string>>
  setSelectedDuration: Dispatch<SetStateAction<DateRange | null>>
  onDepartmentStateChange: (value: string) => void
  onDepartmentZoneChange?: (value: string) => void
  onDepartmentCircleChange?: (value: string) => void
  onDepartmentDivisionChange?: (value: string) => void
  onDepartmentSubdivisionChange?: (value: string) => void
  onDepartmentVillageChange?: (value: string) => void
  setSelectedDepartmentZone?: Dispatch<SetStateAction<string>>
  setSelectedDepartmentCircle?: Dispatch<SetStateAction<string>>
  setSelectedDepartmentDivision?: Dispatch<SetStateAction<string>>
  setSelectedDepartmentSubdivision?: Dispatch<SetStateAction<string>>
  setSelectedDepartmentVillage?: Dispatch<SetStateAction<string>>
  onActiveTrailChange?: (trailIndex: number | null) => void
}

type LocationOption = SearchableSelectOption & {
  locationId?: number
  analyticsId?: number
}
const LOCATION_VALUE_SEPARATOR = ':'
const NO_LOCATION_OPTIONS: LocationOption[] = []
const sortByLabelAsc = <T extends { label: string }>(items: T[]): T[] =>
  [...items].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }))

const parseLocationId = (value: string): number | undefined => {
  if (!value) {
    return undefined
  }

  const idPrefix = value.split(LOCATION_VALUE_SEPARATOR, 1)[0]
  const parsedId = Number.parseInt(idPrefix, 10)
  return Number.isFinite(parsedId) ? parsedId : undefined
}

const findLocationOption = (
  options: LocationOption[],
  selectedValue: string
): LocationOption | undefined => {
  if (!selectedValue) {
    return undefined
  }

  const selectedId = parseLocationId(selectedValue)
  if (typeof selectedId === 'number') {
    return options.find((option) => option.locationId === selectedId)
  }

  return options.find(
    (option) => option.value === selectedValue || slugify(option.label) === selectedValue
  )
}

const mapLocationOptions = (locations: TenantChildLocation[] | undefined): LocationOption[] => {
  if (!locations?.length) {
    return []
  }

  const mappedOptions = locations.flatMap((location) => {
    if (typeof location.id !== 'number') {
      return []
    }

    const sanitizedTitle = sanitizeLocationLabel(location.title ?? '')
    const normalizedTitle = toCapitalizedWords(sanitizedTitle)
    if (!normalizedTitle) {
      return []
    }
    const slug = slugify(normalizedTitle)

    const locationId = location.id
    const analyticsId =
      typeof location.lgdCode === 'number' && Number.isFinite(location.lgdCode)
        ? location.lgdCode
        : locationId
    return {
      value: toStableLocationValue(locationId, analyticsId, slug),
      label: normalizedTitle,
      locationId,
      analyticsId,
    }
  })

  return sortByLabelAsc(mappedOptions)
}

export function DashboardFilters(props: DashboardFiltersProps) {
  const { t, i18n } = useTranslation('dashboard')
  // Index 0 is the administrative (LGD) hierarchy, 1 is departmental. The URL cannot say
  // which tab is open once its level params are cleared, so the search event is told.
  const reportSearchTerm = useLocationSearchAnalytics(
    props.filterTabIndex === 1 ? 'departmental' : 'administrative'
  )
  const [isVeryCompactFilters] = useMediaQuery('(max-width: 569px)')
  const [isXsFilters] = useMediaQuery('(max-width: 479px)')
  const [isBelowLgFilters] = useMediaQuery('(max-width: 991.98px)')
  const {
    filterTabIndex,
    onTabChange,
    onClear,
    selectedState,
    selectedDistrict,
    selectedBlock,
    selectedGramPanchayat,
    selectedVillage,
    selectedHabitation,
    activeTrailIndex,
    selectedDuration,
    durationDateFormat,
    districtOptions,
    blockOptions,
    gramPanchayatOptions,
    villageOptions,
    onStateChange,
    onDistrictChange,
    onBlockChange,
    onGramPanchayatChange,
    onHabitationChange,
    setSelectedVillage,
    onActiveTrailChange,
    setSelectedDuration,
    selectedDepartmentState,
    selectedDepartmentZone,
    selectedDepartmentCircle,
    selectedDepartmentDivision,
    selectedDepartmentSubdivision,
    selectedDepartmentVillage,
    onDepartmentStateChange,
    onDepartmentZoneChange,
    onDepartmentCircleChange,
    onDepartmentDivisionChange,
    onDepartmentSubdivisionChange,
    onDepartmentVillageChange,
    setSelectedDepartmentZone,
    setSelectedDepartmentCircle,
    setSelectedDepartmentDivision,
    setSelectedDepartmentSubdivision,
    setSelectedDepartmentVillage,
    isSingleTenantMode = false,
  } = props

  const defaultDuration = useDashboardDefaultDateRange()
  const durationMaxDate = defaultDuration.endDate
  const [isBreadcrumbPanelOpen, setIsBreadcrumbPanelOpen] = useState(false)
  const [manualSearchResetCounter, setManualSearchResetCounter] = useState(0)
  const { data: locationSearchData } = useLocationSearchQuery({
    enabled: isBreadcrumbPanelOpen,
  })
  // Only ACTIVE tenants are selectable — non-ACTIVE tenants must not be reachable via filters.
  const breadcrumbStateOptions = (locationSearchData?.states ?? []).filter((option) =>
    isActiveTenantStatus(option.status)
  )
  const totalStatesCount = breadcrumbStateOptions.length
  const hierarchyType: HierarchyType = filterTabIndex === 0 ? 'LGD' : 'DEPARTMENT'
  const isDepartmentTab = hierarchyType === 'DEPARTMENT'
  const activeSelectedState =
    isDepartmentTab && selectedDepartmentState ? selectedDepartmentState : selectedState
  const activeSelectedTenantValue =
    isDepartmentTab && selectedDepartmentState
      ? (parseStableLocationValue(selectedDepartmentState).lastSegment ?? selectedDepartmentState)
      : selectedState
  const selectedTenant = breadcrumbStateOptions.find(
    (option) => option.value === activeSelectedTenantValue
  )
  const activeSelectedDistrict = isDepartmentTab ? selectedDepartmentZone : selectedDistrict
  const activeSelectedBlock = isDepartmentTab ? selectedDepartmentCircle : selectedBlock
  const activeSelectedGramPanchayat = isDepartmentTab
    ? selectedDepartmentDivision
    : selectedGramPanchayat
  const activeSelectedVillage = isDepartmentTab ? selectedDepartmentSubdivision : selectedVillage
  // The optional sixth level: the departmental village or the LGD habitation.
  const activeSelectedSixthLevel = isDepartmentTab ? selectedDepartmentVillage : selectedHabitation
  const { data: rootLocationsData } = useLocationChildrenQuery({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    tenantCode: selectedTenant?.tenantCode,
    enabled: Boolean(selectedTenant?.tenantId),
  })
  const rootLevelOptions = useMemo(
    () => mapLocationOptions(rootLocationsData?.data),
    [rootLocationsData?.data]
  )
  const selectedRootOption = findLocationOption(rootLevelOptions, activeSelectedState)
  const isRootStateLevel = Boolean(activeSelectedState) && Boolean(selectedRootOption)
  const districtParentId = isRootStateLevel ? selectedRootOption?.locationId : undefined
  const { data: districtLocationsData } = useLocationChildrenQuery({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: districtParentId,
    tenantCode: selectedTenant?.tenantCode,
    enabled: Boolean(selectedTenant?.tenantId && districtParentId),
  })
  const districtLocationOptions = useMemo(() => {
    if (isRootStateLevel) {
      return mapLocationOptions(districtLocationsData?.data)
    }

    // Some tenants return districts directly at parentId=0 instead of returning state first.
    return rootLevelOptions
  }, [districtLocationsData?.data, isRootStateLevel, rootLevelOptions])
  // Phased rollout: only onboarded children are selectable at each level below the state.
  const { options: districtApiOptions } = useOnboardedLocationOptions({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: districtParentId,
    options: districtLocationOptions,
  })
  const selectedDistrictOption = findLocationOption(districtApiOptions, activeSelectedDistrict)
  const selectedDistrictId =
    parseLocationId(activeSelectedDistrict) ?? selectedDistrictOption?.locationId
  const { data: blockLocationsData } = useLocationChildrenQuery({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: selectedDistrictId,
    tenantCode: selectedTenant?.tenantCode,
    enabled: Boolean(selectedTenant?.tenantId && selectedDistrictId),
  })
  const blockLocationOptions = useMemo(
    () => mapLocationOptions(blockLocationsData?.data),
    [blockLocationsData?.data]
  )
  const { options: blockApiOptions } = useOnboardedLocationOptions({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: selectedDistrictId,
    options: blockLocationOptions,
  })
  const selectedBlockOption = findLocationOption(blockApiOptions, activeSelectedBlock)
  const selectedBlockId = parseLocationId(activeSelectedBlock) ?? selectedBlockOption?.locationId
  const { data: gramPanchayatLocationsData } = useLocationChildrenQuery({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: selectedBlockId,
    tenantCode: selectedTenant?.tenantCode,
    enabled: Boolean(selectedTenant?.tenantId && selectedBlockId),
  })
  const gramPanchayatLocationOptions = useMemo(
    () => mapLocationOptions(gramPanchayatLocationsData?.data),
    [gramPanchayatLocationsData?.data]
  )
  const { options: gramPanchayatApiOptions } = useOnboardedLocationOptions({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: selectedBlockId,
    options: gramPanchayatLocationOptions,
  })
  const selectedGramPanchayatOption = findLocationOption(
    gramPanchayatApiOptions,
    activeSelectedGramPanchayat
  )
  const selectedGramPanchayatId =
    parseLocationId(activeSelectedGramPanchayat) ?? selectedGramPanchayatOption?.locationId
  const { data: villageLocationsData } = useLocationChildrenQuery({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: selectedGramPanchayatId,
    tenantCode: selectedTenant?.tenantCode,
    enabled: Boolean(selectedTenant?.tenantId && selectedGramPanchayatId),
  })
  const villageLocationOptions = useMemo(
    () => mapLocationOptions(villageLocationsData?.data),
    [villageLocationsData?.data]
  )
  const { options: villageApiOptions } = useOnboardedLocationOptions({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: selectedGramPanchayatId,
    options: villageLocationOptions,
  })
  const hasSelectedTenant = Boolean(selectedTenant?.tenantId)
  const resolvedDistrictOptions = hasSelectedTenant
    ? districtApiOptions
    : districtApiOptions.length > 0
      ? districtApiOptions
      : districtOptions
  const resolvedBlockOptions = hasSelectedTenant
    ? blockApiOptions
    : blockApiOptions.length > 0
      ? blockApiOptions
      : blockOptions
  const resolvedGramPanchayatOptions = hasSelectedTenant
    ? gramPanchayatApiOptions
    : gramPanchayatApiOptions.length > 0
      ? gramPanchayatApiOptions
      : gramPanchayatOptions
  const resolvedVillageOptions = hasSelectedTenant
    ? villageApiOptions
    : villageApiOptions.length > 0
      ? villageApiOptions
      : villageOptions
  const { data: locationHierarchyData } = useLocationHierarchyQuery({
    tenantId: selectedTenant?.tenantId,
    tenantCode: selectedTenant?.tenantCode,
    hierarchyType,
    enabled: Boolean(selectedTenant?.tenantId),
  })
  const hierarchyLevels = locationHierarchyData?.data?.levels ?? []
  const hierarchyLabelByLevel = hierarchyLevels.reduce<Record<number, string>>((acc, item) => {
    const levelNumber = typeof item.level === 'number' ? item.level : undefined
    const levelTitle = toCapitalizedWords(item.levelName?.[0]?.title?.trim() ?? '')
    if (!levelNumber || !levelTitle) {
      return acc
    }
    acc[levelNumber] = levelTitle
    return acc
  }, {})
  // The sixth slot shows only once the hierarchy is known to have a level 6, so a five-level
  // tenant sees no change and makes no extra calls.
  const hasSixthLevel = hasHierarchyLevel(locationHierarchyData, 6) === true
  const sixthLevelParentId = hasSixthLevel
    ? (parseLocationId(activeSelectedVillage) ??
      findLocationOption(villageApiOptions, activeSelectedVillage)?.locationId)
    : undefined
  const { data: sixthLevelLocationsData } = useLocationChildrenQuery({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: sixthLevelParentId,
    tenantCode: selectedTenant?.tenantCode,
    enabled: Boolean(selectedTenant?.tenantId && sixthLevelParentId),
  })
  const sixthLevelLocationOptions = useMemo(
    () => mapLocationOptions(sixthLevelLocationsData?.data),
    [sixthLevelLocationsData?.data]
  )
  const { options: sixthLevelOptions } = useOnboardedLocationOptions({
    tenantId: selectedTenant?.tenantId,
    hierarchyType,
    parentId: sixthLevelParentId,
    // Without a parent the children query's key is the root list's, so its data isn't ours.
    options: sixthLevelParentId ? sixthLevelLocationOptions : NO_LOCATION_OPTIONS,
  })
  const visibleSixthLevelSelection = hasSixthLevel ? activeSelectedSixthLevel : ''
  const toPluralLabel = (value: string): string => {
    const localized = localizeDepartmentHierarchyLabel(value, 'plural', i18n, t)
    if (localized !== value) {
      return localized
    }
    const normalized = normalizeHierarchyLabel(value)
    if (normalized === 'state') return 'States'
    if (normalized === 'district') return 'Districts'
    if (normalized === 'block') return 'Blocks'
    if (normalized === 'panchayat') return 'Panchayats'
    if (normalized === 'village') return 'Villages'
    if (normalized === 'sub division' || normalized === 'subdivision') return 'Sub Divisions'
    if (value.endsWith('s')) return value
    return `${value}s`
  }
  // A tenant's own level title is singular and needs pluralizing. The translated fallbacks are
  // already plural, and appending an `s` would corrupt them (e.g. `बसावटें`).
  const toLevelPanelLabel = (level: number, translatedPluralFallback: string): string => {
    const hierarchyTitle = hierarchyLabelByLevel[level]
    return hierarchyTitle ? toPluralLabel(hierarchyTitle) : translatedPluralFallback
  }
  const stateLabel = toLevelPanelLabel(1, t('filters.options.states', 'States'))
  const districtLabel = toLevelPanelLabel(2, t('filters.options.districts', 'Districts'))
  const blockLabel = toLevelPanelLabel(3, t('filters.options.blocks', 'Blocks'))
  const gramPanchayatLabel = toLevelPanelLabel(
    4,
    t('filters.options.gramPanchayats', 'Gram Panchayats')
  )
  const villageLabel = toLevelPanelLabel(5, t('filters.options.villages', 'Villages'))
  const sixthLevelLabel = toLevelPanelLabel(
    6,
    isDepartmentTab
      ? t('filters.options.villages', 'Villages')
      : t('filters.options.habitations', 'Habitations')
  )
  // Singular per-level names shown as a caption under each breadcrumb chip.
  // Prefers tenant-specific hierarchy titles (API) and falls back to the shared
  // `filters.searchBy.*` i18n keys, which exist in all three locales.
  const singularLevelLabels = isDepartmentTab
    ? [
        hierarchyLabelByLevel[1] ?? t('filters.searchBy.stateUt', 'State/UT'),
        hierarchyLabelByLevel[2] ?? t('filters.searchBy.zone', 'Zone'),
        hierarchyLabelByLevel[3] ?? t('filters.searchBy.circle', 'Circle'),
        hierarchyLabelByLevel[4] ?? t('filters.searchBy.division', 'Division'),
        hierarchyLabelByLevel[5] ?? t('filters.searchBy.subDivision', 'Sub Division'),
        hierarchyLabelByLevel[6] ?? t('filters.searchBy.village', 'Village'),
      ]
    : [
        hierarchyLabelByLevel[1] ?? t('filters.searchBy.stateUt', 'State/UT'),
        hierarchyLabelByLevel[2] ?? t('filters.searchBy.district', 'District'),
        hierarchyLabelByLevel[3] ?? t('filters.searchBy.block', 'Block'),
        hierarchyLabelByLevel[4] ?? t('filters.searchBy.gramPanchayat', 'Gram Panchayat'),
        hierarchyLabelByLevel[5] ?? t('filters.searchBy.village', 'Village'),
        hierarchyLabelByLevel[6] ?? t('filters.searchBy.habitation', 'Habitation'),
      ]
  const findLabel = (value: string, options: SearchableSelectOption[]): string | null => {
    if (!value) return null
    const selectedId = parseLocationId(value)
    return (
      options.find((option) => {
        if (option.value === value || slugify(option.label) === value) {
          return true
        }

        if (typeof selectedId === 'number') {
          return parseLocationId(option.value) === selectedId
        }

        return false
      })?.label ?? null
    )
  }
  const fullSelectionTrail = [
    {
      label: findLabel(activeSelectedState, breadcrumbStateOptions),
      level: singularLevelLabels[0],
    },
    {
      label: findLabel(activeSelectedDistrict, resolvedDistrictOptions),
      level: singularLevelLabels[1],
    },
    { label: findLabel(activeSelectedBlock, resolvedBlockOptions), level: singularLevelLabels[2] },
    {
      label: findLabel(activeSelectedGramPanchayat, resolvedGramPanchayatOptions),
      level: singularLevelLabels[3],
    },
    {
      label: findLabel(activeSelectedVillage, resolvedVillageOptions),
      level: singularLevelLabels[4],
    },
    {
      label: findLabel(visibleSixthLevelSelection, sixthLevelOptions),
      level: singularLevelLabels[5],
    },
  ]

  // In single-tenant mode, drop the state entry (index 0) before filtering so a
  // temporarily-missing state label cannot cause the district chip to be removed.
  // Labels and level captions are sliced/filtered together to keep indices aligned.
  const visibleSelectionEntries = (
    isSingleTenantMode ? fullSelectionTrail.slice(1) : fullSelectionTrail
  ).filter((entry): entry is { label: string; level: string } => Boolean(entry.label))
  const selectionTrail = visibleSelectionEntries.map((entry) => entry.label)
  const selectionTrailLevels = visibleSelectionEntries.map((entry) => entry.level)
  const selectionResetKey = [
    filterTabIndex,
    activeSelectedState,
    activeSelectedDistrict,
    activeSelectedBlock,
    activeSelectedGramPanchayat,
    activeSelectedVillage,
    visibleSixthLevelSelection,
  ].join('|')
  const searchResetTrigger = `${selectionResetKey}|manual:${manualSearchResetCounter}`

  const hasHierarchySelection = selectionTrail.length > 0
  const hasActiveFilters = hasHierarchySelection || Boolean(selectedDuration)
  const clearButtonHoverStyles = hasActiveFilters
    ? { textDecoration: 'underline', textDecorationColor: 'neutral.400' }
    : { textDecoration: 'none' }

  const trailSelectionValues = [
    activeSelectedState,
    activeSelectedDistrict,
    activeSelectedBlock,
    activeSelectedGramPanchayat,
    activeSelectedVillage,
    visibleSixthLevelSelection,
  ] as const
  const { effectiveTrailIndex: computedTrailIndex } = computeTrailIndices(
    trailSelectionValues,
    isDepartmentTab ? null : activeTrailIndex
  )
  // Selection-level flags always use the raw computed index (state IS selected in single-tenant mode)
  const hasSelectedState = computedTrailIndex >= 0 && Boolean(activeSelectedState)
  const hasSelectedDistrict = computedTrailIndex >= 1 && Boolean(activeSelectedDistrict)
  const hasSelectedBlock = computedTrailIndex >= 2 && Boolean(activeSelectedBlock)
  const hasSelectedGramPanchayat = computedTrailIndex >= 3 && Boolean(activeSelectedGramPanchayat)
  const hasSelectedVillage = computedTrailIndex >= 4 && Boolean(activeSelectedVillage)
  const isSixthLevelPanel = hasSixthLevel && hasSelectedVillage
  // In single-tenant mode, offset the active chip index by -1 to match the sliced trail (no state chip)
  const effectiveTrailIndex = isSingleTenantMode
    ? Math.max(-1, computedTrailIndex - 1)
    : computedTrailIndex
  const searchByLabel = (() => {
    if (isDepartmentTab) {
      if (isSixthLevelPanel) return t('filters.searchBy.village', 'Village')
      if (hasSelectedGramPanchayat) return t('filters.searchBy.subDivision', 'Sub Division')
      if (hasSelectedBlock) return t('filters.searchBy.division', 'Division')
      if (hasSelectedDistrict) return t('filters.searchBy.circle', 'Circle')
      if (hasSelectedState) return t('filters.searchBy.zone', 'Zone')
      return t('filters.searchBy.stateUt', 'State/UT')
    }

    if (isSixthLevelPanel) return t('filters.searchBy.habitation', 'Habitation')
    if (hasSelectedGramPanchayat) return t('filters.searchBy.village', 'Village')
    if (hasSelectedBlock) return t('filters.searchBy.gramPanchayat', 'Gram Panchayat')
    if (hasSelectedDistrict) return t('filters.searchBy.block', 'Block')
    if (hasSelectedState) return t('filters.searchBy.district', 'District')
    return t('filters.searchBy.stateUt', 'State/UT')
  })()
  const dynamicSearchPlaceholder = t('filters.searchBy.label', {
    label: searchByLabel,
    defaultValue: `Search by ${searchByLabel}`,
  })
  const getNoOptionsText = (label: string): string =>
    t('searchLayout.noOptionsFound', {
      label: label.toLowerCase(),
      defaultValue: `No ${label.toLowerCase()} found`,
    })

  // In single-tenant mode, prevent state changes (users cannot select a different state/tenant)
  const wrappedOnStateChange = isSingleTenantMode ? () => {} : onStateChange
  const wrappedOnDepartmentStateChange = isSingleTenantMode ? () => {} : onDepartmentStateChange

  const rootSelectionHandler = isDepartmentTab
    ? wrappedOnDepartmentStateChange
    : wrappedOnStateChange
  const districtSelectionHandler = isDepartmentTab
    ? (onDepartmentZoneChange ??
      ((value: string) => {
        setSelectedDepartmentZone?.(value)
        setSelectedDepartmentCircle?.('')
        setSelectedDepartmentDivision?.('')
        setSelectedDepartmentSubdivision?.('')
        setSelectedDepartmentVillage?.('')
      }))
    : onDistrictChange
  const blockSelectionHandler = isDepartmentTab
    ? (onDepartmentCircleChange ??
      ((value: string) => {
        setSelectedDepartmentCircle?.(value)
        setSelectedDepartmentDivision?.('')
        setSelectedDepartmentSubdivision?.('')
        setSelectedDepartmentVillage?.('')
      }))
    : onBlockChange
  const gramPanchayatSelectionHandler = isDepartmentTab
    ? (onDepartmentDivisionChange ??
      ((value: string) => {
        setSelectedDepartmentDivision?.(value)
        setSelectedDepartmentSubdivision?.('')
        setSelectedDepartmentVillage?.('')
      }))
    : onGramPanchayatChange
  const villageSelectionHandler = isDepartmentTab
    ? (onDepartmentSubdivisionChange ??
      ((value: string) => {
        setSelectedDepartmentSubdivision?.(value)
        setSelectedDepartmentVillage?.('')
      }))
    : setSelectedVillage
  const sixthLevelSelectionHandler = isDepartmentTab
    ? (onDepartmentVillageChange ??
      ((value: string) => {
        setSelectedDepartmentVillage?.(value)
      }))
    : onHabitationChange
  const shallowerPanelConfig = hasSelectedGramPanchayat
    ? {
        options: resolvedVillageOptions,
        label: villageLabel,
        totalCount: resolvedVillageOptions.length,
        noOptionsText: getNoOptionsText(villageLabel),
        onSelect: villageSelectionHandler,
      }
    : hasSelectedBlock
      ? {
          options: resolvedGramPanchayatOptions,
          label: gramPanchayatLabel,
          totalCount: resolvedGramPanchayatOptions.length,
          noOptionsText: getNoOptionsText(gramPanchayatLabel),
          onSelect: gramPanchayatSelectionHandler,
        }
      : hasSelectedDistrict
        ? {
            options: resolvedBlockOptions,
            label: blockLabel,
            totalCount: resolvedBlockOptions.length,
            noOptionsText: getNoOptionsText(blockLabel),
            onSelect: blockSelectionHandler,
          }
        : hasSelectedState
          ? {
              options: resolvedDistrictOptions,
              label: districtLabel,
              totalCount: resolvedDistrictOptions.length,
              noOptionsText: getNoOptionsText(districtLabel),
              onSelect: districtSelectionHandler,
            }
          : {
              options: breadcrumbStateOptions,
              label: stateLabel,
              totalCount: totalStatesCount,
              noOptionsText: getNoOptionsText(stateLabel),
              onSelect: rootSelectionHandler,
            }
  const breadcrumbPanelConfig = isSixthLevelPanel
    ? {
        options: sixthLevelOptions,
        label: sixthLevelLabel,
        totalCount: sixthLevelOptions.length,
        noOptionsText: getNoOptionsText(sixthLevelLabel),
        onSelect: sixthLevelSelectionHandler,
      }
    : shallowerPanelConfig
  // The panel closes once the deepest level the hierarchy has is picked.
  const shouldCloseOnOptionSelect = hasSixthLevel ? isSixthLevelPanel : hasSelectedGramPanchayat

  // The village chip drops a selected habitation, like every chip above it drops what's below.
  // Without one it only moves the active chip, so the village keeps its selected scheme.
  const selectVillageTrailEntry = (rawTrailIndex: number) => {
    if (activeSelectedSixthLevel) {
      villageSelectionHandler(activeSelectedVillage)
      return
    }

    onActiveTrailChange?.(rawTrailIndex)
  }

  const handleTrailSelect = (trailIndex: number) => {
    if (isDepartmentTab) {
      // In single-tenant mode the display trail starts at zone (state chip is hidden),
      // so display indices are offset by -1 relative to the raw hierarchy depth.
      // Re-applying the current value (instead of '') navigates to that level and only
      // clears deeper levels, matching the LGD single-tenant behaviour.
      if (isSingleTenantMode) {
        if (trailIndex < 0) {
          districtSelectionHandler('')
          return
        }

        if (trailIndex === 0) {
          districtSelectionHandler(activeSelectedDistrict)
          return
        }

        if (trailIndex === 1) {
          blockSelectionHandler(activeSelectedBlock)
          return
        }

        if (trailIndex === 2) {
          gramPanchayatSelectionHandler(activeSelectedGramPanchayat)
          return
        }

        if (trailIndex === 3) {
          villageSelectionHandler(activeSelectedVillage)
          return
        }

        if (trailIndex === 4) {
          sixthLevelSelectionHandler(activeSelectedSixthLevel)
          return
        }

        return
      }

      if (trailIndex < 0) {
        onDepartmentStateChange('')
        return
      }

      if (trailIndex === 0) {
        districtSelectionHandler('')
        return
      }

      if (trailIndex === 1) {
        blockSelectionHandler('')
        return
      }

      if (trailIndex === 2) {
        gramPanchayatSelectionHandler('')
        return
      }

      if (trailIndex === 3) {
        villageSelectionHandler('')
        return
      }

      if (trailIndex === 4) {
        sixthLevelSelectionHandler('')
        return
      }

      return
    }

    // In single-tenant mode the displayed trail starts at district (state chip is hidden).
    // Display indices: -1 = clear district, 0 = district, 1 = block, 2 = GP, 3 = village,
    // 4 = habitation
    // Do NOT use rootSelectionHandler here — it is a no-op in single-tenant mode.
    if (isSingleTenantMode) {
      if (trailIndex < 0) {
        districtSelectionHandler('')
        return
      }

      if (trailIndex === 0) {
        districtSelectionHandler(activeSelectedDistrict)
        return
      }

      if (trailIndex === 1) {
        blockSelectionHandler(activeSelectedBlock)
        return
      }

      if (trailIndex === 2) {
        gramPanchayatSelectionHandler(activeSelectedGramPanchayat)
        return
      }

      if (trailIndex === 3) {
        selectVillageTrailEntry(trailIndex + 1)
        return
      }

      onActiveTrailChange?.(trailIndex + 1)
      return
    }

    if (trailIndex < 0) {
      rootSelectionHandler('')
      return
    }

    if (trailIndex === 0) {
      rootSelectionHandler(activeSelectedState)
      return
    }

    if (trailIndex === 1) {
      districtSelectionHandler(activeSelectedDistrict)
      return
    }

    if (trailIndex === 2) {
      blockSelectionHandler(activeSelectedBlock)
      return
    }

    if (trailIndex === 3) {
      gramPanchayatSelectionHandler(activeSelectedGramPanchayat)
      return
    }

    if (trailIndex === 4) {
      selectVillageTrailEntry(trailIndex)
      return
    }

    onActiveTrailChange?.(trailIndex)
  }

  const handlePanelOpenChange = (isOpen: boolean) => {
    setIsBreadcrumbPanelOpen(isOpen)
  }
  const handleClear = () => {
    setManualSearchResetCounter((value) => value + 1)
    onClear()
  }

  return (
    <SearchLayout
      placeholder={dynamicSearchPlaceholder}
      onSearchTermChange={reportSearchTerm}
      resetSearchTrigger={searchResetTrigger}
      hideActionButton={true}
      selectionTrail={selectionTrail}
      selectionTrailLevels={selectionTrailLevels}
      activeTrailIndex={effectiveTrailIndex}
      hideRootBreadcrumb={isSingleTenantMode}
      breadcrumbPanelProps={{
        stateOptions: breadcrumbStateOptions,
        totalStatesCount,
        options: breadcrumbPanelConfig.options,
        optionsLabel: breadcrumbPanelConfig.label,
        totalOptionsCount: breadcrumbPanelConfig.totalCount,
        noOptionsText: breadcrumbPanelConfig.noOptionsText,
        onOptionSelect: breadcrumbPanelConfig.onSelect,
        closeOnOptionSelect: shouldCloseOnOptionSelect,
        onTrailSelect: handleTrailSelect,
        onPanelOpenChange: handlePanelOpenChange,
        showTabs: true,
        tabsDisabled: !hasSelectedState,
        activeTab: filterTabIndex,
        onTabChange,
      }}
      closedTrailSlot={
        isBelowLgFilters && hasActiveFilters ? (
          <Flex w="full" justify="flex-end">
            <Button
              variant="link"
              size="sm"
              whiteSpace="nowrap"
              onClick={handleClear}
              minW={0}
              isDisabled={!hasActiveFilters}
              _hover={clearButtonHoverStyles}
            >
              <Text textStyle="h10" fontWeight="600" color="neutral.500" fontSize="14px">
                {t('filters.clear', 'Clear')}
              </Text>
            </Button>
          </Flex>
        ) : null
      }
      filterSlot={
        <Flex align="center" gap={{ base: 2, lg: 3 }} wrap="nowrap" minW={0}>
          <DateRangePicker
            value={selectedDuration}
            onChange={setSelectedDuration}
            dateFormat={durationDateFormat}
            maxDate={durationMaxDate}
            defaultRange={defaultDuration}
            placeholder={t('filters.duration', 'Duration')}
            width={isBelowLgFilters ? '32px' : '206px'}
            height="32px"
            borderRadius="4px"
            fontSize={isVeryCompactFilters ? '11px' : 'sm'}
            textColor="neutral.400"
            borderColor="neutral.400"
            disabled={false}
            isFilter={true}
            iconOnly={isBelowLgFilters}
            iconAriaLabel={t('filters.duration', 'Duration')}
            popoverPlacement="bottom-end"
          />
          {!isBelowLgFilters ? (
            <Button
              variant="link"
              size="sm"
              whiteSpace="nowrap"
              onClick={handleClear}
              minW={0}
              isDisabled={!hasActiveFilters}
              _hover={clearButtonHoverStyles}
            >
              <Text
                textStyle="h10"
                fontWeight="600"
                color="neutral.500"
                fontSize={isVeryCompactFilters ? '11px' : '14px'}
              >
                {isXsFilters
                  ? t('filters.clear', 'Clear')
                  : t('filters.clearAll', 'Clear all filters')}
              </Text>
            </Button>
          ) : null}
        </Flex>
      }
    />
  )
}
