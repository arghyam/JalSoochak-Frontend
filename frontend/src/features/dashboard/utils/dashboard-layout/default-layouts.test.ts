import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { normalizeDashboardLayout } from '../../services/api/normalizers/dashboard-layout-normalizer'
import {
  DASHBOARD_DOCUMENT_LEVEL_KEYS,
  type DashboardLayoutRow,
} from '../../types/dashboard-layout'
import defaultLayout from './__fixtures__/default-layout.json'
import { DEFAULT_LAYOUTS, buildNationalLayout } from './default-layouts'

let warnSpy: jest.SpiedFunction<typeof console.warn>

beforeEach(() => {
  warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warnSpy.mockRestore()
})

/** Each row's widget types, `|` joining a row's columns. */
const shape = (rows: readonly DashboardLayoutRow[]) =>
  rows.map((row) => row.widgets.map((widget) => widget.type).join(' | '))

describe('DEFAULT_LAYOUTS', () => {
  it('equals the shared default-layout.json for the levels tenants have today', () => {
    const document = normalizeDashboardLayout(defaultLayout, 1)

    expect(Object.keys(document?.levels ?? {})).toEqual([
      'LGD_1',
      'LGD_2',
      'LGD_3',
      'LGD_4',
      'LGD_5',
      'DEPARTMENT_1',
      'DEPARTMENT_2',
      'DEPARTMENT_3',
      'DEPARTMENT_4',
      'DEPARTMENT_5',
    ])
    for (const [levelKey, entry] of Object.entries(document?.levels ?? {})) {
      expect({ levelKey, entry }).toEqual({
        levelKey,
        entry: { rows: DEFAULT_LAYOUTS[levelKey as keyof typeof DEFAULT_LAYOUTS] },
      })
    }
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('draws level 6 like level 5 in both hierarchies', () => {
    expect(DEFAULT_LAYOUTS.LGD_6).toEqual(DEFAULT_LAYOUTS.LGD_5)
    expect(DEFAULT_LAYOUTS.DEPARTMENT_6).toEqual(DEFAULT_LAYOUTS.DEPARTMENT_5)
  })

  it.each(DASHBOARD_DOCUMENT_LEVEL_KEYS)('%s is a layout a tenant could store', (levelKey) => {
    const rows = DEFAULT_LAYOUTS[levelKey]

    expect(
      normalizeDashboardLayout({ version: 1, levels: { [levelKey]: { rows } } }, 1)?.levels[
        levelKey
      ]
    ).toEqual({ rows })
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('has no outage widget at any level', () => {
    const types = Object.values(DEFAULT_LAYOUTS).flatMap((rows) =>
      rows.flatMap((row) => row.widgets.map((widget) => widget.type))
    )

    expect(types).not.toContain('SUPPLY_OUTAGE_REASONS')
    expect(types).not.toContain('SUPPLY_OUTAGE_DISTRIBUTION')
  })

  it('orders each level as the current screens do', () => {
    expect(shape(DEFAULT_LAYOUTS.LGD_1)).toEqual([
      'KPI_SUMMARY',
      'MAP_PERFORMANCE',
      'REGULARITY_PERFORMANCE',
      'QUANTITY_PERFORMANCE',
      'READING_SUBMISSION_STATUS | READING_SUBMISSION_RATE',
    ])
    expect(shape(DEFAULT_LAYOUTS.DEPARTMENT_2)).toEqual([
      'KPI_SUMMARY',
      'MAP_PERFORMANCE',
      'REGULARITY_PERFORMANCE',
      'QUANTITY_PERFORMANCE',
      'READING_SUBMISSION_STATUS | READING_SUBMISSION_RATE',
      'SCHEME_STATUS | SCHEME_PERFORMANCE_TABLE',
    ])
    expect(shape(DEFAULT_LAYOUTS.LGD_4)).toEqual([
      'KPI_SUMMARY',
      'MAP_PERFORMANCE',
      'REGULARITY_PERFORMANCE',
      'QUANTITY_PERFORMANCE',
      'SCHEME_STATUS | SCHEME_PERFORMANCE_TABLE',
      'READING_SUBMISSION_STATUS | READING_SUBMISSION_RATE',
    ])
    expect(shape(DEFAULT_LAYOUTS.DEPARTMENT_5)).toEqual([
      'KPI_SUMMARY',
      'REGULARITY_PERFORMANCE',
      'QUANTITY_PERFORMANCE',
      'READING_SUBMISSION_STATUS',
      'READING_COMPLIANCE',
    ])
  })
})

describe('buildNationalLayout', () => {
  it('draws the KPIs, map and both performance charts with the flag off', () => {
    expect(shape(buildNationalLayout(false))).toEqual([
      'KPI_SUMMARY',
      'MAP_PERFORMANCE',
      'REGULARITY_PERFORMANCE',
      'QUANTITY_PERFORMANCE',
    ])
  })

  it('adds the outage reasons and submission rate row with the flag on', () => {
    expect(shape(buildNationalLayout(true))).toEqual([
      'KPI_SUMMARY',
      'MAP_PERFORMANCE',
      'REGULARITY_PERFORMANCE',
      'QUANTITY_PERFORMANCE',
      'SUPPLY_OUTAGE_REASONS | READING_SUBMISSION_RATE',
    ])
  })

  it.each([false, true])('with the flag %s, holds only widgets a state could hold', (flag) => {
    const rows = buildNationalLayout(flag)

    expect(
      normalizeDashboardLayout({ version: 1, levels: { LGD_1: { rows } } }, 1)?.levels.LGD_1
    ).toEqual({ rows })
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
