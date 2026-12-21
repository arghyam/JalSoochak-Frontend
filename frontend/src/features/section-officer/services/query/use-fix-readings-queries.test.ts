import { describe, it, expect, jest, beforeEach } from '@jest/globals'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import type { PropsWithChildren } from 'react'
import { fixReadingsApi, UpdateFinalReadingError } from '../api/fix-readings-api'
import {
  useUpdateFinalReadingMutation,
  useYesterdayFinalReadingsQuery,
} from './use-fix-readings-queries'
import { sectionOfficerQueryKeys } from './section-officer-query-keys'

const mockSetSessionExpired = jest.fn()

jest.mock('@/app/store/auth-store', () => {
  const state = {
    user: { tenantCode: 'AS' },
    setSessionExpired: (...args: unknown[]) => mockSetSessionExpired(...args),
  }
  return {
    useAuthStore: Object.assign((selector: (s: typeof state) => unknown) => selector(state), {
      getState: () => state,
    }),
  }
})

jest.mock('../api/fix-readings-api', () => {
  const actual =
    jest.requireActual<typeof import('../api/fix-readings-api')>('../api/fix-readings-api')
  return {
    UpdateFinalReadingError: actual.UpdateFinalReadingError,
    fixReadingsApi: {
      searchSchemes: jest.fn(),
      updateFinalReading: jest.fn(),
    },
  }
})

const mockSearchSchemes = fixReadingsApi.searchSchemes as jest.MockedFunction<
  typeof fixReadingsApi.searchSchemes
>
const mockUpdateFinalReading = fixReadingsApi.updateFinalReading as jest.MockedFunction<
  typeof fixReadingsApi.updateFinalReading
>

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

function newQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('useYesterdayFinalReadingsQuery', () => {
  it('uses the tenant-scoped query key and trimmed scheme name', async () => {
    mockSearchSchemes.mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    })
    const queryClient = newQueryClient()

    const { result } = renderHook(() => useYesterdayFinalReadingsQuery(' S26 '), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockSearchSchemes).toHaveBeenCalledWith('S26', 'AS')
    expect(
      queryClient.getQueryData(sectionOfficerQueryKeys.yesterdayFinalReadings('AS', 'S26'))
    ).toBeDefined()
  })

  it('refetches a cached search when it is mounted again', async () => {
    mockSearchSchemes.mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    })
    const queryClient = newQueryClient()
    const first = renderHook(() => useYesterdayFinalReadingsQuery('S26'), {
      wrapper: createWrapper(queryClient),
    })
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true))
    first.unmount()

    renderHook(() => useYesterdayFinalReadingsQuery('S26'), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(mockSearchSchemes).toHaveBeenCalledTimes(2))
  })

  it('is disabled for an empty search', () => {
    renderHook(() => useYesterdayFinalReadingsQuery('  '), {
      wrapper: createWrapper(newQueryClient()),
    })

    expect(mockSearchSchemes).not.toHaveBeenCalled()
  })
})

describe('useUpdateFinalReadingMutation', () => {
  it('calls the API with schemeId and reading only', async () => {
    mockUpdateFinalReading.mockResolvedValueOnce({
      success: true,
      schemeId: 28442,
      readingDate: '2026-06-02',
      finalReading: 300500,
      message: 'OK',
    })
    const { result } = renderHook(() => useUpdateFinalReadingMutation(), {
      wrapper: createWrapper(newQueryClient()),
    })

    await act(async () => {
      await result.current.mutateAsync({ schemeId: 28442, payload: { reading: 300500 } })
    })

    expect(mockUpdateFinalReading).toHaveBeenCalledWith(28442, { reading: 300500 })
    expect(mockSetSessionExpired).not.toHaveBeenCalled()
  })

  it('invalidates every yesterday-final-readings search after a successful update', async () => {
    mockUpdateFinalReading.mockResolvedValueOnce({
      success: true,
      schemeId: 28442,
      readingDate: '2026-06-02',
      finalReading: 300500,
      message: 'OK',
    })
    const queryClient = newQueryClient()
    const searchKeys = [
      sectionOfficerQueryKeys.yesterdayFinalReadings('AS', 'S26'),
      sectionOfficerQueryKeys.yesterdayFinalReadings('AS', 'S2604141918'),
    ]
    const otherKey = sectionOfficerQueryKeys.schemeDetails('AS', '28442')
    for (const key of [...searchKeys, otherKey]) queryClient.setQueryData(key, {})
    const { result } = renderHook(() => useUpdateFinalReadingMutation(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await result.current.mutateAsync({ schemeId: 28442, payload: { reading: 300500 } })
    })

    for (const key of searchKeys) {
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true)
    }
    expect(queryClient.getQueryState(otherKey)?.isInvalidated).toBe(false)
  })

  it('does not invalidate the searches when the update fails', async () => {
    mockUpdateFinalReading.mockRejectedValueOnce(
      new UpdateFinalReadingError('rejected', 'Reading is too high')
    )
    const queryClient = newQueryClient()
    const key = sectionOfficerQueryKeys.yesterdayFinalReadings('AS', 'S26')
    queryClient.setQueryData(key, {})
    const { result } = renderHook(() => useUpdateFinalReadingMutation(), {
      wrapper: createWrapper(queryClient),
    })

    act(() => {
      result.current.mutate({ schemeId: 28442, payload: { reading: 100 } })
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(false)
  })

  it('expires the session when the API reports unauthorized', async () => {
    mockUpdateFinalReading.mockRejectedValueOnce(
      new UpdateFinalReadingError('unauthorized', 'Request failed with status code 401')
    )
    const { result } = renderHook(() => useUpdateFinalReadingMutation(), {
      wrapper: createWrapper(newQueryClient()),
    })

    act(() => {
      result.current.mutate({ schemeId: 28442, payload: { reading: 100 } })
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(mockSetSessionExpired).toHaveBeenCalledTimes(1)
    expect(mockSetSessionExpired).toHaveBeenCalledWith({ notifyOtherTabs: false })
  })

  it('does not expire the session on forbidden', async () => {
    mockUpdateFinalReading.mockRejectedValueOnce(
      new UpdateFinalReadingError('forbidden', 'Request failed with status code 403')
    )
    const { result } = renderHook(() => useUpdateFinalReadingMutation(), {
      wrapper: createWrapper(newQueryClient()),
    })

    act(() => {
      result.current.mutate({ schemeId: 28442, payload: { reading: 100 } })
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(mockSetSessionExpired).not.toHaveBeenCalled()
  })
})
