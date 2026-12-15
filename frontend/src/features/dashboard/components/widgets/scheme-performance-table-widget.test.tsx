import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import type { ComponentProps } from 'react'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { DashboardLevelKey } from '../../types/dashboard-layout'
import type { SchemePerformanceTable } from '../tables'
import type { DashboardWidgetData, SchemePerformanceTableData } from './dashboard-widget-props'
import { buildWidgetData, SCHEME_ROW } from './__fixtures__/widget-data'
import { SchemePerformanceTableWidget } from './scheme-performance-table-widget'

type TableProps = ComponentProps<typeof SchemePerformanceTable>

const mockSchemePerformanceTable = jest.fn((_props: TableProps) => undefined)

// Pass-through spy: the table renders for real; its props show what the widget hands it.
jest.mock('../tables', () => {
  const actual = jest.requireActual<typeof import('../tables')>('../tables')
  return {
    ...actual,
    SchemePerformanceTable: (props: TableProps) => {
      mockSchemePerformanceTable(props)
      return <actual.SchemePerformanceTable {...props} />
    },
  }
})

const withTable = (table: Partial<SchemePerformanceTableData>): DashboardWidgetData => {
  const data = buildWidgetData()
  return {
    ...data,
    schemePerformance: {
      ...data.schemePerformance,
      table: { ...data.schemePerformance.table, ...table },
    },
  }
}

const renderWidget = (level: DashboardLevelKey, data: DashboardWidgetData = buildWidgetData()) =>
  renderWithProviders(<SchemePerformanceTableWidget level={level} options={{}} data={data} />)

const columnHeaders = () =>
  screen.getAllByRole('columnheader').map((header) => header.textContent?.trim() ?? '')

const ERROR_MESSAGE = 'Failed to load data. Please reload the page.'

describe('SchemePerformanceTableWidget', () => {
  beforeEach(() => {
    mockSchemePerformanceTable.mockClear()
  })

  it('draws the schemes under its title and glossary tooltip, filling its card', () => {
    renderWidget('LGD_3')

    expect(screen.getByText('Schemes Performance')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Schemes Performance info' })).toBeTruthy()
    expect(screen.getByText(SCHEME_ROW.name)).toBeTruthy()
    expect(mockSchemePerformanceTable).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [SCHEME_ROW], fillHeight: true })
    )
  })

  // The second level heads its column "Block" whatever its child regions are called.
  it.each<[DashboardLevelKey, string, string]>([
    ['LGD_1', 'Districts', 'Districts'],
    ['DEPARTMENT_1', 'Zones', 'Zones'],
    ['LGD_2', 'Blocks', 'Block'],
    ['DEPARTMENT_2', 'Circles', 'Block'],
    ['LGD_3', 'Gram Panchayats', 'Gram Panchayats'],
    ['DEPARTMENT_3', 'Divisions', 'Divisions'],
    ['LGD_4', 'Villages', 'Villages'],
    ['DEPARTMENT_4', 'Sub Divisions', 'Sub Divisions'],
  ])(
    'heads the area column at %s, whose child regions are %s, "%s"',
    (level, childEntityLabel, areaColumn) => {
      renderWidget(level, { ...buildWidgetData(), childEntityLabel })

      expect(columnHeaders()).toEqual([
        'Scheme Name',
        areaColumn,
        'Reporting Rate (%)',
        'Water Supplied',
      ])
    }
  )

  it('hands the table its page, sort and download, and passes the user’s changes back', () => {
    const onPageChange = jest.fn()
    const onSortChange = jest.fn()
    const onDownload = jest.fn()
    renderWidget(
      'LGD_3',
      withTable({
        page: 2,
        totalPages: 5,
        sortBy: 'reportingRate',
        sortDirection: 'asc',
        onPageChange,
        onSortChange,
        onDownload,
      })
    )

    expect(mockSchemePerformanceTable).toHaveBeenLastCalledWith(
      expect.objectContaining({
        currentPage: 2,
        totalPages: 5,
        sortDir: 'asc',
        isDownloading: false,
      })
    )

    fireEvent.click(screen.getByRole('button', { name: 'Download schemes performance' }))
    expect(onDownload).toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '3' }))
    expect(onPageChange).toHaveBeenCalledWith(3)
  })

  it('shows the empty state when the selection has no schemes', () => {
    renderWidget('LGD_3', withTable({ data: [] }))

    expect(screen.getByText('No data available')).toBeTruthy()
  })

  it('shows a spinner while the schemes load', () => {
    renderWidget('LGD_3', withTable({ data: [], isLoading: true }))

    expect(screen.getByText('Loading...')).toBeTruthy()
  })

  it('shows the error message when the schemes fail to load', () => {
    renderWidget('LGD_3', withTable({ isError: true }))

    expect(screen.getByText(ERROR_MESSAGE)).toBeTruthy()
    expect(screen.queryByText(SCHEME_ROW.name)).toBeNull()
  })
})
