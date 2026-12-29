import { describe, expect, it, jest, beforeEach } from '@jest/globals'
import { AxiosError } from 'axios'
import { stateAdminApi, type SaveConfigurationPayload } from './state-admin-api'
import { apiClient } from '@/shared/lib/axios'
import {
  DEFAULT_DATE_FORMAT_CONFIG,
  DEFAULT_METER_CHANGE_REASONS,
  DEFAULT_SUPPLY_OUTAGE_REASONS,
} from '../../types/configuration'

jest.mock('@/shared/lib/axios', () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn() },
}))

const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>

const tenantEnvelope = (configs: Record<string, unknown> = {}) =>
  ({ data: { data: { configs } } }) as never

const minimalSaveConfigurationPayload: SaveConfigurationPayload = {
  supportedChannels: ['BFM'],
  meterChangeReasons: DEFAULT_METER_CHANGE_REASONS,
  supplyOutageReasons: DEFAULT_SUPPLY_OUTAGE_REASONS,
  locationCheckRequired: false,
  displayMapLgdLevels: [],
  displayDepartmentMapLevels: [],
  dataConsolidationTime: '09:00',
  pumpOperatorReminderNudgeTime: '10:00',
  dateFormatScreen: DEFAULT_DATE_FORMAT_CONFIG,
  dateFormatTable: DEFAULT_DATE_FORMAT_CONFIG,
  averageMembersPerHousehold: 4,
  isConfigured: true,
}

describe('stateAdminApi', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('missing tenant', () => {
    const file = new File(['a'], 'logo.png')
    const welcomePayload = {
      roles: ['PUMP_OPERATOR'],
      type: 'EMAIL',
      onboardedAfter: '2026-01-01',
      onboardedBefore: '2026-02-01',
    }

    const tenantIdCalls: [string, () => Promise<unknown>][] = [
      ['getLanguageConfiguration', () => stateAdminApi.getLanguageConfiguration('')],
      [
        'saveLanguageConfiguration',
        () =>
          stateAdminApi.saveLanguageConfiguration('', {
            primaryLanguage: 'en',
            isConfigured: true,
          }),
      ],
      ['getIntegrationConfiguration', () => stateAdminApi.getIntegrationConfiguration('')],
      [
        'saveIntegrationConfiguration',
        () =>
          stateAdminApi.saveIntegrationConfiguration('', {
            apiUrl: 'https://x',
            organizationId: 'o',
            isConfigured: true,
          }),
      ],
      ['getWaterNormsConfiguration', () => stateAdminApi.getWaterNormsConfiguration('')],
      [
        'saveWaterNormsConfiguration',
        () =>
          stateAdminApi.saveWaterNormsConfiguration('', {
            stateQuantity: null,
            districtOverrides: [],
            oversupplyThreshold: null,
            undersupplyThreshold: null,
            isConfigured: false,
          }),
      ],
      ['getMessageTemplates', () => stateAdminApi.getMessageTemplates('')],
      ['getConfiguration', () => stateAdminApi.getConfiguration('')],
      [
        'saveConfiguration',
        () => stateAdminApi.saveConfiguration('', minimalSaveConfigurationPayload),
      ],
      ['getLogo', () => stateAdminApi.getLogo('')],
      ['updateLogo', () => stateAdminApi.updateLogo('', file)],
      ['getEscalationRules', () => stateAdminApi.getEscalationRules('')],
      [
        'saveEscalationRules',
        () =>
          stateAdminApi.saveEscalationRules('', { schedule: { hour: 9, minute: 0 }, levels: [] }),
      ],
      ['getLgdHierarchy', () => stateAdminApi.getLgdHierarchy('')],
      ['getDepartmentHierarchy', () => stateAdminApi.getDepartmentHierarchy('')],
      ['getLgdEditConstraints', () => stateAdminApi.getLgdEditConstraints('')],
      ['getDepartmentEditConstraints', () => stateAdminApi.getDepartmentEditConstraints('')],
      ['saveLgdHierarchy', () => stateAdminApi.saveLgdHierarchy('', [])],
      ['saveDepartmentHierarchy', () => stateAdminApi.saveDepartmentHierarchy('', [])],
      ['getConfigStatus', () => stateAdminApi.getConfigStatus('')],
    ]

    const tenantCodeCalls: [string, () => Promise<unknown>][] = [
      ['getStaffCounts', () => stateAdminApi.getStaffCounts('')],
      ['downloadSchemesReport', () => stateAdminApi.downloadSchemesReport('')],
      ['downloadSchemeMappingsReport', () => stateAdminApi.downloadSchemeMappingsReport('')],
      [
        'generateStaffReport',
        () => stateAdminApi.generateStaffReport('', { roles: ['PUMP_OPERATOR'] }),
      ],
      ['broadcastWelcomeMessage', () => stateAdminApi.broadcastWelcomeMessage('', welcomePayload)],
    ]

    const expectNoRequest = () => {
      expect(mockedApiClient.get).not.toHaveBeenCalled()
      expect(mockedApiClient.put).not.toHaveBeenCalled()
      expect(mockedApiClient.post).not.toHaveBeenCalled()
    }

    it.each(tenantIdCalls)('%s rejects without sending a request', async (_name, call) => {
      await expect(call()).rejects.toThrow('tenantId unavailable')
      expectNoRequest()
    })

    it.each(tenantCodeCalls)('%s rejects without sending a request', async (_name, call) => {
      await expect(call()).rejects.toThrow('tenantCode unavailable')
      expectNoRequest()
    })
  })

  describe('tenant config HTTP', () => {
    it('getLanguageConfiguration maps envelope configs', async () => {
      mockedApiClient.get.mockResolvedValueOnce(tenantEnvelope({}))
      const res = await stateAdminApi.getLanguageConfiguration('1')
      expect(mockedApiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/tenants/1/config?keys=SUPPORTED_LANGUAGES')
      )
      expect(res.id).toBe('1')
    })

    it('saveLanguageConfiguration PUTs mapped payload', async () => {
      mockedApiClient.put.mockResolvedValueOnce(tenantEnvelope({}))
      await stateAdminApi.saveLanguageConfiguration('1', {
        primaryLanguage: 'en',
        isConfigured: true,
      })
      expect(mockedApiClient.put).toHaveBeenCalledWith(
        '/api/v1/tenants/1/config',
        expect.objectContaining({
          configs: expect.objectContaining({
            SUPPORTED_LANGUAGES: expect.objectContaining({
              languages: expect.arrayContaining([
                expect.objectContaining({ language: 'en', preference: 1 }),
              ]),
            }),
          }),
        })
      )
    })

    it('getIntegrationConfiguration and saveIntegrationConfiguration', async () => {
      mockedApiClient.get.mockResolvedValueOnce(tenantEnvelope({}))
      await stateAdminApi.getIntegrationConfiguration('1')
      expect(mockedApiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('MESSAGE_BROKER_CONNECTION_SETTINGS')
      )

      mockedApiClient.put.mockResolvedValueOnce(tenantEnvelope({}))
      await stateAdminApi.saveIntegrationConfiguration('1', {
        apiUrl: 'https://x',
        organizationId: 'o',
        isConfigured: true,
      })
      expect(mockedApiClient.put).toHaveBeenCalled()
    })

    it('getWaterNormsConfiguration and saveWaterNormsConfiguration', async () => {
      mockedApiClient.get.mockResolvedValueOnce(tenantEnvelope({}))
      await stateAdminApi.getWaterNormsConfiguration('1')
      mockedApiClient.put.mockResolvedValueOnce(tenantEnvelope({}))
      await stateAdminApi.saveWaterNormsConfiguration('1', {
        stateQuantity: null,
        districtOverrides: [],
        oversupplyThreshold: null,
        undersupplyThreshold: null,
        isConfigured: false,
      })
      expect(mockedApiClient.get).toHaveBeenCalled()
      expect(mockedApiClient.put).toHaveBeenCalled()
    })

    it('getMessageTemplates returns empty screens when WHATSAPP_MESSAGE_TEMPLATES missing', async () => {
      mockedApiClient.get.mockResolvedValueOnce(tenantEnvelope({}))
      const res = await stateAdminApi.getMessageTemplates('1')
      expect(res.screens).toEqual({})
      expect(res.supportedLanguages).toEqual([])
    })

    it('getMessageTemplates requests WHATSAPP_MESSAGE_TEMPLATES and ignores the legacy key', async () => {
      const screen = {
        prompt: { en: 'Select language' },
        options: null,
        reasons: null,
        confirmationTemplate: null,
        message: null,
      }
      mockedApiClient.get.mockResolvedValueOnce(
        tenantEnvelope({
          WHATSAPP_MESSAGE_TEMPLATES: { version: 1, screens: { INTRO_MESSAGE: screen } },
          GLIFIC_MESSAGE_TEMPLATES: {
            version: 1,
            screens: { INTRO_MESSAGE: { ...screen, prompt: { en: 'legacy' } } },
          },
          SUPPORTED_LANGUAGES: { languages: [{ language: 'English', preference: 1 }] },
        })
      )
      const res = await stateAdminApi.getMessageTemplates('1')
      expect(mockedApiClient.get).toHaveBeenCalledWith(
        '/api/v1/tenants/1/config?keys=WHATSAPP_MESSAGE_TEMPLATES,SUPPORTED_LANGUAGES'
      )
      expect(res.screens.INTRO_MESSAGE?.prompt).toEqual({ en: 'Select language' })
      expect(res.supportedLanguages).toHaveLength(1)
    })

    it('getConfiguration and saveConfiguration', async () => {
      mockedApiClient.get.mockResolvedValueOnce(tenantEnvelope({}))
      const got = await stateAdminApi.getConfiguration('1')
      expect(got.id).toBe('1')

      mockedApiClient.put.mockResolvedValueOnce(tenantEnvelope({}))
      const saved = await stateAdminApi.saveConfiguration('1', minimalSaveConfigurationPayload)
      expect(saved.id).toBe('1')
      expect(mockedApiClient.put).toHaveBeenCalledWith(
        '/api/v1/tenants/1/config',
        expect.objectContaining({
          configs: expect.objectContaining({
            TENANT_SUPPORTED_CHANNELS: { channels: ['BFM'] },
            LOCATION_CHECK_REQUIRED: { value: 'NO' },
          }),
        })
      )
    })

    it('getSystemChannels returns data array', async () => {
      mockedApiClient.get.mockResolvedValueOnce({ data: { data: ['BFM', 'ELM'] } } as never)
      await expect(stateAdminApi.getSystemChannels()).resolves.toEqual(['BFM', 'ELM'])
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/system/channels')
    })

    it('getEscalationRules and saveEscalationRules', async () => {
      mockedApiClient.get.mockResolvedValueOnce(tenantEnvelope({}))
      const rules = await stateAdminApi.getEscalationRules('1')
      expect(rules.levels).toEqual([])

      mockedApiClient.put.mockResolvedValueOnce(tenantEnvelope({}))
      const payload = {
        schedule: { hour: 9, minute: 0 },
        levels: [{ days: 1, userType: 'SECTION_OFFICER' as const }],
      }
      await stateAdminApi.saveEscalationRules('1', payload)
      expect(mockedApiClient.put).toHaveBeenCalled()
    })
  })

  describe('logo', () => {
    it('returns blob on success', async () => {
      const blob = new Blob(['x'])
      mockedApiClient.get.mockResolvedValueOnce({ data: blob } as never)
      await expect(stateAdminApi.getLogo('1')).resolves.toBe(blob)
    })

    it('returns null on 404', async () => {
      const err = new AxiosError('Not found')
      err.response = { status: 404 } as never
      mockedApiClient.get.mockRejectedValueOnce(err)
      await expect(stateAdminApi.getLogo('1')).resolves.toBeNull()
    })

    it('rethrows non-404 logo errors', async () => {
      const err = new AxiosError('Server error')
      err.response = { status: 500 } as never
      mockedApiClient.get.mockRejectedValueOnce(err)
      await expect(stateAdminApi.getLogo('1')).rejects.toBe(err)
    })

    it('updateLogo sends multipart', async () => {
      const file = new File(['a'], 'logo.png')
      mockedApiClient.put.mockResolvedValueOnce({} as never)
      await stateAdminApi.updateLogo('1', file)
      expect(mockedApiClient.put).toHaveBeenCalledWith(
        '/api/v1/tenants/1/logo',
        expect.any(FormData),
        expect.objectContaining({
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      )
      const formData = mockedApiClient.put.mock.calls[0][1] as FormData
      expect(formData.get('file')).toBe(file)
    })
  })

  describe('staff', () => {
    it('maps staff counts by role', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: {
          data: [
            { role: 'PUMP_OPERATOR', count: 2 },
            { role: 'SECTION_OFFICER', count: 3 },
            { role: 'SUB_DIVISIONAL_OFFICER', count: 1 },
            { role: 'STATE_ADMIN', count: 4 },
          ],
        },
      } as never)
      const res = await stateAdminApi.getStaffCounts('TN')
      expect(res).toEqual({
        totalStaff: 6,
        pumpOperators: 2,
        sectionOfficers: 3,
        subDivisionOfficers: 1,
        totalAdmins: 4,
      })
    })

    it('getStaffList passes optional filters when set', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { data: { content: [], totalElements: 0 } },
      } as never)
      await stateAdminApi.getStaffList({
        roles: ['PUMP_OPERATOR'],
        page: 0,
        limit: 10,
        tenantCode: 'TN',
        status: 'ACTIVE',
        name: 'Ada',
      })
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/tenant/user/staff', {
        params: expect.objectContaining({
          role: 'PUMP_OPERATOR',
          status: 'ACTIVE',
          name: 'Ada',
          page: 0,
          limit: 10,
          tenantCode: 'TN',
        }),
      })
    })

    it('getStaffList omits optional params when absent', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { data: { content: [], totalElements: 0 } },
      } as never)
      await stateAdminApi.getStaffList({
        roles: ['SECTION_OFFICER'],
        page: 1,
        limit: 5,
        tenantCode: 'TN',
      })
      const params = (mockedApiClient.get.mock.calls[0][1] as { params: Record<string, unknown> })
        .params
      expect(params).not.toHaveProperty('status')
      expect(params).not.toHaveProperty('name')
    })

    it('uploadPumpOperators posts FormData with header', async () => {
      const file = new File(['x'], 'staff.xls')
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.uploadPumpOperators(file, 'TN')
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/state-admin/pump-operators/upload',
        expect.any(FormData),
        expect.objectContaining({ headers: expect.objectContaining({ 'X-Tenant-Code': 'TN' }) })
      )
      const formData = mockedApiClient.post.mock.calls[0][1] as FormData
      expect(formData.get('file')).toBe(file)
    })

    it('updateStaffStatus posts deactivate when status is INACTIVE', async () => {
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.updateStaffStatus(42, 'INACTIVE', 'TN')
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/tenant/user/staff/42/deactivate',
        null,
        { params: { tenantCode: 'TN' } }
      )
    })

    it('updateStaffStatus posts activate when status is ACTIVE', async () => {
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.updateStaffStatus(42, 'ACTIVE', 'TN')
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/tenant/user/staff/42/activate',
        null,
        { params: { tenantCode: 'TN' } }
      )
    })

    it('generateStaffReport POSTs with tenantCode query param and returns data', async () => {
      const reportData = {
        reportId: 'abc-123',
        format: 'CSV',
        generatedAt: '2026-05-20T00:00:00.000Z',
        dataVersion: 1,
        downloadUrl: 'https://storage.example.com/report.csv',
        urlExpiresAt: '2026-05-20T01:00:00.000Z',
        cached: false,
      }
      mockedApiClient.post.mockResolvedValueOnce({ data: { data: reportData } } as never)
      const result = await stateAdminApi.generateStaffReport('TN', {
        roles: ['PUMP_OPERATOR'],
        status: 'ACTIVE',
      })
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/tenant/user/staff/reports',
        { roles: ['PUMP_OPERATOR'], status: 'ACTIVE' },
        { params: { tenantCode: 'TN' } }
      )
      expect(result).toEqual(reportData)
    })

    it('generateStaffReport omits status when not provided', async () => {
      const reportData = {
        reportId: 'def-456',
        format: 'CSV',
        generatedAt: '2026-05-20T00:00:00.000Z',
        dataVersion: 1,
        downloadUrl: 'https://storage.example.com/report2.csv',
        urlExpiresAt: '2026-05-20T01:00:00.000Z',
        cached: true,
      }
      mockedApiClient.post.mockResolvedValueOnce({ data: { data: reportData } } as never)
      await stateAdminApi.generateStaffReport('TN', {
        roles: ['PUMP_OPERATOR', 'SECTION_OFFICER', 'SUB_DIVISIONAL_OFFICER'],
      })
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/tenant/user/staff/reports',
        { roles: ['PUMP_OPERATOR', 'SECTION_OFFICER', 'SUB_DIVISIONAL_OFFICER'] },
        { params: { tenantCode: 'TN' } }
      )
    })
  })

  describe('schemes', () => {
    it('getSchemeCounts requests the by-status endpoint with the tenant code', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { totalSchemes: 10, workStatusCounts: [], operatingStatusCounts: [] },
      } as never)

      await stateAdminApi.getSchemeCounts('TN')

      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/scheme/schemes/counts/by-status', {
        params: { tenantCode: 'TN' },
      })
    })

    it('getSchemeCounts sorts both breakdowns by code with an unrecorded status last', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: {
          totalSchemes: 10,
          workStatusCounts: [
            { code: null, label: 'Unknown', count: 1 },
            { code: 2, label: 'Completed', count: 4 },
            { code: 1, label: 'Ongoing', count: 5 },
          ],
          operatingStatusCounts: [
            { code: 2, label: 'Partially Operative', count: 3 },
            { code: 0, label: 'Non-Operative', count: 2 },
            { code: 1, label: 'Operative', count: 5 },
          ],
        },
      } as never)

      const res = await stateAdminApi.getSchemeCounts('TN')

      expect(res.totalSchemes).toBe(10)
      expect(res.workStatusCounts.map((b) => b.code)).toEqual([1, 2, null])
      expect(res.operatingStatusCounts.map((b) => b.code)).toEqual([0, 1, 2])
    })

    it('getSchemeCounts defaults missing fields so the UI never maps undefined', async () => {
      mockedApiClient.get.mockResolvedValueOnce({ data: {} } as never)

      await expect(stateAdminApi.getSchemeCounts('TN')).resolves.toEqual({
        totalSchemes: 0,
        workStatusCounts: [],
        operatingStatusCounts: [],
      })
    })

    it('getSchemeCounts preserves an unrecognised code rather than dropping it', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: {
          totalSchemes: 1,
          workStatusCounts: [{ code: 99, label: 'Future Status', count: 1 }],
          operatingStatusCounts: [],
        },
      } as never)

      const res = await stateAdminApi.getSchemeCounts('TN')

      expect(res.workStatusCounts).toEqual([{ code: 99, label: 'Future Status', count: 1 }])
    })

    it('getSchemeList maps content and optional query params', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { content: [{ id: 1 }], totalElements: 1 },
      } as never)
      const res = await stateAdminApi.getSchemeList({
        tenantCode: 'TN',
        page: 0,
        limit: 10,
        workStatus: 'Completed',
        operatingStatus: 'Non-Operative',
        schemeName: 'S',
        sortDir: 'asc',
      })
      expect(res.items).toEqual([{ id: 1 }])
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/scheme/schemes', {
        params: {
          tenantCode: 'TN',
          page: 0,
          limit: 10,
          workStatus: 'Completed',
          operatingStatus: 'Non-Operative',
          schemeName: 'S',
          sortDir: 'asc',
        },
      })
    })

    it('getSchemeList never sends the removed status filter', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { content: [], totalElements: 0 },
      } as never)

      await stateAdminApi.getSchemeList({ tenantCode: 'TN', page: 0, limit: 10 })

      // The backend now ignores `status` silently and returns everything with a 200, so a stale
      // param would be an invisible failure rather than an error.
      const [, config] = mockedApiClient.get.mock.calls[0] as [string, { params: object }]
      expect(config.params).not.toHaveProperty('status')
    })

    it('uploadSchemes posts with tenant header', async () => {
      const file = new File(['x'], 's.xls')
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.uploadSchemes(file, 'TN')
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/scheme/schemes/upload',
        expect.any(FormData),
        expect.objectContaining({ headers: expect.objectContaining({ 'X-Tenant-Code': 'TN' }) })
      )
      const formData = mockedApiClient.post.mock.calls[0][1] as FormData
      expect(formData.get('file')).toBe(file)
    })

    it('updateSchemeStatus patches with schemeId, tenantCode param, and payload', async () => {
      mockedApiClient.patch.mockResolvedValueOnce({})
      await stateAdminApi.updateSchemeStatus(42, 'TN', { workStatus: 'Completed' })
      expect(mockedApiClient.patch).toHaveBeenCalledWith(
        '/api/v1/scheme/schemes/42/status',
        { workStatus: 'Completed' },
        { params: { tenantCode: 'TN' } }
      )
    })

    it('updateSchemeStatus works with operatingStatus payload', async () => {
      mockedApiClient.patch.mockResolvedValueOnce({})
      await stateAdminApi.updateSchemeStatus(7, 'MH', { operatingStatus: 'Operative' })
      expect(mockedApiClient.patch).toHaveBeenCalledWith(
        '/api/v1/scheme/schemes/7/status',
        { operatingStatus: 'Operative' },
        { params: { tenantCode: 'MH' } }
      )
    })

    it('getSchemeMappingsList and uploadSchemeMappings', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { content: [], totalElements: 0 },
      } as never)
      await stateAdminApi.getSchemeMappingsList({
        tenantCode: 'TN',
        page: 0,
        limit: 5,
        schemeName: 'n',
        sortDir: 'desc',
      })

      const file = new File(['x'], 'm.xls')
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.uploadSchemeMappings(file, 'TN')
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/scheme/schemes/mappings/upload',
        expect.any(FormData),
        expect.objectContaining({ headers: expect.objectContaining({ 'X-Tenant-Code': 'TN' }) })
      )
      const formData = mockedApiClient.post.mock.calls[0][1] as FormData
      expect(formData.get('file')).toBe(file)
    })

    it('downloadSchemesReport GETs correct URL with X-Tenant-Code header and returns link', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { link: 'https://storage.example.com/schemes.csv' },
      } as never)
      const result = await stateAdminApi.downloadSchemesReport('TN')
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/scheme/schemes/download', {
        headers: { 'X-Tenant-Code': 'TN' },
      })
      expect(result).toBe('https://storage.example.com/schemes.csv')
    })

    it('downloadSchemeMappingsReport GETs correct URL with X-Tenant-Code header and returns link', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { link: 'https://storage.example.com/mappings.csv' },
      } as never)
      const result = await stateAdminApi.downloadSchemeMappingsReport('TN')
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/scheme/schemes/mappings/download', {
        headers: { 'X-Tenant-Code': 'TN' },
      })
      expect(result).toBe('https://storage.example.com/mappings.csv')
    })
  })

  describe('state UT admins', () => {
    it('getStateUTAdmins builds query with name and status when provided', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { data: { content: [], totalElements: 0, totalPages: 0, size: 10, number: 0 } },
      } as never)
      await stateAdminApi.getStateUTAdmins('TN', {
        page: 0,
        size: 10,
        name: 'Bob',
        status: 'ACTIVE',
      })
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/users/state-admins', {
        params: { tenantCode: 'TN', page: 0, size: 10, name: 'Bob', status: 'ACTIVE' },
      })
    })

    it('getStateUTAdmins omits name/status when absent', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { data: { content: [], totalElements: 0, totalPages: 0, size: 10, number: 0 } },
      } as never)
      await stateAdminApi.getStateUTAdmins('TN', { page: 1, size: 20 })
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/users/state-admins', {
        params: { tenantCode: 'TN', page: 1, size: 20 },
      })
    })

    it('maps ACTIVE, PENDING, and INACTIVE API user statuses', async () => {
      const fetchAdmin = async (status: 'ACTIVE' | 'PENDING' | 'INACTIVE') => {
        mockedApiClient.get.mockResolvedValueOnce({
          data: {
            data: {
              id: 1,
              email: 'e@e.com',
              firstName: 'F',
              lastName: 'L',
              phoneNumber: '1',
              status,
            },
          },
        } as never)
        return stateAdminApi.getStateUTAdminById('1')
      }
      await expect(fetchAdmin('ACTIVE')).resolves.toMatchObject({ status: 'active' })
      await expect(fetchAdmin('PENDING')).resolves.toMatchObject({ status: 'pending' })
      await expect(fetchAdmin('INACTIVE')).resolves.toMatchObject({ status: 'inactive' })
    })

    it('returns null when state UT admin is not found', async () => {
      const err = new AxiosError('Not found')
      err.response = { status: 404 } as never
      mockedApiClient.get.mockRejectedValueOnce(err)
      await expect(stateAdminApi.getStateUTAdminById('missing')).resolves.toBeNull()
    })

    it('rethrows non-404 getStateUTAdminById errors', async () => {
      const err = new AxiosError('Bad')
      err.response = { status: 400 } as never
      mockedApiClient.get.mockRejectedValueOnce(err)
      await expect(stateAdminApi.getStateUTAdminById('1')).rejects.toBe(err)
    })

    it('updateStateUTAdmin patches user', async () => {
      mockedApiClient.patch.mockResolvedValueOnce({} as never)
      await stateAdminApi.updateStateUTAdmin('9', {
        firstName: 'A',
        lastName: 'B',
        phone: '99',
      })
      expect(mockedApiClient.patch).toHaveBeenCalledWith('/api/v1/users/9', {
        firstName: 'A',
        lastName: 'B',
        phoneNumber: '99',
      })
    })

    it('updateStateUTAdminStatus posts deactivate for inactive', async () => {
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.updateStateUTAdminStatus('9', 'inactive')
      expect(mockedApiClient.post).toHaveBeenCalledWith('/api/v1/users/9/deactivate')
    })

    it('updateStateUTAdminStatus posts activate for active', async () => {
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.updateStateUTAdminStatus('9', 'active')
      expect(mockedApiClient.post).toHaveBeenCalledWith('/api/v1/users/9/activate')
    })

    it('inviteStateUTAdmin and reinviteStateUTAdmin', async () => {
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.inviteStateUTAdmin({
        firstName: 'A',
        lastName: 'B',
        phoneNumber: '1',
        email: 'e@e.com',
        tenantCode: 'TN',
      })
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/users/invitations',
        expect.objectContaining({ role: 'STATE_ADMIN', tenantCode: 'TN' })
      )

      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.reinviteStateUTAdmin('12')
      expect(mockedApiClient.post).toHaveBeenCalledWith('/api/v1/users/12/invitations')
    })
  })

  describe('hierarchy', () => {
    it('maps LGD hierarchy from API levels', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: {
          data: {
            hierarchyType: 'LGD',
            levels: [{ level: 1, levelName: [{ title: 'State' }] }],
          },
        },
      } as never)
      const res = await stateAdminApi.getLgdHierarchy('1')
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/tenants/1/location-hierarchy/LGD')
      expect(res.hierarchyType).toBe('LGD')
      expect(res.levels[0]).toEqual({ level: 1, name: 'State' })
    })

    it('getDepartmentHierarchy maps DEPARTMENT type', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: {
          data: {
            levels: [{ level: 1, levelName: [{ title: 'Dept' }] }],
          },
        },
      } as never)
      const res = await stateAdminApi.getDepartmentHierarchy('1')
      expect(res.hierarchyType).toBe('DEPARTMENT')
      expect(res.levels[0]?.name).toBe('Dept')
    })

    it('getLgdEditConstraints and getDepartmentEditConstraints', async () => {
      const lgdConstraints = {
        hierarchyType: 'LGD' as const,
        structuralChangesAllowed: true,
        seededRecordCount: 0,
      }
      mockedApiClient.get.mockResolvedValueOnce({ data: { data: lgdConstraints } } as never)
      await expect(stateAdminApi.getLgdEditConstraints('1')).resolves.toEqual(lgdConstraints)
      const deptConstraints = {
        hierarchyType: 'DEPARTMENT' as const,
        structuralChangesAllowed: false,
        seededRecordCount: 5,
      }
      mockedApiClient.get.mockResolvedValueOnce({ data: { data: deptConstraints } } as never)
      await expect(stateAdminApi.getDepartmentEditConstraints('1')).resolves.toEqual(
        deptConstraints
      )
    })

    it('saveLgdHierarchy and saveDepartmentHierarchy', async () => {
      const levels = [{ level: 1, name: 'State' }]
      mockedApiClient.put.mockResolvedValueOnce({
        data: {
          data: {
            levels: [{ level: 1, levelName: [{ title: 'State' }] }],
          },
        },
      } as never)
      const lgd = await stateAdminApi.saveLgdHierarchy('1', levels)
      expect(lgd.hierarchyType).toBe('LGD')
      expect(mockedApiClient.put).toHaveBeenNthCalledWith(
        1,
        '/api/v1/tenants/1/location-hierarchy/LGD',
        expect.arrayContaining([
          expect.objectContaining({ level: 1, levelName: [{ title: 'State' }] }),
        ])
      )

      mockedApiClient.put.mockResolvedValueOnce({
        data: {
          data: {
            levels: [{ level: 1, levelName: [{ title: 'D' }] }],
          },
        },
      } as never)
      const dept = await stateAdminApi.saveDepartmentHierarchy('1', levels)
      expect(dept.hierarchyType).toBe('DEPARTMENT')
      expect(mockedApiClient.put).toHaveBeenNthCalledWith(
        2,
        '/api/v1/tenants/1/location-hierarchy/DEPARTMENT',
        expect.arrayContaining([
          expect.objectContaining({ level: 1, levelName: [{ title: 'State' }] }),
        ])
      )
    })
  })

  describe('broadcast and config status', () => {
    it('broadcastWelcomeMessage posts with tenant query', async () => {
      mockedApiClient.post.mockResolvedValueOnce({} as never)
      await stateAdminApi.broadcastWelcomeMessage('TN', {
        roles: ['PUMP_OPERATOR'],
        type: 'EMAIL',
        onboardedAfter: '2026-01-01',
        onboardedBefore: '2026-02-01',
      })
      expect(mockedApiClient.post).toHaveBeenCalledWith(
        '/api/v1/tenant/user/welcome',
        expect.objectContaining({
          roles: ['PUMP_OPERATOR'],
          type: 'EMAIL',
          onboardedAfter: '2026-01-01',
          onboardedBefore: '2026-02-01',
        }),
        { params: { tenantCode: 'TN' } }
      )
    })

    it('getConfigStatus filters unknown keys and invalid statuses', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: {
          data: {
            configs: {
              NOT_A_REAL_KEY: { status: 'CONFIGURED', mandatory: true },
              SUPPORTED_LANGUAGES: { status: 'PENDING', mandatory: false },
              WATER_NORM: { status: 'WRONG', mandatory: true },
              TENANT_LOGO: { status: 'CONFIGURED', mandatory: false },
            },
          },
        },
      } as never)
      const res = await stateAdminApi.getConfigStatus('1')
      expect(res.SUPPORTED_LANGUAGES).toEqual({ status: 'PENDING', mandatory: false })
      expect(res.TENANT_LOGO).toEqual({ status: 'CONFIGURED', mandatory: false })
      expect('NOT_A_REAL_KEY' in res).toBe(false)
      expect(res.WATER_NORM).toBeUndefined()
    })

    it('getConfigStatus keeps WHATSAPP_MESSAGE_TEMPLATES', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: {
          data: {
            configs: { WHATSAPP_MESSAGE_TEMPLATES: { status: 'CONFIGURED', mandatory: true } },
          },
        },
      } as never)
      const res = await stateAdminApi.getConfigStatus('1')
      expect(res.WHATSAPP_MESSAGE_TEMPLATES).toEqual({ status: 'CONFIGURED', mandatory: true })
    })
  })

  describe('getTenantStatus', () => {
    it('calls GET /api/v1/tenants with search param', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { data: { content: [{ name: 'Assam', status: 'ONBOARDED' }] } },
      } as never)
      const result = await stateAdminApi.getTenantStatus('Assam')
      expect(mockedApiClient.get).toHaveBeenCalledWith('/api/v1/tenants', {
        params: { search: 'Assam' },
      })
      expect(result).toBe('ONBOARDED')
    })

    it('returns null when content is empty', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: { data: { content: [] } },
      })
      const result = await stateAdminApi.getTenantStatus('Unknown')
      expect(result).toBeNull()
    })

    it('returns status from tenant matched by name, not the first result', async () => {
      mockedApiClient.get.mockResolvedValueOnce({
        data: {
          data: {
            content: [
              { name: 'Bihar', status: 'ACTIVE' },
              { name: 'Assam', status: 'ONBOARDED' },
            ],
          },
        },
      })
      const result = await stateAdminApi.getTenantStatus('Assam')
      expect(result).toBe('ONBOARDED')
    })
  })
})
