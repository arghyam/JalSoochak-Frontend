import { ROUTES } from '@/shared/constants/routes'

export const AUTH_ROLES = {
  SUPER_ADMIN: 'SUPER_USER',
  STATE_ADMIN: 'STATE_ADMIN',
  SUPER_STATE_ADMIN: 'SUPER_STATE_ADMIN',
  SECTION_OFFICER: 'SECTION_OFFICER',
  SUB_DIVISIONAL_OFFICER: 'SUB_DIVISIONAL_OFFICER',
} as const

export type AuthRole = (typeof AUTH_ROLES)[keyof typeof AUTH_ROLES]

export const SUPER_ADMIN_PANEL_ROLES: AuthRole[] = [
  AUTH_ROLES.SUPER_ADMIN,
  AUTH_ROLES.SUPER_STATE_ADMIN,
]

export const STATE_ADMIN_PANEL_ROLES: AuthRole[] = [
  AUTH_ROLES.STATE_ADMIN,
  AUTH_ROLES.SUPER_STATE_ADMIN,
]

export const STAFF_ROLES: AuthRole[] = [
  AUTH_ROLES.SECTION_OFFICER,
  AUTH_ROLES.SUB_DIVISIONAL_OFFICER,
]

/** Ordered: a role's home is the first panel it can open. */
export const PANELS: readonly { route: string; roles: AuthRole[] }[] = [
  { route: ROUTES.SUPER_ADMIN, roles: SUPER_ADMIN_PANEL_ROLES },
  { route: ROUTES.STATE_ADMIN, roles: STATE_ADMIN_PANEL_ROLES },
  { route: ROUTES.STAFF, roles: STAFF_ROLES },
]

export function getHomeRouteForRole(role: string): string {
  return PANELS.find(({ roles }) => roles.includes(role as AuthRole))?.route ?? ROUTES.DASHBOARD
}
