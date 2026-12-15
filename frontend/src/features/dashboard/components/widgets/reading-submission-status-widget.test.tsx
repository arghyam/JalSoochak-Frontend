import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { DashboardLevelKey } from '../../types/dashboard-layout'
import type { DashboardWidgetData } from './dashboard-widget-props'
import { buildWidgetData } from './__fixtures__/widget-data'
import { ReadingSubmissionStatusWidget } from './reading-submission-status-widget'

type ChartProps = Record<string, unknown>

const mockReadingSubmissionStatusChart = jest.fn((_props: ChartProps) => (
  <div data-testid="reading-submission-status-chart" />
))

jest.mock('../charts', () => ({
  ReadingSubmissionStatusChart: (props: ChartProps) => mockReadingSubmissionStatusChart(props),
}))

const withStatuses = (
  readingSubmissionStatus: DashboardWidgetData['readingSubmissionStatus']
): DashboardWidgetData => ({ ...buildWidgetData(), readingSubmissionStatus })

const renderWidget = (level: DashboardLevelKey, data: DashboardWidgetData = buildWidgetData()) =>
  renderWithProviders(<ReadingSubmissionStatusWidget level={level} options={{}} data={data} />)

describe('ReadingSubmissionStatusWidget', () => {
  beforeEach(() => {
    mockReadingSubmissionStatusChart.mockClear()
  })

  it.each<DashboardLevelKey>(['LGD_2', 'LGD_5'])(
    'draws the submission statuses under its title and glossary tooltip at %s',
    (level) => {
      renderWidget(level)

      expect(screen.getByText('Reading Submission Status')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Reading Submission Status info' })).toBeTruthy()
      expect(mockReadingSubmissionStatusChart).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: [{ label: 'Compliant Submissions', value: 60 }],
          height: '336px',
        })
      )
    }
  )

  it('leaves an empty selection to the chart, which draws its own empty state', () => {
    renderWidget('LGD_2', withStatuses({ data: [], isLoading: false, isError: false }))

    expect(mockReadingSubmissionStatusChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: [] })
    )
  })

  it('shows a spinner while the statuses load, at the leaf too', () => {
    renderWidget('LGD_5', withStatuses({ data: [], isLoading: true, isError: false }))

    expect(screen.getByText('Loading...')).toBeTruthy()
    expect(mockReadingSubmissionStatusChart).not.toHaveBeenCalled()
  })

  it('shows the error message when the statuses fail to load', () => {
    renderWidget('LGD_2', withStatuses({ data: [], isLoading: false, isError: true }))

    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
    expect(mockReadingSubmissionStatusChart).not.toHaveBeenCalled()
  })
})
