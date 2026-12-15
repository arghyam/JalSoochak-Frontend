import { useMemo } from 'react'
import { shouldShowNationalSupplyOutageCharts } from '@/config/server-config'
import type {
  DashboardDataNeed,
  DashboardLayoutDocument,
  ResolvedLevelLayout,
} from '../types/dashboard-layout'
import { NO_DATA_NEEDS, collectDataNeeds } from '../utils/dashboard-layout/dashboard-data-needs'
import {
  type LayoutLevelSelection,
  resolveLayoutLevel,
} from '../utils/dashboard-layout/resolve-layout-level'
import { resolveLevelLayout } from '../utils/dashboard-layout/resolve-level-layout'

type UseCentralDashboardLayoutParams = LayoutLevelSelection & {
  /** The selected tenant's `DASHBOARD_LAYOUT`: `null` without one, or when its config failed to load. */
  dashboardLayout: DashboardLayoutDocument | null
  /** False while the selected tenant, or its public config, is still loading. */
  hasResolvedTenantPublicConfig: boolean
}

export type CentralDashboardLayout = {
  /** The rows the level draws. */
  layout: ResolvedLevelLayout
  /** The data the layout's widgets read; empty while it is resolving, so no tenant query starts. */
  dataNeeds: ReadonlySet<DashboardDataNeed>
  /** A tenant level waits for its public config, so a configured layout never flashes. */
  isLayoutResolving: boolean
}

/** The layout of the level the dashboard shows, from the selected tenant's public config. */
export function useCentralDashboardLayout({
  dashboardLayout,
  hasResolvedTenantPublicConfig,
  ...selection
}: UseCentralDashboardLayoutParams): CentralDashboardLayout {
  const levelKey = resolveLayoutLevel(selection)
  // The national page's layout is fixed, so it never waits for a tenant.
  const isLayoutResolving = levelKey !== 'NATIONAL' && !hasResolvedTenantPublicConfig
  const showNationalSupplyOutageCharts = shouldShowNationalSupplyOutageCharts()

  const layout = useMemo(
    () => resolveLevelLayout(levelKey, dashboardLayout, { showNationalSupplyOutageCharts }),
    [levelKey, dashboardLayout, showNationalSupplyOutageCharts]
  )
  const dataNeeds = useMemo(
    () => (isLayoutResolving ? NO_DATA_NEEDS : collectDataNeeds(layout)),
    [isLayoutResolving, layout]
  )

  return { layout, dataNeeds, isLayoutResolving }
}
