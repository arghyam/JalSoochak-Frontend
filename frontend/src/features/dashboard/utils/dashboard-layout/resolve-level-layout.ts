import type {
  DashboardLayoutDocument,
  DashboardLevelKey,
  ResolvedLevelLayout,
} from '../../types/dashboard-layout'
import { DEFAULT_LAYOUTS, buildNationalLayout } from './default-layouts'

type ResolveLevelLayoutOptions = {
  /** The deployment flag that adds the national page's outage row. */
  showNationalSupplyOutageCharts: boolean
}

/**
 * The rows a level draws. The national page's layout is fixed. A tenant level draws its entry in the
 * tenant's document when that entry has rows; with no document, no entry, `useDefault`, or nothing
 * drawable, it draws its built-in layout.
 */
export function resolveLevelLayout(
  levelKey: DashboardLevelKey,
  document: DashboardLayoutDocument | null,
  { showNationalSupplyOutageCharts }: ResolveLevelLayoutOptions
): ResolvedLevelLayout {
  if (levelKey === 'NATIONAL') {
    return {
      levelKey,
      rows: buildNationalLayout(showNationalSupplyOutageCharts),
      source: 'builtIn',
    }
  }

  const entry = document?.levels[levelKey]
  if (entry && 'rows' in entry && entry.rows.length > 0) {
    return { levelKey, rows: entry.rows, source: 'tenant' }
  }
  return { levelKey, rows: DEFAULT_LAYOUTS[levelKey], source: 'builtIn' }
}
