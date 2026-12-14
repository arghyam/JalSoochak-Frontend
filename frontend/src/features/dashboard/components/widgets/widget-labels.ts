import type { TFunction } from 'i18next'
import type { DashboardLevelKey } from '../../types/dashboard-layout'

/** The charts with a view-by select. */
export type ViewByChart = 'regularity' | 'quantity' | 'supplyOutageDistribution'

/** The screen whose wording a level's view-by labels use. */
type ViewByScreen = 'state' | 'district' | 'block' | 'gramPanchayat' | 'village'

// The departmental levels have always used the LGD screens' wording.
const VIEW_BY_SCREEN: Readonly<Record<DashboardLevelKey, ViewByScreen>> = {
  NATIONAL: 'state',
  LGD_1: 'state',
  DEPARTMENT_1: 'state',
  LGD_2: 'district',
  DEPARTMENT_2: 'district',
  LGD_3: 'block',
  DEPARTMENT_3: 'block',
  LGD_4: 'gramPanchayat',
  DEPARTMENT_4: 'gramPanchayat',
  LGD_5: 'village',
  LGD_6: 'village',
  DEPARTMENT_5: 'village',
  DEPARTMENT_6: 'village',
}

type TranslatedText = { readonly key: string; readonly defaultValue: string }

const VIEW_BY_ARIA_LABELS: Readonly<
  Record<ViewByScreen, Readonly<Record<ViewByChart, TranslatedText>>>
> = {
  state: {
    regularity: {
      key: 'performanceCharts.regularity.ariaViewBy',
      defaultValue: 'Regularity performance view by',
    },
    quantity: {
      key: 'performanceCharts.quantity.ariaViewBy',
      defaultValue: 'Quantity performance view by',
    },
    supplyOutageDistribution: {
      key: 'outageAndSubmissionCharts.ariaViewByState',
      defaultValue: 'State supply outage distribution view by',
    },
  },
  district: {
    regularity: {
      key: 'performanceCharts.regularity.ariaViewByDistrict',
      defaultValue: 'District regularity performance view by',
    },
    quantity: {
      key: 'performanceCharts.quantity.ariaViewByDistrict',
      defaultValue: 'District quantity performance view by',
    },
    supplyOutageDistribution: {
      key: 'outageAndSubmissionCharts.ariaViewByDistrict',
      defaultValue: 'District supply outage distribution view by',
    },
  },
  block: {
    regularity: {
      key: 'performanceCharts.regularity.ariaViewByBlock',
      defaultValue: 'Block regularity performance view by',
    },
    quantity: {
      key: 'performanceCharts.quantity.ariaViewByBlock',
      defaultValue: 'Block quantity performance view by',
    },
    supplyOutageDistribution: {
      key: 'outageAndSubmissionCharts.ariaViewByBlock',
      defaultValue: 'Block supply outage distribution view by',
    },
  },
  gramPanchayat: {
    regularity: {
      key: 'performanceCharts.regularity.ariaViewByGramPanchayat',
      defaultValue: 'Gram panchayat regularity performance view by',
    },
    quantity: {
      key: 'performanceCharts.quantity.ariaViewByGramPanchayat',
      defaultValue: 'Gram panchayat quantity performance view by',
    },
    supplyOutageDistribution: {
      key: 'outageAndSubmissionCharts.ariaViewByGramPanchayat',
      defaultValue: 'Gram panchayat supply outage distribution view by',
    },
  },
  village: {
    regularity: {
      key: 'performanceCharts.regularity.ariaViewByVillage',
      defaultValue: 'Village regularity performance view by',
    },
    quantity: {
      key: 'performanceCharts.quantity.ariaViewByVillage',
      defaultValue: 'Village quantity performance view by',
    },
    // Unreachable: the catalogue keeps the outage distribution off the leaf.
    supplyOutageDistribution: {
      key: 'outageAndSubmissionCharts.ariaViewByVillage',
      defaultValue: 'Village supply outage distribution view by',
    },
  },
}

/** The accessible name of a chart's view-by select at a level. */
export const getViewByAriaLabel = (
  chart: ViewByChart,
  level: DashboardLevelKey,
  t: TFunction<'dashboard'>
): string => {
  const { key, defaultValue } = VIEW_BY_ARIA_LABELS[VIEW_BY_SCREEN[level]][chart]
  return t(key, { defaultValue })
}

/** What a widget shows when its data failed to load, or it failed to draw. */
export const getWidgetErrorMessage = (t: TFunction<'dashboard'>): string =>
  t('failedToLoadDataReload', { defaultValue: 'Failed to load data. Please reload the page.' })
