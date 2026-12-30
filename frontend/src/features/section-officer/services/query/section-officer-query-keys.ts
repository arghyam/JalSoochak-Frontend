export const sectionOfficerQueryKeys = {
  all: ['section-officer'] as const,
  schemesList: (
    tenantCode: string,
    personId: string,
    page: number,
    pageSize: number,
    schemeName: string
  ) =>
    [
      ...sectionOfficerQueryKeys.all,
      'schemes',
      tenantCode,
      personId,
      page,
      pageSize,
      schemeName,
    ] as const,
  schemeDetails: (tenantCode: string, schemeId: string) =>
    [...sectionOfficerQueryKeys.all, 'scheme-details', tenantCode, schemeId] as const,
  schemeReadings: (tenantCode: string, schemeId: string, page: number, pageSize: number) =>
    [
      ...sectionOfficerQueryKeys.all,
      'scheme-readings',
      tenantCode,
      schemeId,
      page,
      pageSize,
    ] as const,
  pumpOperatorsList: (
    tenantCode: string,
    personId: string,
    page: number,
    pageSize: number,
    name: string,
    status: string,
    startDate: string,
    endDate: string
  ) =>
    [
      ...sectionOfficerQueryKeys.all,
      'pump-operators',
      tenantCode,
      personId,
      page,
      pageSize,
      name,
      status,
      startDate,
      endDate,
    ] as const,
  pumpOperatorDetails: (tenantCode: string, operatorId: string) =>
    [...sectionOfficerQueryKeys.all, 'pump-operator-details', tenantCode, operatorId] as const,
  pumpOperatorReadings: (
    tenantCode: string,
    operatorId: string,
    page: number,
    pageSize: number,
    schemeName: string
  ) =>
    [
      ...sectionOfficerQueryKeys.all,
      'pump-operator-readings',
      tenantCode,
      operatorId,
      page,
      pageSize,
      schemeName,
    ] as const,
  operatorAttendance: (uuid: string, startDate: string, endDate: string) =>
    [...sectionOfficerQueryKeys.all, 'operator-attendance', uuid, startDate, endDate] as const,
  anomalyStatuses: () => [...sectionOfficerQueryKeys.all, 'anomaly-statuses'] as const,
  escalationStatuses: () => [...sectionOfficerQueryKeys.all, 'escalation-statuses'] as const,
  anomaliesList: (
    userId: string,
    tenantId: string,
    page: number,
    pageSize: number,
    schemeName: string,
    status: string,
    startDate: string,
    endDate: string
  ) =>
    [
      ...sectionOfficerQueryKeys.all,
      'anomalies',
      userId,
      tenantId,
      page,
      pageSize,
      schemeName,
      status,
      startDate,
      endDate,
    ] as const,
  schemesCount: (personId: string, tenantCode: string) =>
    [...sectionOfficerQueryKeys.all, 'schemes-count', personId, tenantCode] as const,
  outageReasons: (tenantId: string, userId: string, startDate: string, endDate: string) =>
    [
      ...sectionOfficerQueryKeys.all,
      'outage-reasons',
      tenantId,
      userId,
      startDate,
      endDate,
    ] as const,
  nonSubmissionReasons: (tenantId: string, userId: string, startDate: string, endDate: string) =>
    [
      ...sectionOfficerQueryKeys.all,
      'non-submission-reasons',
      tenantId,
      userId,
      startDate,
      endDate,
    ] as const,
  submissionStatus: (tenantId: string, userId: string, startDate: string, endDate: string) =>
    [
      ...sectionOfficerQueryKeys.all,
      'submission-status',
      tenantId,
      userId,
      startDate,
      endDate,
    ] as const,
  dashboardStats: (tenantId: string, userId: string, startDate: string, endDate: string) =>
    [
      ...sectionOfficerQueryKeys.all,
      'dashboard-stats',
      tenantId,
      userId,
      startDate,
      endDate,
    ] as const,
  yesterdayFinalReadingsPrefix: () =>
    [...sectionOfficerQueryKeys.all, 'yesterday-final-readings'] as const,
  yesterdayFinalReadings: (tenantCode: string, schemeName: string) =>
    [...sectionOfficerQueryKeys.yesterdayFinalReadingsPrefix(), tenantCode, schemeName] as const,
  escalationsList: (
    userId: string,
    tenantId: string,
    page: number,
    pageSize: number,
    schemeName: string,
    status: string,
    startDate: string,
    endDate: string
  ) =>
    [
      ...sectionOfficerQueryKeys.all,
      'escalations',
      userId,
      tenantId,
      page,
      pageSize,
      schemeName,
      status,
      startDate,
      endDate,
    ] as const,
}
