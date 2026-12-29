import type {
  AverageSchemeRegularityResponse,
  AverageWaterSupplyPerRegionResponse,
  EntityPerformance,
  NationalDashboardResponse,
  PumpOperatorPerformanceData,
  ReadingSubmissionStatusData,
  ReadingSubmissionRateResponse,
  SchemePerformanceResponse,
  SchemeRegularityPeriodicResponse,
  SubmissionStatusResponse,
  TenantBoundaryResponse,
  GeoJsonGeometry,
  WaterQuantityPeriodicResponse,
  WaterSupplyOutageData,
  WaterQuantityRegionWiseResponse,
} from '../types'
import {
  getLocationTitleFromLookup,
  type LocationTitleLookup,
} from '../services/query/location-title-lookup'
import { slugify, toCapitalizedWords } from './format-location-label'
import { sortSchemeStatusCounts } from '@/shared/constants/scheme-status'
import type { SchemeStatusCount } from '@/shared/constants/scheme-status'
import { countInclusiveDays } from '@/shared/utils/date-format'

const DEFAULT_DAYS_IN_RANGE = 30
const MILLION_LITERS = 1_000_000
export const DEFAULT_PERSONS_PER_HOUSEHOLD = 5
export const DEFAULT_LITERS_PER_PERSON_PER_DAY = 50

const isFiniteNumber = (value: number) => Number.isFinite(value)

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const getChildRegionAchievedFhtcCount = (
  region: AverageWaterSupplyPerRegionResponse['childRegions'][number]
) => region.totalAchievedFhtcCount ?? 0

const getNationalAchievedFhtcCount = (
  state: NationalDashboardResponse['stateWiseQuantityPerformance'][number]
) => state.totalAchievedFhtcCount ?? state.totalFhtcCount ?? state.totalHouseholdCount ?? 0

const getLadderLevelId = (
  ladder: SchemePerformanceResponse['topSchemes'][number]['lgdLadder'],
  level: number | null | undefined
) => {
  if (typeof level !== 'number' || !Number.isFinite(level)) {
    return undefined
  }

  const ladderKey = `level_${level}` as keyof NonNullable<typeof ladder>
  return ladder?.[ladderKey] ?? undefined
}

const parseIsoDate = (value?: string) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null
  }

  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

const resolveMetricDaysInRange = (startDate?: string, endDate?: string) =>
  parseIsoDate(startDate) && parseIsoDate(endDate) ? resolveDaysInRange(0, startDate, endDate) : 0

export const resolveDaysInRange = (
  daysInRange?: number,
  startDate?: string,
  endDate?: string
): number => {
  if (typeof daysInRange === 'number' && daysInRange > 0) {
    return daysInRange
  }

  if (startDate && endDate && parseIsoDate(startDate) && parseIsoDate(endDate)) {
    const inclusiveDays = countInclusiveDays(startDate, endDate)
    if (inclusiveDays > 0) {
      return inclusiveDays
    }
  }

  return DEFAULT_DAYS_IN_RANGE
}

export const getPreviousPeriodRange = (startDate: string, endDate: string) => {
  const start = parseIsoDate(startDate)
  const end = parseIsoDate(endDate)
  const daysInRange = resolveDaysInRange(undefined, startDate, endDate)

  if (!start || !end) {
    const today = new Date()
    const currentEnd = new Date(today)
    currentEnd.setDate(today.getDate() - 1)
    const currentStart = new Date(currentEnd)
    currentStart.setDate(currentEnd.getDate() - (daysInRange - 1))
    const previousEnd = new Date(currentStart)
    previousEnd.setDate(currentStart.getDate() - 1)
    const previousStart = new Date(previousEnd)
    previousStart.setDate(previousEnd.getDate() - (daysInRange - 1))

    return {
      startDate: `${previousStart.getFullYear()}-${String(previousStart.getMonth() + 1).padStart(2, '0')}-${String(previousStart.getDate()).padStart(2, '0')}`,
      endDate: `${previousEnd.getFullYear()}-${String(previousEnd.getMonth() + 1).padStart(2, '0')}-${String(previousEnd.getDate()).padStart(2, '0')}`,
    }
  }

  const previousEnd = new Date(start)
  previousEnd.setDate(start.getDate() - 1)
  const previousStart = new Date(previousEnd)
  previousStart.setDate(previousEnd.getDate() - (daysInRange - 1))

  const toIsoDate = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

  return {
    startDate: toIsoDate(previousStart),
    endDate: toIsoDate(previousEnd),
  }
}

export const calculateQuantityMld = (
  totalWaterSuppliedLiters: number,
  daysInRange: number
): number => {
  if (
    !isFiniteNumber(totalWaterSuppliedLiters) ||
    totalWaterSuppliedLiters <= 0 ||
    daysInRange <= 0
  ) {
    return 0
  }

  return Number((totalWaterSuppliedLiters / daysInRange / MILLION_LITERS).toFixed(2))
}

/**
 * LPCD = litres / (totalSuppliedFhtcDays × P). `totalSuppliedFhtcDays` already sums each
 * supplying scheme's achieved FHTC over its supply days, so it is not multiplied by days again.
 */
export const calculateQuantityLpcd = (
  totalWaterSuppliedLiters: number,
  totalSuppliedFhtcDays: number,
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD
): number => {
  if (
    !isFiniteNumber(totalWaterSuppliedLiters) ||
    !isFiniteNumber(totalSuppliedFhtcDays) ||
    !isFiniteNumber(averagePersonsPerHousehold) ||
    totalWaterSuppliedLiters <= 0 ||
    totalSuppliedFhtcDays <= 0 ||
    averagePersonsPerHousehold <= 0
  ) {
    return 0
  }

  return Number(
    (totalWaterSuppliedLiters / (totalSuppliedFhtcDays * averagePersonsPerHousehold)).toFixed(1)
  )
}

export const calculateDemandMld = (
  servedConnectionCount: number,
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD,
  litersPerPersonPerDay = DEFAULT_LITERS_PER_PERSON_PER_DAY
): number => {
  if (
    !isFiniteNumber(servedConnectionCount) ||
    !isFiniteNumber(averagePersonsPerHousehold) ||
    !isFiniteNumber(litersPerPersonPerDay) ||
    servedConnectionCount <= 0 ||
    averagePersonsPerHousehold <= 0 ||
    litersPerPersonPerDay <= 0
  ) {
    return 0
  }

  return Number(
    (
      (servedConnectionCount * averagePersonsPerHousehold * litersPerPersonPerDay) /
      MILLION_LITERS
    ).toFixed(2)
  )
}

export const calculateAverageRegularityPercent = (
  regularSchemeCount: number,
  schemeCount: number
): number => {
  if (
    !isFiniteNumber(regularSchemeCount) ||
    !isFiniteNumber(schemeCount) ||
    regularSchemeCount < 0 ||
    schemeCount <= 0
  ) {
    return 0
  }

  return Number(clamp((regularSchemeCount / schemeCount) * 100, 0, 100).toFixed(1))
}

export const calculateReadingSubmissionRatePercent = (
  totalSubmissionDays: number,
  schemeCount: number,
  daysInRange: number
): number => {
  if (
    !isFiniteNumber(totalSubmissionDays) ||
    !isFiniteNumber(schemeCount) ||
    totalSubmissionDays <= 0 ||
    schemeCount <= 0 ||
    daysInRange <= 0
  ) {
    return 0
  }

  return Number(clamp((totalSubmissionDays / (schemeCount * daysInRange)) * 100, 0, 100).toFixed(1))
}

const sumWaterSupplyField = (
  response: AverageWaterSupplyPerRegionResponse | undefined,
  field: 'totalWaterSuppliedLiters' | 'totalSuppliedFhtcDays'
) => {
  if (!response) {
    return 0
  }

  if (response.currentRegion) {
    if (field === 'totalWaterSuppliedLiters') {
      return response.currentRegion.totalWaterSuppliedLiters ?? 0
    }
    if (response.currentRegion.totalSuppliedFhtcDays != null) {
      return response.currentRegion.totalSuppliedFhtcDays
    }
    // totalSuppliedFhtcDays absent — fall through to childRegions aggregation
  }

  if (response.childRegions?.length) {
    return response.childRegions.reduce((total, region) => total + (region[field] ?? 0), 0)
  }

  // Scheme rows carry no totalSuppliedFhtcDays, so they only contribute litres.
  if (field !== 'totalWaterSuppliedLiters' || !response.schemes?.length) {
    return 0
  }

  return response.schemes.reduce(
    (total, scheme) => total + (scheme.totalWaterSuppliedLiters ?? 0),
    0
  )
}

export const hasWaterSupplyData = (response: AverageWaterSupplyPerRegionResponse | undefined) =>
  sumWaterSupplyField(response, 'totalWaterSuppliedLiters') > 0

export const getWaterSupplyKpis = (
  response: AverageWaterSupplyPerRegionResponse | undefined,
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD
) => {
  if (!response) {
    return { quantityMld: 0, quantityLpcd: 0 }
  }

  const daysInRange = resolveDaysInRange(response.daysInRange, response.startDate, response.endDate)
  const totalWaterSuppliedLiters = sumWaterSupplyField(response, 'totalWaterSuppliedLiters')
  const totalSuppliedFhtcDays = sumWaterSupplyField(response, 'totalSuppliedFhtcDays')

  return {
    quantityMld: calculateQuantityMld(totalWaterSuppliedLiters, daysInRange),
    quantityLpcd: calculateQuantityLpcd(
      totalWaterSuppliedLiters,
      totalSuppliedFhtcDays,
      averagePersonsPerHousehold
    ),
  }
}

export const getWaterSupplyKpisFromNationalDashboard = (
  response: NationalDashboardResponse | undefined,
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD
) => {
  if (!response?.stateWiseQuantityPerformance?.length) {
    return { quantityMld: 0, quantityLpcd: 0 }
  }

  const daysInRange = resolveDaysInRange(response.daysInRange, response.startDate, response.endDate)
  const totals = response.stateWiseQuantityPerformance.reduce(
    (acc, state) => ({
      totalWaterSuppliedLiters:
        acc.totalWaterSuppliedLiters + (state.totalWaterSuppliedLiters ?? 0),
      totalSuppliedFhtcDays: acc.totalSuppliedFhtcDays + (state.totalSuppliedFhtcDays ?? 0),
    }),
    { totalWaterSuppliedLiters: 0, totalSuppliedFhtcDays: 0 }
  )

  return {
    quantityMld: calculateQuantityMld(totals.totalWaterSuppliedLiters, daysInRange),
    quantityLpcd: calculateQuantityLpcd(
      totals.totalWaterSuppliedLiters,
      totals.totalSuppliedFhtcDays,
      averagePersonsPerHousehold
    ),
  }
}

export const getRegularityKpi = (response: AverageSchemeRegularityResponse | undefined) => {
  if (!response) {
    return 0
  }

  if (response.childRegions?.length) {
    const valid = response.childRegions.filter((r) => Number.isFinite(r.averageRegularity))
    if (!valid.length) {
      return 0
    }
    const sum = valid.reduce((acc, r) => acc + r.averageRegularity, 0)
    return clamp((sum / valid.length) * 100, 0, 100)
  }

  if (Number.isFinite(response.averageRegularity)) {
    return clamp(response.averageRegularity * 100, 0, 100)
  }

  return 0
}

export const getRegularityKpiFromNationalDashboard = (
  response: NationalDashboardResponse | undefined
) => {
  if (!response?.stateWiseRegularity?.length) {
    return 0
  }

  const validStates = response.stateWiseRegularity.filter((state) =>
    Number.isFinite(state.averageRegularity)
  )
  if (!validStates.length) {
    return 0
  }

  const sum = validStates.reduce((acc, state) => acc + state.averageRegularity, 0)
  return clamp((sum / validStates.length) * 100, 0, 100)
}

export const getWaterSupplyKpisFromPeriodic = (
  schemeQuantityResponse: SchemeRegularityPeriodicResponse | undefined,
  waterQuantityResponse: WaterQuantityPeriodicResponse | undefined,
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD
) => {
  if (!schemeQuantityResponse?.metrics?.length) {
    return { quantityMld: 0, quantityLpcd: 0 }
  }

  // Sum totalWaterQuantity from scheme-regularity/periodic metrics
  let totalWaterSuppliedLiters = 0
  let totalDays = 0

  for (const metric of schemeQuantityResponse.metrics) {
    const metricDays = resolveMetricDaysInRange(metric.periodStartDate, metric.periodEndDate)
    const waterQuantity = Number(metric.totalWaterQuantity ?? 0)

    if (!isFiniteNumber(waterQuantity) || metricDays <= 0) {
      continue
    }

    totalWaterSuppliedLiters += waterQuantity
    totalDays += metricDays
  }

  if (totalDays <= 0) {
    return { quantityMld: 0, quantityLpcd: 0 }
  }

  // Sum totalSuppliedFhtcDays from water-quantity/periodic metrics (valid periods only)
  let totalSuppliedFhtcDays = 0

  for (const metric of waterQuantityResponse?.metrics ?? []) {
    const metricDays = resolveMetricDaysInRange(metric.periodStartDate, metric.periodEndDate)
    const suppliedFhtcDays = Number(metric.totalSuppliedFhtcDays ?? 0)

    if (!isFiniteNumber(suppliedFhtcDays) || metricDays <= 0) {
      continue
    }

    totalSuppliedFhtcDays += suppliedFhtcDays
  }

  return {
    quantityMld: calculateQuantityMld(totalWaterSuppliedLiters, totalDays),
    quantityLpcd: calculateQuantityLpcd(
      totalWaterSuppliedLiters,
      totalSuppliedFhtcDays,
      averagePersonsPerHousehold
    ),
  }
}

export const getRegularityKpiFromPeriodic = (
  response: SchemeRegularityPeriodicResponse | undefined
) => {
  if (!response?.metrics?.length) {
    return 0
  }

  const sum = response.metrics.reduce((acc, m) => {
    const value = Number(m.averageRegularity ?? 0)
    return acc + (isFiniteNumber(value) ? value : 0)
  }, 0)
  const averageRegularity = sum / response.metrics.length

  // Periodic payloads can arrive as either a ratio (0..1) or a percent (0..100).
  const normalizedPercent = averageRegularity <= 1 ? averageRegularity * 100 : averageRegularity

  return clamp(normalizedPercent, 0, 100)
}

export const calculatePercentChange = (currentValue: number, previousValue: number) => {
  if (!isFiniteNumber(currentValue) || !isFiniteNumber(previousValue)) {
    return 0
  }

  if (previousValue === 0) {
    return currentValue === 0 ? 0 : 100
  }

  return Number((((currentValue - previousValue) / previousValue) * 100).toFixed(1))
}

export const calculateAbsoluteChange = (currentValue: number, previousValue: number) =>
  Number((currentValue - previousValue).toFixed(1))

const mapFallbackByName = (fallbackData: EntityPerformance[]) =>
  new Map(fallbackData.map((item) => [slugify(item.name), item] as const))

const GENERIC_REGION_NAME_PATTERN = /^Region\s+\d+$/i

const formatEntityName = (primaryName?: string, fallbackName?: string, defaultName?: string) => {
  const resolvedName = primaryName || fallbackName || defaultName || ''
  return toCapitalizedWords(resolvedName)
}

const isGenericRegionName = (value?: string | null) => {
  const trimmedValue = value?.trim()
  return !trimmedValue || GENERIC_REGION_NAME_PATTERN.test(trimmedValue)
}

type LocationLabelOption = {
  locationId?: number
  label: string
}

const mapFallbackById = (fallbackData: EntityPerformance[]) =>
  new Map(fallbackData.map((item) => [item.id, item] as const))

const mapLocationOptionsById = (locationOptions: LocationLabelOption[]) =>
  new Map(
    locationOptions.flatMap((option) =>
      typeof option.locationId === 'number' ? [[option.locationId, option] as const] : []
    )
  )

const mapLocationOptionsByName = (locationOptions: LocationLabelOption[]) =>
  new Map(
    locationOptions
      .filter((option) => !isGenericRegionName(option.label))
      .map((option) => [slugify(option.label), option] as const)
  )

const NO_DATA_METRIC_VALUE = -1

/**
 * Days covered by the water-supply response, or 0 when it is absent/unusable.
 *
 * Deliberately does NOT fall back to DEFAULT_DAYS_IN_RANGE: a guessed window silently
 * rescales supply-day rates, and callers must render "no data" instead.
 */
const resolveWaterSupplyDaysInRange = (
  waterSupplyAnalytics: AverageWaterSupplyPerRegionResponse | undefined
) => {
  if (!waterSupplyAnalytics) {
    return 0
  }

  const { daysInRange, startDate, endDate } = waterSupplyAnalytics
  if (isFiniteNumber(daysInRange) && daysInRange > 0) {
    return daysInRange
  }

  return resolveMetricDaysInRange(startDate, endDate)
}

const getTenantBoundaryRegionId = (
  region: TenantBoundaryResponse['childRegions'][number],
  index: number
) => {
  if (typeof region.childDepartmentId === 'number' && Number.isFinite(region.childDepartmentId)) {
    return String(region.childDepartmentId)
  }

  if (typeof region.childLgdId === 'number' && Number.isFinite(region.childLgdId)) {
    return String(region.childLgdId)
  }

  return `tenant-boundary-${index}`
}

/**
 * A boundary region drawn without metrics, so the map shows it grey and won't drill into it.
 * Everything comes from the region itself: the index-based fallbacks belong to other regions.
 */
const toRegionWithoutMetrics = (
  region: TenantBoundaryResponse['childRegions'][number],
  index: number
): EntityPerformance => ({
  id: getTenantBoundaryRegionId(region, index),
  name: formatEntityName(
    region.childLgdTitle ?? region.childDepartmentTitle ?? region.childLgdCName,
    undefined,
    `Region ${index + 1}`
  ),
  coverage: 0,
  regularity: NO_DATA_METRIC_VALUE,
  continuity: 0,
  quantity: NO_DATA_METRIC_VALUE,
  compositeScore: 0,
  status: 'needs-attention',
  boundaryGeoJson: (region.boundaryGeoJson as GeoJsonGeometry | null | undefined) ?? null,
})

/**
 * @param isRegionOnboarded Phased rollout: a region that fails it is drawn without metrics.
 *   Omit it to draw every region with its metrics.
 */
export const mapTenantBoundariesToPerformance = (
  response: TenantBoundaryResponse | undefined,
  fallbackData: EntityPerformance[],
  locationOptions: LocationLabelOption[] = [],
  regularityAnalytics?: AverageSchemeRegularityResponse,
  quantityAnalytics?: WaterQuantityRegionWiseResponse,
  waterSupplyAnalytics?: AverageWaterSupplyPerRegionResponse,
  isRegionOnboarded?: (region: TenantBoundaryResponse['childRegions'][number]) => boolean
): EntityPerformance[] => {
  if (!response?.childRegions?.length) {
    return []
  }

  const fallbackById = mapFallbackById(fallbackData)
  const fallbackByName = mapFallbackByName(fallbackData)
  const locationOptionsById = mapLocationOptionsById(locationOptions)
  const locationOptionsByName = mapLocationOptionsByName(locationOptions)
  const regularityById = new Map<string, number>()
  const regularityByName = new Map<string, number>()
  const quantityById = new Map<string, number>()
  const quantityByName = new Map<string, number>()
  const quantityNoDataById = new Set<string>()
  const quantityNoDataByName = new Set<string>()
  const schemeCountById = new Map<string, number>()
  const schemeCountByName = new Map<string, number>()

  ;(regularityAnalytics?.childRegions ?? []).forEach((region) => {
    const regularityPercent =
      Number.isFinite(region.regularSchemeCount) &&
      region.regularSchemeCount >= 0 &&
      Number.isFinite(region.schemeCount) &&
      region.schemeCount > 0
        ? calculateAverageRegularityPercent(region.regularSchemeCount, region.schemeCount)
        : typeof region.averageRegularity === 'number' && Number.isFinite(region.averageRegularity)
          ? Number((region.averageRegularity * 100).toFixed(1))
          : 0
    const titleKey = slugify(region.title)
    if (titleKey) {
      regularityByName.set(titleKey, regularityPercent)
    }

    if (typeof region.departmentId === 'number' && region.departmentId > 0) {
      regularityById.set(String(region.departmentId), regularityPercent)
    }
    if (typeof region.lgdId === 'number' && region.lgdId > 0) {
      regularityById.set(String(region.lgdId), regularityPercent)
    }
  })

  // Window for the quantity metric comes from the water-supply response only — the same
  // response that supplies per-region scheme counts below. The water-quantity region-wise
  // endpoint returns no daysInRange, and the regularity endpoint reports its own (possibly
  // widened) window, so borrowing either would divide 1 day of supply days by 30 days.
  const quantityDaysInRange = resolveWaterSupplyDaysInRange(waterSupplyAnalytics)

  ;(waterSupplyAnalytics?.childRegions ?? []).forEach((region) => {
    const schemeCount = Number(region.schemeCount)
    if (!Number.isFinite(schemeCount) || schemeCount <= 0) {
      return
    }

    const titleKey = slugify(region.title)
    if (titleKey) {
      schemeCountByName.set(titleKey, schemeCount)
    }

    if (typeof region.departmentId === 'number' && region.departmentId > 0) {
      schemeCountById.set(String(region.departmentId), schemeCount)
    }
    if (typeof region.lgdId === 'number' && region.lgdId > 0) {
      schemeCountById.set(String(region.lgdId), schemeCount)
    }
  })
  ;(quantityAnalytics?.childRegions ?? []).forEach((region) => {
    const titleKey = slugify(region.title)
    // Scheme counts are not part of the water-quantity payload — resolve them from the
    // water-supply response by department id, then lgd id, then region title.
    const schemeCountLookup =
      (typeof region.departmentId === 'number' && region.departmentId > 0
        ? schemeCountById.get(String(region.departmentId))
        : undefined) ??
      (typeof region.lgdId === 'number' && region.lgdId > 0
        ? schemeCountById.get(String(region.lgdId))
        : undefined) ??
      (titleKey ? schemeCountByName.get(titleKey) : undefined)
    const schemeCount = typeof schemeCountLookup === 'number' ? schemeCountLookup : Number.NaN
    const supplyDays = Number(region.supplyDaysInEfficientRange)

    const quantityPercent =
      Number.isFinite(schemeCount) &&
      schemeCount > 0 &&
      Number.isFinite(supplyDays) &&
      supplyDays >= 0 &&
      quantityDaysInRange > 0
        ? Number(((supplyDays / (quantityDaysInRange * schemeCount)) * 100).toFixed(1))
        : null

    const idCandidates = [
      typeof region.departmentId === 'number' && region.departmentId > 0
        ? String(region.departmentId)
        : '',
      typeof region.lgdId === 'number' && region.lgdId > 0 ? String(region.lgdId) : '',
    ].filter(Boolean)

    if (quantityPercent == null) {
      idCandidates.forEach((id) => quantityNoDataById.add(id))
      if (titleKey) quantityNoDataByName.add(titleKey)
      return
    }

    idCandidates.forEach((id) => quantityById.set(id, quantityPercent))
    if (titleKey) quantityByName.set(titleKey, quantityPercent)
  })

  return response.childRegions.map((region, index) => {
    if (isRegionOnboarded && !isRegionOnboarded(region)) {
      return toRegionWithoutMetrics(region, index)
    }

    const regionTitle =
      region.childLgdTitle ?? region.childDepartmentTitle ?? region.childLgdCName ?? ''
    const regionLocationId =
      typeof region.childDepartmentId === 'number'
        ? region.childDepartmentId
        : typeof region.childLgdId === 'number'
          ? region.childLgdId
          : undefined
    const matchedLocationOption =
      (typeof regionLocationId === 'number'
        ? locationOptionsById.get(regionLocationId)
        : undefined) ??
      (!isGenericRegionName(regionTitle)
        ? locationOptionsByName.get(slugify(regionTitle))
        : undefined) ??
      locationOptions[index]
    const locationId = regionLocationId ?? matchedLocationOption?.locationId
    const locationLabel = matchedLocationOption?.label
    const fallbackMatch =
      (typeof locationId === 'number' ? fallbackById.get(String(locationId)) : undefined) ??
      (!isGenericRegionName(regionTitle) ? fallbackByName.get(slugify(regionTitle)) : undefined) ??
      (!isGenericRegionName(locationLabel)
        ? fallbackByName.get(slugify(locationLabel ?? ''))
        : undefined) ??
      fallbackData[index]
    const preferredRegionName = !isGenericRegionName(regionTitle)
      ? regionTitle
      : !isGenericRegionName(locationLabel)
        ? locationLabel
        : !isGenericRegionName(fallbackMatch?.name)
          ? fallbackMatch?.name
          : undefined

    const preferredRegularity = (() => {
      const regionIdCandidate =
        typeof locationId === 'number'
          ? String(locationId)
          : typeof regionLocationId === 'number'
            ? String(regionLocationId)
            : undefined
      const titleCandidate = !isGenericRegionName(regionTitle) ? slugify(regionTitle) : ''
      const labelCandidate = !isGenericRegionName(locationLabel) ? slugify(locationLabel ?? '') : ''

      const fromAnalytics =
        (regionIdCandidate ? regularityById.get(regionIdCandidate) : undefined) ??
        (titleCandidate ? regularityByName.get(titleCandidate) : undefined) ??
        (labelCandidate ? regularityByName.get(labelCandidate) : undefined)

      if (typeof fromAnalytics === 'number') {
        return fromAnalytics
      }

      if (typeof region.averageSchemeRegularity === 'number') {
        return Number((region.averageSchemeRegularity * 100).toFixed(1))
      }

      return NO_DATA_METRIC_VALUE
    })()

    const preferredQuantity = (() => {
      if (quantityAnalytics?.childRegions?.length) {
        const regionIdCandidate =
          typeof locationId === 'number'
            ? String(locationId)
            : typeof regionLocationId === 'number'
              ? String(regionLocationId)
              : undefined
        const titleCandidate = !isGenericRegionName(regionTitle) ? slugify(regionTitle) : ''
        const labelCandidate = !isGenericRegionName(locationLabel)
          ? slugify(locationLabel ?? '')
          : ''

        const fromNoData =
          (regionIdCandidate ? quantityNoDataById.has(regionIdCandidate) : false) ||
          (titleCandidate ? quantityNoDataByName.has(titleCandidate) : false) ||
          (labelCandidate ? quantityNoDataByName.has(labelCandidate) : false)

        if (fromNoData) {
          return NO_DATA_METRIC_VALUE
        }

        const fromAnalytics =
          (regionIdCandidate ? quantityById.get(regionIdCandidate) : undefined) ??
          (titleCandidate ? quantityByName.get(titleCandidate) : undefined) ??
          (labelCandidate ? quantityByName.get(labelCandidate) : undefined)

        if (typeof fromAnalytics === 'number' && Number.isFinite(fromAnalytics)) {
          return fromAnalytics
        }

        return NO_DATA_METRIC_VALUE
      }

      return NO_DATA_METRIC_VALUE
    })()

    return {
      id: fallbackMatch?.id ?? getTenantBoundaryRegionId(region, index),
      name: formatEntityName(preferredRegionName, undefined, `Region ${index + 1}`),
      coverage: fallbackMatch?.coverage ?? 0,
      regularity: preferredRegularity,
      continuity: fallbackMatch?.continuity ?? 0,
      quantity: preferredQuantity,
      compositeScore:
        fallbackMatch?.compositeScore ??
        (typeof region.averagePerformanceScore === 'number'
          ? Number((region.averagePerformanceScore * 100).toFixed(1))
          : 0),
      status: fallbackMatch?.status ?? 'needs-attention',
      boundaryGeoJson: (region.boundaryGeoJson as GeoJsonGeometry | null | undefined) ?? null,
    }
  })
}

export const mapQuantityPerformanceFromAnalytics = (
  response: AverageWaterSupplyPerRegionResponse | undefined,
  fallbackData: EntityPerformance[],
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD,
  litersPerPersonPerDay = DEFAULT_LITERS_PER_PERSON_PER_DAY
): EntityPerformance[] => {
  if (!response?.childRegions?.length) {
    return []
  }

  const childRegions = response.childRegions
  const fallbackByName = mapFallbackByName(fallbackData)

  return childRegions.map((region, index) => {
    const fallbackMatch = fallbackByName.get(slugify(region.title)) ?? fallbackData[index]

    return {
      id:
        fallbackMatch?.id ??
        `quantity-performance-${index}-${slugify(region.title || String(index))}`,
      name: formatEntityName(region.title, fallbackMatch?.name, `Region ${index + 1}`),
      coverage: litersPerPersonPerDay,
      regularity: fallbackMatch?.regularity ?? 0,
      continuity: fallbackMatch?.continuity ?? 0,
      quantity: calculateQuantityLpcd(
        region.totalWaterSuppliedLiters,
        region.totalSuppliedFhtcDays ?? 0,
        averagePersonsPerHousehold
      ),
      compositeScore: fallbackMatch?.compositeScore ?? 0,
      status: fallbackMatch?.status ?? 'needs-attention',
    }
  })
}

// Prefer the exact R/S*100 ratio; fall back to the API's averageRegularity (0..1)
// when either scheme count is missing/invalid.
const resolveChildRegionRegularityPercent = (
  regularSchemeCount: number,
  schemeCount: number,
  averageRegularity: number
): number => {
  if (
    Number.isFinite(regularSchemeCount) &&
    regularSchemeCount >= 0 &&
    Number.isFinite(schemeCount) &&
    schemeCount > 0
  ) {
    return calculateAverageRegularityPercent(regularSchemeCount, schemeCount)
  }

  if (typeof averageRegularity === 'number' && Number.isFinite(averageRegularity)) {
    return Number((averageRegularity * 100).toFixed(1))
  }

  return 0
}

export const mapRegularityPerformanceFromAnalytics = (
  response: AverageSchemeRegularityResponse | undefined,
  fallbackData: EntityPerformance[]
): EntityPerformance[] => {
  if (!response?.childRegions?.length) {
    return []
  }

  const childRegions = response.childRegions
  const fallbackByName = mapFallbackByName(fallbackData)

  return childRegions.map((region, index) => {
    const fallbackMatch = fallbackByName.get(slugify(region.title)) ?? fallbackData[index]

    return {
      id:
        fallbackMatch?.id ??
        `regularity-performance-${index}-${slugify(region.title || String(index))}`,
      name: formatEntityName(region.title, fallbackMatch?.name, `Region ${index + 1}`),
      coverage: fallbackMatch?.coverage ?? 0,
      regularity: resolveChildRegionRegularityPercent(
        region.regularSchemeCount,
        region.schemeCount,
        region.averageRegularity
      ),
      continuity: fallbackMatch?.continuity ?? 0,
      quantity: fallbackMatch?.quantity ?? 0,
      compositeScore: fallbackMatch?.compositeScore ?? 0,
      status: fallbackMatch?.status ?? 'needs-attention',
    }
  })
}

export const mapReadingSubmissionRateFromAnalytics = (
  response: ReadingSubmissionRateResponse | undefined,
  fallbackData: EntityPerformance[]
): EntityPerformance[] => {
  if (!response?.childRegions?.length) {
    return []
  }

  const fallbackByName = mapFallbackByName(fallbackData)
  const daysInRange = resolveDaysInRange(response.daysInRange, response.startDate, response.endDate)

  return response.childRegions.map((region, index) => {
    const fallbackMatch = fallbackByName.get(slugify(region.title)) ?? fallbackData[index]

    return {
      id:
        fallbackMatch?.id ??
        `reading-submission-rate-${index}-${slugify(region.title || String(index))}`,
      name: formatEntityName(region.title, fallbackMatch?.name, `Region ${index + 1}`),
      coverage: fallbackMatch?.coverage ?? 0,
      regularity: calculateReadingSubmissionRatePercent(
        region.totalSubmissionDays,
        region.schemeCount,
        daysInRange
      ),
      continuity: fallbackMatch?.continuity ?? 0,
      quantity: fallbackMatch?.quantity ?? 0,
      compositeScore: fallbackMatch?.compositeScore ?? 0,
      status: fallbackMatch?.status ?? 'needs-attention',
    }
  })
}

const mapNationalFallbackMatch = (
  fallbackData: EntityPerformance[],
  title: string,
  index: number
) => {
  const fallbackByName = mapFallbackByName(fallbackData)
  return fallbackByName.get(slugify(title)) ?? fallbackData[index]
}

export const mapQuantityPerformanceFromNationalDashboard = (
  response: NationalDashboardResponse | undefined,
  fallbackData: EntityPerformance[],
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD,
  litersPerPersonPerDay = DEFAULT_LITERS_PER_PERSON_PER_DAY,
  resolveDemandInputs?: (
    state: NationalDashboardResponse['stateWiseQuantityPerformance'][number]
  ) =>
    | {
        averagePersonsPerHousehold?: number
        litersPerPersonPerDay?: number
      }
    | undefined
): EntityPerformance[] => {
  if (!response?.stateWiseQuantityPerformance?.length) {
    return []
  }

  return response.stateWiseQuantityPerformance.map((state, index) => {
    const fallbackMatch = mapNationalFallbackMatch(fallbackData, state.stateTitle, index)
    const demandInputs = resolveDemandInputs?.(state)
    const demandAveragePersonsPerHousehold = demandInputs?.averagePersonsPerHousehold
    const demandLitersPerPersonPerDay = demandInputs?.litersPerPersonPerDay
    const resolvedAveragePersonsPerHousehold =
      typeof demandAveragePersonsPerHousehold === 'number' &&
      Number.isFinite(demandAveragePersonsPerHousehold) &&
      demandAveragePersonsPerHousehold > 0
        ? demandAveragePersonsPerHousehold
        : averagePersonsPerHousehold
    const resolvedLitersPerPersonPerDay =
      typeof demandLitersPerPersonPerDay === 'number' &&
      Number.isFinite(demandLitersPerPersonPerDay) &&
      demandLitersPerPersonPerDay > 0
        ? demandLitersPerPersonPerDay
        : litersPerPersonPerDay

    return {
      id: fallbackMatch?.id ?? `national-quantity-${state.stateCode || index}`,
      name: formatEntityName(state.stateTitle, fallbackMatch?.name, `State ${index + 1}`),
      coverage: resolvedLitersPerPersonPerDay,
      regularity: fallbackMatch?.regularity ?? 0,
      continuity: fallbackMatch?.continuity ?? 0,
      quantity: calculateQuantityLpcd(
        state.totalWaterSuppliedLiters,
        state.totalSuppliedFhtcDays ?? 0,
        resolvedAveragePersonsPerHousehold
      ),
      compositeScore: fallbackMatch?.compositeScore ?? 0,
      status: fallbackMatch?.status ?? 'needs-attention',
    }
  })
}

export const mapRegularityPerformanceFromNationalDashboard = (
  response: NationalDashboardResponse | undefined,
  fallbackData: EntityPerformance[]
): EntityPerformance[] => {
  if (!response?.stateWiseRegularity?.length) {
    return []
  }

  return response.stateWiseRegularity.map((state, index) => {
    const fallbackMatch = mapNationalFallbackMatch(fallbackData, state.stateTitle, index)

    return {
      id: fallbackMatch?.id ?? `national-regularity-${state.stateCode || index}`,
      name: formatEntityName(state.stateTitle, fallbackMatch?.name, `State ${index + 1}`),
      coverage: fallbackMatch?.coverage ?? 0,
      regularity: calculateAverageRegularityPercent(state.regularSchemeCount, state.schemeCount),
      continuity: fallbackMatch?.continuity ?? 0,
      quantity: fallbackMatch?.quantity ?? 0,
      compositeScore: fallbackMatch?.compositeScore ?? 0,
      status: fallbackMatch?.status ?? 'needs-attention',
    }
  })
}

export const mapReadingSubmissionRateFromNationalDashboard = (
  response: NationalDashboardResponse | undefined,
  fallbackData: EntityPerformance[]
): EntityPerformance[] => {
  if (!response?.stateWiseReadingSubmissionRate?.length) {
    return []
  }

  const daysInRange = resolveDaysInRange(response.daysInRange, response.startDate, response.endDate)

  return response.stateWiseReadingSubmissionRate.map((state, index) => {
    const fallbackMatch = mapNationalFallbackMatch(fallbackData, state.stateTitle, index)

    return {
      id: fallbackMatch?.id ?? `national-submission-rate-${state.stateCode || index}`,
      name: formatEntityName(state.stateTitle, fallbackMatch?.name, `State ${index + 1}`),
      coverage: fallbackMatch?.coverage ?? 0,
      regularity: calculateReadingSubmissionRatePercent(
        state.totalSubmissionDays,
        state.schemeCount,
        daysInRange
      ),
      continuity: fallbackMatch?.continuity ?? 0,
      quantity: fallbackMatch?.quantity ?? 0,
      compositeScore: fallbackMatch?.compositeScore ?? 0,
      status: fallbackMatch?.status ?? 'needs-attention',
    }
  })
}

const getOutageReasonCount = (distribution: Record<string, number>, keys: string[]) => {
  return keys.reduce((total, key) => {
    const value = distribution[key]
    return total + (typeof value === 'number' && Number.isFinite(value) ? value : 0)
  }, 0)
}

export const mapOutageReasonsFromNationalDashboard = (
  response: NationalDashboardResponse | undefined,
  _fallbackData: WaterSupplyOutageData[]
): WaterSupplyOutageData[] => {
  if (!response?.overallOutageReasonDistribution) {
    return []
  }

  if (Object.keys(response.overallOutageReasonDistribution).length === 0) {
    return []
  }

  const distribution = response.overallOutageReasonDistribution
  const mappedData: WaterSupplyOutageData = {
    label: 'Outages',
    reasons: distribution,
    electricityFailure: getOutageReasonCount(distribution, [
      'electrical_failure',
      'electricity_failure',
      'electricalFailure',
      'electricityFailure',
      'power_failure',
      'powerFailure',
    ]),
    pipelineLeak: getOutageReasonCount(distribution, [
      'pipeline_break',
      'pipelineBreak',
      'pipeline_leak',
      'pipelineLeak',
      'pipe_break',
      'pipeBreak',
    ]),
    pumpFailure: getOutageReasonCount(distribution, ['pump_failure', 'pumpFailure']),
    valveIssue: getOutageReasonCount(distribution, ['valve_issue', 'valveIssue']),
    sourceDrying: getOutageReasonCount(distribution, [
      'source_drying',
      'sourceDrying',
      'source_dry',
      'sourceDry',
    ]),
  }

  const totalMappedCount =
    mappedData.electricityFailure +
    mappedData.pipelineLeak +
    mappedData.pumpFailure +
    mappedData.valveIssue +
    mappedData.sourceDrying

  if (Number.isNaN(totalMappedCount)) {
    return []
  }

  return [mappedData]
}

export const mapReadingSubmissionStatusFromAnalytics = (
  response: SubmissionStatusResponse | undefined,
  _fallbackData: ReadingSubmissionStatusData[]
): ReadingSubmissionStatusData[] => {
  if (!response) {
    return []
  }

  const compliantCount = response.compliantSubmissionCount ?? 0
  const anomalousCount = response.anomalousSubmissionCount ?? 0
  const totalCount = compliantCount + anomalousCount

  if (Number.isNaN(totalCount) || totalCount <= 0) {
    return []
  }

  return [
    { label: 'Compliant Submissions', value: compliantCount },
    { label: 'Anomalous Submissions', value: anomalousCount },
  ]
}

export interface SchemeStatusChartData {
  workStatusCounts: SchemeStatusCount[]
  operatingStatusCounts: SchemeStatusCount[]
  totalCount: number
}

const EMPTY_SCHEME_STATUS_CHART_DATA: SchemeStatusChartData = {
  workStatusCounts: [],
  operatingStatusCounts: [],
  totalCount: 0,
}

/**
 * `unwrapAnalyticsResponse` performs no shape validation, so a backend still on the old contract
 * would hand this an `undefined` array rather than throwing. Sanitizing defensively here — rather
 * than trusting the declared type — keeps a stale deploy from white-screening the dashboard.
 */
const sanitizeSchemeStatusCounts = (value: unknown): SchemeStatusCount[] => {
  if (!Array.isArray(value)) return []
  return value
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
    .filter((entry) => {
      const count = entry.count
      return typeof count === 'number' && Number.isFinite(count) && count >= 0
    })
    .map((entry) => ({
      code: typeof entry.code === 'number' && Number.isFinite(entry.code) ? entry.code : null,
      label: typeof entry.label === 'string' ? entry.label : '',
      count: entry.count as number,
    }))
}

export const mapSchemePerformanceToSchemeStatus = (
  response: SchemePerformanceResponse | undefined
): SchemeStatusChartData => {
  if (!response) {
    return EMPTY_SCHEME_STATUS_CHART_DATA
  }

  const workStatusCounts = sortSchemeStatusCounts(
    sanitizeSchemeStatusCounts(response.workStatusCounts)
  )
  const operatingStatusCounts = sortSchemeStatusCounts(
    sanitizeSchemeStatusCounts(response.operatingStatusCounts)
  )
  const totalCount =
    Number.isFinite(response.totalCount) && response.totalCount >= 0
      ? response.totalCount
      : operatingStatusCounts.reduce((sum, bucket) => sum + bucket.count, 0)

  return { workStatusCounts, operatingStatusCounts, totalCount }
}

export const mapSchemePerformanceToTable = (
  response: SchemePerformanceResponse | undefined,
  fallbackData: PumpOperatorPerformanceData[],
  options?: {
    blockTitleByParentId?: LocationTitleLookup
    parentLgdTitleById?: LocationTitleLookup
    useDepartmentHierarchyTitles?: boolean
  }
): PumpOperatorPerformanceData[] => {
  if (!response?.topSchemes?.length) {
    return fallbackData
  }

  return response.topSchemes.map((scheme, index) => {
    const useDepartmentHierarchyTitles = options?.useDepartmentHierarchyTitles === true
    const parentHierarchyLevel = useDepartmentHierarchyTitles
      ? response.parentDepartmentLevel
      : response.parentLgdLevel
    const childRegionLadderId = getLadderLevelId(
      useDepartmentHierarchyTitles ? scheme.departmentLadder : scheme.lgdLadder,
      parentHierarchyLevel == null ? undefined : parentHierarchyLevel + 1
    )
    const childRegionTitle = getLocationTitleFromLookup(
      options?.blockTitleByParentId,
      childRegionLadderId
    )
    const parentLgdTitle = getLocationTitleFromLookup(
      options?.parentLgdTitleById,
      useDepartmentHierarchyTitles
        ? scheme.immediateParentDepartmentId
        : scheme.immediateParentLgdId
    )
    const blockTitleByLadderLevel3 = getLocationTitleFromLookup(
      options?.blockTitleByParentId,
      scheme.lgdLadder?.level_3 ?? undefined
    )
    const blockTitleByDepartmentId = getLocationTitleFromLookup(
      options?.blockTitleByParentId,
      scheme.immediateParentDepartmentId
    )
    const blockTitleByLgdId = getLocationTitleFromLookup(
      options?.blockTitleByParentId,
      scheme.immediateParentLgdId
    )
    const normalizedParentLgdLevel = (scheme.immediateParentLgdCName ?? '').trim().toLowerCase()
    const blockTitle =
      childRegionTitle ??
      blockTitleByLadderLevel3 ??
      blockTitleByDepartmentId ??
      blockTitleByLgdId ??
      (scheme.immediateParentDepartmentTitle?.trim() || undefined) ??
      (normalizedParentLgdLevel === 'block' ? scheme.immediateParentLgdTitle?.trim() : undefined)
    const primaryTitleFallback = useDepartmentHierarchyTitles
      ? scheme.immediateParentDepartmentTitle?.trim() || scheme.immediateParentLgdTitle?.trim()
      : scheme.immediateParentLgdTitle?.trim()

    return {
      id: `scheme-performance-${scheme.schemeId ?? index}-${index}`,
      name: formatEntityName(
        scheme.schemeName?.trim(),
        undefined,
        `Scheme ${scheme.schemeId ?? index + 1}`
      ),
      village: childRegionTitle
        ? toCapitalizedWords(childRegionTitle)
        : parentLgdTitle
          ? toCapitalizedWords(parentLgdTitle)
          : primaryTitleFallback
            ? toCapitalizedWords(primaryTitleFallback)
            : null,
      block: blockTitle
        ? toCapitalizedWords(blockTitle)
        : scheme.immediateParentDepartmentTitle?.trim()
          ? toCapitalizedWords(scheme.immediateParentDepartmentTitle.trim())
          : null,
      reportingRate:
        typeof scheme.reportingRate === 'number' && Number.isFinite(scheme.reportingRate)
          ? scheme.reportingRate >= 0 && scheme.reportingRate <= 1
            ? scheme.reportingRate * 100
            : scheme.reportingRate
          : null,
      photoCompliance: 0,
      waterSupplied:
        typeof scheme.totalWaterSupplied === 'number' && Number.isFinite(scheme.totalWaterSupplied)
          ? scheme.totalWaterSupplied
          : null,
      suppliedLocations: scheme.suppliedLgdLocations?.length
        ? scheme.suppliedLgdLocations
        : undefined,
    }
  })
}

export const mapOverallPerformanceFromAnalytics = (
  waterSupplyResponse: AverageWaterSupplyPerRegionResponse | undefined,
  regularityResponse: AverageSchemeRegularityResponse | undefined,
  _fallbackData: EntityPerformance[],
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD
): EntityPerformance[] => {
  if (!waterSupplyResponse?.childRegions?.length) {
    return []
  }

  const waterChildRegions = waterSupplyResponse.childRegions
  const regularityByName = new Map(
    (regularityResponse?.childRegions ?? []).map(
      (region) => [slugify(region.title), region] as const
    )
  )
  const waterDaysInRange = resolveDaysInRange(
    waterSupplyResponse.daysInRange,
    waterSupplyResponse.startDate,
    waterSupplyResponse.endDate
  )

  return waterChildRegions.map((region, index) => {
    const matchingRegularity = regularityByName.get(slugify(region.title))
    const achievedFhtcCount = getChildRegionAchievedFhtcCount(region)
    const regionId =
      typeof region.departmentId === 'number' && region.departmentId > 0
        ? String(region.departmentId)
        : typeof region.lgdId === 'number' && region.lgdId > 0
          ? String(region.lgdId)
          : `overall-performance-${index}-${slugify(region.title || String(index))}`

    return {
      id: regionId,
      name: formatEntityName(region.title, undefined, `Region ${index + 1}`),
      coverage: calculateQuantityMld(region.totalWaterSuppliedLiters, waterDaysInRange),
      regularity: matchingRegularity
        ? calculateAverageRegularityPercent(
            matchingRegularity.regularSchemeCount,
            matchingRegularity.schemeCount
          )
        : 0,
      continuity: 0,
      quantity: calculateQuantityLpcd(
        region.totalWaterSuppliedLiters,
        region.totalSuppliedFhtcDays ?? 0,
        averagePersonsPerHousehold
      ),
      compositeScore: 0,
      status: 'needs-attention',
      households: achievedFhtcCount,
    }
  })
}

export const mapOverallPerformanceFromNationalDashboard = (
  response: NationalDashboardResponse | undefined,
  _fallbackData: EntityPerformance[],
  averagePersonsPerHousehold = DEFAULT_PERSONS_PER_HOUSEHOLD
): EntityPerformance[] => {
  if (!response?.stateWiseQuantityPerformance?.length) {
    return []
  }

  const daysInRange = resolveDaysInRange(response.daysInRange, response.startDate, response.endDate)
  const regularityByName = new Map(
    (response.stateWiseRegularity ?? []).map((state) => [slugify(state.stateTitle), state] as const)
  )
  const seenIds = new Set<string>()

  return response.stateWiseQuantityPerformance.map((state, index) => {
    const matchingRegularity = regularityByName.get(slugify(state.stateTitle))
    const achievedFhtcCount = getNationalAchievedFhtcCount(state)
    const baseId = state.stateCode
      ? `national-overall-${state.stateCode}`
      : `national-overall-${slugify(state.stateTitle) || index}`
    let resolvedId = baseId
    if (seenIds.has(resolvedId)) {
      let suffix = 1
      while (seenIds.has(`${baseId}-${suffix}`)) {
        suffix += 1
      }
      resolvedId = `${baseId}-${suffix}`
    }
    seenIds.add(resolvedId)

    return {
      id: resolvedId,
      name: formatEntityName(state.stateTitle, undefined, `State ${index + 1}`),
      coverage: calculateQuantityMld(state.totalWaterSuppliedLiters, daysInRange),
      regularity: matchingRegularity
        ? calculateAverageRegularityPercent(
            matchingRegularity.regularSchemeCount,
            matchingRegularity.schemeCount
          )
        : 0,
      continuity: 0,
      quantity: calculateQuantityLpcd(
        state.totalWaterSuppliedLiters,
        state.totalSuppliedFhtcDays ?? 0,
        averagePersonsPerHousehold
      ),
      compositeScore: 0,
      status: 'needs-attention',
      households: achievedFhtcCount,
    }
  })
}
