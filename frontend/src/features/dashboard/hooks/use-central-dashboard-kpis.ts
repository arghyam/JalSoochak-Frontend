import type {
  AverageSchemeRegularityResponse,
  AverageWaterSupplyPerRegionResponse,
  ContinuousSchemesResponse,
  CriticalSchemesResponse,
  NationalDashboardResponse,
  SchemeRegularityPeriodicResponse,
  WaterQuantityPeriodicResponse,
} from '../types'
import {
  getRegularityKpi,
  getRegularityKpiFromNationalDashboard,
  getRegularityKpiFromPeriodic,
  getWaterSupplyKpis,
  getWaterSupplyKpisFromNationalDashboard,
  getWaterSupplyKpisFromPeriodic,
  hasWaterSupplyData,
  resolveDaysInRange,
} from '../utils/formulas'
import { type KpiFigure, type KpiQuery, combineKpiQueries, toKpiFigure } from '../utils/kpi-figure'

/** The queries behind the KPI tiles. One the level or layout doesn't need stays without data. */
export type CentralDashboardKpiQueries = {
  readonly averageWaterSupply: KpiQuery<AverageWaterSupplyPerRegionResponse>
  readonly continuousSchemes: KpiQuery<ContinuousSchemesResponse>
  readonly criticalSchemes: KpiQuery<CriticalSchemesResponse>
  readonly currentRegularity: KpiQuery<AverageSchemeRegularityResponse>
  readonly currentWaterSupply: KpiQuery<AverageWaterSupplyPerRegionResponse>
  /**
   * The leaf queries cover the selected duration. The trend charts' copies may cover a widened
   * 30-day window, which would silently change the village tiles.
   */
  readonly leafSchemeRegularity: KpiQuery<SchemeRegularityPeriodicResponse>
  readonly leafWaterQuantity: KpiQuery<WaterQuantityPeriodicResponse>
  readonly national: KpiQuery<NationalDashboardResponse>
  readonly previousContinuousSchemes: KpiQuery<ContinuousSchemesResponse>
  readonly previousLeafSchemeQuantity: KpiQuery<SchemeRegularityPeriodicResponse>
  readonly previousLeafSchemeRegularity: KpiQuery<SchemeRegularityPeriodicResponse>
  readonly previousLeafWaterQuantity: KpiQuery<WaterQuantityPeriodicResponse>
  readonly previousNational: KpiQuery<NationalDashboardResponse>
  readonly previousRegularity: KpiQuery<AverageSchemeRegularityResponse>
  readonly previousWaterSupply: KpiQuery<AverageWaterSupplyPerRegionResponse>
}

export type WaterSupplyKpiFigures = {
  quantityMld: KpiFigure
  quantityLpcd: KpiFigure
}

type UseCentralDashboardKpisParams = {
  averagePersonsPerHousehold: number
  isCentralLandingView: boolean
  isHierarchyLeafSelected: boolean
  kpiQueries: CentralDashboardKpiQueries
  nationalDefaultAverageMembersPerHousehold: number
  previousAnalyticsRange: {
    startDate: string
    endDate: string
  }
}

/** The region's own response while it reports supplied water, else the child-region one. */
const pickWaterSupplyQuery = (
  own: KpiQuery<AverageWaterSupplyPerRegionResponse>,
  children: KpiQuery<AverageWaterSupplyPerRegionResponse>
): KpiQuery<AverageWaterSupplyPerRegionResponse> => ({
  data: hasWaterSupplyData(own.data) ? own.data : (children.data ?? own.data),
  isLoading: own.isLoading || children.isLoading,
  isError: own.isError || children.isError,
})

const toWaterSupplyFigures = <TData>(
  query: KpiQuery<TData>,
  read: (data: TData) => { quantityMld: number; quantityLpcd: number }
): WaterSupplyKpiFigures => ({
  quantityMld: toKpiFigure(query, (data) => read(data).quantityMld),
  quantityLpcd: toKpiFigure(query, (data) => read(data).quantityLpcd),
})

/** MLD needs only the litres supplied; LPCD also needs the tap-connection days. */
const toLeafWaterSupplyFigures = (
  schemeQuantity: KpiQuery<SchemeRegularityPeriodicResponse>,
  waterQuantity: KpiQuery<WaterQuantityPeriodicResponse>,
  averagePersonsPerHousehold: number
): WaterSupplyKpiFigures => ({
  quantityMld: toKpiFigure(
    schemeQuantity,
    (data) =>
      getWaterSupplyKpisFromPeriodic(data, undefined, averagePersonsPerHousehold).quantityMld
  ),
  quantityLpcd: toKpiFigure(
    combineKpiQueries(schemeQuantity, waterQuantity),
    ([schemeData, waterData]) =>
      getWaterSupplyKpisFromPeriodic(schemeData, waterData, averagePersonsPerHousehold).quantityLpcd
  ),
})

export function useCentralDashboardKpis({
  averagePersonsPerHousehold,
  isCentralLandingView,
  isHierarchyLeafSelected,
  kpiQueries,
  nationalDefaultAverageMembersPerHousehold,
  previousAnalyticsRange,
}: UseCentralDashboardKpisParams) {
  const readNationalWaterSupply = (data: NationalDashboardResponse) =>
    getWaterSupplyKpisFromNationalDashboard(data, nationalDefaultAverageMembersPerHousehold)
  const readWaterSupply = (data: AverageWaterSupplyPerRegionResponse) =>
    getWaterSupplyKpis(data, averagePersonsPerHousehold)

  const currentWaterSupplyKpis = isCentralLandingView
    ? toWaterSupplyFigures(kpiQueries.national, readNationalWaterSupply)
    : isHierarchyLeafSelected
      ? toLeafWaterSupplyFigures(
          kpiQueries.leafSchemeRegularity,
          kpiQueries.leafWaterQuantity,
          averagePersonsPerHousehold
        )
      : toWaterSupplyFigures(
          pickWaterSupplyQuery(kpiQueries.currentWaterSupply, kpiQueries.averageWaterSupply),
          readWaterSupply
        )
  const previousWaterSupplyKpis = isCentralLandingView
    ? toWaterSupplyFigures(kpiQueries.previousNational, readNationalWaterSupply)
    : isHierarchyLeafSelected
      ? toLeafWaterSupplyFigures(
          kpiQueries.previousLeafSchemeQuantity,
          kpiQueries.previousLeafWaterQuantity,
          averagePersonsPerHousehold
        )
      : toWaterSupplyFigures(kpiQueries.previousWaterSupply, readWaterSupply)
  const currentRegularityKpi = isCentralLandingView
    ? toKpiFigure(kpiQueries.national, getRegularityKpiFromNationalDashboard)
    : isHierarchyLeafSelected
      ? toKpiFigure(kpiQueries.leafSchemeRegularity, getRegularityKpiFromPeriodic)
      : toKpiFigure(kpiQueries.currentRegularity, getRegularityKpi)
  const previousRegularityKpi = isCentralLandingView
    ? toKpiFigure(kpiQueries.previousNational, getRegularityKpiFromNationalDashboard)
    : isHierarchyLeafSelected
      ? toKpiFigure(kpiQueries.previousLeafSchemeRegularity, getRegularityKpiFromPeriodic)
      : toKpiFigure(kpiQueries.previousRegularity, getRegularityKpi)
  const comparisonDays = resolveDaysInRange(
    undefined,
    previousAnalyticsRange.startDate,
    previousAnalyticsRange.endDate
  )

  return {
    comparisonDays,
    continuousSchemesCount: toKpiFigure(
      kpiQueries.continuousSchemes,
      ({ continuousSchemeCount }) => continuousSchemeCount
    ),
    criticalSchemesCount: toKpiFigure(
      kpiQueries.criticalSchemes,
      ({ criticalSchemeCount }) => criticalSchemeCount
    ),
    currentRegularityKpi,
    currentWaterSupplyKpis,
    previousContinuousSchemesCount: toKpiFigure(
      kpiQueries.previousContinuousSchemes,
      ({ continuousSchemeCount }) => continuousSchemeCount
    ),
    previousRegularityKpi,
    previousWaterSupplyKpis,
  }
}
