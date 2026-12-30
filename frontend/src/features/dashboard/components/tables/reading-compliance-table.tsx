import { useEffect, useRef } from 'react'
import type { ReactNode, UIEvent } from 'react'
import { Box, Flex, Table, Tbody, Td, Text, Th, Thead, Tr } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { formatIsoDateForDisplay, normalizeDateFormat } from '@/shared/utils/date-format'
import type { ReadingComplianceData } from '../../types'
import { ChartInfoTooltip } from '@/shared/components/common'

interface ReadingComplianceTableProps {
  data: ReadingComplianceData[]
  title?: string
  maxItems?: number
  showVillageColumn?: boolean
  scrollAreaMaxH?: string | number
  onReachEnd?: () => void
  fillHeight?: boolean
  dateFormat?: string
  tooltipContent?: ReactNode
  headerRight?: ReactNode
  /** Drawn instead of the rows, while they load or after they failed to. */
  placeholder?: ReactNode
  /** Drawn under the last row. */
  footer?: ReactNode
}

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T/

const formatSubmissionTimestamp = (value: string, dateFormat?: string) => {
  const normalized = value.trim()
  if (!ISO_TIMESTAMP_PATTERN.test(normalized)) {
    return value
  }

  const parsedDate = new Date(normalized)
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

export function ReadingComplianceTable({
  data,
  title,
  maxItems,
  showVillageColumn = true,
  scrollAreaMaxH = '432px',
  onReachEnd,
  fillHeight = false,
  dateFormat,
  tooltipContent,
  headerRight,
  placeholder,
  footer,
}: ReadingComplianceTableProps) {
  const { t } = useTranslation('dashboard')
  const hasReachedEndRef = useRef(false)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const resolvedTitle =
    title?.trim() ||
    t('outageAndSubmissionCharts.titles.readingCompliance', {
      defaultValue: 'Reading Compliance',
    })
  const safeMaxItems =
    typeof maxItems === 'number' && Number.isFinite(maxItems) ? Math.max(0, maxItems) : undefined
  const rows = typeof safeMaxItems === 'number' ? data.slice(0, safeMaxItems) : data
  const isEmpty = rows.length === 0
  const tableMinWidth = showVillageColumn ? '640px' : '100%'

  useEffect(() => {
    hasReachedEndRef.current = false
  }, [rows.length])

  useEffect(() => {
    if (!onReachEnd || rows.length === 0) {
      return
    }

    const container = scrollContainerRef.current

    if (!container) {
      return
    }

    const hasOverflow = container.scrollHeight - container.clientHeight > 24

    if (!hasOverflow && !hasReachedEndRef.current) {
      hasReachedEndRef.current = true
      onReachEnd()
    }
  }, [onReachEnd, rows.length])

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    if (!onReachEnd) {
      return
    }

    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight

    if (distanceFromBottom > 48) {
      hasReachedEndRef.current = false
      return
    }

    if (distanceFromBottom <= 24 && !hasReachedEndRef.current) {
      hasReachedEndRef.current = true
      onReachEnd()
    }
  }

  return (
    <Box
      borderRadius="lg"
      overflow="hidden"
      w="full"
      minW={0}
      h={fillHeight ? '100%' : 'auto'}
      display="flex"
      flexDirection="column"
    >
      <Flex align="center" justify="space-between" mb="16px">
        <Flex align="center" gap="6px">
          <Text textStyle="bodyText3" fontWeight="400">
            {resolvedTitle}
          </Text>
          {tooltipContent ? (
            <ChartInfoTooltip
              tooltipContent={tooltipContent}
              ariaLabel={t('aria.chartInfo', {
                title: resolvedTitle,
                defaultValue: '{{title}} info',
              })}
            />
          ) : null}
        </Flex>
        {headerRight ?? null}
      </Flex>
      {placeholder || isEmpty ? (
        <Box
          h={fillHeight ? undefined : '200px'}
          minH={fillHeight ? 0 : '200px'}
          flex={fillHeight ? 1 : undefined}
          display="flex"
          alignItems="center"
          justifyContent="center"
          textAlign="center"
          color="neutral.600"
        >
          {placeholder || (
            <Text>{t('common:noDataAvailable', { defaultValue: 'No data available' })}</Text>
          )}
        </Box>
      ) : (
        <Box
          ref={scrollContainerRef}
          data-testid="reading-compliance-scroll-area"
          maxH={fillHeight ? undefined : scrollAreaMaxH}
          h={fillHeight ? undefined : undefined}
          flex={fillHeight ? 1 : undefined}
          minH={fillHeight ? 0 : undefined}
          overflowY="auto"
          overflowX="auto"
          w="full"
          maxW="100%"
          minW={0}
          pr={2}
          pb={2}
          cursor={{ base: 'grab', md: 'auto' }}
          onScroll={handleScroll}
          sx={{
            WebkitOverflowScrolling: 'touch',
            '&::-webkit-scrollbar': { width: '4px', height: '4px' },
            '&::-webkit-scrollbar-track': { bg: 'neutral.100', borderRadius: '999px' },
            '&::-webkit-scrollbar-thumb': {
              bg: 'neutral.300',
              borderRadius: '999px',
              minHeight: '165px',
            },
            '&::-webkit-scrollbar-thumb:horizontal': { bg: 'primary.300' },
            '&:active': {
              cursor: 'grabbing',
            },
          }}
        >
          <Box w="full" minW={tableMinWidth}>
            <Table size="sm" w="full" minW={tableMinWidth} sx={{ tableLayout: 'auto' }}>
              <Thead
                sx={{
                  position: 'sticky',
                  top: 0,
                  zIndex: 1,
                  bg: 'white',
                  th: {
                    textStyle: 'bodyText7',
                    textTransform: 'none',
                    fontWeight: '500',
                    px: { base: 2, md: 3 },
                    py: { base: 3, md: 4 },
                    whiteSpace: 'nowrap',
                  },
                }}
              >
                <Tr>
                  <Th>
                    {t('outageAndSubmissionCharts.tables.readingCompliance.columns.name', {
                      defaultValue: 'Name',
                    })}
                  </Th>
                  {showVillageColumn ? (
                    <Th>
                      {t('outageAndSubmissionCharts.tables.readingCompliance.columns.village', {
                        defaultValue: 'Village',
                      })}
                    </Th>
                  ) : null}
                  <Th>
                    {t(
                      'outageAndSubmissionCharts.tables.readingCompliance.columns.lastSubmission',
                      {
                        defaultValue: 'Submission Date & Time',
                      }
                    )}
                  </Th>
                  <Th>
                    {t('outageAndSubmissionCharts.tables.readingCompliance.columns.readingValue', {
                      defaultValue: 'Reading Value',
                    })}
                  </Th>
                </Tr>
              </Thead>
              <Tbody
                sx={{
                  td: {
                    textStyle: 'bodyText7',
                    fontWeight: '400',
                    px: { base: 2, md: 3 },
                    py: { base: 2, md: 0 },
                    height: { base: 'auto', md: '40px' },
                    lineHeight: { base: '20px', md: '40px' },
                    whiteSpace: 'nowrap',
                  },
                }}
              >
                {rows.map((row) => (
                  <Tr key={row.id} _odd={{ bg: 'primary.25' }}>
                    <Td>{row.name}</Td>
                    {showVillageColumn ? <Td>{row.village}</Td> : null}
                    <Td>{formatSubmissionTimestamp(row.readingAt, dateFormat)}</Td>
                    <Td>{row.readingValue}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
          {footer}
        </Box>
      )}
    </Box>
  )
}
