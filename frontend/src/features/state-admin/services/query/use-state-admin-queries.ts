import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  stateAdminApi,
  mapApiUserToAdmin,
  type BroadcastWelcomePayload,
  type SaveConfigurationPayload,
  type SaveIntegrationConfigurationPayload,
  type SaveLanguageConfigurationPayload,
  type SaveWaterNormsConfigurationPayload,
} from '../api/state-admin-api'
import type { StaffReportPayload } from '../../types/staff-sync'
import type { SaveEscalationRulesPayload } from '../../types/escalation-rules'
import type { HierarchyLevel } from '../../types/hierarchy'
import { stateAdminQueryKeys } from './state-admin-query-keys'
import { useAuthStore } from '@/app/store/auth-store'
import type { UpdateSchemeStatusPayload } from '../../types/scheme-sync'

const useTenantId = () => useAuthStore((state) => state.user?.tenantId ?? '')
const useTenantCode = () => useAuthStore((state) => state.user?.tenantCode ?? '')

export function useStaffCountsQuery() {
  const tenantCode = useTenantCode()
  return useQuery({
    queryKey: stateAdminQueryKeys.staffCounts(tenantCode),
    queryFn: () => stateAdminApi.getStaffCounts(tenantCode),
  })
}

export function useLanguageConfigurationQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.languageConfiguration(tenantId),
    queryFn: () => stateAdminApi.getLanguageConfiguration(tenantId),
  })
}

export function useSaveLanguageConfigurationMutation() {
  const tenantId = useTenantId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SaveLanguageConfigurationPayload) =>
      stateAdminApi.saveLanguageConfiguration(tenantId, payload),
    onSuccess: async (data) => {
      queryClient.setQueryData(stateAdminQueryKeys.languageConfiguration(tenantId), data)
      await queryClient.invalidateQueries({ queryKey: stateAdminQueryKeys.configStatus(tenantId) })
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.messageTemplates(tenantId),
      })
    },
  })
}

export function useIntegrationConfigurationQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.integrationConfiguration(tenantId),
    queryFn: () => stateAdminApi.getIntegrationConfiguration(tenantId),
  })
}

export function useSaveIntegrationConfigurationMutation() {
  const tenantId = useTenantId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SaveIntegrationConfigurationPayload) =>
      stateAdminApi.saveIntegrationConfiguration(tenantId, payload),
    onSuccess: async (data) => {
      queryClient.setQueryData(stateAdminQueryKeys.integrationConfiguration(tenantId), data)
      await queryClient.invalidateQueries({ queryKey: stateAdminQueryKeys.configStatus(tenantId) })
    },
  })
}

export function useWaterNormsConfigurationQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.waterNormsConfiguration(tenantId),
    queryFn: () => stateAdminApi.getWaterNormsConfiguration(tenantId),
  })
}

export function useSaveWaterNormsConfigurationMutation() {
  const tenantId = useTenantId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SaveWaterNormsConfigurationPayload) =>
      stateAdminApi.saveWaterNormsConfiguration(tenantId, payload),
    onSuccess: async (data) => {
      queryClient.setQueryData(stateAdminQueryKeys.waterNormsConfiguration(tenantId), data)
      await queryClient.invalidateQueries({ queryKey: stateAdminQueryKeys.configStatus(tenantId) })
    },
  })
}

export function useMessageTemplatesQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.messageTemplates(tenantId),
    queryFn: () => stateAdminApi.getMessageTemplates(tenantId),
  })
}

export function useStaffListQuery(params: Parameters<typeof stateAdminApi.getStaffList>[0]) {
  return useQuery({
    queryKey: stateAdminQueryKeys.staffList(params),
    queryFn: () => stateAdminApi.getStaffList(params),
    enabled: Boolean(params.tenantCode),
  })
}

export function useUploadPumpOperatorsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ file, tenantCode }: { file: File; tenantCode: string }) =>
      stateAdminApi.uploadPumpOperators(file, tenantCode),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.staffListPrefix(),
      })
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.staffCounts(variables.tenantCode),
      })
    },
  })
}

export function useUpdateStaffStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      status,
      tenantCode,
    }: {
      id: number
      status: 'ACTIVE' | 'INACTIVE'
      tenantCode: string
    }) => stateAdminApi.updateStaffStatus(id, status, tenantCode),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.staffListPrefix(),
      })
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.staffCounts(variables.tenantCode),
      })
    },
  })
}

export function useConfigurationQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.configuration(tenantId),
    queryFn: () => stateAdminApi.getConfiguration(tenantId),
  })
}

export function useSaveConfigurationMutation() {
  const tenantId = useTenantId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SaveConfigurationPayload) =>
      stateAdminApi.saveConfiguration(tenantId, payload),
    onSuccess: async (data) => {
      queryClient.setQueryData(stateAdminQueryKeys.configuration(tenantId), data)
      await queryClient.invalidateQueries({ queryKey: stateAdminQueryKeys.configStatus(tenantId) })
    },
  })
}

export function useStateUTAdminsQuery(
  page: number,
  pageSize: number,
  name: string,
  status: string
) {
  const tenantCode = useTenantCode()
  return useQuery({
    queryKey: stateAdminQueryKeys.stateUtAdmins(tenantCode, page, pageSize, name, status),
    queryFn: async () => {
      const apiPage = await stateAdminApi.getStateUTAdmins(tenantCode, {
        page: page - 1,
        size: pageSize,
        name: name || undefined,
        status: status && status !== 'all' ? status : undefined,
      })
      const items = apiPage.content.map(mapApiUserToAdmin)
      return { items, total: apiPage.totalElements }
    },
    enabled: Boolean(tenantCode),
  })
}

export function useStateUTAdminByIdQuery(id: string | undefined) {
  return useQuery({
    queryKey: stateAdminQueryKeys.stateUtAdminById(id ?? ''),
    queryFn: () => stateAdminApi.getStateUTAdminById(id ?? ''),
    enabled: Boolean(id),
  })
}

export function useInviteStateUTAdminMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: {
      firstName: string
      lastName: string
      phoneNumber: string
      email: string
      tenantCode: string
    }) => stateAdminApi.inviteStateUTAdmin(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.stateUtAdminsPrefix(),
      })
    },
  })
}

export function useUpdateStateUTAdminMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string
      input: { firstName: string; lastName: string; phone: string }
    }) => stateAdminApi.updateStateUTAdmin(id, input),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.stateUtAdminsPrefix(),
      })
      queryClient.removeQueries({ queryKey: stateAdminQueryKeys.stateUtAdminById(variables.id) })
    },
  })
}

export function useUpdateStateUTAdminStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      stateAdminApi.updateStateUTAdminStatus(id, status),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.stateUtAdminsPrefix(),
      })
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.stateUtAdminById(variables.id),
      })
    },
  })
}

export function useReinviteStateUTAdminMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => stateAdminApi.reinviteStateUTAdmin(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.stateUtAdminsPrefix(),
      })
    },
  })
}

export function useEscalationRulesQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.escalationRules(tenantId),
    queryFn: () => stateAdminApi.getEscalationRules(tenantId),
  })
}

export function useSaveEscalationRulesMutation() {
  const tenantId = useTenantId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SaveEscalationRulesPayload) =>
      stateAdminApi.saveEscalationRules(tenantId, payload),
    onSuccess: async (data) => {
      queryClient.setQueryData(stateAdminQueryKeys.escalationRules(tenantId), data)
      await queryClient.invalidateQueries({ queryKey: stateAdminQueryKeys.configStatus(tenantId) })
    },
  })
}

// ── Hierarchy ────────────────────────────────────────────────────────────────

export function useLgdHierarchyQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.lgdHierarchy(tenantId),
    queryFn: () => stateAdminApi.getLgdHierarchy(tenantId),
  })
}

export function useDepartmentHierarchyQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.departmentHierarchy(tenantId),
    queryFn: () => stateAdminApi.getDepartmentHierarchy(tenantId),
  })
}

export function useLgdEditConstraintsQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.lgdEditConstraints(tenantId),
    queryFn: () => stateAdminApi.getLgdEditConstraints(tenantId),
  })
}

export function useDepartmentEditConstraintsQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.departmentEditConstraints(tenantId),
    queryFn: () => stateAdminApi.getDepartmentEditConstraints(tenantId),
  })
}

export function useSaveLgdHierarchyMutation() {
  const tenantId = useTenantId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (levels: HierarchyLevel[]) => stateAdminApi.saveLgdHierarchy(tenantId, levels),
    onSuccess: (data) => {
      queryClient.setQueryData(stateAdminQueryKeys.lgdHierarchy(tenantId), data)
    },
  })
}

export function useSaveDepartmentHierarchyMutation() {
  const tenantId = useTenantId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (levels: HierarchyLevel[]) =>
      stateAdminApi.saveDepartmentHierarchy(tenantId, levels),
    onSuccess: (data) => {
      queryClient.setQueryData(stateAdminQueryKeys.departmentHierarchy(tenantId), data)
    },
  })
}

export function useSchemeCountsQuery(tenantCode: string) {
  return useQuery({
    queryKey: stateAdminQueryKeys.schemeCounts(tenantCode),
    queryFn: () => stateAdminApi.getSchemeCounts(tenantCode),
    enabled: Boolean(tenantCode),
  })
}

export function useSchemeListQuery(params: Parameters<typeof stateAdminApi.getSchemeList>[0]) {
  return useQuery({
    queryKey: stateAdminQueryKeys.schemeList(params),
    queryFn: () => stateAdminApi.getSchemeList(params),
    enabled: Boolean(params.tenantCode),
  })
}

export function useUploadSchemesMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ file, tenantCode }: { file: File; tenantCode: string }) =>
      stateAdminApi.uploadSchemes(file, tenantCode),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.schemeListPrefix(),
      })
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.schemeCounts(variables.tenantCode),
      })
    },
  })
}

export function useUpdateSchemeStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      schemeId,
      tenantCode,
      payload,
    }: {
      schemeId: number
      tenantCode: string
      payload: UpdateSchemeStatusPayload
    }) => stateAdminApi.updateSchemeStatus(schemeId, tenantCode, payload),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.schemeListPrefix(),
      })
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.schemeCounts(variables.tenantCode),
      })
    },
  })
}

export function useSchemeMappingsListQuery(
  params: Parameters<typeof stateAdminApi.getSchemeMappingsList>[0]
) {
  return useQuery({
    queryKey: stateAdminQueryKeys.schemeMappingsList(params),
    queryFn: () => stateAdminApi.getSchemeMappingsList(params),
    enabled: Boolean(params.tenantCode),
  })
}

export function useUploadSchemeMappingsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ file, tenantCode }: { file: File; tenantCode: string }) =>
      stateAdminApi.uploadSchemeMappings(file, tenantCode),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: stateAdminQueryKeys.schemeMappingsListPrefix(),
      })
    },
  })
}

export function useDownloadSchemesReportMutation() {
  const tenantCode = useTenantCode()
  return useMutation({ mutationFn: () => stateAdminApi.downloadSchemesReport(tenantCode) })
}

export function useDownloadSchemeMappingsReportMutation() {
  const tenantCode = useTenantCode()
  return useMutation({ mutationFn: () => stateAdminApi.downloadSchemeMappingsReport(tenantCode) })
}

export function useTenantStatusQuery(tenantName: string) {
  return useQuery({
    queryKey: stateAdminQueryKeys.tenantStatus(tenantName),
    queryFn: () => stateAdminApi.getTenantStatus(tenantName),
    enabled: Boolean(tenantName),
  })
}

export function useConfigStatusQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.configStatus(tenantId),
    queryFn: () => stateAdminApi.getConfigStatus(tenantId),
  })
}

export function useSystemChannelsQuery() {
  return useQuery({
    queryKey: stateAdminQueryKeys.systemChannels(),
    queryFn: stateAdminApi.getSystemChannels,
  })
}

export function useLogoQuery() {
  const tenantId = useTenantId()
  return useQuery({
    queryKey: stateAdminQueryKeys.logo(tenantId),
    queryFn: () => stateAdminApi.getLogo(tenantId),
    retry: false,
  })
}

export function useUpdateLogoMutation() {
  const tenantId = useTenantId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => stateAdminApi.updateLogo(tenantId, file),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: stateAdminQueryKeys.logo(tenantId) })
      await queryClient.invalidateQueries({ queryKey: stateAdminQueryKeys.configStatus(tenantId) })
    },
  })
}

export function useBroadcastWelcomeMessageMutation() {
  const tenantCode = useTenantCode()
  return useMutation({
    mutationFn: (payload: BroadcastWelcomePayload) =>
      stateAdminApi.broadcastWelcomeMessage(tenantCode, payload),
  })
}

export function useGenerateStaffReportMutation() {
  const tenantCode = useTenantCode()
  return useMutation({
    mutationFn: (payload: StaffReportPayload) =>
      stateAdminApi.generateStaffReport(tenantCode, payload),
  })
}

export function useGenerateApiTokenMutation() {
  return useMutation({
    mutationFn: () => stateAdminApi.generateApiToken(),
  })
}
