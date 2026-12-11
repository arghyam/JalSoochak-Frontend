import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { normalizeDashboardLayout } from '../../services/api/normalizers/dashboard-layout-normalizer'
import {
  DASHBOARD_DOCUMENT_LEVEL_KEYS,
  type DashboardLayoutDocument,
  type DashboardLayoutRow,
} from '../../types/dashboard-layout'
import fullSample from './__fixtures__/full-sample.json'
import withOutageCharts from './__fixtures__/with-outage-charts-layout.json'
import { DEFAULT_LAYOUTS, buildNationalLayout } from './default-layouts'
import { resolveLevelLayout } from './resolve-level-layout'

const FLAG_OFF = { showNationalSupplyOutageCharts: false }

const CUSTOM_ROWS: readonly DashboardLayoutRow[] = [
  {
    columns: 2,
    widgets: [
      { type: 'QUANTITY_PERFORMANCE', options: { defaultViewBy: 'TIME' } },
      { type: 'SCHEME_STATUS', options: {} },
    ],
  },
]

const document = (levels: DashboardLayoutDocument['levels']): DashboardLayoutDocument => ({
  version: 1,
  levels,
})

/** Each row's widget types, `|` joining a row's columns. */
const shape = (rows: readonly DashboardLayoutRow[]) =>
  rows.map((row) => row.widgets.map((widget) => widget.type).join(' | '))

describe('resolveLevelLayout', () => {
  describe('national page', () => {
    it.each([false, true])('draws the fixed layout for the flag %s', (flag) => {
      expect(
        resolveLevelLayout('NATIONAL', null, { showNationalSupplyOutageCharts: flag })
      ).toEqual({ levelKey: 'NATIONAL', rows: buildNationalLayout(flag), source: 'builtIn' })
    })
  })

  describe('tenant levels', () => {
    it.each(DASHBOARD_DOCUMENT_LEVEL_KEYS)('draws %s built in without a document', (levelKey) => {
      expect(resolveLevelLayout(levelKey, null, FLAG_OFF)).toEqual({
        levelKey,
        rows: DEFAULT_LAYOUTS[levelKey],
        source: 'builtIn',
      })
    })

    it('draws a level built in when the document leaves it out or says useDefault', () => {
      const layout = document({ LGD_2: { useDefault: true }, LGD_3: { rows: CUSTOM_ROWS } })

      expect(resolveLevelLayout('LGD_1', layout, FLAG_OFF).source).toBe('builtIn')
      expect(resolveLevelLayout('LGD_2', layout, FLAG_OFF)).toEqual({
        levelKey: 'LGD_2',
        rows: DEFAULT_LAYOUTS.LGD_2,
        source: 'builtIn',
      })
      expect(resolveLevelLayout('DEPARTMENT_3', layout, FLAG_OFF).source).toBe('builtIn')
    })

    it("draws the tenant's rows for a level that has them", () => {
      expect(
        resolveLevelLayout('LGD_3', document({ LGD_3: { rows: CUSTOM_ROWS } }), FLAG_OFF)
      ).toEqual({ levelKey: 'LGD_3', rows: CUSTOM_ROWS, source: 'tenant' })
    })

    it('draws a level built in when its rows are empty', () => {
      expect(resolveLevelLayout('LGD_3', document({ LGD_3: { rows: [] } }), FLAG_OFF)).toEqual({
        levelKey: 'LGD_3',
        rows: DEFAULT_LAYOUTS.LGD_3,
        source: 'builtIn',
      })
    })
  })

  describe('shared fixtures', () => {
    let warnSpy: jest.SpiedFunction<typeof console.warn>

    beforeEach(() => {
      warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    })

    afterEach(() => {
      warnSpy.mockRestore()
    })

    it('draws every full-sample.json level from the document but its useDefault one', () => {
      const layout = normalizeDashboardLayout(fullSample, 1)

      const sources = DASHBOARD_DOCUMENT_LEVEL_KEYS.map(
        (levelKey) => `${levelKey}: ${resolveLevelLayout(levelKey, layout, FLAG_OFF).source}`
      )

      expect(sources).toEqual([
        'LGD_1: tenant',
        'LGD_2: builtIn',
        'LGD_3: tenant',
        'LGD_4: tenant',
        'LGD_5: tenant',
        'LGD_6: tenant',
        'DEPARTMENT_1: tenant',
        'DEPARTMENT_2: tenant',
        'DEPARTMENT_3: tenant',
        'DEPARTMENT_4: tenant',
        'DEPARTMENT_5: tenant',
        'DEPARTMENT_6: tenant',
      ])
      expect(warnSpy).not.toHaveBeenCalled()
    })

    it('draws the current outage rows from with-outage-charts-layout.json', () => {
      const layout = normalizeDashboardLayout(withOutageCharts, 1)

      expect(shape(resolveLevelLayout('LGD_1', layout, FLAG_OFF).rows)).toEqual([
        'KPI_SUMMARY',
        'MAP_PERFORMANCE',
        'REGULARITY_PERFORMANCE',
        'QUANTITY_PERFORMANCE',
        'SUPPLY_OUTAGE_REASONS | SUPPLY_OUTAGE_DISTRIBUTION',
        'READING_SUBMISSION_STATUS | READING_SUBMISSION_RATE',
      ])
      expect(shape(resolveLevelLayout('DEPARTMENT_5', layout, FLAG_OFF).rows)).toEqual([
        'KPI_SUMMARY',
        'REGULARITY_PERFORMANCE',
        'QUANTITY_PERFORMANCE',
        'SUPPLY_OUTAGE_REASONS | READING_SUBMISSION_STATUS',
        'READING_COMPLIANCE',
      ])
      // The document has no level 6, so it falls back to the built-in leaf.
      expect(resolveLevelLayout('DEPARTMENT_6', layout, FLAG_OFF)).toEqual({
        levelKey: 'DEPARTMENT_6',
        rows: DEFAULT_LAYOUTS.DEPARTMENT_6,
        source: 'builtIn',
      })
      expect(warnSpy).not.toHaveBeenCalled()
    })
  })
})
