import { describe, expect, it } from '@jest/globals'
import { AUTH_ROLES, getHomeRouteForRole } from './auth'
import { ROUTES } from './routes'

describe('getHomeRouteForRole', () => {
  it.each([
    [AUTH_ROLES.SUPER_ADMIN, ROUTES.SUPER_ADMIN],
    [AUTH_ROLES.SUPER_STATE_ADMIN, ROUTES.SUPER_ADMIN],
    [AUTH_ROLES.STATE_ADMIN, ROUTES.STATE_ADMIN],
    [AUTH_ROLES.SECTION_OFFICER, ROUTES.STAFF],
    [AUTH_ROLES.SUB_DIVISIONAL_OFFICER, ROUTES.STAFF],
    ['UNKNOWN', ROUTES.DASHBOARD],
  ])('sends %s to %s', (role, home) => {
    expect(getHomeRouteForRole(role)).toBe(home)
  })
})
