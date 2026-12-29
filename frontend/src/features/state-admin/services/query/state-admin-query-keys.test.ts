import { describe, expect, it } from '@jest/globals'
import { stateAdminQueryKeys } from './state-admin-query-keys'

describe('stateAdminQueryKeys', () => {
  it('builds stable staff list keys as flat primitives', () => {
    const params = {
      roles: ['X'],
      page: 1,
      limit: 20,
      tenantCode: 'TN',
    }
    expect(stateAdminQueryKeys.staffList(params)).toEqual([
      'state-admin',
      'staff-list',
      ['X'],
      undefined,
      undefined,
      1,
      20,
      'TN',
    ])
  })

  it('builds stable staff list keys with optional status parameter', () => {
    const params = {
      roles: ['X'],
      status: 'active',
      page: 1,
      limit: 20,
      tenantCode: 'TN',
    }
    expect(stateAdminQueryKeys.staffList(params)).toEqual([
      'state-admin',
      'staff-list',
      ['X'],
      'active',
      undefined,
      1,
      20,
      'TN',
    ])
  })

  it('builds stable staff list keys with name search parameter', () => {
    const params = {
      roles: ['X'],
      name: 'john',
      page: 1,
      limit: 20,
      tenantCode: 'TN',
    }
    expect(stateAdminQueryKeys.staffList(params)).toEqual([
      'state-admin',
      'staff-list',
      ['X'],
      undefined,
      'john',
      1,
      20,
      'TN',
    ])
  })

  it('includes tenant code in scheme counts key', () => {
    expect(stateAdminQueryKeys.schemeCounts('MH')).toEqual(['state-admin', 'scheme-counts', 'MH'])
  })

  it('exposes stable root and system channels keys', () => {
    expect(stateAdminQueryKeys.all).toEqual(['state-admin'])
    expect(stateAdminQueryKeys.systemChannels()).toEqual(['state-admin', 'system-channels'])
  })

  it.each([
    ['languageConfiguration', 'language-configuration'],
    ['integrationConfiguration', 'integration-configuration'],
    ['waterNormsConfiguration', 'water-norms-configuration'],
    ['messageTemplates', 'message-templates'],
    ['configuration', 'configuration'],
    ['escalationRules', 'escalation-rules'],
    ['lgdHierarchy', 'lgd-hierarchy'],
    ['departmentHierarchy', 'department-hierarchy'],
    ['lgdEditConstraints', 'lgd-edit-constraints'],
    ['departmentEditConstraints', 'department-edit-constraints'],
    ['configStatus', 'config-status'],
    ['logo', 'logo'],
    ['staffCounts', 'staff-counts'],
  ] as const)('scopes the %s key to the tenant', (name, segment) => {
    expect(stateAdminQueryKeys[name]('1')).toEqual(['state-admin', segment, '1'])
  })

  it('builds stable keys for state UT admin listings', () => {
    const listKey = stateAdminQueryKeys.stateUtAdmins('TN', 1, 20, 'acme', 'active')
    expect(listKey).toEqual(['state-admin', 'state-ut-admins', 'TN', 1, 20, 'acme', 'active'])
    expect(stateAdminQueryKeys.stateUtAdminById('admin-1')).toEqual([
      'state-admin',
      'state-ut-admins',
      'admin-1',
    ])

    const prefix = stateAdminQueryKeys.stateUtAdminsPrefix()
    expect(listKey.slice(0, prefix.length)).toEqual(prefix)
  })

  it('builds stable scheme list and scheme mappings keys as flat primitives', () => {
    const schemeListParams = {
      tenantCode: 'MH',
      page: 1,
      limit: 10,
      schemeName: 'alpha',
    }
    expect(stateAdminQueryKeys.schemeList(schemeListParams)).toEqual([
      'state-admin',
      'scheme-list',
      'MH',
      1,
      10,
      undefined,
      undefined,
      'alpha',
      undefined,
    ])

    const schemeMappingsParams = {
      tenantCode: 'MH',
      page: 1,
      limit: 10,
      sortDir: 'asc',
    }
    expect(stateAdminQueryKeys.schemeMappingsList(schemeMappingsParams)).toEqual([
      'state-admin',
      'scheme-mappings-list',
      'MH',
      1,
      10,
      undefined,
      'asc',
    ])
  })
})
