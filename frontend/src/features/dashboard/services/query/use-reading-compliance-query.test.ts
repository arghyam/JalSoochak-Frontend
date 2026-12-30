import { createElement, type PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import type { ReadingComplianceQueryParams, ReadingComplianceResponse } from '../../types'
import { useReadingComplianceQuery } from './use-reading-compliance-query'

const mockGetReadingCompliance =
  jest.fn<(params: ReadingComplianceQueryParams) => Promise<ReadingComplianceResponse>>()

jest.mock('../api/dashboard-api', () => ({
  dashboardApi: {
    getReadingCompliance: (params: ReadingComplianceQueryParams) =>
      mockGetReadingCompliance(params),
  },
}))

const params = { tenant_code: 'MH', scheme_id: 9, size: 20 }

const pageOf = (page: number, totalPages?: number): ReadingComplianceResponse => ({
  status: 200,
  message: 'ok',
  data: { content: [], number: page, totalPages },
})

const renderQuery = (initialParams: typeof params | null) => {
  const client = new QueryClient()
  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(QueryClientProvider, { client }, children)
  return renderHook(() => useReadingComplianceQuery({ params: initialParams }), { wrapper })
}

describe('useReadingComplianceQuery', () => {
  beforeEach(() => {
    mockGetReadingCompliance.mockReset()
  })

  it('loads the first page, then the next until the last one', async () => {
    mockGetReadingCompliance.mockImplementation(({ page = 0 }) => Promise.resolve(pageOf(page, 2)))
    const { result } = renderQuery(params)

    await waitFor(() => expect(result.current.hasNextPage).toBe(true))
    expect(mockGetReadingCompliance).toHaveBeenLastCalledWith({ ...params, page: 0 })

    await act(async () => {
      await result.current.fetchNextPage()
    })

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(mockGetReadingCompliance).toHaveBeenLastCalledWith({ ...params, page: 1 })
    expect(result.current.hasNextPage).toBe(false)
  })

  it.each([
    ['has no readings', 0],
    ['does not say how many pages there are', undefined],
  ])('has no next page when the scheme %s', async (_case, totalPages) => {
    mockGetReadingCompliance.mockResolvedValue(pageOf(0, totalPages))
    const { result } = renderQuery(params)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.hasNextPage).toBe(false)
  })

  it('stops at page 50, the last one the endpoint serves', async () => {
    mockGetReadingCompliance.mockImplementation(({ page = 0 }) =>
      Promise.resolve(pageOf(page, 100))
    )
    const { result } = renderQuery(params)
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(1))

    for (let page = 1; page <= 50; page += 1) {
      await act(async () => {
        await result.current.fetchNextPage()
      })
    }

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(51))
    expect(mockGetReadingCompliance).toHaveBeenLastCalledWith({ ...params, page: 50 })
    expect(result.current.hasNextPage).toBe(false)
  })

  it('does not retry a failed request by itself', async () => {
    mockGetReadingCompliance.mockRejectedValue(new Error('down'))
    const { result } = renderQuery(params)

    await waitFor(() => expect(result.current.isLoadingError).toBe(true))
    expect(mockGetReadingCompliance).toHaveBeenCalledTimes(1)
  })

  it('stays idle without params', () => {
    const { result } = renderQuery(null)

    expect(result.current.fetchStatus).toBe('idle')
    expect(mockGetReadingCompliance).not.toHaveBeenCalled()
  })
})
