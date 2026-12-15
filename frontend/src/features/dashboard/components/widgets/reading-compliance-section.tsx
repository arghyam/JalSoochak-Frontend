import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import {
  Avatar,
  Box,
  Button,
  Flex,
  Grid,
  Icon,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Text,
  type BoxProps,
} from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { LuArrowLeft, LuArrowRight, LuChevronDown } from 'react-icons/lu'
import { ChartEmptyState, ChartInfoTooltip } from '@/shared/components/common'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import type {
  ReadingComplianceData,
  ReadingComplianceItem,
  VillagePumpOperatorDetails,
} from '../../types'
import { dashboardApi } from '../../services/api/dashboard-api'
import { dashboardQueryKeys } from '../../services/query/dashboard-query-keys'
import { usePumpOperatorDetailsQuery } from '../../services/query/use-pump-operator-details-query'
import { useReadingComplianceQuery } from '../../services/query/use-reading-compliance-query'
import { ReadingComplianceTable } from '../tables'
import { toCapitalizedWords } from '../../utils/format-location-label'
import type { ReadingComplianceWidgetData } from './dashboard-widget-props'
import {
  formatContactValue,
  formatOperatorStatus,
  formatReadingComplianceTimestamp,
  getOperatorMappingKey,
  getReadingAtValue,
  getReadingComplianceItemKey,
  getReadingComplianceTimestampValue,
  isMissingDisplayValue,
  isSameOperator,
  mapPumpOperatorDetailsToVillageDetails,
  mapPumpOperatorSummaryToVillageDetails,
  mapReadingComplianceItemToVillageDetails,
} from './reading-compliance-mappers'

const READING_COMPLIANCE_PAGE_SIZE = 50

const CARD_STYLE = {
  bg: 'white',
  borderWidth: '0.5px',
  borderRadius: '12px',
  borderColor: 'neutral.200',
  px: 4,
  py: 6,
  h: '430px',
  minW: 0,
} as const satisfies BoxProps

type ReadingComplianceCardsProps = {
  villagePumpOperatorDetails: VillagePumpOperatorDetails
  tenantCode?: string
  allSchemeIds: number[]
  startDate?: string
  endDate?: string
  tableDateFormat?: string
}

/** The pump-operator card and the readings table for one tenant's set of schemes. */
function ReadingComplianceCards({
  villagePumpOperatorDetails,
  tenantCode,
  allSchemeIds,
  startDate,
  endDate,
  tableDateFormat,
}: ReadingComplianceCardsProps) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])
  const [pumpOperatorPage, setPumpOperatorPage] = useState(1)
  const [readingCompliancePage, setReadingCompliancePage] = useState(0)
  const [loadedReadingCompliancePages, setLoadedReadingCompliancePages] = useState<
    Record<number, ReadingComplianceItem[]>
  >({})
  const [selectedSchemeId, setSelectedSchemeId] = useState<number | undefined>(allSchemeIds[0])

  // Fetch pump operators for every scheme in parallel
  const schemeQueries = useQueries({
    queries: allSchemeIds.map((schemeId) => ({
      queryKey: dashboardQueryKeys.pumpOperatorsByScheme(
        tenantCode ? { tenant_code: tenantCode, scheme_id: schemeId } : null
      ),
      queryFn: () =>
        dashboardApi.getPumpOperatorsByScheme({ tenant_code: tenantCode!, scheme_id: schemeId }),
      enabled: Boolean(tenantCode),
      retry: false,
    })),
  })

  const allPumpOperatorsByScheme = useMemo(
    () => schemeQueries.filter((q) => q.data != null).flatMap((q) => q.data!.data),
    [schemeQueries]
  )

  const schemeOptions = useMemo(
    () =>
      allSchemeIds.map((schemeId) => {
        const found = allPumpOperatorsByScheme.find((item) => item.schemeId === schemeId)
        return {
          value: schemeId,
          label: found?.schemeName ? toCapitalizedWords(found.schemeName) : `Scheme ${schemeId}`,
        }
      }),
    [allSchemeIds, allPumpOperatorsByScheme]
  )

  const fallbackPumpOperatorPages = useMemo(
    () => [villagePumpOperatorDetails],
    [villagePumpOperatorDetails]
  )

  const pumpOperatorApiPages = useMemo(
    () =>
      allPumpOperatorsByScheme
        .filter(
          (schemeGroup) => selectedSchemeId == null || schemeGroup.schemeId === selectedSchemeId
        )
        .flatMap((schemeGroup) =>
          schemeGroup.pumpOperators.map((operator) =>
            mapPumpOperatorSummaryToVillageDetails(
              operator,
              schemeGroup.schemeId,
              schemeGroup.schemeName,
              fallbackPumpOperatorPages.find((fallbackOperator) =>
                isSameOperator(operator, fallbackOperator)
              )
            )
          )
        ),
    [allPumpOperatorsByScheme, fallbackPumpOperatorPages, selectedSchemeId]
  )

  const pumpOperatorPages = useMemo(
    () => (pumpOperatorApiPages.length > 0 ? pumpOperatorApiPages : fallbackPumpOperatorPages),
    [fallbackPumpOperatorPages, pumpOperatorApiPages]
  )

  const totalPumpOperatorPages = Math.max(1, pumpOperatorPages.length)
  const activePumpOperatorPage = Math.min(pumpOperatorPage, totalPumpOperatorPages)
  const activePumpOperator =
    pumpOperatorPages[activePumpOperatorPage - 1] ?? villagePumpOperatorDetails
  const activePumpOperatorKey =
    activePumpOperator.mappingKey ?? getOperatorMappingKey(activePumpOperator)
  // The public detail endpoint is keyed on the operator uuid, not the sequential id — the id route
  // is authenticated. Every list this page reads from already carries the uuid.
  const activePumpOperatorUuid = activePumpOperator.uuid
  const activePumpOperatorSchemeId = activePumpOperator.schemeId

  // Reset all paging when the selected scheme changes
  const prevSelectedSchemeRef = useRef(selectedSchemeId)
  useEffect(() => {
    if (prevSelectedSchemeRef.current !== selectedSchemeId) {
      prevSelectedSchemeRef.current = selectedSchemeId
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPumpOperatorPage(1)
      setReadingCompliancePage(0)
      setLoadedReadingCompliancePages({})
    }
  }, [selectedSchemeId])

  const activePumpOperatorDetailsParams = useMemo(
    () =>
      tenantCode &&
      typeof activePumpOperatorUuid === 'string' &&
      activePumpOperatorUuid.length > 0 &&
      typeof activePumpOperatorSchemeId === 'number' &&
      startDate &&
      endDate
        ? {
            tenant_code: tenantCode,
            pumpOperatorUuid: activePumpOperatorUuid,
            scheme_id: activePumpOperatorSchemeId,
            startDate,
            endDate,
          }
        : null,
    [activePumpOperatorUuid, activePumpOperatorSchemeId, endDate, startDate, tenantCode]
  )

  const readingComplianceParams = useMemo(
    () =>
      tenantCode && typeof selectedSchemeId === 'number'
        ? {
            tenant_code: tenantCode,
            scheme_id: selectedSchemeId,
            startDate,
            endDate,
            page: readingCompliancePage,
            size: READING_COMPLIANCE_PAGE_SIZE,
          }
        : null,
    [selectedSchemeId, endDate, readingCompliancePage, startDate, tenantCode]
  )

  const { data: pumpOperatorDetailsApiData } = usePumpOperatorDetailsQuery({
    params: activePumpOperatorDetailsParams,
    enabled: Boolean(activePumpOperatorDetailsParams),
  })
  const { data: readingComplianceApiData, isFetching: isReadingComplianceFetching } =
    useReadingComplianceQuery({
      params: readingComplianceParams,
      enabled: Boolean(readingComplianceParams),
    })

  const currentPageItems = useMemo(
    () => readingComplianceApiData?.data.content ?? [],
    [readingComplianceApiData?.data.content]
  )
  const currentResponsePage = readingComplianceApiData?.data.number ?? readingCompliancePage
  const currentPageSignature = useMemo(
    () =>
      currentPageItems
        .map((item, index) => getReadingComplianceItemKey(item, index, currentResponsePage))
        .join('|'),
    [currentPageItems, currentResponsePage]
  )

  useEffect(() => {
    // Snapshots fetched pages into local state so older history remains
    // available while newer pages are loading (infinite scroll accumulation).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadedReadingCompliancePages((currentPages) => {
      const existingPageItems = currentPages[currentResponsePage] ?? []
      const existingPageSignature = existingPageItems
        .map((item, index) => getReadingComplianceItemKey(item, index, currentResponsePage))
        .join('|')

      if (existingPageSignature === currentPageSignature) {
        return currentPages
      }

      return {
        ...currentPages,
        [currentResponsePage]: currentPageItems,
      }
    })
  }, [currentPageItems, currentPageSignature, currentResponsePage])

  const readingComplianceItems = useMemo(() => {
    if (!readingComplianceParams) {
      return []
    }

    const mergedItems: ReadingComplianceItem[] = []
    const existingKeys = new Set<string>()

    const loadedPageNumbers = Object.keys(loadedReadingCompliancePages)
      .map((pageNumber) => Number(pageNumber))
      .filter((pageNumber) => Number.isFinite(pageNumber))
      .sort((left, right) => left - right)

    for (const pageIndex of loadedPageNumbers) {
      const pageItems = loadedReadingCompliancePages[pageIndex] ?? []

      pageItems.forEach((item, index) => {
        const itemKey = getReadingComplianceItemKey(item, index, pageIndex)

        if (!existingKeys.has(itemKey)) {
          existingKeys.add(itemKey)
          mergedItems.push(item)
        }
      })
    }

    return mergedItems
  }, [loadedReadingCompliancePages, readingComplianceParams])

  const totalPages = readingComplianceApiData?.data.totalPages
  const hasMoreReadingCompliancePages =
    typeof totalPages === 'number'
      ? currentResponsePage + 1 < totalPages
      : currentPageItems.length === READING_COMPLIANCE_PAGE_SIZE

  const resolvedActivePumpOperator = useMemo(() => {
    const detailsPayload = pumpOperatorDetailsApiData?.data

    if (detailsPayload) {
      return mapPumpOperatorDetailsToVillageDetails(
        detailsPayload,
        activePumpOperator,
        tableDateFormat
      )
    }

    // Fall back to the latest compliance row for display purposes
    const latestComplianceItem = readingComplianceItems[0]
    if (latestComplianceItem) {
      return mapReadingComplianceItemToVillageDetails(
        latestComplianceItem,
        activePumpOperator,
        tableDateFormat
      )
    }

    return activePumpOperator
  }, [
    activePumpOperator,
    pumpOperatorDetailsApiData?.data,
    readingComplianceItems,
    tableDateFormat,
  ])

  // Reading compliance is fetched per scheme; rows belong to the selected scheme.
  const readingComplianceRows = useMemo(() => {
    const apiRows: ReadingComplianceData[] = readingComplianceItems.map((item, index) => ({
      id: [
        item.schemeId ?? selectedSchemeId ?? 'scheme',
        item.id,
        item.readingAt ?? item.lastSubmissionAt ?? 'no-timestamp',
        item.confirmedReading ?? 'no-reading',
        index,
      ].join('-'),
      name: item.name?.trim() || 'N/A',
      village: 'N/A',
      lastSubmission: formatReadingComplianceTimestamp(
        getReadingComplianceTimestampValue(item),
        tableDateFormat
      ),
      readingAt: getReadingAtValue(item),
      readingValue:
        item.confirmedReading === null || item.confirmedReading === undefined
          ? 'N/A'
          : String(item.confirmedReading),
    }))

    if (apiRows.length > 0) {
      return apiRows
    }

    return [
      {
        id: `operator-${
          activePumpOperatorKey ??
          (resolvedActivePumpOperator.id ?? resolvedActivePumpOperator.name)
            .toString()
            .toLowerCase()
            .replace(/\s+/g, '-')
        }`,
        name: resolvedActivePumpOperator.name,
        village: 'N/A',
        lastSubmission: resolvedActivePumpOperator.lastSubmission,
        readingAt:
          resolvedActivePumpOperator.lastSubmissionAt ??
          resolvedActivePumpOperator.lastSubmission ??
          '',
        readingValue: 'N/A',
      },
    ]
  }, [
    activePumpOperatorKey,
    selectedSchemeId,
    readingComplianceItems,
    resolvedActivePumpOperator,
    tableDateFormat,
  ])

  const isPumpOperatorDetailsEmpty = useMemo(
    () =>
      [
        resolvedActivePumpOperator.name,
        resolvedActivePumpOperator.scheme,
        resolvedActivePumpOperator.stationLocation,
        resolvedActivePumpOperator.lastSubmission,
        resolvedActivePumpOperator.reportingRate,
        resolvedActivePumpOperator.missingSubmissionCount,
      ].every((value) => isMissingDisplayValue(value)),
    [resolvedActivePumpOperator]
  )
  const hasMeaningfulReadingComplianceRows = useMemo(
    () =>
      readingComplianceRows.some(
        (row) =>
          !isMissingDisplayValue(row.name) ||
          !isMissingDisplayValue(row.village) ||
          !isMissingDisplayValue(row.lastSubmission) ||
          !isMissingDisplayValue(row.readingAt) ||
          !isMissingDisplayValue(row.readingValue)
      ),
    [readingComplianceRows]
  )

  const handleReachReadingComplianceEnd = () => {
    if (!hasMoreReadingCompliancePages || isReadingComplianceFetching) {
      return
    }

    if ((readingComplianceApiData?.data.content ?? []).length === 0) {
      return
    }

    setReadingCompliancePage((currentPage) => currentPage + 1)
  }
  const visiblePageNumbers = useMemo(() => {
    if (totalPumpOperatorPages <= 3) {
      return Array.from({ length: totalPumpOperatorPages }, (_, index) => index + 1)
    }

    if (activePumpOperatorPage <= 2) {
      return [1, 2, 3]
    }

    if (activePumpOperatorPage >= totalPumpOperatorPages - 1) {
      return [totalPumpOperatorPages - 2, totalPumpOperatorPages - 1, totalPumpOperatorPages]
    }

    return [activePumpOperatorPage - 1, activePumpOperatorPage, activePumpOperatorPage + 1]
  }, [activePumpOperatorPage, totalPumpOperatorPages])

  const activeSchemeLabel =
    schemeOptions.find((opt) => opt.value === selectedSchemeId)?.label ??
    (selectedSchemeId != null ? `Scheme ${selectedSchemeId}` : '')

  const schemeDropdown =
    allSchemeIds.length > 1 ? (
      <Menu>
        <MenuButton
          as={Button}
          rightIcon={<LuChevronDown size={16} />}
          h="32px"
          px="12px"
          fontSize="16px"
          fontWeight="500"
          justifyContent="space-between"
          textAlign="left"
          marginRight="2px"
          borderRadius="4px"
          borderColor="primary.500"
          borderWidth="1px"
          bg="white"
          color="primary.500"
          _hover={{ borderColor: 'primary.500', bg: 'white' }}
          _focus={{ borderColor: 'primary.500', boxShadow: 'none' }}
          _active={{ bg: 'white' }}
          aria-label={t('pumpOperators.details.ariaSchemeSelect')}
        >
          {activeSchemeLabel}
        </MenuButton>
        <MenuList minW="180px" py={1}>
          {schemeOptions.map((option) => (
            <MenuItem
              key={option.value}
              onClick={() => setSelectedSchemeId(option.value)}
              fontSize="16px"
              bg="white"
              color="neutral.900"
              fontWeight="500"
              _hover={{ bg: 'neutral.100' }}
              _focus={{ bg: 'neutral.100' }}
            >
              {option.label}
            </MenuItem>
          ))}
        </MenuList>
      </Menu>
    ) : null

  return (
    <Grid templateColumns={{ base: '1fr', lg: 'repeat(2, 1fr)' }} gap={6}>
      <Box {...CARD_STYLE} overflow="hidden">
        <Flex direction="column" h="full">
          <Flex align="center" gap="6px" mb={4}>
            <Text textStyle="bodyText3" fontWeight="400">
              {t('pumpOperators.details.title', {
                defaultValue: 'Pump Operator Details',
              })}
            </Text>
            <ChartInfoTooltip
              tooltipContent={glossary.pumpOperatorDetails}
              ariaLabel={t('pumpOperators.details.ariaPumpOperatorDetails', {
                defaultValue: 'Pump operator details info',
              })}
            />
          </Flex>
          {isPumpOperatorDetailsEmpty ? (
            <Box flex={1} minH={0} display="flex">
              <ChartEmptyState minHeight="100%" />
            </Box>
          ) : (
            <Box>
              <Flex align="center" gap={3} mb={6}>
                <Avatar name={resolvedActivePumpOperator.name} boxSize="44px" />
                <Text textStyle="bodyText4" fontSize="14px" fontWeight="500" color="neutral.950">
                  {resolvedActivePumpOperator.name}
                </Text>
              </Flex>
              <Grid
                templateColumns={{ base: '1fr', sm: '1fr auto' }}
                columnGap="24px"
                rowGap="12px"
                alignItems="center"
              >
                <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                  {t('pumpOperators.details.fields.stateSchemeId')}
                </Text>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                  wordBreak="break-word"
                >
                  {resolvedActivePumpOperator.stateSchemeId ?? 'N/A'}
                </Text>
                <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                  {t('pumpOperators.details.fields.centerSchemeId')}
                </Text>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                  wordBreak="break-word"
                >
                  {resolvedActivePumpOperator.centerSchemeId ?? 'N/A'}
                </Text>
                <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                  {t('pumpOperators.details.fields.schemeName', {
                    defaultValue: 'Scheme name',
                  })}
                </Text>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                  wordBreak="break-word"
                >
                  {resolvedActivePumpOperator.schemeName ||
                    resolvedActivePumpOperator.scheme ||
                    'N/A'}
                </Text>
                <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                  {t('pumpOperators.details.fields.phoneNumber', {
                    defaultValue: 'Phone number',
                  })}
                </Text>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                  wordBreak="break-word"
                >
                  {formatContactValue(resolvedActivePumpOperator.phoneNumber)}
                </Text>
                <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                  {t('pumpOperators.details.fields.email', {
                    defaultValue: 'Email',
                  })}
                </Text>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                  wordBreak="break-word"
                >
                  {formatContactValue(resolvedActivePumpOperator.email)}
                </Text>
                <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                  {t('pumpOperators.details.fields.status', {
                    defaultValue: 'Status',
                  })}
                </Text>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                >
                  {formatOperatorStatus(resolvedActivePumpOperator.status)}
                </Text>
                <Flex align="center" gap="4px">
                  <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                    {t('pumpOperators.details.fields.lastSubmission', {
                      defaultValue: 'Last submission',
                    })}
                  </Text>
                  <ChartInfoTooltip
                    tooltipContent={glossary.pumpOperatorLastSubmission}
                    ariaLabel={t('pumpOperators.details.ariaLastSubmission', {
                      defaultValue: 'Last submission info',
                    })}
                  />
                </Flex>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                >
                  {resolvedActivePumpOperator.lastSubmission}
                </Text>
                <Flex align="center" gap="4px">
                  <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                    {t('pumpOperators.details.fields.reportingRate', {
                      defaultValue: 'Reporting rate',
                    })}
                  </Text>
                  <ChartInfoTooltip
                    tooltipContent={glossary.pumpOperatorReportingRate}
                    ariaLabel={t('pumpOperators.details.ariaReportingRate', {
                      defaultValue: 'Reporting rate info',
                    })}
                  />
                </Flex>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                >
                  {resolvedActivePumpOperator.reportingRate}
                </Text>
                <Flex align="center" gap="4px">
                  <Text textStyle="bodyText4" fontWeight="400" color="neutral.600">
                    {t('pumpOperators.details.fields.missingSubmissionCount', {
                      defaultValue: 'Missing submission count',
                    })}
                  </Text>
                  <ChartInfoTooltip
                    tooltipContent={glossary.pumpOperatorMissingSubmissions}
                    ariaLabel={t('pumpOperators.details.ariaMissingSubmissionCount', {
                      defaultValue: 'Missing submission count info',
                    })}
                  />
                </Flex>
                <Text
                  textStyle="bodyText4"
                  fontWeight="400"
                  color="neutral.950"
                  textAlign={{ base: 'left', sm: 'right' }}
                >
                  {resolvedActivePumpOperator.missingSubmissionCount}
                </Text>
              </Grid>
            </Box>
          )}
          {!isPumpOperatorDetailsEmpty && totalPumpOperatorPages > 1 ? (
            <Flex
              mt={{ base: 4, md: 'auto' }}
              pt={{ base: 4, md: 6 }}
              align="center"
              justify="center"
              gap={{ base: 1.5, sm: 2 }}
              wrap="wrap"
              w="full"
              maxW="100%"
            >
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<Icon as={LuArrowLeft} boxSize={4} />}
                onClick={() =>
                  setPumpOperatorPage((previousPage) =>
                    Math.max(1, Math.min(previousPage, totalPumpOperatorPages) - 1)
                  )
                }
                isDisabled={activePumpOperatorPage === 1}
                px={{ base: 2, sm: 3 }}
                minW={0}
                aria-label={t('pumpOperators.details.pagination.previous', {
                  defaultValue: 'Previous',
                })}
              >
                <Text as="span" display={{ base: 'none', sm: 'inline' }}>
                  {t('pumpOperators.details.pagination.previous', {
                    defaultValue: 'Previous',
                  })}
                </Text>
              </Button>
              {visiblePageNumbers.map((pageNumber) => (
                <Button
                  key={pageNumber}
                  variant="outline"
                  size="sm"
                  minW="34px"
                  px={0}
                  borderRadius="8px"
                  borderColor="#D4D4D8"
                  bg={activePumpOperatorPage === pageNumber ? '#3291D1' : 'white'}
                  color={activePumpOperatorPage === pageNumber ? 'white' : 'neutral.700'}
                  _hover={{
                    bg: activePumpOperatorPage === pageNumber ? '#3291D1' : 'neutral.100',
                  }}
                  onClick={() => setPumpOperatorPage(pageNumber)}
                  flexShrink={0}
                >
                  {pageNumber}
                </Button>
              ))}
              <Button
                variant="ghost"
                size="sm"
                rightIcon={<Icon as={LuArrowRight} boxSize={4} />}
                onClick={() =>
                  setPumpOperatorPage((previousPage) =>
                    Math.min(
                      totalPumpOperatorPages,
                      Math.min(previousPage, totalPumpOperatorPages) + 1
                    )
                  )
                }
                isDisabled={activePumpOperatorPage === totalPumpOperatorPages}
                px={{ base: 2, sm: 3 }}
                minW={0}
                aria-label={t('pumpOperators.details.pagination.next', {
                  defaultValue: 'Next',
                })}
              >
                <Text as="span" display={{ base: 'none', sm: 'inline' }}>
                  {t('pumpOperators.details.pagination.next', {
                    defaultValue: 'Next',
                  })}
                </Text>
              </Button>
            </Flex>
          ) : null}
        </Flex>
      </Box>
      <Box {...CARD_STYLE}>
        <ReadingComplianceTable
          key={activePumpOperatorKey}
          data={hasMeaningfulReadingComplianceRows ? readingComplianceRows : []}
          dateFormat={tableDateFormat}
          showVillageColumn={false}
          scrollAreaMaxH="320px"
          fillHeight
          onReachEnd={
            hasMeaningfulReadingComplianceRows ? handleReachReadingComplianceEnd : undefined
          }
          title={t('outageAndSubmissionCharts.titles.readingCompliance', {
            defaultValue: 'Reading Compliance',
          })}
          tooltipContent={glossary.readingCompliance}
          headerRight={schemeDropdown}
        />
      </Box>
    </Grid>
  )
}

/**
 * The leaf's pump operators beside the readings of one of its schemes. It lays out its own two
 * columns, so it needs a row to itself.
 */
export function ReadingComplianceSection({
  pumpOperator,
  tenantCode,
  schemeId,
  schemeIds,
  startDate,
  endDate,
  tableDateFormat,
}: ReadingComplianceWidgetData) {
  const effectiveSchemeIds =
    schemeIds.length > 0
      ? schemeIds
      : schemeId != null
        ? [schemeId]
        : pumpOperator.schemeId != null
          ? [pumpOperator.schemeId]
          : []
  // Another tenant or set of schemes starts afresh: the picked scheme, the operator page and the
  // loaded readings all belong to the old one.
  const scopeKey = `${tenantCode ?? 'no-tenant'}:${[...effectiveSchemeIds].sort().join(',')}`

  return (
    <ReadingComplianceCards
      key={scopeKey}
      villagePumpOperatorDetails={pumpOperator}
      tenantCode={tenantCode}
      allSchemeIds={effectiveSchemeIds}
      startDate={startDate}
      endDate={endDate}
      tableDateFormat={tableDateFormat}
    />
  )
}
