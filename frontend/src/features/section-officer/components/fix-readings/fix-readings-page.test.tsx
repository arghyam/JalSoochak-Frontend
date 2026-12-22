import { describe, it, expect, jest, beforeEach } from '@jest/globals'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { FixReadingsPage } from './fix-readings-page'
import { UpdateFinalReadingError } from '../../services/api/fix-readings-api'

const translations: Record<string, string> = {
  'pages.fixReadings.title': 'Fix Readings',
  'pages.fixReadings.searchPlaceholder': 'Search by scheme name',
  'pages.fixReadings.noResults': 'No schemes found',
  'pages.fixReadings.yesterdayReading': 'Last Confirmed Reading',
  'pages.fixReadings.updateReading': 'Update Reading',
  'pages.fixReadings.updateButton': 'Update',
  'pages.fixReadings.successMessage': 'Reading updated successfully',
  'pages.fixReadings.clearSearch': 'Clear search',
  'pages.fixReadings.forbiddenMessage': 'You are not allowed to update readings for this scheme',
  'pages.fixReadings.invalidReading': 'Enter a reading greater than 0',
  'pages.fixReadings.readingLoadError': "Couldn't load the last confirmed reading.",
  'pages.fixReadings.readingUnavailable': "This scheme's reading is no longer available.",
  'pages.fixReadings.confirmTitle': 'Update the reading?',
  'pages.fixReadings.confirmMessage': 'This replaces the last confirmed reading of {{scheme}}.',
  'pages.fixReadings.newReading': 'New Reading',
  'pages.fixReadings.difference': 'Difference',
  'common.retry': 'Retry',
  'button.cancel': 'Cancel',
}

const mockToastError = jest.fn()
const mockToastSuccess = jest.fn()

jest.mock('@/shared/hooks/use-toast', () => ({
  useToast: () => ({
    toasts: [],
    removeToast: jest.fn(),
    success: mockToastSuccess,
    error: mockToastError,
  }),
}))

jest.mock('@/shared/hooks/use-debounce', () => ({
  useDebounce: <T,>(value: T) => value,
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      (translations[key] ?? (opts?.defaultValue as string | undefined) ?? key).replace(
        /{{(\w+)}}/g,
        (_, name: string) => String(opts?.[name] ?? '')
      ),
    i18n: { changeLanguage: jest.fn() },
  }),
  initReactI18next: { type: '3rdParty', init: jest.fn() },
}))

jest.mock('@/app/store/auth-store', () => ({
  useAuthStore: jest.fn((selector: (s: { user: { tenantCode: string } }) => unknown) =>
    selector({ user: { tenantCode: 'AS' } })
  ),
}))

const mockUseYesterdayFinalReadingsQuery = jest.fn()
const mockUseUpdateFinalReadingMutation = jest.fn()

jest.mock('../../services/query/use-fix-readings-queries', () => ({
  useYesterdayFinalReadingsQuery: (...args: unknown[]) =>
    mockUseYesterdayFinalReadingsQuery(...args),
  useUpdateFinalReadingMutation: () => mockUseUpdateFinalReadingMutation(),
}))

jest.mock('@/shared/components/common', () => ({
  PageHeader: ({ children }: { children: ReactNode }) =>
    createElement('div', { 'data-testid': 'page-header' }, children),
  ToastContainer: () => createElement('div', { 'data-testid': 'toast-container' }),
  ConfirmationDialog: jest.requireActual<
    typeof import('@/shared/components/common/confirmation-dialog')
  >('@/shared/components/common/confirmation-dialog').ConfirmationDialog,
}))

const mockSchemes = [
  {
    schemeId: 28443,
    schemeName: 'S2604141918',
    yesterdayFinalReading: 150,
  },
  {
    schemeId: 28444,
    schemeName: 'S2604141919',
    yesterdayFinalReading: 200,
  },
]

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(MemoryRouter, {}, createElement(FixReadingsPage))
    )
  )
}

const searchResult = { data: { content: mockSchemes, totalElements: 2 }, isLoading: false }

type MutateOptions = {
  onSuccess: () => void
  onError: (error: unknown) => void
  onSettled: () => void
}

function mockMutation(impl?: (vars: unknown, options: MutateOptions) => void) {
  const mutate = jest.fn(impl ?? (() => undefined))
  mockUseUpdateFinalReadingMutation.mockReturnValue({ mutate, isPending: false })
  return mutate
}

/** Search results for the typed text, and `lookup` once the scheme's full name is queried. */
function mockLookup(lookup: Record<string, unknown>) {
  mockUseYesterdayFinalReadingsQuery.mockImplementation((...args: unknown[]) =>
    args[0] === 'S2604141918' ? lookup : searchResult
  )
}

async function selectScheme() {
  await userEvent.type(screen.getByPlaceholderText('Search by scheme name'), 'S26')
  fireEvent.click(screen.getByText('S2604141918'))
}

function submitReading(value: string) {
  fireEvent.change(screen.getByLabelText('Update Reading'), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Update' }))
}

async function openConfirmation(value: string) {
  await selectScheme()
  submitReading(value)
  return screen.findByRole('alertdialog')
}

beforeEach(() => {
  jest.clearAllMocks()
  mockUseYesterdayFinalReadingsQuery.mockReturnValue({ data: undefined, isLoading: false })
  mockUseUpdateFinalReadingMutation.mockReturnValue({ mutate: jest.fn(), isPending: false })
})

describe('FixReadingsPage', () => {
  it('renders page title', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Fix Readings' })).toBeTruthy()
  })

  it('renders search input with correct placeholder', () => {
    renderPage()
    expect(screen.getByPlaceholderText('Search by scheme name')).toBeTruthy()
  })

  it('does not show dropdown initially when search is empty', () => {
    renderPage()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('shows loading spinner in dropdown while searching', async () => {
    mockUseYesterdayFinalReadingsQuery.mockReturnValue({ data: undefined, isLoading: true })
    renderPage()

    const input = screen.getByPlaceholderText('Search by scheme name')
    await userEvent.type(input, 'S26')

    expect(screen.getByRole('listbox')).toBeTruthy()
    expect(screen.getByRole('status')).toBeTruthy()
  })

  it('shows "No schemes found" when results are empty', async () => {
    mockUseYesterdayFinalReadingsQuery.mockReturnValue({
      data: { content: [], totalElements: 0 },
      isLoading: false,
    })
    renderPage()

    const input = screen.getByPlaceholderText('Search by scheme name')
    await userEvent.type(input, 'ZZZ')

    expect(screen.getByText('No schemes found')).toBeTruthy()
  })

  it('renders scheme names in dropdown when results exist', async () => {
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    const input = screen.getByPlaceholderText('Search by scheme name')
    await userEvent.type(input, 'S26')

    expect(screen.getByText('S2604141918')).toBeTruthy()
    expect(screen.getByText('S2604141919')).toBeTruthy()
  })

  it('selects a scheme and shows detail form when clicked', async () => {
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    await selectScheme()

    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByText('S2604141918')).toBeTruthy()
    expect(screen.getByLabelText('Last Confirmed Reading')).toBeTruthy()
    expect(screen.getByLabelText('Update Reading')).toBeTruthy()
  })

  it("looks the picked scheme up by its full name and shows the server's reading", async () => {
    mockLookup({
      data: { content: [{ ...mockSchemes[0], yesterdayFinalReading: 175 }], totalElements: 1 },
      isLoading: false,
    })
    renderPage()

    await selectScheme()

    expect(mockUseYesterdayFinalReadingsQuery).toHaveBeenLastCalledWith('S2604141918')
    expect((screen.getByLabelText('Last Confirmed Reading') as HTMLInputElement).value).toBe('175')
  })

  it('refetches the reading when the picked name matches the search term', async () => {
    const refetch = jest.fn(() => Promise.resolve())
    mockUseYesterdayFinalReadingsQuery.mockReturnValue({ ...searchResult, refetch })
    renderPage()

    await userEvent.type(screen.getByPlaceholderText('Search by scheme name'), 'S2604141918')
    fireEvent.click(screen.getByRole('option', { name: 'S2604141918' }))

    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('leaves the fetch to the new query key when the picked name differs', async () => {
    const refetch = jest.fn(() => Promise.resolve())
    mockUseYesterdayFinalReadingsQuery.mockReturnValue({ ...searchResult, refetch })
    renderPage()

    await selectScheme()

    expect(refetch).not.toHaveBeenCalled()
  })

  it('disables Update while the reading is being refreshed', async () => {
    mockLookup({ ...searchResult, isFetching: true })
    renderPage()

    await selectScheme()

    expect((screen.getByRole('button', { name: 'Update' }) as HTMLButtonElement).disabled).toBe(
      true
    )
  })

  it('shows a retryable error when the reading cannot be loaded', async () => {
    const refetch = jest.fn(() => Promise.resolve())
    mockLookup({ data: undefined, isLoading: false, isError: true, refetch })
    renderPage()

    await selectScheme()

    expect(screen.getByText("Couldn't load the last confirmed reading.")).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Update' }) as HTMLButtonElement).disabled).toBe(
      true
    )
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('says the reading is unavailable when the scheme is no longer returned', async () => {
    mockLookup({ data: { content: [], totalElements: 0 }, isLoading: false })
    renderPage()

    await selectScheme()

    expect(screen.getByText("This scheme's reading is no longer available.")).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Update' }) as HTMLButtonElement).disabled).toBe(
      true
    )
  })

  it.each(['', '0'])('rejects the reading %p with a validation message', async (value) => {
    const mutate = mockMutation()
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    await selectScheme()
    submitReading(value)

    expect(await screen.findByText('Enter a reading greater than 0')).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(mutate).not.toHaveBeenCalled()
  })

  it('asks for confirmation showing the old and new reading and the difference', async () => {
    const mutate = mockMutation()
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    const dialog = await openConfirmation('300500')

    expect(
      within(dialog).getByText('This replaces the last confirmed reading of S2604141918.')
    ).toBeTruthy()
    expect(within(dialog).getByText('150')).toBeTruthy()
    expect(within(dialog).getByText('300500')).toBeTruthy()
    expect(within(dialog).getByText('+300350')).toBeTruthy()
    expect(mutate).not.toHaveBeenCalled()
  })

  it("confirms against the picked scheme's refreshed reading", async () => {
    mockMutation()
    mockLookup({
      data: { content: [{ ...mockSchemes[0], yesterdayFinalReading: 175 }], totalElements: 1 },
      isLoading: false,
    })
    renderPage()

    const dialog = await openConfirmation('300')

    expect(within(dialog).getByText('175')).toBeTruthy()
    expect(within(dialog).getByText('+125')).toBeTruthy()
  })

  it('does not update when the confirmation is cancelled', async () => {
    const mutate = mockMutation()
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    const dialog = await openConfirmation('300500')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(mutate).not.toHaveBeenCalled()
  })

  it('updates the reading once confirmed', async () => {
    const mutate = mockMutation()
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    const dialog = await openConfirmation('300500')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Update' }))

    expect(mutate).toHaveBeenCalledWith(
      { schemeId: 28443, payload: { reading: 300500 } },
      expect.any(Object)
    )
  })

  it('clears the input, closes the dialog and confirms success after the update', async () => {
    mockMutation((_vars, { onSuccess, onSettled }) => {
      onSuccess()
      onSettled()
    })
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    const dialog = await openConfirmation('300500')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Update' }))

    expect(mockToastSuccess).toHaveBeenCalledWith('Reading updated successfully')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect((screen.getByLabelText('Update Reading') as HTMLInputElement).value).toBe('')
  })

  describe('update error handling', () => {
    async function submitWithError(error: unknown) {
      mockMutation((_vars, { onError, onSettled }) => {
        onError(error)
        onSettled()
      })
      mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
      renderPage()

      const dialog = await openConfirmation('100')
      fireEvent.click(within(dialog).getByRole('button', { name: 'Update' }))
    }

    it('shows the not-allowed message on 403', async () => {
      await submitWithError(new UpdateFinalReadingError('forbidden', 'raw server detail'))

      expect(mockToastError).toHaveBeenCalledWith(
        'You are not allowed to update readings for this scheme'
      )
    })

    it('shows the backend envelope message when the update is rejected', async () => {
      await submitWithError(new UpdateFinalReadingError('rejected', 'reading must be greater'))

      expect(mockToastError).toHaveBeenCalledWith('reading must be greater')
    })

    it('shows no toast on 401 (session is ended by the mutation hook)', async () => {
      await submitWithError(new UpdateFinalReadingError('unauthorized', 'Request failed'))

      expect(mockToastError).not.toHaveBeenCalled()
    })

    it('shows the generic message for unknown errors instead of the raw message', async () => {
      await submitWithError(new UpdateFinalReadingError('unknown', 'timeout of 30000ms exceeded'))

      expect(mockToastError).toHaveBeenCalledWith('Something went wrong. Please try again.')
    })

    it('closes the dialog after a failure', async () => {
      await submitWithError(new UpdateFinalReadingError('forbidden', 'raw server detail'))

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    })
  })

  it('clears form when clear (×) button is clicked after selection', async () => {
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    await selectScheme()
    expect(screen.getByText('S2604141918')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))

    expect(screen.queryByLabelText('Last Confirmed Reading')).toBeNull()
    expect((screen.getByPlaceholderText('Search by scheme name') as HTMLInputElement).value).toBe(
      ''
    )
  })

  it('Update button shows loading when mutation is pending', async () => {
    mockUseUpdateFinalReadingMutation.mockReturnValue({ mutate: jest.fn(), isPending: true })
    mockUseYesterdayFinalReadingsQuery.mockReturnValue(searchResult)
    renderPage()

    await selectScheme()

    const updateBtn = screen.getByRole('button', { name: /update/i })
    expect((updateBtn as HTMLButtonElement).disabled).toBe(true)
    expect(updateBtn.dataset.loading).not.toBeUndefined()
  })
})
