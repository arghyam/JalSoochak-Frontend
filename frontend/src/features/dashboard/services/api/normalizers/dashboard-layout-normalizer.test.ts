import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import fullSample from '../../../utils/dashboard-layout/__fixtures__/full-sample.json'
import withOutageCharts from '../../../utils/dashboard-layout/__fixtures__/with-outage-charts-layout.json'
import type { DashboardDocumentLevelKey } from '../../../types/dashboard-layout'
import { normalizeDashboardLayout } from './dashboard-layout-normalizer'

const TENANT_ID = 7

let warnSpy: jest.SpiedFunction<typeof console.warn>

beforeEach(() => {
  warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warnSpy.mockRestore()
})

const warnings = () => warnSpy.mock.calls.map(([message]) => message)

const normalize = (raw: unknown) => normalizeDashboardLayout(raw, TENANT_ID)

/** The normalised entry of one level whose rows are `rows`. */
const readLevel = (levelKey: DashboardDocumentLevelKey, rows: unknown) =>
  normalize({ version: 1, levels: { [levelKey]: { rows } } })?.levels[levelKey]

const widget = (type: string, options: Record<string, unknown> = {}) => ({ type, options })

type RawDocument = {
  version: number
  levels: Record<
    string,
    {
      useDefault?: boolean
      rows?: { columns: number; widgets: { type: string; options?: object }[] }[]
    }
  >
}

/** The document as the lenient read returns it: every widget has its options, `{}` when absent. */
const withDefaultOptions = ({ version, levels }: RawDocument) => ({
  version,
  levels: Object.fromEntries(
    Object.entries(levels).map(([key, entry]) => [
      key,
      entry.rows
        ? {
            rows: entry.rows.map(({ columns, widgets }) => ({
              columns,
              widgets: widgets.map(({ type, options }) => widget(type, { ...options })),
            })),
          }
        : entry,
    ])
  ),
})

describe('normalizeDashboardLayout', () => {
  describe('document', () => {
    it('reads no value as no layout, without a warning', () => {
      expect(normalize(undefined)).toBeNull()
      expect(normalize(null)).toBeNull()
      expect(warnings()).toEqual([])
    })

    it.each([
      ['text', 'LGD_1'],
      ['a number', 1],
      ['a list', []],
      ['levels that are a list', { version: 1, levels: [] }],
    ])('reads %s as no layout', (_name, raw) => {
      expect(normalize(raw)).toBeNull()
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: DASHBOARD_LAYOUT: not a layout document; every level uses its built-in layout',
      ])
    })

    it.each([
      ['missing', {}, 'undefined'],
      ['2', { version: 2 }, '2'],
      ['"1"', { version: '1' }, '"1"'],
      ['1.5', { version: 1.5 }, '1.5'],
    ])('reads version %s as no layout', (_name, raw, shown) => {
      expect(normalize({ ...raw, levels: { LGD_1: { useDefault: true } } })).toBeNull()
      expect(warnings()).toEqual([
        `[DashboardLayout] Tenant 7: version: unsupported version ${shown}; every level uses its built-in layout`,
      ])
    })

    it.each([
      ['absent', { version: 1 }],
      ['null', { version: 1, levels: null }],
    ])('reads levels %s as every level built in', (_name, raw) => {
      expect(normalize(raw)).toEqual({ version: 1, levels: {} })
      expect(warnings()).toEqual([])
    })

    it('skips a key that is not a dashboard level', () => {
      const result = normalize({
        version: 1,
        levels: {
          NATIONAL: { useDefault: true },
          LGD_7: { useDefault: true },
          lgd_1: { useDefault: true },
          DEPARTMENT_6: { useDefault: true },
        },
      })

      expect(result).toEqual({ version: 1, levels: { DEPARTMENT_6: { useDefault: true } } })
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: levels.NATIONAL: unknown level; skipped',
        '[DashboardLayout] Tenant 7: levels.LGD_7: unknown level; skipped',
        '[DashboardLayout] Tenant 7: levels.lgd_1: unknown level; skipped',
      ])
    })
  })

  describe('level', () => {
    it('keeps useDefault, which wins over rows', () => {
      const result = normalize({
        version: 1,
        levels: {
          LGD_1: { useDefault: true },
          LGD_2: { useDefault: true, rows: [{ columns: 1, widgets: [widget('KPI_SUMMARY')] }] },
        },
      })

      expect(result?.levels).toEqual({ LGD_1: { useDefault: true }, LGD_2: { useDefault: true } })
      expect(warnings()).toEqual([])
    })

    it('reads rows beside useDefault false', () => {
      const result = normalize({
        version: 1,
        levels: {
          LGD_1: { useDefault: false, rows: [{ columns: 1, widgets: [widget('KPI_SUMMARY')] }] },
        },
      })

      expect(result?.levels.LGD_1).toEqual({
        rows: [{ columns: 1, widgets: [widget('KPI_SUMMARY')] }],
      })
    })

    it.each([
      ['null', null, 'not a level layout'],
      ['text', 'default', 'not a level layout'],
      ['rows that are not a list', { rows: 'KPI_SUMMARY' }, 'not a level layout'],
      ['a non-boolean useDefault', { useDefault: 'yes' }, 'not a level layout'],
      ['no rows', {}, 'no rows'],
      ['useDefault false and no rows', { useDefault: false }, 'no rows'],
      ['no rows at all', { rows: [] }, 'nothing on the level can be drawn'],
    ])('leaves out a level with %s', (_name, entry, problem) => {
      expect(normalize({ version: 1, levels: { LGD_3: entry } })).toEqual({
        version: 1,
        levels: {},
      })
      expect(warnings()).toEqual([
        `[DashboardLayout] Tenant 7: levels.LGD_3: ${problem}; the level uses its built-in layout`,
      ])
    })

    it('leaves out a level with nothing drawable on it', () => {
      expect(
        readLevel('LGD_2', [
          { columns: 2, widgets: [widget('FUTURE_WIDGET'), widget('READING_COMPLIANCE')] },
        ])
      ).toBeUndefined()
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[0].type: unknown widget type "FUTURE_WIDGET"; skipped',
        "[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[1].type: READING_COMPLIANCE can't be used at this level; skipped",
        '[DashboardLayout] Tenant 7: levels.LGD_2: nothing on the level can be drawn; the level uses its built-in layout',
      ])
    })
  })

  describe('row', () => {
    it.each([
      ['null', null],
      ['4 columns', { columns: 4, widgets: [widget('REGULARITY_PERFORMANCE')] }],
      ['0 columns', { columns: 0, widgets: [widget('REGULARITY_PERFORMANCE')] }],
      ['a fractional column count', { columns: 1.5, widgets: [widget('REGULARITY_PERFORMANCE')] }],
      ['a text column count', { columns: '1', widgets: [widget('REGULARITY_PERFORMANCE')] }],
      ['no columns', { widgets: [widget('REGULARITY_PERFORMANCE')] }],
      ['no widgets', { columns: 1 }],
    ])('skips a row with %s and keeps the others', (_name, row) => {
      expect(
        readLevel('LGD_2', [row, { columns: 1, widgets: [widget('QUANTITY_PERFORMANCE')] }])
      ).toEqual({ rows: [{ columns: 1, widgets: [widget('QUANTITY_PERFORMANCE')] }] })
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: levels.LGD_2.rows[0]: not a row of 1 to 3 columns with a widget list; skipped',
      ])
    })

    it("skips widgets beyond the row's columns", () => {
      expect(
        readLevel('LGD_2', [
          {
            columns: 1,
            widgets: [widget('REGULARITY_PERFORMANCE'), widget('QUANTITY_PERFORMANCE')],
          },
        ])
      ).toEqual({ rows: [{ columns: 1, widgets: [widget('REGULARITY_PERFORMANCE')] }] })
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[1]: a 1-column row holds no more widgets; skipped',
      ])
    })

    it('keeps a row with fewer widgets than columns', () => {
      expect(readLevel('LGD_2', [{ columns: 3, widgets: [widget('SCHEME_STATUS')] }])).toEqual({
        rows: [{ columns: 3, widgets: [widget('SCHEME_STATUS')] }],
      })
      expect(warnings()).toEqual([])
    })
  })

  describe('widget', () => {
    it('skips an unknown widget type and keeps the rest of its row', () => {
      expect(
        readLevel('LGD_2', [
          { columns: 2, widgets: [widget('FUTURE_WIDGET'), widget('SCHEME_STATUS')] },
        ])
      ).toEqual({ rows: [{ columns: 2, widgets: [widget('SCHEME_STATUS')] }] })
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[0].type: unknown widget type "FUTURE_WIDGET"; skipped',
      ])
    })

    it.each([
      ['null', null],
      ['text', 'SCHEME_STATUS'],
      ['no type', { options: {} }],
      ['a numeric type', { type: 3 }],
    ])('skips a widget that is %s', (_name, raw) => {
      expect(readLevel('LGD_2', [{ columns: 2, widgets: [raw, widget('SCHEME_STATUS')] }])).toEqual(
        { rows: [{ columns: 2, widgets: [widget('SCHEME_STATUS')] }] }
      )
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[0]: not a widget with a type; skipped',
      ])
    })

    it.each([
      ['LGD_5', 'MAP_PERFORMANCE'],
      ['DEPARTMENT_6', 'READING_SUBMISSION_RATE'],
      ['LGD_6', 'SUPPLY_OUTAGE_DISTRIBUTION'],
      ['DEPARTMENT_5', 'SCHEME_STATUS'],
      ['LGD_5', 'SCHEME_PERFORMANCE_TABLE'],
      ['LGD_1', 'READING_COMPLIANCE'],
      ['DEPARTMENT_4', 'READING_COMPLIANCE'],
    ] as const)('skips a widget %s cannot hold (%s)', (levelKey, type) => {
      expect(
        readLevel(levelKey, [
          { columns: 1, widgets: [widget(type)] },
          { columns: 1, widgets: [widget('KPI_SUMMARY')] },
        ])
      ).toEqual({ rows: [{ columns: 1, widgets: [widget('KPI_SUMMARY')] }] })
      expect(warnings()).toEqual([
        `[DashboardLayout] Tenant 7: levels.${levelKey}.rows[0].widgets[0].type: ${type} can't be used at this level; skipped`,
      ])
    })

    it.each(['KPI_SUMMARY', 'MAP_PERFORMANCE'])(
      'skips the full-width %s outside a 1-column row',
      (type) => {
        expect(
          readLevel('LGD_2', [
            { columns: 2, widgets: [widget(type), widget('SCHEME_STATUS')] },
            { columns: 3, widgets: [widget('REGULARITY_PERFORMANCE')] },
          ])
        ).toEqual({
          rows: [
            { columns: 2, widgets: [widget('SCHEME_STATUS')] },
            { columns: 3, widgets: [widget('REGULARITY_PERFORMANCE')] },
          ],
        })
        expect(warnings()).toEqual([
          `[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[0].type: ${type} must be alone in a 1-column row; skipped`,
        ])
      }
    )

    it('skips the full-width READING_COMPLIANCE outside a 1-column row', () => {
      expect(
        readLevel('LGD_5', [
          { columns: 2, widgets: [widget('READING_COMPLIANCE')] },
          { columns: 1, widgets: [widget('KPI_SUMMARY')] },
        ])
      ).toEqual({ rows: [{ columns: 1, widgets: [widget('KPI_SUMMARY')] }] })
      expect(warnings()).toHaveLength(1)
    })

    it('keeps only the first of a repeated widget on a level', () => {
      expect(
        readLevel('LGD_2', [
          { columns: 1, widgets: [widget('REGULARITY_PERFORMANCE', { defaultViewBy: 'TIME' })] },
          {
            columns: 2,
            widgets: [widget('QUANTITY_PERFORMANCE'), widget('REGULARITY_PERFORMANCE')],
          },
        ])
      ).toEqual({
        rows: [
          { columns: 1, widgets: [widget('REGULARITY_PERFORMANCE', { defaultViewBy: 'TIME' })] },
          { columns: 2, widgets: [widget('QUANTITY_PERFORMANCE')] },
        ],
      })
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: levels.LGD_2.rows[1].widgets[1].type: REGULARITY_PERFORMANCE is already on this level; skipped',
      ])
    })

    it('lets each level hold the same widget', () => {
      const result = normalize({
        version: 1,
        levels: {
          LGD_2: { rows: [{ columns: 1, widgets: [widget('KPI_SUMMARY')] }] },
          DEPARTMENT_2: { rows: [{ columns: 1, widgets: [widget('KPI_SUMMARY')] }] },
        },
      })

      expect(Object.keys(result?.levels ?? {})).toEqual(['LGD_2', 'DEPARTMENT_2'])
      expect(warnings()).toEqual([])
    })
  })

  describe('options', () => {
    it.each([
      ['absent', { type: 'QUANTITY_PERFORMANCE' }],
      ['null', { type: 'QUANTITY_PERFORMANCE', options: null }],
      ['empty', { type: 'QUANTITY_PERFORMANCE', options: {} }],
    ])('reads %s options as none', (_name, raw) => {
      expect(readLevel('LGD_2', [{ columns: 1, widgets: [raw] }])).toEqual({
        rows: [{ columns: 1, widgets: [widget('QUANTITY_PERFORMANCE')] }],
      })
      expect(warnings()).toEqual([])
    })

    it.each([
      ['text', 'TIME'],
      ['a list', ['TIME']],
      ['a number', 3],
    ])('drops options that are %s', (_name, options) => {
      expect(
        readLevel('LGD_2', [{ columns: 1, widgets: [{ type: 'QUANTITY_PERFORMANCE', options }] }])
      ).toEqual({ rows: [{ columns: 1, widgets: [widget('QUANTITY_PERFORMANCE')] }] })
      expect(warnings()).toEqual([
        '[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[0].options: not an object; the widget uses its default options',
      ])
    })

    it.each([
      ['SCHEME_STATUS', 'defaultViewBy', 'TIME'],
      ['MAP_PERFORMANCE', 'kpis', ['REGULARITY']],
      ['REGULARITY_PERFORMANCE', 'kpis', ['REGULARITY']],
      ['KPI_SUMMARY', 'defaultTimeScale', 'DAY'],
      ['QUANTITY_PERFORMANCE', 'title', 'Quantity'],
      ['QUANTITY_PERFORMANCE', 'toString', 'x'],
    ])('drops an option %s does not take (%s)', (type, name, value) => {
      expect(
        readLevel('LGD_2', [{ columns: 1, widgets: [{ type, options: { [name]: value } }] }])
      ).toEqual({ rows: [{ columns: 1, widgets: [widget(type)] }] })
      expect(warnings()).toEqual([
        `[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[0].options.${name}: not an option of ${type}; dropped`,
      ])
    })

    it.each(['REGULARITY_PERFORMANCE', 'QUANTITY_PERFORMANCE'])(
      'drops the defaultViewBy of %s at a leaf, where it is time-only',
      (type) => {
        expect(
          readLevel('LGD_5', [
            {
              columns: 1,
              widgets: [widget(type, { defaultViewBy: 'TIME', defaultTimeScale: 'MONTH' })],
            },
          ])
        ).toEqual({
          rows: [{ columns: 1, widgets: [widget(type, { defaultTimeScale: 'MONTH' })] }],
        })
        expect(warnings()).toEqual([
          `[DashboardLayout] Tenant 7: levels.LGD_5.rows[0].widgets[0].options.defaultViewBy: not available at this level; dropped`,
        ])
      }
    )

    it.each([
      ['kpis', []],
      ['kpis', ['REGULARITY', 'REGULARITY']],
      ['kpis', ['REGULARITY', 'FUTURE_KPI']],
      ['kpis', 'REGULARITY'],
    ])('drops an invalid %s and keeps the widget', (name, value) => {
      expect(
        readLevel('LGD_2', [{ columns: 1, widgets: [widget('KPI_SUMMARY', { [name]: value })] }])
      ).toEqual({ rows: [{ columns: 1, widgets: [widget('KPI_SUMMARY')] }] })
      expect(warnings()).toEqual([
        `[DashboardLayout] Tenant 7: levels.LGD_2.rows[0].widgets[0].options.${name}: invalid value ${JSON.stringify(value)}; dropped`,
      ])
    })

    it.each([
      ['defaultViewBy', 'time'],
      ['defaultTimeScale', 'HOUR'],
      ['defaultTimeScale', null],
    ])('drops an invalid %s and keeps the valid options', (name, value) => {
      const options = { defaultViewBy: 'TIME', defaultTimeScale: 'WEEK', [name]: value }
      const valid =
        name === 'defaultViewBy' ? { defaultTimeScale: 'WEEK' } : { defaultViewBy: 'TIME' }

      expect(
        readLevel('LGD_2', [
          { columns: 1, widgets: [widget('SUPPLY_OUTAGE_DISTRIBUTION', options)] },
        ])
      ).toEqual({ rows: [{ columns: 1, widgets: [widget('SUPPLY_OUTAGE_DISTRIBUTION', valid)] }] })
      expect(warnings()).toHaveLength(1)
    })

    it('keeps valid options as given', () => {
      expect(
        readLevel('LGD_2', [
          {
            columns: 1,
            widgets: [widget('KPI_SUMMARY', { kpis: ['CRITICAL_SCHEMES', 'QUANTITY_MLD'] })],
          },
          {
            columns: 2,
            widgets: [
              widget('REGULARITY_PERFORMANCE', { defaultViewBy: 'TIME', defaultTimeScale: 'YEAR' }),
              widget('SUPPLY_OUTAGE_DISTRIBUTION', { defaultTimeScale: 'QUARTER' }),
            ],
          },
        ])
      ).toEqual({
        rows: [
          {
            columns: 1,
            widgets: [widget('KPI_SUMMARY', { kpis: ['CRITICAL_SCHEMES', 'QUANTITY_MLD'] })],
          },
          {
            columns: 2,
            widgets: [
              widget('REGULARITY_PERFORMANCE', { defaultViewBy: 'TIME', defaultTimeScale: 'YEAR' }),
              widget('SUPPLY_OUTAGE_DISTRIBUTION', { defaultTimeScale: 'QUARTER' }),
            ],
          },
        ],
      })
      expect(warnings()).toEqual([])
    })
  })

  describe('shared fixtures', () => {
    it('reads full-sample.json with nothing skipped', () => {
      expect(normalize(fullSample)).toEqual(withDefaultOptions(fullSample))
      expect(warnings()).toEqual([])
    })

    it('reads with-outage-charts-layout.json with nothing skipped', () => {
      expect(normalize(withOutageCharts)).toEqual(withDefaultOptions(withOutageCharts))
      expect(warnings()).toEqual([])
    })
  })
})
