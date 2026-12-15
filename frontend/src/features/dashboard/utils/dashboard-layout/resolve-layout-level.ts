import type { DashboardLevelKey } from '../../types/dashboard-layout'

/** The selection flags of `useCentralDashboardFilters` that pick the dashboard's screen. */
export type LayoutLevelSelection = {
  isCentralLandingView: boolean
  hierarchyType: 'LGD' | 'DEPARTMENT'
  isHierarchySecondLevelSelected: boolean
  isHierarchyThirdLevelSelected: boolean
  isHierarchyFourthLevelSelected: boolean
  isHierarchyLeafSelected: boolean
  /** The LGD level-6 location, which narrows the level-5 leaf. */
  isHabitationSelected: boolean
  /** The departmental level-6 location, which narrows the level-5 leaf. */
  isDepartmentVillageSelected: boolean
}

type HierarchyLevelNumber = 1 | 2 | 3 | 4 | 5 | 6

/** The deepest selected level wins, whether or not the levels above it are selected. */
function selectedLevelNumber(selection: LayoutLevelSelection): HierarchyLevelNumber {
  if (selection.isHierarchyLeafSelected) {
    const isSixthLevelSelected =
      selection.hierarchyType === 'DEPARTMENT'
        ? selection.isDepartmentVillageSelected
        : selection.isHabitationSelected
    return isSixthLevelSelected ? 6 : 5
  }
  if (selection.isHierarchyFourthLevelSelected) return 4
  if (selection.isHierarchyThirdLevelSelected) return 3
  if (selection.isHierarchySecondLevelSelected) return 2
  return 1
}

/**
 * The level whose layout the dashboard draws, from the trail-trimmed selection flags of
 * `useCentralDashboardFilters`: anything below the landing view without a deeper selection is the
 * state. Deliberately not `utils/dashboard-level.ts`, which reads the URL for analytics and can
 * disagree with the trail-trimmed selection.
 */
export function resolveLayoutLevel(selection: LayoutLevelSelection): DashboardLevelKey {
  if (selection.isCentralLandingView) return 'NATIONAL'
  return `${selection.hierarchyType}_${selectedLevelNumber(selection)}`
}
