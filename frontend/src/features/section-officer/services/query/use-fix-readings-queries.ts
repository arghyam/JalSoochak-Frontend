import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/app/store/auth-store'
import { fixReadingsApi, UpdateFinalReadingError } from '../api/fix-readings-api'
import { sectionOfficerQueryKeys } from './section-officer-query-keys'
import type { UpdateFinalReadingPayload } from '../../types/fix-readings'

export function useYesterdayFinalReadingsQuery(schemeName: string) {
  const tenantCode = useAuthStore((state) => state.user?.tenantCode ?? '')
  const normalized = schemeName.trim()
  return useQuery({
    queryKey: sectionOfficerQueryKeys.yesterdayFinalReadings(tenantCode, normalized),
    queryFn: () => fixReadingsApi.searchSchemes(normalized, tenantCode),
    enabled: normalized.length >= 1 && tenantCode.length > 0,
    // Another officer may have corrected the reading since it was cached.
    staleTime: 0,
  })
}

export function useUpdateFinalReadingMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ schemeId, payload }: { schemeId: number; payload: UpdateFinalReadingPayload }) =>
      fixReadingsApi.updateFinalReading(schemeId, payload),
    // Returned so the mutation stays pending until the stored reading has been refetched.
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: sectionOfficerQueryKeys.yesterdayFinalReadingsPrefix(),
      }),
    onError: (error) => {
      // The axios interceptor already attempted a refresh; a 401 here means the token is
      // unrecoverable, so end the session and let ProtectedRoute send the user to login. It is
      // the telemetry service's 401, not an Auth API rejection, so other tabs keep their session.
      if (error instanceof UpdateFinalReadingError && error.kind === 'unauthorized') {
        useAuthStore.getState().setSessionExpired({ notifyOtherTabs: false })
      }
    },
  })
}
