export const stateAdminQueryKeys = {
  all: ['state-admin'] as const,
  languageConfiguration: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'language-configuration', tenantId] as const,
  integrationConfiguration: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'integration-configuration', tenantId] as const,
  waterNormsConfiguration: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'water-norms-configuration', tenantId] as const,
  messageTemplates: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'message-templates', tenantId] as const,
  staffList: (params: {
    roles: string[]
    status?: string
    name?: string
    page: number
    limit: number
    tenantCode: string
  }) =>
    [
      ...stateAdminQueryKeys.all,
      'staff-list',
      params.roles,
      params.status,
      params.name,
      params.page,
      params.limit,
      params.tenantCode,
    ] as const,
  configuration: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'configuration', tenantId] as const,
  stateUtAdmins: (tenantCode: string, page: number, size: number, name: string, status: string) =>
    [...stateAdminQueryKeys.all, 'state-ut-admins', tenantCode, page, size, name, status] as const,
  stateUtAdminById: (id: string) => [...stateAdminQueryKeys.all, 'state-ut-admins', id] as const,
  escalationRules: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'escalation-rules', tenantId] as const,
  lgdHierarchy: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'lgd-hierarchy', tenantId] as const,
  departmentHierarchy: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'department-hierarchy', tenantId] as const,
  lgdEditConstraints: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'lgd-edit-constraints', tenantId] as const,
  departmentEditConstraints: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'department-edit-constraints', tenantId] as const,
  configStatus: (tenantId: string) =>
    [...stateAdminQueryKeys.all, 'config-status', tenantId] as const,
  logo: (tenantId: string) => [...stateAdminQueryKeys.all, 'logo', tenantId] as const,
  systemChannels: () => [...stateAdminQueryKeys.all, 'system-channels'] as const,
  staffCounts: (tenantCode: string) =>
    [...stateAdminQueryKeys.all, 'staff-counts', tenantCode] as const,
  schemeCounts: (tenantCode: string) =>
    [...stateAdminQueryKeys.all, 'scheme-counts', tenantCode] as const,
  schemeList: (params: {
    tenantCode: string
    page: number
    limit: number
    workStatus?: string
    operatingStatus?: string
    schemeName?: string
    sortDir?: string
  }) =>
    [
      ...stateAdminQueryKeys.all,
      'scheme-list',
      params.tenantCode,
      params.page,
      params.limit,
      params.workStatus,
      params.operatingStatus,
      params.schemeName,
      params.sortDir,
    ] as const,
  schemeMappingsList: (params: {
    tenantCode: string
    page: number
    limit: number
    schemeName?: string
    sortDir?: string
  }) =>
    [
      ...stateAdminQueryKeys.all,
      'scheme-mappings-list',
      params.tenantCode,
      params.page,
      params.limit,
      params.schemeName,
      params.sortDir,
    ] as const,
  tenantStatus: (tenantName: string) =>
    [...stateAdminQueryKeys.all, 'tenant-status', tenantName] as const,

  // Prefix helpers for bulk invalidation
  staffListPrefix: () => [...stateAdminQueryKeys.all, 'staff-list'] as const,
  stateUtAdminsPrefix: () => [...stateAdminQueryKeys.all, 'state-ut-admins'] as const,
  schemeListPrefix: () => [...stateAdminQueryKeys.all, 'scheme-list'] as const,
  schemeMappingsListPrefix: () => [...stateAdminQueryKeys.all, 'scheme-mappings-list'] as const,
}
