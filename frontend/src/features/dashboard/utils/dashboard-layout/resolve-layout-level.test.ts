import { describe, expect, it } from '@jest/globals'
import type { DashboardLevelKey } from '../../types/dashboard-layout'
import { type LayoutLevelSelection, resolveLayoutLevel } from './resolve-layout-level'

const NOTHING_BELOW_STATE: Omit<LayoutLevelSelection, 'hierarchyType'> = {
  isCentralLandingView: false,
  isHierarchySecondLevelSelected: false,
  isHierarchyThirdLevelSelected: false,
  isHierarchyFourthLevelSelected: false,
  isHierarchyLeafSelected: false,
  isHabitationSelected: false,
  isDepartmentVillageSelected: false,
}

const TRAIL_TO_LEVEL_4 = {
  isHierarchySecondLevelSelected: true,
  isHierarchyThirdLevelSelected: true,
  isHierarchyFourthLevelSelected: true,
}

describe('resolveLayoutLevel', () => {
  it.each(['LGD', 'DEPARTMENT'] as const)(
    'draws the national page on the %s landing view',
    (hierarchyType) => {
      expect(
        resolveLayoutLevel({ ...NOTHING_BELOW_STATE, hierarchyType, isCentralLandingView: true })
      ).toBe('NATIONAL')
    }
  )

  it.each<[string, Partial<LayoutLevelSelection>, DashboardLevelKey, DashboardLevelKey]>([
    ['the state alone', {}, 'LGD_1', 'DEPARTMENT_1'],
    ['level 2', { isHierarchySecondLevelSelected: true }, 'LGD_2', 'DEPARTMENT_2'],
    [
      'level 3',
      { isHierarchySecondLevelSelected: true, isHierarchyThirdLevelSelected: true },
      'LGD_3',
      'DEPARTMENT_3',
    ],
    ['level 4', TRAIL_TO_LEVEL_4, 'LGD_4', 'DEPARTMENT_4'],
    ['the leaf', { ...TRAIL_TO_LEVEL_4, isHierarchyLeafSelected: true }, 'LGD_5', 'DEPARTMENT_5'],
    // Each level is checked against the deeper ones only.
    ['level 3 without level 2', { isHierarchyThirdLevelSelected: true }, 'LGD_3', 'DEPARTMENT_3'],
    ['the leaf without a trail', { isHierarchyLeafSelected: true }, 'LGD_5', 'DEPARTMENT_5'],
  ])('maps %s to its level in each hierarchy', (_name, selection, lgdLevel, departmentLevel) => {
    expect(resolveLayoutLevel({ ...NOTHING_BELOW_STATE, ...selection, hierarchyType: 'LGD' })).toBe(
      lgdLevel
    )
    expect(
      resolveLayoutLevel({ ...NOTHING_BELOW_STATE, ...selection, hierarchyType: 'DEPARTMENT' })
    ).toBe(departmentLevel)
  })

  it('draws the departmental village, the level-6 leaf, as DEPARTMENT_6', () => {
    expect(
      resolveLayoutLevel({
        ...NOTHING_BELOW_STATE,
        ...TRAIL_TO_LEVEL_4,
        hierarchyType: 'DEPARTMENT',
        isHierarchyLeafSelected: true,
        isDepartmentVillageSelected: true,
      })
    ).toBe('DEPARTMENT_6')
  })

  it('ignores the departmental village on the LGD tab', () => {
    expect(
      resolveLayoutLevel({
        ...NOTHING_BELOW_STATE,
        ...TRAIL_TO_LEVEL_4,
        hierarchyType: 'LGD',
        isHierarchyLeafSelected: true,
        isDepartmentVillageSelected: true,
      })
    ).toBe('LGD_5')
  })

  it('needs a leaf selection before the departmental village counts', () => {
    expect(
      resolveLayoutLevel({
        ...NOTHING_BELOW_STATE,
        ...TRAIL_TO_LEVEL_4,
        hierarchyType: 'DEPARTMENT',
        isDepartmentVillageSelected: true,
      })
    ).toBe('DEPARTMENT_4')
  })

  it('draws the LGD habitation, the level-6 leaf, as LGD_6', () => {
    expect(
      resolveLayoutLevel({
        ...NOTHING_BELOW_STATE,
        ...TRAIL_TO_LEVEL_4,
        hierarchyType: 'LGD',
        isHierarchyLeafSelected: true,
        isHabitationSelected: true,
      })
    ).toBe('LGD_6')
  })

  it('ignores the habitation on the departmental tab', () => {
    expect(
      resolveLayoutLevel({
        ...NOTHING_BELOW_STATE,
        ...TRAIL_TO_LEVEL_4,
        hierarchyType: 'DEPARTMENT',
        isHierarchyLeafSelected: true,
        isHabitationSelected: true,
      })
    ).toBe('DEPARTMENT_5')
  })

  it('needs a leaf selection before the habitation counts', () => {
    expect(
      resolveLayoutLevel({
        ...NOTHING_BELOW_STATE,
        ...TRAIL_TO_LEVEL_4,
        hierarchyType: 'LGD',
        isHabitationSelected: true,
      })
    ).toBe('LGD_4')
  })
})
