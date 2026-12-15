import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { DashboardWidgetData, ReadingComplianceWidgetData } from './dashboard-widget-props'
import { buildWidgetData } from './__fixtures__/widget-data'
import { ReadingComplianceWidget } from './reading-compliance-widget'

type ReadingComplianceTableProps = {
  onReachEnd?: () => void
  data?: Array<unknown>
  dateFormat?: string
  headerRight?: ReactNode
}

const mockReadingComplianceTable = jest.fn((props: ReadingComplianceTableProps) => (
  <div>
    {props.headerRight ?? null}
    {props.data?.length ? (
      <div data-testid="reading-compliance-table" />
    ) : (
      <div>No data available</div>
    )}
    {props.onReachEnd ? (
      <button onClick={props.onReachEnd} type="button">
        Load more compliance
      </button>
    ) : null}
  </div>
))
let mockUseQueriesData: Array<{ data: unknown }> = []
const mockUsePumpOperatorDetailsQuery = jest.fn<(options: unknown) => { data: unknown }>(
  (_options: unknown) => ({ data: undefined })
)
const mockUseReadingComplianceQuery = jest.fn<
  (options: unknown) => { data: unknown; isFetching?: boolean }
>((_options: unknown) => ({ data: undefined, isFetching: false }))

jest.mock('../tables', () => ({
  ReadingComplianceTable: (props: unknown) =>
    mockReadingComplianceTable(props as ReadingComplianceTableProps),
}))

jest.mock('@tanstack/react-query', () => ({
  ...(jest.requireActual('@tanstack/react-query') as object),
  useQueries: () => mockUseQueriesData,
}))

jest.mock('../../services/query/use-pump-operator-details-query', () => ({
  usePumpOperatorDetailsQuery: (options: unknown) => mockUsePumpOperatorDetailsQuery(options),
}))

jest.mock('../../services/query/use-reading-compliance-query', () => ({
  useReadingComplianceQuery: (options: unknown) => mockUseReadingComplianceQuery(options),
}))

const villagePumpOperatorDetails = {
  id: 4,
  schemeId: 3,
  name: 'Ajay Yadav',
  schemeName: 'Rural Water Supply 001',
  scheme: 'Rural Water Supply 001',
  stationLocation: 'Central Pumping Station',
  lastSubmission: '11-02-24, 1:00pm',
  reportingRate: '85%',
  missingSubmissionCount: '3',
  inactiveDays: '2',
}

const secondVillagePumpOperatorDetails = {
  id: 7,
  uuid: 'uuid-7',
  schemeId: 9,
  name: 'Sanjay Roy',
  schemeName: 'Haluwating Bazar PWSS',
  scheme: 'Haluwating Bazar PWSS / 7714',
  stationLocation: '26.7783233, 94.5703217',
  lastSubmission: '17-03-26, 3:06pm',
  reportingRate: '68.75%',
  missingSubmissionCount: '10',
  inactiveDays: 'N/A',
}

const LEAF_READING_COMPLIANCE: ReadingComplianceWidgetData = {
  pumpOperator: villagePumpOperatorDetails,
  tenantCode: 'as',
  schemeId: 3,
  schemeIds: [3],
}

const withReadingCompliance = (
  readingCompliance: Partial<ReadingComplianceWidgetData>
): DashboardWidgetData => ({
  ...buildWidgetData(),
  readingCompliance: { ...LEAF_READING_COMPLIANCE, ...readingCompliance },
})

const widgetFor = (readingCompliance: Partial<ReadingComplianceWidgetData> = {}) => (
  <ReadingComplianceWidget
    level="LGD_5"
    options={{}}
    data={withReadingCompliance(readingCompliance)}
  />
)

const renderWidget = (readingCompliance: Partial<ReadingComplianceWidgetData> = {}) =>
  renderWithProviders(widgetFor(readingCompliance))

const lastComplianceRows = () =>
  (mockReadingComplianceTable.mock.calls.at(-1)?.[0] as { data: Array<{ name: string }> }).data

describe('ReadingComplianceWidget', () => {
  beforeEach(() => {
    mockReadingComplianceTable.mockClear()
    mockUseQueriesData = []
    mockUsePumpOperatorDetailsQuery.mockReset()
    mockUseReadingComplianceQuery.mockReset()
    mockUsePumpOperatorDetailsQuery.mockReturnValue({ data: undefined })
    mockUseReadingComplianceQuery.mockReturnValue({ data: undefined, isFetching: false })
  })

  it('draws the pump operator card beside the readings, in a row the layout owns', () => {
    renderWidget()

    expect(screen.getByText('Pump Operator Details')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Pump operator details info' })).toBeTruthy()
    expect(screen.getByTestId('reading-compliance-table')).toBeTruthy()
    expect(screen.queryByTestId('dashboard-row')).toBeNull()
  })

  it.each<[string, Partial<ReadingComplianceWidgetData>, number]>([
    ['the picked scheme', { schemeId: 9, schemeIds: [] }, 9],
    ["the placeholder operator's scheme", { schemeId: undefined, schemeIds: [] }, 3],
  ])('reads the readings of %s when the leaf lists no schemes', (_case, overrides, schemeId) => {
    renderWidget(overrides)

    expect(mockUseReadingComplianceQuery).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ scheme_id: schemeId }) })
    )
  })

  it('pages through the scheme operators with previous/next and page buttons', () => {
    mockUseQueriesData = [
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 3,
              schemeName: 'Rural Water Supply 001',
              pumpOperators: [
                { id: 4, uuid: 'uuid-1', name: 'Ajay Yadav', phoneNumber: '910000000001' },
                { id: 5, uuid: 'uuid-2', name: 'Vikram Singh', phoneNumber: '910000000002' },
                { id: 6, uuid: 'uuid-3', name: 'Neha Kumari', phoneNumber: '910000000003' },
              ],
            },
          ],
        },
      },
    ]

    renderWidget()

    expect(screen.getByText('Ajay Yadav')).toBeTruthy()
    expect(screen.getByText('910000000001')).toBeTruthy()
    expect(lastComplianceRows()).toEqual([expect.objectContaining({ name: 'Ajay Yadav' })])
    const previousButton = screen.getByRole('button', { name: 'Previous' })
    expect((previousButton as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: '2' }))
    expect(screen.getByText('Vikram Singh')).toBeTruthy()
    expect(screen.getByText('910000000002')).toBeTruthy()
    expect(lastComplianceRows()).toEqual([expect.objectContaining({ name: 'Vikram Singh' })])

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Neha Kumari')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(screen.getByText('Vikram Singh')).toBeTruthy()
  })

  it('passes tableDateFormat to reading compliance and formats village timestamps accordingly', () => {
    mockUseReadingComplianceQuery.mockReturnValue({
      data: {
        status: 200,
        message: 'Pump operators retrieved',
        data: {
          content: [
            {
              id: 4,
              uuid: 'uuid-1',
              name: 'Ajay Yadav',
              schemeId: 3,
              readingAt: '2026-03-17T15:06:10.896445',
              lastSubmissionAt: '2026-03-17T15:06:10.896445',
              confirmedReading: 104958.72,
            },
          ],
        },
      },
    })

    renderWidget({ tableDateFormat: 'MM/DD/YYYY' })

    const complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      dateFormat?: string
      data: Array<{ readingAt: string }>
    }

    expect(complianceProps.dateFormat).toBe('MM/DD/YYYY')
    expect(complianceProps.data[0]?.readingAt).toBe('2026-03-17T15:06:10.896445')
    expect(screen.getByText('03/17/2026, 3:06pm')).toBeTruthy()
  })

  it('hides pagination controls when only one operator row exists', () => {
    renderWidget()

    expect(screen.queryByRole('button', { name: 'Previous' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
  })

  it('shows no data available when pump operator details and compliance rows are all N/A', () => {
    renderWidget({
      pumpOperator: {
        name: 'N/A',
        scheme: 'N/A',
        stationLocation: 'N/A',
        lastSubmission: 'N/A',
        reportingRate: 'N/A',
        missingSubmissionCount: 'N/A',
        inactiveDays: 'N/A',
      },
      schemeIds: [],
    })

    expect(screen.getAllByText('No data available').length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText('Pump Operator Details')).toBeTruthy()
    expect(screen.queryByTestId('reading-compliance-table')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Previous' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
  })

  it('renders state scheme id and center scheme id rows without station location', () => {
    renderWidget()

    expect(screen.getByText('State Scheme ID')).toBeTruthy()
    expect(screen.getByText('Center Scheme ID')).toBeTruthy()
    expect(screen.queryByText('Scheme ID')).toBeNull()
    expect(screen.getByText('Scheme name')).toBeTruthy()
    expect(screen.getByText('Rural Water Supply 001')).toBeTruthy()
    expect(screen.queryByText('Station location')).toBeNull()
    expect(screen.queryByText('Central Pumping Station')).toBeNull()
    expect(screen.queryByText('Inactive days')).toBeNull()
  })

  it('renders phone number, email and status on the operator card', () => {
    mockUseQueriesData = [
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 3,
              schemeName: 'Rural Water Supply 001',
              pumpOperators: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  email: 'ajay@example.com',
                  phoneNumber: '910000000001',
                  status: 1,
                },
              ],
            },
          ],
        },
      },
    ]

    renderWidget()

    expect(screen.getByText('Phone number')).toBeTruthy()
    expect(screen.getByText('910000000001')).toBeTruthy()
    expect(screen.getByText('Email')).toBeTruthy()
    expect(screen.getByText('ajay@example.com')).toBeTruthy()
    expect(screen.getByText('Status')).toBeTruthy()
  })

  /**
   * The by-scheme summary sends TenantUserStatus as its numeric code, and the codes are the enum's
   * own -- INACTIVE(0), ACTIVE(1) -- not array positions. Reading 0 as "no status" renders a bare
   * "0" on a public page.
   */
  it('labels the numeric operator status codes from the by-scheme summary', () => {
    mockUseQueriesData = [
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 3,
              schemeName: 'Rural Water Supply 001',
              pumpOperators: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  email: 'ajay@example.com',
                  phoneNumber: '910000000001',
                  status: 0,
                },
              ],
            },
          ],
        },
      },
    ]

    renderWidget()

    expect(screen.getByText('Inactive')).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
  })

  it('labels the enum-name operator status from the detail endpoint', () => {
    mockUsePumpOperatorDetailsQuery.mockReturnValue({
      data: {
        status: 200,
        message: 'Pump operator retrieved',
        data: {
          id: 4,
          uuid: 'uuid-1',
          name: 'Ajay Yadav',
          email: 'ajay@example.com',
          phoneNumber: '910000000001',
          status: 'ACTIVE',
          schemeId: 3,
          schemeName: 'Rural Water Supply 001',
          schemeLatitude: null,
          schemeLongitude: null,
          lastSubmissionAt: null,
          firstSubmissionDate: null,
          totalDaysSinceFirstSubmission: null,
          submittedDays: 0,
          reportingRatePercent: null,
          missedSubmissionDays: null,
        },
      },
    })

    renderWidget()

    expect(screen.getByText('Active')).toBeTruthy()
  })

  it('renders all scheme submission rows from the reading compliance api', () => {
    mockUseReadingComplianceQuery.mockReturnValue({
      data: {
        status: 200,
        message: 'Pump operators retrieved',
        data: {
          content: [
            {
              id: 4,
              uuid: 'uuid-1',
              name: 'Ajay Yadav',
              schemeId: 3,
              readingAt: '2026-03-17T15:06:10.896445',
              lastSubmissionAt: '2026-03-17T15:06:10.896445',
              confirmedReading: 104958.72,
            },
            {
              id: 4,
              uuid: 'uuid-1',
              name: 'Ajay Yadav',
              schemeId: 3,
              readingAt: '2026-03-17T15:06:20.896445',
              lastSubmissionAt: '2026-03-17T15:06:20.896445',
              confirmedReading: 104602.8,
            },
          ],
        },
      },
    })

    renderWidget()

    const complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ id: string; name: string; readingValue: string }>
    }

    expect(mockUseReadingComplianceQuery).toHaveBeenCalledWith({
      params: {
        tenant_code: 'as',
        scheme_id: 3,
        page: 0,
        size: 50,
      },
      enabled: true,
    })
    expect(complianceProps.data).toHaveLength(2)
    expect(complianceProps.data.map((row) => row.name)).toEqual(['Ajay Yadav', 'Ajay Yadav'])
    expect(new Set(complianceProps.data.map((row) => row.id)).size).toBe(2)
    expect(complianceProps.data[0]?.readingValue).toBe('104958.72')
  })

  it('keeps scheme-level compliance unchanged when switching between operator pages', () => {
    mockUseQueriesData = [
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 3,
              schemeName: 'Rural Water Supply 001',
              pumpOperators: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  email: 'ajay@example.com',
                  phoneNumber: '910000000001',
                  status: 1,
                },
                {
                  id: 5,
                  uuid: 'uuid-2',
                  name: 'Vikram Singh',
                  email: 'vikram@example.com',
                  phoneNumber: '910000000002',
                  status: 1,
                },
              ],
            },
          ],
        },
      },
    ]
    // Compliance is now scheme-level — same rows regardless of which operator is shown
    mockUseReadingComplianceQuery.mockImplementation((options) => {
      const params = (options as { params?: { scheme_id?: number } | null }).params

      if (params?.scheme_id === 3) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  schemeId: 3,
                  schemeName: 'Rural Water Supply 001',
                  readingAt: '2026-03-17T15:06:10.896445',
                  lastSubmissionAt: '2026-03-17T15:06:10.896445',
                  confirmedReading: 104958.72,
                },
              ],
            },
          },
        }
      }

      return { data: undefined }
    })

    renderWidget()

    // Verify initial state: scheme-level compliance rows shown
    let complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string; readingValue: string }>
    }
    expect(complianceProps.data).toEqual([
      {
        id: '3-4-2026-03-17T15:06:10.896445-104958.72-0',
        name: 'Ajay Yadav',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:06pm',
        readingAt: '2026-03-17T15:06:10.896445',
        readingValue: '104958.72',
      },
    ])

    // Switch to page 2 — compliance table remains unchanged (scheme-level, not operator-level)
    fireEvent.click(screen.getByRole('button', { name: '2' }))

    complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string; readingValue: string }>
    }
    expect(complianceProps.data).toEqual([
      {
        id: '3-4-2026-03-17T15:06:10.896445-104958.72-0',
        name: 'Ajay Yadav',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:06pm',
        readingAt: '2026-03-17T15:06:10.896445',
        readingValue: '104958.72',
      },
    ])
  })

  it('normalizes uppercase scheme labels in pump operator details', async () => {
    mockUseReadingComplianceQuery.mockReturnValue({
      data: {
        status: 200,
        message: 'Pump operators retrieved',
        data: {
          content: [
            {
              id: 6040,
              uuid: 'uuid-sanjay',
              name: 'Sanjay Das',
              status: 'INACTIVE',
              schemeId: 1461,
              schemeName: 'BAMPARA PWSS',
              reportingRatePercent: 9.09,
              missingSubmissionCount: 10,
              inactiveDays: 10,
              readingAt: '2026-03-17T15:06:10.896445',
              lastSubmissionAt: '2026-03-17T15:06:10.896445',
              confirmedReading: 104958.72,
            },
          ],
        },
      },
      isFetching: false,
    })

    renderWidget({
      pumpOperator: secondVillagePumpOperatorDetails,
      schemeId: 1461,
      schemeIds: [],
    })

    await waitFor(() => {
      expect(screen.getByText('Bampara Pwss')).toBeTruthy()
    })
  })

  it('fetches reading compliance by scheme_id and not by pump_operator_id', () => {
    mockUseQueriesData = [
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 3,
              schemeName: 'Rural Water Supply 001',
              pumpOperators: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  email: 'ajay@example.com',
                  phoneNumber: '910000000001',
                  status: 1,
                },
                {
                  id: 5,
                  uuid: 'uuid-2',
                  name: 'Vikram Singh',
                  email: 'vikram@example.com',
                  phoneNumber: '910000000002',
                  status: 1,
                },
              ],
            },
          ],
        },
      },
    ]
    mockUseReadingComplianceQuery.mockImplementation((options) => {
      const params = (options as { params?: { scheme_id?: number } | null }).params

      if (params?.scheme_id === 3) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  schemeId: 3,
                  schemeName: 'Rural Water Supply 001',
                  readingAt: '2026-03-17T15:06:10.896445',
                  lastSubmissionAt: '2026-03-17T15:06:10.896445',
                  confirmedReading: 104958.72,
                },
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  schemeId: 3,
                  schemeName: 'Rural Water Supply 001',
                  readingAt: '2026-03-17T15:05:10.896445',
                  lastSubmissionAt: '2026-03-17T15:05:10.896445',
                  confirmedReading: 104602.8,
                },
              ],
            },
          },
        }
      }

      return { data: undefined }
    })

    renderWidget()

    // Compliance is fetched with scheme_id only — no pump_operator_id
    expect(mockUseReadingComplianceQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({
          scheme_id: 3,
        }),
      })
    )
    expect(mockUseReadingComplianceQuery).not.toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({
          pump_operator_id: expect.anything(),
        }),
      })
    )

    // Switching operators does not change compliance rows
    fireEvent.click(screen.getByRole('button', { name: '2' }))

    const complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string; readingValue: string }>
    }
    expect(complianceProps.data).toEqual([
      {
        id: '3-4-2026-03-17T15:06:10.896445-104958.72-0',
        name: 'Ajay Yadav',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:06pm',
        readingAt: '2026-03-17T15:06:10.896445',
        readingValue: '104958.72',
      },
      {
        id: '3-4-2026-03-17T15:05:10.896445-104602.8-1',
        name: 'Ajay Yadav',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:05pm',
        readingAt: '2026-03-17T15:05:10.896445',
        readingValue: '104602.8',
      },
    ])
  })

  it('clears old compliance rows when the leaf moves to other schemes without a refresh', () => {
    mockUseReadingComplianceQuery.mockImplementation((options) => {
      const params = (options as { params?: { scheme_id?: number } | null }).params

      if (params?.scheme_id === 3) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  schemeId: 3,
                  readingAt: '2026-03-17T15:06:20.896445',
                  lastSubmissionAt: '2026-03-17T15:06:20.896445',
                  confirmedReading: 104602.8,
                },
              ],
            },
          },
        }
      }

      if (params?.scheme_id === 9) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 7,
                  uuid: 'uuid-7',
                  name: 'Sanjay Roy',
                  schemeId: 9,
                  readingAt: '2026-03-17T15:06:10.896445',
                  lastSubmissionAt: '2026-03-17T15:06:10.896445',
                  confirmedReading: 103985.13,
                },
              ],
            },
          },
        }
      }

      return { data: undefined }
    })

    const view = renderWidget({ schemeIds: [] })

    let complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string; readingValue: string }>
    }
    expect(complianceProps.data).toEqual([
      {
        id: '3-4-2026-03-17T15:06:20.896445-104602.8-0',
        name: 'Ajay Yadav',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:06pm',
        readingAt: '2026-03-17T15:06:20.896445',
        readingValue: '104602.8',
      },
    ])

    view.rerender(
      widgetFor({ pumpOperator: secondVillagePumpOperatorDetails, schemeId: 9, schemeIds: [] })
    )

    complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string; readingValue: string }>
    }
    expect(complianceProps.data).toEqual([
      {
        id: '9-7-2026-03-17T15:06:10.896445-103985.13-0',
        name: 'Sanjay Roy',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:06pm',
        readingAt: '2026-03-17T15:06:10.896445',
        readingValue: '103985.13',
      },
    ])
  })

  it('uses live operators from the by-scheme api without copying fallback details to other operators', () => {
    mockUseQueriesData = [
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 3,
              schemeName: 'CORRAMORE PWSS (Point-III) 18294',
              pumpOperators: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  email: 'ajay@example.com',
                  phoneNumber: '910000000001',
                  status: 'ACTIVE',
                },
                {
                  id: 5,
                  uuid: 'uuid-2',
                  name: 'Anil Gogi',
                  email: 'anil@example.com',
                  phoneNumber: '910000000004',
                  status: 'INACTIVE',
                },
              ],
            },
          ],
        },
      },
    ]
    mockUseReadingComplianceQuery.mockImplementation((options) => {
      const params = (options as { params?: { scheme_id?: number } | null }).params

      if (params?.scheme_id === 3) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  email: 'ajay@example.com',
                  phoneNumber: '910000000001',
                  status: 'ACTIVE',
                  schemeId: 3,
                  schemeName: 'CORRAMORE PWSS (Point-III) 18294',
                  reportingRatePercent: 77.5,
                  missingSubmissionCount: 2,
                  readingAt: '2026-03-17T15:06:10.896445',
                  lastSubmissionAt: '2026-03-17T15:06:10.896445',
                  confirmedReading: 104958.72,
                },
              ],
            },
          },
        }
      }

      return { data: undefined }
    })

    renderWidget({ schemeId: undefined, schemeIds: [3] })

    // Compliance params must use scheme_id only — no pump_operator_id
    expect(mockUseReadingComplianceQuery).toHaveBeenCalledWith({
      params: {
        tenant_code: 'as',
        scheme_id: 3,
        page: 0,
        size: 50,
      },
      enabled: true,
    })

    // State Scheme ID and Center Scheme ID labels should be present; Scheme ID numeric display is gone
    expect(screen.getByText('State Scheme ID')).toBeTruthy()
    expect(screen.getByText('Center Scheme ID')).toBeTruthy()
    expect(screen.queryByText('Scheme ID')).toBeNull()
    expect(screen.getByText('Corramore Pwss (Point-Iii) 18294')).toBeTruthy()
    // Left panel is driven by the first compliance row (Ajay), not by the paginated operator
    expect(screen.getByText('Ajay Yadav')).toBeTruthy()
  })

  it('switches compliance to the selected scheme when the scheme dropdown is used', () => {
    mockUseQueriesData = [
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 3,
              schemeName: 'CORRAMORE PWSS (Point-III) 18294',
              pumpOperators: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  email: 'ajay@example.com',
                  phoneNumber: '910000000001',
                  status: 'ACTIVE',
                },
              ],
            },
          ],
        },
      },
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 8,
              schemeName: 'GELABIL PWSS',
              pumpOperators: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  email: 'ajay@example.com',
                  phoneNumber: '910000000001',
                  status: 'ACTIVE',
                },
              ],
            },
          ],
        },
      },
    ]
    mockUseReadingComplianceQuery.mockImplementation((options) => {
      const params = (options as { params?: { scheme_id?: number } | null }).params

      if (params?.scheme_id === 3) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  schemeId: 3,
                  schemeName: 'CORRAMORE PWSS (Point-III) 18294',
                  reportingRatePercent: 88,
                  lastSubmissionAt: '2024-02-11T13:00:00Z',
                  readingAt: '2024-02-11T13:00:00Z',
                  confirmedReading: 100,
                },
              ],
            },
          },
        }
      }

      if (params?.scheme_id === 8) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  schemeId: 8,
                  schemeName: 'GELABIL PWSS',
                  reportingRatePercent: 91,
                  lastSubmissionAt: '2024-02-12T13:00:00Z',
                  readingAt: '2024-02-12T13:00:00Z',
                  confirmedReading: 101,
                },
              ],
            },
          },
        }
      }

      return { data: undefined }
    })

    renderWidget({ schemeIds: [3, 8] })

    // Default: scheme 3 shown
    expect(screen.getAllByText('Corramore Pwss (Point-Iii) 18294').length).toBeGreaterThan(0)
    let complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ id: string }>
    }
    expect(complianceProps.data[0]?.id).toBe('3-4-2024-02-11T13:00:00Z-100-0')

    // Switch to scheme 8 via dropdown
    fireEvent.click(screen.getByRole('button', { name: 'Select scheme' }))
    fireEvent.click(screen.getByText('Gelabil Pwss'))

    expect(screen.getAllByText('Gelabil Pwss').length).toBeGreaterThan(0)
    complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ id: string }>
    }
    expect(complianceProps.data[0]?.id).toBe('8-4-2024-02-12T13:00:00Z-101-0')
    expect(screen.queryByText('Central Pumping Station')).toBeNull()
  })

  it('shows missing submission count from the reading compliance api when missed submission dates are returned', () => {
    mockUseReadingComplianceQuery.mockReturnValue({
      data: {
        status: 200,
        message: 'Pump operators retrieved',
        data: {
          content: [
            {
              id: 4,
              uuid: 'uuid-1',
              name: 'Ajay Yadav',
              email: 'ajay@example.com',
              phoneNumber: '910000000001',
              status: 'ACTIVE',
              schemeId: 3,
              schemeName: 'Rural Water Supply 001',
              lastSubmissionAt: '2024-02-11T13:00:00Z',
              reportingRatePercent: 77.5,
              missedSubmissionDays: [
                '2026-02-25',
                '2026-03-11',
                '2026-03-12',
                '2026-03-13',
                '2026-03-14',
                '2026-03-15',
                '2026-03-16',
                '2026-03-18',
                '2026-03-19',
              ],
              inactiveDays: 0,
              confirmedReading: 100,
            },
          ],
        },
      },
    })

    renderWidget()

    expect(screen.getByText('9')).toBeTruthy()
  })

  it('shows scheme-level reading compliance rows for all operators in the scheme', () => {
    mockUseQueriesData = [
      {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: [
            {
              schemeId: 4500,
              schemeName: 'CHARBARI STATION WEST PWSS',
              pumpOperators: [
                { id: 6040, uuid: 'uuid-sanjay', name: 'Sanjay Das', status: 'INACTIVE' },
                { id: 8877, uuid: 'uuid-anil', name: 'Anil Roy', status: 'INACTIVE' },
              ],
            },
          ],
        },
      },
    ]
    mockUseReadingComplianceQuery.mockImplementation((options) => {
      const params = (options as { params?: { scheme_id?: number } | null }).params

      if (params?.scheme_id === 4500) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 6040,
                  uuid: 'uuid-sanjay',
                  name: 'Sanjay Das',
                  status: 'INACTIVE',
                  schemeId: 4500,
                  schemeName: 'CHARBARI STATION WEST PWSS',
                  reportingRatePercent: 14.29,
                  missingSubmissionCount: 6,
                  readingAt: '2026-03-17T15:06:10.896445',
                  lastSubmissionAt: '2026-03-17T15:06:10.896445',
                  confirmedReading: 104958.72,
                },
                {
                  id: 6040,
                  uuid: 'uuid-sanjay',
                  name: 'Sanjay Das',
                  status: 'INACTIVE',
                  schemeId: 4500,
                  schemeName: 'CHARBARI STATION WEST PWSS',
                  reportingRatePercent: 14.29,
                  missingSubmissionCount: 6,
                  readingAt: '2026-03-17T15:05:10.896445',
                  lastSubmissionAt: '2026-03-17T15:05:10.896445',
                  confirmedReading: 101419.13,
                },
              ],
            },
          },
        }
      }

      return { data: undefined }
    })

    renderWidget({ schemeId: 4500, schemeIds: [4500] })

    let complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string; readingValue: string }>
    }
    expect(complianceProps.data).toEqual([
      {
        id: '4500-6040-2026-03-17T15:06:10.896445-104958.72-0',
        name: 'Sanjay Das',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:06pm',
        readingAt: '2026-03-17T15:06:10.896445',
        readingValue: '104958.72',
      },
      {
        id: '4500-6040-2026-03-17T15:05:10.896445-101419.13-1',
        name: 'Sanjay Das',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:05pm',
        readingAt: '2026-03-17T15:05:10.896445',
        readingValue: '101419.13',
      },
    ])

    // Switching to page 2 does not change compliance (scheme-level, not operator-level)
    fireEvent.click(screen.getByRole('button', { name: '2' }))

    complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ name: string; readingValue: string }>
    }
    expect(complianceProps.data).toEqual([
      {
        id: '4500-6040-2026-03-17T15:06:10.896445-104958.72-0',
        name: 'Sanjay Das',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:06pm',
        readingAt: '2026-03-17T15:06:10.896445',
        readingValue: '104958.72',
      },
      {
        id: '4500-6040-2026-03-17T15:05:10.896445-101419.13-1',
        name: 'Sanjay Das',
        village: 'N/A',
        lastSubmission: '17/03/26, 3:05pm',
        readingAt: '2026-03-17T15:05:10.896445',
        readingValue: '101419.13',
      },
    ])
  })

  it('loads the next scheme compliance page when the table reaches the bottom', () => {
    const firstPageResponse = {
      status: 200,
      message: 'Pump operators retrieved',
      data: {
        content: Array.from({ length: 50 }, (_, index) => ({
          id: 4,
          uuid: 'uuid-1',
          name: 'Ajay Yadav',
          schemeId: 3,
          schemeName: 'Rural Water Supply 001',
          readingAt: `2026-03-17T15:${String(59 - index).padStart(2, '0')}:10.896445`,
          lastSubmissionAt: `2026-03-17T15:${String(59 - index).padStart(2, '0')}:10.896445`,
          confirmedReading: 104958.72 - index,
        })),
        totalPages: 2,
        number: 0,
      },
    }
    const secondPageResponse = {
      status: 200,
      message: 'Pump operators retrieved',
      data: {
        content: [
          {
            id: 4,
            uuid: 'uuid-1',
            name: 'Ajay Yadav',
            schemeId: 3,
            schemeName: 'Rural Water Supply 001',
            readingAt: '2026-03-17T15:04:10.896445',
            lastSubmissionAt: '2026-03-17T15:04:10.896445',
            confirmedReading: 104500.12,
          },
        ],
        totalPages: 2,
        number: 1,
      },
    }

    mockUseReadingComplianceQuery.mockImplementation((options) => {
      const params = (options as { params?: { page?: number } | null }).params

      if (params?.page === 1) {
        return {
          data: secondPageResponse,
          isFetching: false,
        }
      }

      return {
        data: firstPageResponse,
        isFetching: false,
      }
    })

    renderWidget()

    fireEvent.click(screen.getByRole('button', { name: 'Load more compliance' }))

    expect(mockUseReadingComplianceQuery).toHaveBeenCalledWith({
      params: {
        tenant_code: 'as',
        scheme_id: 3,
        startDate: undefined,
        endDate: undefined,
        page: 1,
        size: 50,
      },
      enabled: true,
    })

    const complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      data: Array<{ readingAt: string }>
    }
    expect(complianceProps.data).toHaveLength(51)
    expect(complianceProps.data.at(-1)?.readingAt).toBe('2026-03-17T15:04:10.896445')
  })

  it('passes fillHeight to reading compliance so the empty state stays centered', () => {
    renderWidget({ tenantCode: undefined, schemeId: undefined, schemeIds: [] })

    const complianceProps = mockReadingComplianceTable.mock.calls.at(-1)?.[0] as {
      fillHeight?: boolean
    }

    expect(complianceProps.fillHeight).toBe(true)
  })

  it('uses pagination metadata instead of only content length to continue loading pages', () => {
    mockUseReadingComplianceQuery.mockImplementation((options) => {
      const params = (options as { params?: { page?: number } | null }).params

      if (params?.page === 1) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  schemeId: 3,
                  schemeName: 'Rural Water Supply 001',
                  readingAt: '2026-03-17T15:04:10.896445',
                  lastSubmissionAt: '2026-03-17T15:04:10.896445',
                  confirmedReading: 104500.12,
                },
              ],
              totalPages: 3,
              number: 1,
            },
          },
          isFetching: false,
        }
      }

      if (params?.page === 2) {
        return {
          data: {
            status: 200,
            message: 'Pump operators retrieved',
            data: {
              content: [
                {
                  id: 4,
                  uuid: 'uuid-1',
                  name: 'Ajay Yadav',
                  schemeId: 3,
                  schemeName: 'Rural Water Supply 001',
                  readingAt: '2026-03-17T15:03:10.896445',
                  lastSubmissionAt: '2026-03-17T15:03:10.896445',
                  confirmedReading: 104400.12,
                },
              ],
              totalPages: 3,
              number: 2,
            },
          },
          isFetching: false,
        }
      }

      return {
        data: {
          status: 200,
          message: 'Pump operators retrieved',
          data: {
            content: [
              {
                id: 4,
                uuid: 'uuid-1',
                name: 'Ajay Yadav',
                schemeId: 3,
                schemeName: 'Rural Water Supply 001',
                readingAt: '2026-03-17T15:06:10.896445',
                lastSubmissionAt: '2026-03-17T15:06:10.896445',
                confirmedReading: 104958.72,
              },
            ],
            totalPages: 3,
            number: 0,
          },
        },
        isFetching: false,
      }
    })

    renderWidget()

    fireEvent.click(screen.getByRole('button', { name: 'Load more compliance' }))
    fireEvent.click(screen.getByRole('button', { name: 'Load more compliance' }))

    expect(mockUseReadingComplianceQuery).toHaveBeenCalledWith({
      params: {
        tenant_code: 'as',
        scheme_id: 3,
        startDate: undefined,
        endDate: undefined,
        page: 2,
        size: 50,
      },
      enabled: true,
    })
  })
})
