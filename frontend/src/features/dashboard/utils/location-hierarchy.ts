import type { TenantLocationHierarchyResponse } from '../services/api/dashboard-api'

/**
 * Whether a tenant's location hierarchy has `level` (1 is the state). `undefined` until the
 * hierarchy has loaded, or when it came back without a body, so callers can wait instead of
 * acting on a guess.
 */
export const hasHierarchyLevel = (
  hierarchy: TenantLocationHierarchyResponse | null | undefined,
  level: number
): boolean | undefined =>
  hierarchy ? (hierarchy.data?.levels ?? []).some((item) => item.level === level) : undefined
