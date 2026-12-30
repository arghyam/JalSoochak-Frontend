import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type {
  PumpOperatorsBySchemeQueryParams,
  PumpOperatorsBySchemeResponse,
  ReadingComplianceQueryParams,
  ReadingComplianceResponse,
} from '../../types'
import type { ReadingComplianceWidgetData } from './dashboard-widget-props'
import { ReadingComplianceSection } from './reading-compliance-section'

// The real queries and table run here; only the API is mocked. jsdom has no layout, so the table
// never overflows and asks for the next page as soon as it can.
const mockGetReadingCompliance =
  jest.fn<(params: ReadingComplianceQueryParams) => Promise<ReadingComplianceResponse>>()
const mockGetPumpOperatorsByScheme =
  jest.fn<(params: PumpOperatorsBySchemeQueryParams) => Promise<PumpOperatorsBySchemeResponse>>()

jest.mock('../../services/api/dashboard-api', () => ({
  dashboardApi: {
    getReadingCompliance: (params: ReadingComplianceQueryParams) =>
      mockGetReadingCompliance(params),
    getPumpOperatorsByScheme: (params: PumpOperatorsBySchemeQueryParams) =>
      mockGetPumpOperatorsByScheme(params),
    getPumpOperatorDetails: () => new Promise(() => undefined),
  },
}))

const MARCH = { startDate: '2026-03-01', endDate: '2026-03-31' }
const APRIL = { startDate: '2026-04-01', endDate: '2026-04-30' }

const LOAD_ERROR = 'Failed to load data. Please try again.'

const readingsPage = (
  confirmedReadings: number[],
  page = 0,
  totalPages = 1
): ReadingComplianceResponse => ({
  status: 200,
  message: 'ok',
  data: {
    content: confirmedReadings.map((confirmedReading) => ({
      id: 4,
      uuid: 'uuid-4',
      name: 'Ajay Yadav',
      schemeId: 3,
      readingAt: '2026-03-17T15:06:10',
      lastSubmissionAt: '2026-03-17T15:06:10',
      confirmedReading,
    })),
    number: page,
    totalPages,
  },
})

const operatorsOf = (schemeId: number, names: string[]): PumpOperatorsBySchemeResponse => ({
  status: 200,
  message: 'ok',
  data: [
    {
      schemeId,
      schemeName: `Scheme name ${schemeId}`,
      pumpOperators: names.map((name, index) => ({
        id: schemeId * 10 + index,
        uuid: `uuid-${schemeId}-${index}`,
        name,
        email: '',
        phoneNumber: '',
        status: 1,
      })),
    },
  ],
})

const sectionFor = (overrides: Partial<ReadingComplianceWidgetData> = {}) => (
  <ReadingComplianceSection
    pumpOperator={{
      name: 'N/A',
      scheme: 'N/A',
      stationLocation: 'N/A',
      lastSubmission: 'N/A',
      reportingRate: 'N/A',
      missingSubmissionCount: 'N/A',
    }}
    tenantCode="as"
    schemeId={3}
    schemeIds={[3]}
    isSchemeListLoading={false}
    isSchemeListError={false}
    onSchemeListRetry={() => undefined}
    {...MARCH}
    {...overrides}
  />
)

describe('ReadingComplianceSection', () => {
  beforeEach(() => {
    mockGetReadingCompliance.mockReset()
    mockGetPumpOperatorsByScheme.mockReset()
    mockGetReadingCompliance.mockResolvedValue(readingsPage([]))
    mockGetPumpOperatorsByScheme.mockImplementation(({ scheme_id }) =>
      Promise.resolve(operatorsOf(scheme_id ?? 0, ['Ajay Yadav']))
    )
  })

  it('replaces the loaded readings when the dates change', async () => {
    let resolveApril: (response: ReadingComplianceResponse) => void = () => undefined
    mockGetReadingCompliance.mockImplementation(({ startDate, page = 0 }) =>
      startDate === MARCH.startDate
        ? Promise.resolve(readingsPage([1000 + page], page, 2))
        : new Promise((resolve) => {
            resolveApril = resolve
          })
    )
    const view = renderWithProviders(sectionFor())
    expect(await screen.findByText('1001')).toBeTruthy()
    expect(screen.getByText('1000')).toBeTruthy()

    view.rerender(sectionFor(APRIL))

    expect(screen.queryByText('1000')).toBeNull()
    expect(screen.queryByText('1001')).toBeNull()
    expect(screen.getByText('Loading...')).toBeTruthy()
    expect(mockGetReadingCompliance).toHaveBeenLastCalledWith(
      expect.objectContaining({ ...APRIL, page: 0 })
    )

    resolveApril(readingsPage([2000]))
    expect(await screen.findByText('2000')).toBeTruthy()
    expect(screen.queryByText('1000')).toBeNull()
  })

  it('shows a failed load with a Retry that loads the readings', async () => {
    mockGetReadingCompliance.mockRejectedValueOnce(new Error('down'))
    renderWithProviders(sectionFor())

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText(LOAD_ERROR)).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()

    mockGetReadingCompliance.mockResolvedValue(readingsPage([1000]))
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('1000')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps the loaded readings when the next page fails, and retries only that page', async () => {
    mockGetReadingCompliance
      .mockResolvedValueOnce(readingsPage([1000], 0, 2))
      .mockRejectedValueOnce(new Error('down'))
    renderWithProviders(sectionFor())

    const alert = await screen.findByRole('alert')
    expect(screen.getByText('1000')).toBeTruthy()
    fireEvent.scroll(screen.getByTestId('reading-compliance-scroll-area'))
    expect(mockGetReadingCompliance).toHaveBeenCalledTimes(2)

    mockGetReadingCompliance.mockResolvedValueOnce(readingsPage([1001], 1, 2))
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('1001')).toBeTruthy()
    expect(screen.getByText('1000')).toBeTruthy()
    expect(mockGetReadingCompliance.mock.calls.map(([params]) => params.page)).toEqual([0, 1, 1])
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })

  it('says there is no data when the scheme has no operators or readings', async () => {
    mockGetPumpOperatorsByScheme.mockResolvedValue(operatorsOf(3, []))
    renderWithProviders(sectionFor())

    expect(await screen.findAllByText('No data available')).toHaveLength(2)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows both cards loading while the scheme list loads', () => {
    renderWithProviders(
      sectionFor({ schemeId: undefined, schemeIds: [], isSchemeListLoading: true })
    )

    expect(screen.getAllByText('Loading...')).toHaveLength(2)
    expect(screen.queryByText('No data available')).toBeNull()
    expect(mockGetReadingCompliance).not.toHaveBeenCalled()
  })

  it('shows a failed scheme list with a Retry that loads the list again', () => {
    const onSchemeListRetry = jest.fn()
    renderWithProviders(
      sectionFor({
        schemeId: undefined,
        schemeIds: [],
        isSchemeListError: true,
        onSchemeListRetry,
      })
    )

    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(2)
    expect(screen.queryByText('No data available')).toBeNull()

    alerts.forEach((alert) => fireEvent.click(within(alert).getByRole('button', { name: 'Retry' })))
    expect(onSchemeListRetry).toHaveBeenCalledTimes(2)
  })

  it('says there is no data when the leaf has no schemes', () => {
    renderWithProviders(sectionFor({ schemeId: undefined, schemeIds: [] }))

    expect(screen.getAllByText('No data available')).toHaveLength(2)
    expect(screen.queryByText('Loading...')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps the loaded readings while the scheme list reloads or fails', async () => {
    mockGetReadingCompliance.mockResolvedValue(readingsPage([1000]))
    const view = renderWithProviders(sectionFor())
    expect(await screen.findByText('1000')).toBeTruthy()

    view.rerender(sectionFor({ isSchemeListLoading: true }))
    expect(screen.getByText('1000')).toBeTruthy()

    view.rerender(sectionFor({ isSchemeListError: true }))
    expect(screen.getByText('1000')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows a failed operator load with a Retry, not another submitter', async () => {
    mockGetReadingCompliance.mockResolvedValue(readingsPage([1000]))
    mockGetPumpOperatorsByScheme.mockRejectedValueOnce(new Error('down'))
    renderWithProviders(sectionFor())

    const alert = await screen.findByRole('alert')
    expect(await screen.findByText('1000')).toBeTruthy()
    expect(screen.queryByText('Reporting rate')).toBeNull()

    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Reporting rate')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('only reports the operator failure of the picked scheme', async () => {
    mockGetPumpOperatorsByScheme.mockImplementation(({ scheme_id }) =>
      scheme_id === 8
        ? Promise.reject(new Error('down'))
        : Promise.resolve(operatorsOf(3, ['Ajay Yadav']))
    )
    renderWithProviders(sectionFor({ schemeIds: [3, 8] }))

    expect(await screen.findByText('Reporting rate')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Select scheme' }))
    fireEvent.click(screen.getByText('Scheme 8'))

    expect(await screen.findByRole('alert')).toBeTruthy()
  })

  it('starts at the first operator after another scheme is picked', async () => {
    mockGetPumpOperatorsByScheme.mockImplementation(({ scheme_id }) =>
      Promise.resolve(
        scheme_id === 8
          ? operatorsOf(8, ['Sanjay Roy', 'Anil Gogoi'])
          : operatorsOf(3, ['Ajay Yadav', 'Vikram Singh'])
      )
    )
    renderWithProviders(sectionFor({ schemeIds: [3, 8] }))

    fireEvent.click(await screen.findByRole('button', { name: '2' }))
    expect(screen.getAllByText('Vikram Singh').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Select scheme' }))
    fireEvent.click(screen.getByText('Scheme Name 8'))

    expect((await screen.findAllByText('Sanjay Roy')).length).toBeGreaterThan(0)
    expect(screen.queryByText('Anil Gogoi')).toBeNull()
  })
})
