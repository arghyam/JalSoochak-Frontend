import { describe, expect, it } from '@jest/globals'
import type {
  DashboardDataNeed,
  DashboardDocumentLevelKey,
  DashboardLayoutWidget,
  DashboardLevelKey,
} from '../../types/dashboard-layout'
import { NO_DATA_NEEDS, collectDataNeeds } from './dashboard-data-needs'
import { resolveLevelLayout } from './resolve-level-layout'

const sorted = (needs: ReadonlySet<DashboardDataNeed>) => [...needs].sort()

const needsOfWidget = (levelKey: DashboardLevelKey, widget: DashboardLayoutWidget) =>
  sorted(
    collectDataNeeds({ levelKey, rows: [{ columns: 1, widgets: [widget] }], source: 'tenant' })
  )

const needsOfBuiltIn = (levelKey: DashboardDocumentLevelKey) =>
  sorted(
    collectDataNeeds(resolveLevelLayout(levelKey, null, { showNationalSupplyOutageCharts: false }))
  )

const STATE_NEEDS = [
  'averageRegularity',
  'averageWaterSupply',
  'continuousSchemes',
  'criticalSchemes',
  'quantityTrend',
  'readingSubmissionRate',
  'regularityKpi',
  'regularityTrend',
  'submissionStatus',
  'tenantBoundaries',
  'tenantBoundaryGeoJson',
  'waterQuantityRegionWise',
  'waterSupplyKpi',
]

const LEAF_NEEDS = [
  'continuousSchemes',
  'criticalSchemes',
  'leafKpiPeriodic',
  'quantityTrend',
  'regularityTrend',
  'schemePerformance',
  'submissionStatus',
]

describe('collectDataNeeds', () => {
  it('needs nothing while the layout resolves', () => {
    expect(NO_DATA_NEEDS.size).toBe(0)
  })

  describe('built-in layouts', () => {
    it.each(['LGD_1', 'DEPARTMENT_1'] as const)('%s needs no scheme data', (levelKey) => {
      expect(needsOfBuiltIn(levelKey)).toEqual(STATE_NEEDS)
    })

    it.each(['LGD_2', 'LGD_3', 'LGD_4', 'DEPARTMENT_2', 'DEPARTMENT_3', 'DEPARTMENT_4'] as const)(
      '%s adds the scheme data',
      (levelKey) => {
        expect(needsOfBuiltIn(levelKey)).toEqual([...STATE_NEEDS, 'schemePerformance'].sort())
      }
    )

    it.each(['LGD_5', 'LGD_6', 'DEPARTMENT_5', 'DEPARTMENT_6'] as const)(
      '%s needs the leaf data',
      (levelKey) => {
        expect(needsOfBuiltIn(levelKey)).toEqual(LEAF_NEEDS)
      }
    )
  })

  it('collects each need once across widgets', () => {
    expect(
      sorted(
        collectDataNeeds({
          levelKey: 'LGD_3',
          rows: [
            { columns: 1, widgets: [{ type: 'MAP_PERFORMANCE', options: {} }] },
            {
              columns: 2,
              widgets: [
                { type: 'QUANTITY_PERFORMANCE', options: {} },
                { type: 'SCHEME_PERFORMANCE_TABLE', options: {} },
              ],
            },
          ],
          source: 'tenant',
        })
      )
    ).toEqual([
      'averageRegularity',
      'averageWaterSupply',
      'quantityTrend',
      'schemePerformance',
      'tenantBoundaries',
      'tenantBoundaryGeoJson',
      'waterQuantityRegionWise',
    ])
  })

  describe('per widget', () => {
    it.each<[string, DashboardLevelKey, DashboardLayoutWidget, DashboardDataNeed[]]>([
      [
        'every KPI away from a leaf',
        'LGD_3',
        { type: 'KPI_SUMMARY', options: {} },
        [
          'averageWaterSupply',
          'continuousSchemes',
          'criticalSchemes',
          'regularityKpi',
          'waterSupplyKpi',
        ],
      ],
      [
        'every KPI at a leaf',
        'LGD_5',
        { type: 'KPI_SUMMARY', options: {} },
        ['continuousSchemes', 'criticalSchemes', 'leafKpiPeriodic'],
      ],
      [
        'the scheme-count KPIs',
        'DEPARTMENT_2',
        { type: 'KPI_SUMMARY', options: { kpis: ['CRITICAL_SCHEMES', 'SCHEMES_SUPPLYING_WATER'] } },
        ['continuousSchemes', 'criticalSchemes'],
      ],
      [
        'the regularity KPI away from a leaf',
        'LGD_1',
        { type: 'KPI_SUMMARY', options: { kpis: ['REGULARITY'] } },
        ['regularityKpi'],
      ],
      [
        'the quantity KPIs away from a leaf',
        'LGD_4',
        { type: 'KPI_SUMMARY', options: { kpis: ['QUANTITY_MLD'] } },
        ['averageWaterSupply', 'waterSupplyKpi'],
      ],
      [
        'the quantity KPI at a leaf',
        'DEPARTMENT_6',
        { type: 'KPI_SUMMARY', options: { kpis: ['QUANTITY_LPCD'] } },
        ['leafKpiPeriodic'],
      ],
      [
        'the map',
        'LGD_2',
        { type: 'MAP_PERFORMANCE', options: {} },
        [
          'averageRegularity',
          'averageWaterSupply',
          'tenantBoundaries',
          'tenantBoundaryGeoJson',
          'waterQuantityRegionWise',
        ],
      ],
      [
        'regularity away from a leaf, in either view',
        'LGD_2',
        { type: 'REGULARITY_PERFORMANCE', options: { defaultViewBy: 'TIME' } },
        ['averageRegularity', 'regularityTrend'],
      ],
      [
        'regularity at a leaf, time only',
        'LGD_5',
        { type: 'REGULARITY_PERFORMANCE', options: {} },
        ['regularityTrend'],
      ],
      [
        'quantity away from a leaf',
        'DEPARTMENT_3',
        { type: 'QUANTITY_PERFORMANCE', options: {} },
        ['averageWaterSupply', 'quantityTrend'],
      ],
      [
        'quantity at a leaf, time only',
        'DEPARTMENT_5',
        { type: 'QUANTITY_PERFORMANCE', options: { defaultTimeScale: 'MONTH' } },
        ['quantityTrend'],
      ],
      [
        'outage reasons',
        'LGD_5',
        { type: 'SUPPLY_OUTAGE_REASONS', options: {} },
        ['outageReasons'],
      ],
      [
        'outage distribution',
        'LGD_2',
        { type: 'SUPPLY_OUTAGE_DISTRIBUTION', options: {} },
        ['outageReasons', 'outageTrend'],
      ],
      [
        'submission status',
        'LGD_6',
        { type: 'READING_SUBMISSION_STATUS', options: {} },
        ['submissionStatus'],
      ],
      [
        'submission rate',
        'LGD_1',
        { type: 'READING_SUBMISSION_RATE', options: {} },
        ['readingSubmissionRate'],
      ],
      ['scheme status', 'LGD_3', { type: 'SCHEME_STATUS', options: {} }, ['schemePerformance']],
      [
        'the scheme table, whose area titles come from the boundaries',
        'LGD_3',
        { type: 'SCHEME_PERFORMANCE_TABLE', options: {} },
        ['schemePerformance', 'tenantBoundaries'],
      ],
      [
        'reading compliance',
        'LGD_5',
        { type: 'READING_COMPLIANCE', options: {} },
        ['schemePerformance'],
      ],
    ])('%s', (_name, levelKey, widget, expected) => {
      expect(needsOfWidget(levelKey, widget)).toEqual(expected)
    })
  })
})
