import { describe, expect, it } from '@jest/globals'
import type { TFunction } from 'i18next'
import type { DashboardLevelKey } from '../../types/dashboard-layout'
import { getViewByAriaLabel, getWidgetErrorMessage, type ViewByChart } from './widget-labels'

const mockT = ((key: string, options?: { defaultValue?: string }) =>
  `${key} | ${options?.defaultValue ?? ''}`) as TFunction<'dashboard'>

type Wording = 'state' | 'district' | 'block' | 'gramPanchayat' | 'village'

const LABELS: Record<Wording, Record<ViewByChart, string>> = {
  state: {
    regularity: 'performanceCharts.regularity.ariaViewBy | Regularity performance view by',
    quantity: 'performanceCharts.quantity.ariaViewBy | Quantity performance view by',
    supplyOutageDistribution:
      'outageAndSubmissionCharts.ariaViewByState | State supply outage distribution view by',
  },
  district: {
    regularity:
      'performanceCharts.regularity.ariaViewByDistrict | District regularity performance view by',
    quantity:
      'performanceCharts.quantity.ariaViewByDistrict | District quantity performance view by',
    supplyOutageDistribution:
      'outageAndSubmissionCharts.ariaViewByDistrict | District supply outage distribution view by',
  },
  block: {
    regularity:
      'performanceCharts.regularity.ariaViewByBlock | Block regularity performance view by',
    quantity: 'performanceCharts.quantity.ariaViewByBlock | Block quantity performance view by',
    supplyOutageDistribution:
      'outageAndSubmissionCharts.ariaViewByBlock | Block supply outage distribution view by',
  },
  gramPanchayat: {
    regularity:
      'performanceCharts.regularity.ariaViewByGramPanchayat | Gram panchayat regularity performance view by',
    quantity:
      'performanceCharts.quantity.ariaViewByGramPanchayat | Gram panchayat quantity performance view by',
    supplyOutageDistribution:
      'outageAndSubmissionCharts.ariaViewByGramPanchayat | Gram panchayat supply outage distribution view by',
  },
  village: {
    regularity:
      'performanceCharts.regularity.ariaViewByVillage | Village regularity performance view by',
    quantity: 'performanceCharts.quantity.ariaViewByVillage | Village quantity performance view by',
    supplyOutageDistribution:
      'outageAndSubmissionCharts.ariaViewByVillage | Village supply outage distribution view by',
  },
}

// The departmental levels use the LGD wording.
const WORDING_BY_LEVEL: Array<[DashboardLevelKey, Wording]> = [
  ['NATIONAL', 'state'],
  ['LGD_1', 'state'],
  ['DEPARTMENT_1', 'state'],
  ['LGD_2', 'district'],
  ['DEPARTMENT_2', 'district'],
  ['LGD_3', 'block'],
  ['DEPARTMENT_3', 'block'],
  ['LGD_4', 'gramPanchayat'],
  ['DEPARTMENT_4', 'gramPanchayat'],
  ['LGD_5', 'village'],
  ['LGD_6', 'village'],
  ['DEPARTMENT_5', 'village'],
  ['DEPARTMENT_6', 'village'],
]

describe('getViewByAriaLabel', () => {
  it.each(WORDING_BY_LEVEL)(
    'labels the view-by selects at %s with the %s wording',
    (level, wording) => {
      expect({
        regularity: getViewByAriaLabel('regularity', level, mockT),
        quantity: getViewByAriaLabel('quantity', level, mockT),
        supplyOutageDistribution: getViewByAriaLabel('supplyOutageDistribution', level, mockT),
      }).toEqual(LABELS[wording])
    }
  )
})

describe('getWidgetErrorMessage', () => {
  it('asks the user to reload the page', () => {
    expect(getWidgetErrorMessage(mockT)).toBe(
      'failedToLoadDataReload | Failed to load data. Please reload the page.'
    )
  })
})
