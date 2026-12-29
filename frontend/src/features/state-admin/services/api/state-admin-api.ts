import { isAxiosError } from 'axios'
import { apiClient } from '@/shared/lib/axios'
import { sortSchemeStatusCounts } from '@/shared/constants/scheme-status'
import type { ConfigurationData } from '../../types/configuration'
import type { SaveEscalationRulesPayload } from '../../types/escalation-rules'
import type { IntegrationConfiguration } from '../../types/integration'
import type { LanguageConfiguration } from '../../types/language'
import type { StaffCountsData } from '../../types/overview'
import type { StateUTAdmin, UpdateStateUTAdminInput } from '../../types/state-ut-admins'
import type {
  StaffListParams,
  StaffListResponse,
  StaffReportPayload,
  StaffReportData,
} from '../../types/staff-sync'
import type {
  SchemeCounts,
  SchemeListParams,
  SchemeListResponse,
  UpdateSchemeStatusPayload,
} from '../../types/scheme-sync'
import type {
  SchemeMappingListParams,
  SchemeMappingListResponse,
} from '../../types/scheme-mappings-sync'
import type { WaterNormsConfiguration } from '../../types/water-norms'
import type {
  HierarchyData,
  HierarchyEditConstraints,
  HierarchyLevel,
  ApiHierarchyResponse,
} from '../../types/hierarchy'
import type { ConfigKey, ConfigKeyStatus, ConfigStatusMap } from '../../types/config-status'
import type { TenantApiResponse, TenantStatus } from '@/features/super-admin/types/states-uts'
import {
  mapApiHierarchyToLevels,
  mapLevelsToApiPayload,
  DEFAULT_LGD_HIERARCHY,
  DEFAULT_DEPARTMENT_HIERARCHY,
} from '../../types/hierarchy'
import {
  mapApiConfigToConfigurationData,
  mapApiConfigToEscalationRules,
  mapApiConfigToIntegrationConfiguration,
  mapApiConfigToLanguageConfiguration,
  mapApiConfigToMessageTemplates,
  mapApiConfigToWaterNormsConfiguration,
  mapConfigurationDataToApiConfig,
  mapEscalationRulesToApiConfig,
  mapIntegrationConfigToApiConfig,
  mapLanguageConfigToApiConfig,
  mapWaterNormsToApiConfig,
} from './tenant-config-mappers'

export type SaveLanguageConfigurationPayload = Omit<LanguageConfiguration, 'id'>
export type SaveIntegrationConfigurationPayload = Omit<
  IntegrationConfiguration,
  'id' | 'isConfigured' | 'apiKey'
> & { apiKey?: string }
export type SaveWaterNormsConfigurationPayload = Omit<WaterNormsConfiguration, 'id'>
export type SaveConfigurationPayload = Omit<ConfigurationData, 'id'>

export interface BroadcastWelcomePayload {
  roles: string[]
  type: string
  onboardedAfter: string
  onboardedBefore: string
}

/** Every tenant URL is built here, so a missing tenant fails instead of reaching the server. */
const tenantUrl = (tenantId: string): string => {
  if (!tenantId) throw new Error('tenantId unavailable — user not authenticated')
  return `/api/v1/tenants/${tenantId}`
}

const tenantConfigUrl = (tenantId: string): string => `${tenantUrl(tenantId)}/config`

const requireTenantCode = (tenantCode: string): string => {
  if (!tenantCode) throw new Error('tenantCode unavailable — user not authenticated')
  return tenantCode
}

/** Minimal user shape from GET /api/v1/users — local to this file */
interface ApiUser {
  id: number
  email: string
  firstName: string | null
  lastName: string | null
  phoneNumber: string
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING'
}

interface ApiUsersListResponse {
  content: ApiUser[]
  totalElements: number
  totalPages: number
  size: number
  number: number
}

const VALID_CONFIG_KEYS = new Set<string>([
  'TENANT_SUPPORTED_CHANNELS',
  'METER_CHANGE_REASONS',
  'AVERAGE_MEMBERS_PER_HOUSEHOLD',
  'DATA_CONSOLIDATION_TIME',
  'PUMP_OPERATOR_REMINDER_NUDGE_TIME',
  'LOCATION_CHECK_REQUIRED',
  'TENANT_LOGO',
  'SUPPORTED_LANGUAGES',
  'WATER_NORM',
  'TENANT_WATER_QUANTITY_SUPPLY_THRESHOLD',
  'MESSAGE_BROKER_CONNECTION_SETTINGS',
  'FIELD_STAFF_ESCALATION_RULES',
  'DATE_FORMAT_SCREEN',
  'DATE_FORMAT_TABLE',
  'WHATSAPP_MESSAGE_TEMPLATES',
  'STATE_IT_SYSTEM_CONNECTION',
  'STATE_DATA_RECONCILIATION_TIME',
  'EMAIL_TEMPLATE_JSON',
  'DISPLAY_MAP_LGD_LEVEL_1',
  'DISPLAY_MAP_LGD_LEVEL_2',
  'DISPLAY_MAP_LGD_LEVEL_3',
  'DISPLAY_MAP_LGD_LEVEL_4',
  'DISPLAY_MAP_LGD_LEVEL_5',
  'DISPLAY_MAP_LGD_LEVEL_6',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_1',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_2',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_3',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_4',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_5',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_6',
  'SUPPLY_OUTAGE_REASONS',
])
const VALID_STATUSES = new Set<string>(['CONFIGURED', 'PENDING'])

export function mapApiUserToAdmin(u: ApiUser): StateUTAdmin {
  let status: StateUTAdmin['status']
  if (u.status === 'ACTIVE') {
    status = 'active'
  } else if (u.status === 'PENDING') {
    status = 'pending'
  } else {
    status = 'inactive'
  }
  return {
    id: String(u.id),
    firstName: u.firstName ?? '',
    lastName: u.lastName ?? '',
    email: u.email,
    phone: u.phoneNumber,
    status,
  }
}

const CONFIGURATION_KEYS = [
  'TENANT_SUPPORTED_CHANNELS',
  'METER_CHANGE_REASONS',
  'SUPPLY_OUTAGE_REASONS',
  'LOCATION_CHECK_REQUIRED',
  'DISPLAY_MAP_LGD_LEVEL_1',
  'DISPLAY_MAP_LGD_LEVEL_2',
  'DISPLAY_MAP_LGD_LEVEL_3',
  'DISPLAY_MAP_LGD_LEVEL_4',
  'DISPLAY_MAP_LGD_LEVEL_5',
  'DISPLAY_MAP_LGD_LEVEL_6',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_1',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_2',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_3',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_4',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_5',
  'DISPLAY_DEPARTMENT_MAP_LEVEL_6',
  'DATA_CONSOLIDATION_TIME',
  'PUMP_OPERATOR_REMINDER_NUDGE_TIME',
  'DATE_FORMAT_SCREEN',
  'DATE_FORMAT_TABLE',
  'AVERAGE_MEMBERS_PER_HOUSEHOLD',
].join(',')

const WATER_NORMS_KEYS = ['WATER_NORM', 'TENANT_WATER_QUANTITY_SUPPLY_THRESHOLD'].join(',')

// The backend wraps all responses in { status, message, data: T }.
// Axios parses the HTTP body into response.data, so the actual payload is at response.data.data.
type ApiEnvelope<T> = { data: T }

const httpProvider = {
  getLanguageConfiguration: async (tenantId: string) => {
    const response = await apiClient.get<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      `${tenantConfigUrl(tenantId)}?keys=SUPPORTED_LANGUAGES`
    )
    return {
      id: tenantId,
      ...mapApiConfigToLanguageConfiguration(response.data.data.configs),
    } as LanguageConfiguration
  },
  saveLanguageConfiguration: async (
    tenantId: string,
    payload: SaveLanguageConfigurationPayload
  ) => {
    const response = await apiClient.put<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      tenantConfigUrl(tenantId),
      { configs: mapLanguageConfigToApiConfig(payload) }
    )
    return {
      id: tenantId,
      ...mapApiConfigToLanguageConfiguration(response.data.data.configs),
    } as LanguageConfiguration
  },
  getIntegrationConfiguration: async (tenantId: string) => {
    const response = await apiClient.get<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      `${tenantConfigUrl(tenantId)}?keys=MESSAGE_BROKER_CONNECTION_SETTINGS`
    )
    return {
      id: tenantId,
      ...mapApiConfigToIntegrationConfiguration(response.data.data.configs),
    } as IntegrationConfiguration
  },
  saveIntegrationConfiguration: async (
    tenantId: string,
    payload: SaveIntegrationConfigurationPayload
  ) => {
    const response = await apiClient.put<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      tenantConfigUrl(tenantId),
      { configs: mapIntegrationConfigToApiConfig(payload) }
    )
    return {
      id: tenantId,
      ...mapApiConfigToIntegrationConfiguration(response.data.data.configs),
    } as IntegrationConfiguration
  },
  getWaterNormsConfiguration: async (tenantId: string) => {
    const response = await apiClient.get<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      `${tenantConfigUrl(tenantId)}?keys=${WATER_NORMS_KEYS}`
    )
    return {
      id: tenantId,
      ...mapApiConfigToWaterNormsConfiguration(response.data.data.configs),
    } as WaterNormsConfiguration
  },
  saveWaterNormsConfiguration: async (
    tenantId: string,
    payload: SaveWaterNormsConfigurationPayload
  ) => {
    const response = await apiClient.put<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      tenantConfigUrl(tenantId),
      { configs: mapWaterNormsToApiConfig(payload) }
    )
    return {
      id: tenantId,
      ...mapApiConfigToWaterNormsConfiguration(response.data.data.configs),
    } as WaterNormsConfiguration
  },
  getMessageTemplates: async (tenantId: string) => {
    const response = await apiClient.get<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      `${tenantConfigUrl(tenantId)}?keys=WHATSAPP_MESSAGE_TEMPLATES,SUPPORTED_LANGUAGES`
    )
    return mapApiConfigToMessageTemplates(
      response.data.data.configs as Parameters<typeof mapApiConfigToMessageTemplates>[0]
    )
  },
  getConfiguration: async (tenantId: string) => {
    const response = await apiClient.get<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      `${tenantConfigUrl(tenantId)}?keys=${CONFIGURATION_KEYS}`
    )
    return {
      id: tenantId,
      ...mapApiConfigToConfigurationData(response.data.data.configs),
    } as ConfigurationData
  },
  saveConfiguration: async (tenantId: string, payload: SaveConfigurationPayload) => {
    const response = await apiClient.put<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      tenantConfigUrl(tenantId),
      { configs: mapConfigurationDataToApiConfig(payload) }
    )
    return {
      id: tenantId,
      ...mapApiConfigToConfigurationData(response.data.data.configs),
    } as ConfigurationData
  },
  getSystemChannels: async (): Promise<string[]> => {
    const response = await apiClient.get<ApiEnvelope<string[]>>('/api/v1/system/channels')
    return response.data.data
  },
  getLogo: async (tenantId: string) => {
    try {
      const response = await apiClient.get(`${tenantUrl(tenantId)}/logo`, {
        responseType: 'blob',
      })
      return response.data as Blob
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) return null
      throw error
    }
  },
  updateLogo: async (tenantId: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    await apiClient.put(`${tenantUrl(tenantId)}/logo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  getEscalationRules: async (tenantId: string) => {
    const response = await apiClient.get<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      `${tenantConfigUrl(tenantId)}?keys=FIELD_STAFF_ESCALATION_RULES`
    )
    return mapApiConfigToEscalationRules(response.data.data.configs)
  },
  saveEscalationRules: async (tenantId: string, payload: SaveEscalationRulesPayload) => {
    const response = await apiClient.put<ApiEnvelope<{ configs: Record<string, unknown> }>>(
      tenantConfigUrl(tenantId),
      { configs: mapEscalationRulesToApiConfig(payload) }
    )
    return mapApiConfigToEscalationRules(response.data.data.configs)
  },
}

export const stateAdminApi = {
  // --- Real HTTP: Staff Counts ---
  getStaffCounts: async (tenantCode: string): Promise<StaffCountsData> => {
    type RoleCount = { role: string; count: number }
    const response = await apiClient.get<ApiEnvelope<RoleCount[]>>(
      '/api/v1/tenant/user/staff/counts/by-role',
      { params: { tenantCode: requireTenantCode(tenantCode) } }
    )
    const counts = response.data.data
    const get = (role: string) => counts.find((r) => r.role === role)?.count ?? 0
    const pumpOperators = get('PUMP_OPERATOR')
    const sectionOfficers = get('SECTION_OFFICER')
    const subDivisionOfficers = get('SUB_DIVISIONAL_OFFICER')
    return {
      totalStaff: pumpOperators + sectionOfficers + subDivisionOfficers,
      pumpOperators,
      sectionOfficers,
      subDivisionOfficers,
      totalAdmins: get('STATE_ADMIN'),
    }
  },

  // --- Real HTTP: Staff List ---
  getStaffList: async (params: StaffListParams): Promise<StaffListResponse> => {
    type ApiStaffResponse = {
      content: StaffListResponse['items']
      totalElements: number
    }
    const response = await apiClient.get<ApiEnvelope<ApiStaffResponse>>(
      '/api/v1/tenant/user/staff',
      {
        params: {
          role: params.roles.join(','),
          ...(params.status ? { status: params.status } : {}),
          ...(params.name ? { name: params.name } : {}),
          page: params.page,
          limit: params.limit,
          tenantCode: params.tenantCode,
        },
      }
    )
    return {
      items: response.data.data.content,
      totalElements: response.data.data.totalElements,
    }
  },

  // --- Real HTTP: Upload Staff ---
  uploadPumpOperators: async (file: File, tenantCode: string): Promise<void> => {
    const formData = new FormData()
    formData.append('file', file)
    await apiClient.post('/api/v1/state-admin/pump-operators/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'X-Tenant-Code': tenantCode,
      },
    })
  },

  updateStaffStatus: async (
    id: number,
    status: 'ACTIVE' | 'INACTIVE',
    tenantCode: string
  ): Promise<void> => {
    const action = status === 'INACTIVE' ? 'deactivate' : 'activate'
    await apiClient.post(`/api/v1/tenant/user/staff/${id}/${action}`, null, {
      params: { tenantCode },
    })
  },

  // --- Real HTTP: Scheme Counts ---
  getSchemeCounts: async (tenantCode: string): Promise<SchemeCounts> => {
    // Optional-field DTO plus a total mapped type, so no component needs `?? []` before mapping.
    type SchemeCountsDto = Partial<SchemeCounts>
    const response = await apiClient.get<SchemeCountsDto>(
      '/api/v1/scheme/schemes/counts/by-status',
      { params: { tenantCode } }
    )
    return {
      totalSchemes: response.data?.totalSchemes ?? 0,
      // Sorted here rather than in the UI. Non-lossy: unrecognised codes are preserved so a future
      // backend status still reaches the screen with its server-supplied label.
      workStatusCounts: sortSchemeStatusCounts(response.data?.workStatusCounts),
      operatingStatusCounts: sortSchemeStatusCounts(response.data?.operatingStatusCounts),
    }
  },

  // --- Real HTTP: Scheme List ---
  getSchemeList: async (params: SchemeListParams): Promise<SchemeListResponse> => {
    type ApiSchemeListResponse = {
      content: SchemeListResponse['items']
      totalElements: number
    }
    const response = await apiClient.get<ApiSchemeListResponse>('/api/v1/scheme/schemes', {
      params: {
        tenantCode: params.tenantCode,
        page: params.page,
        limit: params.limit,
        ...(params.workStatus ? { workStatus: params.workStatus } : {}),
        ...(params.operatingStatus ? { operatingStatus: params.operatingStatus } : {}),
        ...(params.schemeName ? { schemeName: params.schemeName } : {}),
        ...(params.sortDir ? { sortDir: params.sortDir } : {}),
      },
    })
    return {
      items: response.data.content,
      totalElements: response.data.totalElements,
    }
  },

  // --- Real HTTP: Upload Schemes ---
  uploadSchemes: async (file: File, tenantCode: string): Promise<void> => {
    const formData = new FormData()
    formData.append('file', file)
    await apiClient.post('/api/v1/scheme/schemes/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'X-Tenant-Code': tenantCode,
      },
    })
  },

  // --- Real HTTP: Update Scheme Status ---
  updateSchemeStatus: async (
    schemeId: number,
    tenantCode: string,
    payload: UpdateSchemeStatusPayload
  ): Promise<void> => {
    await apiClient.patch(`/api/v1/scheme/schemes/${schemeId}/status`, payload, {
      params: { tenantCode },
    })
  },

  // --- Real HTTP: Scheme Mappings List ---
  getSchemeMappingsList: async (
    params: SchemeMappingListParams
  ): Promise<SchemeMappingListResponse> => {
    type ApiSchemeMappingsResponse = {
      content: SchemeMappingListResponse['items']
      totalElements: number
    }
    const response = await apiClient.get<ApiSchemeMappingsResponse>(
      '/api/v1/scheme/schemes/mappings',
      {
        params: {
          tenantCode: params.tenantCode,
          page: params.page,
          limit: params.limit,
          ...(params.schemeName ? { schemeName: params.schemeName } : {}),
          ...(params.sortDir ? { sortDir: params.sortDir } : {}),
        },
      }
    )
    return {
      items: response.data.content,
      totalElements: response.data.totalElements,
    }
  },

  // --- Real HTTP: Upload Scheme Mappings ---
  uploadSchemeMappings: async (file: File, tenantCode: string): Promise<void> => {
    const formData = new FormData()
    formData.append('file', file)
    await apiClient.post('/api/v1/scheme/schemes/mappings/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'X-Tenant-Code': tenantCode,
      },
    })
  },

  downloadSchemesReport: async (tenantCode: string): Promise<string> => {
    const response = await apiClient.get<{ link: string }>('/api/v1/scheme/schemes/download', {
      headers: { 'X-Tenant-Code': requireTenantCode(tenantCode) },
    })
    return response.data.link
  },

  downloadSchemeMappingsReport: async (tenantCode: string): Promise<string> => {
    const response = await apiClient.get<{ link: string }>(
      '/api/v1/scheme/schemes/mappings/download',
      { headers: { 'X-Tenant-Code': requireTenantCode(tenantCode) } }
    )
    return response.data.link
  },

  // --- Real HTTP: State/UT Admins ---
  getStateUTAdmins: async (
    tenantCode: string,
    params: { page: number; size: number; name?: string; status?: string }
  ): Promise<ApiUsersListResponse> => {
    const { name, status, ...rest } = params
    const query: Record<string, unknown> = { tenantCode, ...rest }
    if (name) query.name = name
    if (status) query.status = status
    const response = await apiClient.get<ApiEnvelope<ApiUsersListResponse>>(
      '/api/v1/users/state-admins',
      { params: query }
    )
    return response.data.data
  },
  getStateUTAdminById: async (id: string): Promise<StateUTAdmin | null> => {
    try {
      const response = await apiClient.get<ApiEnvelope<ApiUser>>(`/api/v1/users/${id}`)
      return mapApiUserToAdmin(response.data.data)
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) return null
      throw error
    }
  },
  updateStateUTAdmin: async (id: string, input: UpdateStateUTAdminInput): Promise<void> => {
    await apiClient.patch(`/api/v1/users/${id}`, {
      firstName: input.firstName,
      lastName: input.lastName,
      phoneNumber: input.phone,
    })
  },
  updateStateUTAdminStatus: async (id: string, status: 'active' | 'inactive'): Promise<void> => {
    if (status === 'inactive') {
      await apiClient.post(`/api/v1/users/${id}/deactivate`)
    } else {
      await apiClient.post(`/api/v1/users/${id}/activate`)
    }
  },
  inviteStateUTAdmin: async (payload: {
    firstName: string
    lastName: string
    phoneNumber: string
    email: string
    tenantCode: string
  }): Promise<void> => {
    await apiClient.post('/api/v1/users/invitations', {
      firstName: payload.firstName,
      lastName: payload.lastName,
      phoneNumber: payload.phoneNumber,
      email: payload.email,
      role: 'STATE_ADMIN',
      tenantCode: payload.tenantCode,
    })
  },

  reinviteStateUTAdmin: async (id: string): Promise<void> => {
    await apiClient.post(`/api/v1/users/${id}/invitations`)
  },

  // --- Real HTTP ---
  getLanguageConfiguration: (tenantId: string) => httpProvider.getLanguageConfiguration(tenantId),
  saveLanguageConfiguration: (tenantId: string, payload: SaveLanguageConfigurationPayload) =>
    httpProvider.saveLanguageConfiguration(tenantId, payload),
  getIntegrationConfiguration: (tenantId: string) =>
    httpProvider.getIntegrationConfiguration(tenantId),
  saveIntegrationConfiguration: (tenantId: string, payload: SaveIntegrationConfigurationPayload) =>
    httpProvider.saveIntegrationConfiguration(tenantId, payload),
  getWaterNormsConfiguration: (tenantId: string) =>
    httpProvider.getWaterNormsConfiguration(tenantId),
  saveWaterNormsConfiguration: (tenantId: string, payload: SaveWaterNormsConfigurationPayload) =>
    httpProvider.saveWaterNormsConfiguration(tenantId, payload),
  getMessageTemplates: (tenantId: string) => httpProvider.getMessageTemplates(tenantId),
  getConfiguration: (tenantId: string) => httpProvider.getConfiguration(tenantId),
  saveConfiguration: (tenantId: string, payload: SaveConfigurationPayload) =>
    httpProvider.saveConfiguration(tenantId, payload),
  getSystemChannels: () => httpProvider.getSystemChannels(),
  getLogo: (tenantId: string) => httpProvider.getLogo(tenantId),
  updateLogo: (tenantId: string, file: File) => httpProvider.updateLogo(tenantId, file),
  getEscalationRules: (tenantId: string) => httpProvider.getEscalationRules(tenantId),
  saveEscalationRules: (tenantId: string, payload: SaveEscalationRulesPayload) =>
    httpProvider.saveEscalationRules(tenantId, payload),

  // --- Real HTTP: Hierarchy ---
  getLgdHierarchy: async (tenantId: string): Promise<HierarchyData> => {
    const response = await apiClient.get<ApiEnvelope<ApiHierarchyResponse>>(
      `${tenantUrl(tenantId)}/location-hierarchy/LGD`
    )
    return {
      hierarchyType: 'LGD',
      levels: mapApiHierarchyToLevels(response.data.data.levels, DEFAULT_LGD_HIERARCHY),
    }
  },

  getDepartmentHierarchy: async (tenantId: string): Promise<HierarchyData> => {
    const response = await apiClient.get<ApiEnvelope<ApiHierarchyResponse>>(
      `${tenantUrl(tenantId)}/location-hierarchy/DEPARTMENT`
    )
    return {
      hierarchyType: 'DEPARTMENT',
      levels: mapApiHierarchyToLevels(response.data.data.levels, DEFAULT_DEPARTMENT_HIERARCHY),
    }
  },

  getLgdEditConstraints: async (tenantId: string): Promise<HierarchyEditConstraints> => {
    const response = await apiClient.get<ApiEnvelope<HierarchyEditConstraints>>(
      `${tenantUrl(tenantId)}/location-hierarchy/LGD/edit-constraints`
    )
    return response.data.data
  },

  getDepartmentEditConstraints: async (tenantId: string): Promise<HierarchyEditConstraints> => {
    const response = await apiClient.get<ApiEnvelope<HierarchyEditConstraints>>(
      `${tenantUrl(tenantId)}/location-hierarchy/DEPARTMENT/edit-constraints`
    )
    return response.data.data
  },

  saveLgdHierarchy: async (tenantId: string, levels: HierarchyLevel[]): Promise<HierarchyData> => {
    const response = await apiClient.put<ApiEnvelope<ApiHierarchyResponse>>(
      `${tenantUrl(tenantId)}/location-hierarchy/LGD`,
      mapLevelsToApiPayload(levels)
    )
    return {
      hierarchyType: 'LGD',
      levels: mapApiHierarchyToLevels(response.data.data.levels, DEFAULT_LGD_HIERARCHY),
    }
  },

  saveDepartmentHierarchy: async (
    tenantId: string,
    levels: HierarchyLevel[]
  ): Promise<HierarchyData> => {
    const response = await apiClient.put<ApiEnvelope<ApiHierarchyResponse>>(
      `${tenantUrl(tenantId)}/location-hierarchy/DEPARTMENT`,
      mapLevelsToApiPayload(levels)
    )
    return {
      hierarchyType: 'DEPARTMENT',
      levels: mapApiHierarchyToLevels(response.data.data.levels, DEFAULT_DEPARTMENT_HIERARCHY),
    }
  },

  // --- Real HTTP: Staff Report ---
  generateStaffReport: async (
    tenantCode: string,
    payload: StaffReportPayload
  ): Promise<StaffReportData> => {
    const response = await apiClient.post<ApiEnvelope<StaffReportData>>(
      `/api/v1/tenant/user/staff/reports`,
      payload,
      { params: { tenantCode: requireTenantCode(tenantCode) } }
    )
    return response.data.data
  },

  // --- Real HTTP: Broadcast Welcome Message ---
  broadcastWelcomeMessage: async (
    tenantCode: string,
    payload: BroadcastWelcomePayload
  ): Promise<void> => {
    await apiClient.post(`/api/v1/tenant/user/welcome`, payload, {
      params: { tenantCode: requireTenantCode(tenantCode) },
    })
  },

  // --- Real HTTP: API Token ---
  generateApiToken: async (): Promise<string> => {
    const response = await apiClient.post<ApiEnvelope<{ token: string }>>(
      '/api/v1/tenants/api-token'
    )
    return response.data.data.token
  },

  // --- Real HTTP: Config Status ---
  getConfigStatus: async (tenantId: string): Promise<ConfigStatusMap> => {
    const response = await apiClient.get<
      ApiEnvelope<{ configs: Record<string, { status: string; mandatory: boolean }> }>
    >(`${tenantUrl(tenantId)}/config/status`)
    const configs = response.data.data.configs
    const result: ConfigStatusMap = {}
    for (const [key, val] of Object.entries(configs)) {
      if (!VALID_CONFIG_KEYS.has(key) || !VALID_STATUSES.has(val.status)) continue
      result[key as ConfigKey] = {
        status: val.status as ConfigKeyStatus,
        mandatory: val.mandatory ?? true,
      }
    }
    return result
  },

  // --- Real HTTP: Tenant Status ---
  getTenantStatus: async (tenantName: string): Promise<TenantStatus | null> => {
    const response = await apiClient.get<{
      data: { content: TenantApiResponse[] }
    }>('/api/v1/tenants', { params: { search: tenantName } })
    const normalizedName = tenantName.trim().toLowerCase()
    const match = response.data.data.content.find(
      (tenant) => tenant.name.trim().toLowerCase() === normalizedName
    )
    return match?.status ?? null
  },
}
