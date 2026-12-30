import { createElement, type ReactNode } from 'react'
import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, jest, afterEach, beforeEach } from '@jest/globals'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import type { SchemePerformanceQueryParams, SchemePerformanceResponse } from '../../types'
import { dashboardQueryKeys } from './dashboard-query-keys'
import { useSchemePerformanceQuery } from './use-scheme-performance-query'

jest.mock('@tanstack/react-query', () => ({
  ...(jest.requireActual('@tanstack/react-query') as Record<string, unknown>),
  useQuery: jest.fn(),
}))

const mockGetSchemePerformance =
  jest.fn<(params: SchemePerformanceQueryParams) => Promise<SchemePerformanceResponse>>()

jest.mock('../api/dashboard-api', () => ({
  dashboardApi: {
    getSchemePerformance: (params: SchemePerformanceQueryParams) =>
      mockGetSchemePerformance(params),
  },
}))

const params = {
  tenantId: 3,
  parentLgdId: 3,
  startDate: '2026-01-01',
  endDate: '2026-01-31',
}

describe('useSchemePerformanceQuery', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('enables when params exist', () => {
    ;(useQuery as jest.Mock).mockReturnValue({})
    renderHook(() => useSchemePerformanceQuery({ params }))

    expect(useQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: dashboardQueryKeys.schemePerformance(params),
        enabled: true,
      })
    )
  })

  it('disables when params are null', () => {
    ;(useQuery as jest.Mock).mockReturnValue({})
    renderHook(() => useSchemePerformanceQuery({ params: null }))

    expect(useQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: dashboardQueryKeys.schemePerformance(null),
        enabled: false,
      })
    )
  })

  it('honors explicit enabled: false when params exist', () => {
    ;(useQuery as jest.Mock).mockReturnValue({})
    renderHook(() => useSchemePerformanceQuery({ params, enabled: false }))

    expect(useQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: dashboardQueryKeys.schemePerformance(params),
        enabled: false,
      })
    )
  })
})

describe('useSchemePerformanceQuery while other schemes load', () => {
  const loadedSchemes = { totalCount: 1 } as SchemePerformanceResponse

  beforeEach(() => {
    const { useQuery: realUseQuery } =
      jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query')
    ;(useQuery as jest.Mock).mockImplementation(realUseQuery as never)
    // Only the first load answers, so every later one shows what stands in for it.
    mockGetSchemePerformance
      .mockResolvedValueOnce(loadedSchemes)
      .mockReturnValue(new Promise(() => undefined))
  })

  afterEach(() => {
    ;(useQuery as jest.Mock).mockReset()
    mockGetSchemePerformance.mockReset()
  })

  const renderLoaded = async () => {
    const queryClient = new QueryClient()
    const view = renderHook(
      (props: { params: SchemePerformanceQueryParams | null }) => useSchemePerformanceQuery(props),
      {
        initialProps: { params } as { params: SchemePerformanceQueryParams | null },
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(QueryClientProvider, { client: queryClient }, children),
      }
    )
    await waitFor(() => expect(view.result.current.data).toBe(loadedSchemes))
    return view
  }

  it.each([
    ['page', { ...params, pageNumber: 2 }],
    ['sort', { ...params, sortBy: 'schemeName' as const }],
    ['date range', { ...params, startDate: '2026-02-01', endDate: '2026-02-28' }],
  ])('keeps the schemes for another %s', async (_change, nextParams) => {
    const { result, rerender } = await renderLoaded()

    rerender({ params: nextParams })

    expect(result.current.data).toBe(loadedSchemes)
    expect(result.current.isPlaceholderData).toBe(true)
  })

  it.each([
    ['tenant', { ...params, tenantId: 4 }],
    ['area', { ...params, parentLgdId: 9 }],
    [
      'hierarchy with the same id',
      { ...params, parentLgdId: undefined, parentDepartmentId: params.parentLgdId },
    ],
  ])('drops the schemes for another %s', async (_change, nextParams) => {
    const { result, rerender } = await renderLoaded()

    rerender({ params: nextParams })

    expect(result.current.data).toBeUndefined()
    expect(result.current.isLoading).toBe(true)
  })

  it('drops the schemes when there is no area to load', async () => {
    const { result, rerender } = await renderLoaded()

    rerender({ params: null })

    expect(result.current.data).toBeUndefined()
  })
})
