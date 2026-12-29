/**
 * Turns the pump-operator and reading-compliance responses into what the Reading Compliance widget
 * shows. A value the API leaves out reads "N/A", or falls back to the leaf's placeholder operator.
 */
import type {
  PumpOperatorsBySchemeItem,
  ReadingComplianceItem,
  ReadingComplianceResponse,
  VillagePumpOperatorDetails,
} from '../../types'
import { formatIsoDateForDisplay, normalizeDateFormat } from '@/shared/utils/date-format'
import { toCapitalizedWords } from '../../utils/format-location-label'

export const formatReadingComplianceTimestamp = (value?: string | null, dateFormat?: string) => {
  if (!value) {
    return 'N/A'
  }

  const parsedDate = new Date(value)
  if (Number.isNaN(parsedDate.getTime())) {
    return value
  }

  const year = parsedDate.getFullYear()
  const month = String(parsedDate.getMonth() + 1).padStart(2, '0')
  const day = String(parsedDate.getDate()).padStart(2, '0')
  const datePart = formatIsoDateForDisplay(
    `${year}-${month}-${day}`,
    normalizeDateFormat(dateFormat ?? 'DD/MM/YY')
  )
  const timeParts = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(parsedDate)
  const hour = timeParts.find((part) => part.type === 'hour')?.value ?? ''
  const minute = timeParts.find((part) => part.type === 'minute')?.value ?? ''
  const dayPeriod = timeParts.find((part) => part.type === 'dayPeriod')?.value.toLowerCase() ?? ''

  return `${datePart}, ${hour}:${minute}${dayPeriod}`
}

export const getReadingComplianceTimestampValue = (item: {
  lastSubmissionAt?: string | null
  readingAt?: string | null
  readingDate?: string | null
}) => item.lastSubmissionAt ?? item.readingAt ?? item.readingDate ?? null

export const getReadingAtValue = (item: { readingAt?: string | null }) => item.readingAt ?? ''

const formatPercent = (value?: number | null) => {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 'N/A'
  }

  return `${value}%`
}

const formatCount = (value?: number | null) => {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 'N/A'
  }

  return String(value)
}

/**
 * Operator status arrives in two shapes: the detail endpoint serialises the TenantUserStatus enum
 * name ("ACTIVE"), while the by-scheme summary returns its numeric code. Codes are the backend
 * enum's own — INACTIVE(0), ACTIVE(1) — not array positions.
 */
const TENANT_USER_STATUS_LABELS: Record<number, string> = {
  0: 'Inactive',
  1: 'Active',
}

const STATUS_NAME_LABELS: Record<string, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
}

export const formatOperatorStatus = (value?: number | string | null) => {
  if (typeof value === 'string' && value.trim().length > 0) {
    const key = value.trim().toUpperCase()
    return STATUS_NAME_LABELS[key] ?? value.trim()
  }

  if (typeof value === 'number') {
    return TENANT_USER_STATUS_LABELS[value] ?? String(value)
  }

  return 'N/A'
}

export const formatContactValue = (value?: string | null) => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return 'N/A'
  }

  return value.trim()
}

const getMissedSubmissionCount = (value?: number | string[] | null) => {
  if (Array.isArray(value)) {
    return value.length
  }

  return typeof value === 'number' ? value : null
}

export const isSameOperator = (
  operator: {
    id?: number
    uuid?: string
    schemeId?: number
    name?: string
  },
  fallback?: VillagePumpOperatorDetails
) => {
  if (!fallback) {
    return false
  }

  if (typeof operator.schemeId !== 'number' || typeof fallback.schemeId !== 'number') {
    return false
  }

  if (operator.schemeId !== fallback.schemeId) {
    return false
  }

  if (typeof operator.id === 'number' && typeof fallback.id === 'number') {
    return operator.id === fallback.id
  }

  if (operator.uuid && fallback.uuid) {
    return operator.uuid === fallback.uuid
  }

  return (
    Boolean(operator.name?.trim()) &&
    operator.name?.trim().toLowerCase() === fallback.name.trim().toLowerCase()
  )
}

export const getOperatorMappingKey = (operator: {
  id?: number
  uuid?: string
  schemeId?: number
  name?: string
}) => {
  if (typeof operator.schemeId === 'number' && typeof operator.id === 'number') {
    return `${operator.schemeId}-${operator.id}`
  }

  if (typeof operator.schemeId === 'number' && operator.uuid) {
    return `${operator.schemeId}-${operator.uuid}`
  }

  if (typeof operator.id === 'number') {
    return String(operator.id)
  }

  if (operator.uuid) {
    return operator.uuid
  }

  return operator.name?.trim().toLowerCase().replace(/\s+/g, '-') || 'unknown-operator'
}

const normalizeSchemeLabel = (value?: string | null) => {
  const trimmedValue = value?.trim()
  return trimmedValue ? toCapitalizedWords(trimmedValue) : undefined
}

const formatStationLocation = (
  latitude?: number | null,
  longitude?: number | null,
  fallback?: string
) => {
  if (typeof latitude === 'number' && typeof longitude === 'number') {
    return `${latitude}, ${longitude}`
  }

  return fallback || 'N/A'
}

export const mapReadingComplianceItemToVillageDetails = (
  item: ReadingComplianceItem,
  fallback?: VillagePumpOperatorDetails,
  tableDateFormat?: string
): VillagePumpOperatorDetails => {
  const matchingFallback = isSameOperator(item, fallback) ? fallback : undefined
  const missingSubmissionCount =
    typeof item.missingSubmissionCount === 'number'
      ? item.missingSubmissionCount
      : getMissedSubmissionCount(item.missedSubmissionDays)
  const normalizedSchemeName = normalizeSchemeLabel(item.schemeName)

  return {
    id: item.id,
    uuid: item.uuid,
    mappingKey: getOperatorMappingKey(item),
    name: item.name?.trim() || matchingFallback?.name || 'N/A',
    email: item.email,
    phoneNumber: item.phoneNumber,
    status: item.status,
    schemeId: item.schemeId,
    schemeName: normalizedSchemeName,
    scheme:
      normalizedSchemeName && item.schemeId
        ? `${normalizedSchemeName} / ${item.schemeId}`
        : matchingFallback?.scheme || 'N/A',
    stationLocation: matchingFallback?.stationLocation || 'N/A',
    lastSubmission:
      getReadingComplianceTimestampValue(item) != null
        ? formatReadingComplianceTimestamp(
            getReadingComplianceTimestampValue(item),
            tableDateFormat
          )
        : matchingFallback?.lastSubmission || 'N/A',
    reportingRate:
      item.reportingRatePercent != null
        ? formatPercent(item.reportingRatePercent)
        : matchingFallback?.reportingRate || 'N/A',
    missingSubmissionCount:
      missingSubmissionCount != null
        ? formatCount(missingSubmissionCount)
        : matchingFallback?.missingSubmissionCount || 'N/A',
  }
}

export const mapPumpOperatorSummaryToVillageDetails = (
  item: PumpOperatorsBySchemeItem['pumpOperators'][number],
  schemeId: number,
  schemeName?: string,
  fallback?: VillagePumpOperatorDetails
): VillagePumpOperatorDetails => {
  const normalizedSchemeName = normalizeSchemeLabel(schemeName)

  return {
    id: item.id,
    uuid: item.uuid,
    mappingKey: getOperatorMappingKey({
      id: item.id,
      uuid: item.uuid,
      schemeId,
      name: item.name,
    }),
    name: item.name?.trim() || fallback?.name || 'N/A',
    email: item.email,
    phoneNumber: item.phoneNumber,
    status: item.status,
    schemeId,
    schemeName: normalizedSchemeName,
    scheme:
      normalizedSchemeName && schemeId
        ? `${normalizedSchemeName} / ${schemeId}`
        : fallback?.scheme || 'N/A',
    stationLocation: fallback?.stationLocation || 'N/A',
    lastSubmission: fallback?.lastSubmission || 'N/A',
    reportingRate: fallback?.reportingRate || 'N/A',
    missingSubmissionCount: fallback?.missingSubmissionCount || 'N/A',
  }
}

export const mapPumpOperatorDetailsToVillageDetails = (
  item: {
    id: number
    uuid: string
    name: string
    email: string
    phoneNumber: string
    status: number | string
    schemeId: number
    stateSchemeId?: string | null
    centerSchemeId?: string | null
    schemeName: string
    schemeLatitude: number | null
    schemeLongitude: number | null
    lastSubmissionAt: string | null
    firstSubmissionDate: string | null
    totalDaysSinceFirstSubmission: number | null
    submittedDays: number
    reportingRatePercent: number | null
    missedSubmissionDays: number | null
    inactiveDays?: number | null
  },
  fallback?: VillagePumpOperatorDetails,
  tableDateFormat?: string
): VillagePumpOperatorDetails => {
  const normalizedSchemeName = normalizeSchemeLabel(item.schemeName)
  const missedSubmissionCount = getMissedSubmissionCount(item.missedSubmissionDays)

  return {
    id: item.id,
    uuid: item.uuid,
    mappingKey: getOperatorMappingKey(item),
    name: item.name?.trim() || fallback?.name || 'N/A',
    email: item.email,
    phoneNumber: item.phoneNumber,
    status: item.status,
    schemeId: item.schemeId,
    stateSchemeId: item.stateSchemeId ?? null,
    centerSchemeId: item.centerSchemeId ?? null,
    schemeName: normalizedSchemeName,
    scheme:
      normalizedSchemeName && item.schemeId
        ? `${normalizedSchemeName} / ${item.schemeId}`
        : fallback?.scheme || 'N/A',
    schemeLatitude: item.schemeLatitude,
    schemeLongitude: item.schemeLongitude,
    lastSubmissionAt: item.lastSubmissionAt,
    firstSubmissionDate: item.firstSubmissionDate,
    totalDaysSinceFirstSubmission: item.totalDaysSinceFirstSubmission,
    submittedDays: item.submittedDays,
    reportingRatePercent: item.reportingRatePercent,
    missedSubmissionDays: missedSubmissionCount,
    stationLocation: formatStationLocation(
      item.schemeLatitude,
      item.schemeLongitude,
      fallback?.stationLocation
    ),
    lastSubmission:
      item.lastSubmissionAt != null
        ? formatReadingComplianceTimestamp(item.lastSubmissionAt, tableDateFormat)
        : fallback?.lastSubmission || 'N/A',
    reportingRate:
      item.reportingRatePercent != null
        ? formatPercent(item.reportingRatePercent)
        : fallback?.reportingRate || 'N/A',
    missingSubmissionCount:
      missedSubmissionCount != null
        ? formatCount(missedSubmissionCount)
        : fallback?.missingSubmissionCount || 'N/A',
  }
}

const getReadingComplianceItemKey = (item: ReadingComplianceItem, pageIndex: number) =>
  [
    item.schemeId ?? 'scheme',
    item.id,
    item.readingAt ?? item.lastSubmissionAt ?? 'no-timestamp',
    item.confirmedReading ?? 'no-reading',
    pageIndex,
  ].join('-')

/** The loaded pages as one list, without the readings a page repeats. */
export const flattenReadingCompliancePages = (
  pages: ReadingComplianceResponse[]
): ReadingComplianceItem[] => {
  const seenKeys = new Set<string>()

  return pages.flatMap((page, pageIndex) =>
    page.data.content.filter((item) => {
      const itemKey = getReadingComplianceItemKey(item, pageIndex)
      if (seenKeys.has(itemKey)) {
        return false
      }

      seenKeys.add(itemKey)
      return true
    })
  )
}

export const isMissingDisplayValue = (value?: string | null) => {
  const normalized = value?.trim().toLowerCase()
  return !normalized || normalized === 'n/a'
}
