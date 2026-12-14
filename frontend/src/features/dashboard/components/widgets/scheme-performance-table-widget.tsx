import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { DashboardLevelKey } from '../../types/dashboard-layout'
import { buildDashboardGlossary } from '../../utils/dashboard-glossary'
import { SchemePerformanceTable } from '../tables'
import type { DashboardWidgetProps } from './dashboard-widget-props'
import { WidgetCard } from './widget-card'
import { getWidgetErrorMessage } from './widget-labels'

type AreaColumnProps = {
  showVillageColumn?: boolean
  showBlockColumn?: boolean
  secondaryColumnLabel?: string
}

// The second level has always shown each scheme's block, headed "Block"; every other level shows
// the child region the scheme is in.
const BLOCK_COLUMN_LEVELS: ReadonlySet<DashboardLevelKey> = new Set(['LGD_2', 'DEPARTMENT_2'])

const getAreaColumnProps = (level: DashboardLevelKey, childEntityLabel: string): AreaColumnProps =>
  BLOCK_COLUMN_LEVELS.has(level)
    ? { showVillageColumn: false }
    : { secondaryColumnLabel: childEntityLabel, showBlockColumn: false }

/** A page of the selection's schemes, with their area, reporting rate and water supplied. */
export function SchemePerformanceTableWidget({
  level,
  data,
}: DashboardWidgetProps<'SCHEME_PERFORMANCE_TABLE'>) {
  const { t } = useTranslation('dashboard')
  const glossary = useMemo(() => buildDashboardGlossary(t), [t])
  const { table } = data.schemePerformance

  return (
    <WidgetCard>
      <SchemePerformanceTable
        title={t('pumpOperators.performanceTable.title', { defaultValue: 'Schemes Performance' })}
        tooltipContent={glossary.schemePerformance}
        data={table.data}
        isLoading={table.isLoading}
        errorMessage={table.isError ? getWidgetErrorMessage(t) : undefined}
        fillHeight
        {...getAreaColumnProps(level, data.childEntityLabel)}
        currentPage={table.page}
        totalPages={table.totalPages}
        onPageChange={table.onPageChange}
        sortBy={table.sortBy}
        sortDir={table.sortDirection}
        onSortChange={table.onSortChange}
        onDownload={table.onDownload}
        isDownloading={table.isDownloading}
      />
    </WidgetCard>
  )
}
