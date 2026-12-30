import { useInfiniteQuery } from '@tanstack/react-query'
import { dashboardApi } from '../api/dashboard-api'
import type { ReadingComplianceQueryParams, ReadingComplianceResponse } from '../../types'
import { dashboardQueryKeys } from './dashboard-query-keys'

/** The last zero-based page the public endpoint serves. */
const MAX_PAGE = 50

type UseReadingComplianceQueryOptions = {
  params: Omit<ReadingComplianceQueryParams, 'page'> | null
  enabled?: boolean
}

// The endpoint answers 400 for a page past the last one, so never ask for it.
const getNextPage = ({ data }: ReadingComplianceResponse, currentPage: number) => {
  const nextPage = currentPage + 1
  return nextPage < (data.totalPages ?? 0) && nextPage <= MAX_PAGE ? nextPage : undefined
}

export function useReadingComplianceQuery(options: UseReadingComplianceQueryOptions) {
  const { params, enabled = true } = options

  return useInfiniteQuery({
    queryKey: dashboardQueryKeys.readingCompliance(params),
    queryFn: ({ pageParam }) => {
      if (!params) {
        throw new Error('reading compliance params are required')
      }

      return dashboardApi.getReadingCompliance({ ...params, page: pageParam })
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, lastPageParam) => getNextPage(lastPage, lastPageParam),
    enabled: enabled && Boolean(params),
    retry: false,
  })
}
