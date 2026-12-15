import { z } from 'zod'
import {
  DASHBOARD_KPIS,
  DASHBOARD_TIME_SCALES,
  DASHBOARD_VIEW_BY,
  type DashboardDataNeed,
  type DashboardKpi,
  type DashboardLevelKey,
  type DashboardLevelKind,
  type DashboardWidgetOptionName,
  type DashboardWidgetOptionsByType,
  type DashboardWidgetType,
} from '../../types/dashboard-layout'

/** The levels a widget, or one of its options, may be used at. */
export type DashboardLevelScope = 'all' | 'nonLeaf' | 'leaf'

type WidgetCatalogEntry<T extends DashboardWidgetType> = {
  /** Where the widget may go: only where its data exists. */
  readonly levels: DashboardLevelScope
  /** Needs a 1-column row of its own: the widget lays out its own columns. */
  readonly fullWidth: boolean
  /** Each option the widget takes, with the levels it may be used at. */
  readonly options: {
    readonly [O in keyof DashboardWidgetOptionsByType[T]]-?: DashboardLevelScope
  }
  /** The data the widget reads with these options at this kind of level. */
  readonly dataNeeds: (
    options: DashboardWidgetOptionsByType[T],
    levelKind: DashboardLevelKind
  ) => readonly DashboardDataNeed[]
}

const LEVEL_KINDS: Readonly<Record<DashboardLevelKey, DashboardLevelKind>> = {
  NATIONAL: 'nonLeaf',
  LGD_1: 'nonLeaf',
  LGD_2: 'nonLeaf',
  LGD_3: 'nonLeaf',
  LGD_4: 'nonLeaf',
  LGD_5: 'leaf',
  LGD_6: 'leaf',
  DEPARTMENT_1: 'nonLeaf',
  DEPARTMENT_2: 'nonLeaf',
  DEPARTMENT_3: 'nonLeaf',
  DEPARTMENT_4: 'nonLeaf',
  DEPARTMENT_5: 'leaf',
  DEPARTMENT_6: 'leaf',
}

export const getDashboardLevelKind = (levelKey: DashboardLevelKey): DashboardLevelKind =>
  LEVEL_KINDS[levelKey]

export const isInLevelScope = (scope: DashboardLevelScope, levelKind: DashboardLevelKind) =>
  scope === 'all' || scope === levelKind

/** The schema each option's value must pass; an option failing it is dropped. */
export const WIDGET_OPTION_SCHEMAS = {
  kpis: z
    .array(z.enum(DASHBOARD_KPIS))
    .min(1)
    .refine((kpis) => new Set(kpis).size === kpis.length, 'lists a KPI more than once'),
  defaultViewBy: z.enum(DASHBOARD_VIEW_BY),
  defaultTimeScale: z.enum(DASHBOARD_TIME_SCALES),
} as const satisfies Record<DashboardWidgetOptionName, z.ZodType>

export const isWidgetOptionName = (name: string): name is DashboardWidgetOptionName =>
  Object.hasOwn(WIDGET_OPTION_SCHEMAS, name)

const KPI_DATA_NEEDS: Readonly<
  Record<DashboardKpi, Readonly<Record<DashboardLevelKind, readonly DashboardDataNeed[]>>>
> = {
  SCHEMES_SUPPLYING_WATER: { nonLeaf: ['continuousSchemes'], leaf: ['continuousSchemes'] },
  // At a leaf, the quantity and regularity tiles read the periodic KPI series instead.
  QUANTITY_MLD: { nonLeaf: ['averageWaterSupply', 'waterSupplyKpi'], leaf: ['leafKpiPeriodic'] },
  QUANTITY_LPCD: { nonLeaf: ['averageWaterSupply', 'waterSupplyKpi'], leaf: ['leafKpiPeriodic'] },
  REGULARITY: { nonLeaf: ['regularityKpi'], leaf: ['leafKpiPeriodic'] },
  CRITICAL_SCHEMES: { nonLeaf: ['criticalSchemes'], leaf: ['criticalSchemes'] },
}

const CHART_OPTIONS = { defaultViewBy: 'nonLeaf', defaultTimeScale: 'all' } as const

/**
 * The widget catalogue, mirroring tenant-service's `DashboardWidgetType`. A type added here must ship
 * before tenant-service accepts it.
 */
export const WIDGET_CATALOG: { readonly [T in DashboardWidgetType]: WidgetCatalogEntry<T> } = {
  KPI_SUMMARY: {
    levels: 'all',
    fullWidth: true,
    options: { kpis: 'all' },
    dataNeeds: ({ kpis = DASHBOARD_KPIS }, levelKind) =>
      kpis.flatMap((kpi) => KPI_DATA_NEEDS[kpi][levelKind]),
  },
  MAP_PERFORMANCE: {
    levels: 'nonLeaf',
    fullWidth: true,
    options: {},
    dataNeeds: () => [
      'averageWaterSupply',
      'averageRegularity',
      'waterQuantityRegionWise',
      'tenantBoundaries',
      'tenantBoundaryGeoJson',
    ],
  },
  // Time view only at a leaf, so the geography data isn't read there.
  REGULARITY_PERFORMANCE: {
    levels: 'all',
    fullWidth: false,
    options: CHART_OPTIONS,
    dataNeeds: (_options, levelKind) =>
      levelKind === 'leaf' ? ['regularityTrend'] : ['averageRegularity', 'regularityTrend'],
  },
  QUANTITY_PERFORMANCE: {
    levels: 'all',
    fullWidth: false,
    options: CHART_OPTIONS,
    dataNeeds: (_options, levelKind) =>
      levelKind === 'leaf' ? ['quantityTrend'] : ['averageWaterSupply', 'quantityTrend'],
  },
  SUPPLY_OUTAGE_REASONS: {
    levels: 'all',
    fullWidth: false,
    options: {},
    dataNeeds: () => ['outageReasons'],
  },
  SUPPLY_OUTAGE_DISTRIBUTION: {
    levels: 'nonLeaf',
    fullWidth: false,
    options: { defaultViewBy: 'nonLeaf', defaultTimeScale: 'nonLeaf' },
    dataNeeds: () => ['outageReasons', 'outageTrend'],
  },
  READING_SUBMISSION_STATUS: {
    levels: 'all',
    fullWidth: false,
    options: {},
    dataNeeds: () => ['submissionStatus'],
  },
  READING_SUBMISSION_RATE: {
    levels: 'nonLeaf',
    fullWidth: false,
    options: {},
    dataNeeds: () => ['readingSubmissionRate'],
  },
  SCHEME_STATUS: {
    levels: 'nonLeaf',
    fullWidth: false,
    options: {},
    dataNeeds: () => ['schemePerformance'],
  },
  // The area column's titles come from the tenant boundaries.
  SCHEME_PERFORMANCE_TABLE: {
    levels: 'nonLeaf',
    fullWidth: false,
    options: {},
    dataNeeds: () => ['schemePerformance', 'tenantBoundaries'],
  },
  // The scheme list picks the leaf's scheme; the section fetches its own pump-operator data.
  READING_COMPLIANCE: {
    levels: 'leaf',
    fullWidth: true,
    options: {},
    dataNeeds: () => ['schemePerformance'],
  },
}

export const isWidgetAllowedAt = (type: DashboardWidgetType, levelKind: DashboardLevelKind) =>
  isInLevelScope(WIDGET_CATALOG[type].levels, levelKind)
