import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { DashboardLevelKey } from '../../types/dashboard-layout'
import type { DashboardWidgetData } from './dashboard-widget-props'
import { buildWidgetData, CHILD_REGION } from './__fixtures__/widget-data'
import { ReadingSubmissionRateWidget } from './reading-submission-rate-widget'

type ChartProps = Record<string, unknown>

const mockReadingSubmissionRateChart = jest.fn((_props: ChartProps) => (
  <div data-testid="reading-submission-rate-chart" />
))

jest.mock('../charts', () => ({
  ReadingSubmissionRateChart: (props: ChartProps) => mockReadingSubmissionRateChart(props),
}))

const withSubmissionRate = (
  readingSubmissionRate: DashboardWidgetData['readingSubmissionRate']
): DashboardWidgetData => ({ ...buildWidgetData(), readingSubmissionRate })

const renderWidget = (
  data: DashboardWidgetData = buildWidgetData(),
  level: DashboardLevelKey = 'LGD_2'
) => renderWithProviders(<ReadingSubmissionRateWidget level={level} options={{}} data={data} />)

describe('ReadingSubmissionRateWidget', () => {
  beforeEach(() => {
    mockReadingSubmissionRateChart.mockClear()
  })

  it('draws each child region under its title and glossary tooltip, with no view-by select', () => {
    renderWidget()

    expect(screen.getByText('Reading Submission Rate')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reading submission rate info' })).toBeTruthy()
    expect(screen.queryByLabelText(/view by$/i)).toBeNull()
    expect(mockReadingSubmissionRateChart).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: [CHILD_REGION],
        entityLabel: 'Blocks',
        dateFormat: 'DD/MM/YYYY',
      })
    )
  })

  it('keeps its glossary tooltip on the national page, labelled with the states', () => {
    renderWidget({ ...buildWidgetData(), childEntityLabel: 'States/UTs' }, 'NATIONAL')

    expect(screen.getByRole('button', { name: 'Reading submission rate info' })).toBeTruthy()
    expect(mockReadingSubmissionRateChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ entityLabel: 'States/UTs' })
    )
  })

  it('shows the empty state when no child region has a rate', () => {
    renderWidget(withSubmissionRate({ data: [], isLoading: false, isError: false }))

    expect(screen.getByText('No data available')).toBeTruthy()
    expect(mockReadingSubmissionRateChart).not.toHaveBeenCalled()
  })

  it('shows a spinner while the rates load', () => {
    renderWidget(withSubmissionRate({ data: [], isLoading: true, isError: false }))

    expect(screen.getByText('Loading...')).toBeTruthy()
    expect(mockReadingSubmissionRateChart).not.toHaveBeenCalled()
  })

  it('shows the error message when the rates fail to load', () => {
    renderWidget(withSubmissionRate({ data: [CHILD_REGION], isLoading: false, isError: true }))

    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
    expect(mockReadingSubmissionRateChart).not.toHaveBeenCalled()
  })
})
