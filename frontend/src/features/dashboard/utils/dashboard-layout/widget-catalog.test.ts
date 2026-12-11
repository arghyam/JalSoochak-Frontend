import { describe, expect, it } from '@jest/globals'
import {
  WIDGET_CATALOG,
  WIDGET_OPTION_SCHEMAS,
  getDashboardLevelKind,
  isWidgetAllowedAt,
  isWidgetOptionName,
} from './widget-catalog'

describe('WIDGET_CATALOG', () => {
  it("mirrors tenant-service's DashboardWidgetType: levels, own row and options", () => {
    const summary = Object.fromEntries(
      Object.entries(WIDGET_CATALOG).map(([type, { levels, fullWidth, options }]) => [
        type,
        { levels, fullWidth, options },
      ])
    )

    expect(summary).toEqual({
      KPI_SUMMARY: { levels: 'all', fullWidth: true, options: { kpis: 'all' } },
      MAP_PERFORMANCE: { levels: 'nonLeaf', fullWidth: true, options: {} },
      REGULARITY_PERFORMANCE: {
        levels: 'all',
        fullWidth: false,
        options: { defaultViewBy: 'nonLeaf', defaultTimeScale: 'all' },
      },
      QUANTITY_PERFORMANCE: {
        levels: 'all',
        fullWidth: false,
        options: { defaultViewBy: 'nonLeaf', defaultTimeScale: 'all' },
      },
      SUPPLY_OUTAGE_REASONS: { levels: 'all', fullWidth: false, options: {} },
      SUPPLY_OUTAGE_DISTRIBUTION: {
        levels: 'nonLeaf',
        fullWidth: false,
        options: { defaultViewBy: 'nonLeaf', defaultTimeScale: 'nonLeaf' },
      },
      READING_SUBMISSION_STATUS: { levels: 'all', fullWidth: false, options: {} },
      READING_SUBMISSION_RATE: { levels: 'nonLeaf', fullWidth: false, options: {} },
      SCHEME_STATUS: { levels: 'nonLeaf', fullWidth: false, options: {} },
      SCHEME_PERFORMANCE_TABLE: { levels: 'nonLeaf', fullWidth: false, options: {} },
      READING_COMPLIANCE: { levels: 'leaf', fullWidth: true, options: {} },
    })
  })

  it.each([
    ['KPI_SUMMARY', 'leaf', true],
    ['KPI_SUMMARY', 'nonLeaf', true],
    ['MAP_PERFORMANCE', 'leaf', false],
    ['MAP_PERFORMANCE', 'nonLeaf', true],
    ['READING_COMPLIANCE', 'leaf', true],
    ['READING_COMPLIANCE', 'nonLeaf', false],
  ] as const)('allows %s at a %s level: %s', (type, levelKind, allowed) => {
    expect(isWidgetAllowedAt(type, levelKind)).toBe(allowed)
  })
})

describe('getDashboardLevelKind', () => {
  it.each(['LGD_5', 'LGD_6', 'DEPARTMENT_5', 'DEPARTMENT_6'] as const)('%s is a leaf', (level) => {
    expect(getDashboardLevelKind(level)).toBe('leaf')
  })

  it.each([
    'NATIONAL',
    'LGD_1',
    'LGD_2',
    'LGD_3',
    'LGD_4',
    'DEPARTMENT_1',
    'DEPARTMENT_2',
    'DEPARTMENT_3',
    'DEPARTMENT_4',
  ] as const)('%s is not a leaf', (level) => {
    expect(getDashboardLevelKind(level)).toBe('nonLeaf')
  })
})

describe('WIDGET_OPTION_SCHEMAS', () => {
  it('knows only the three options', () => {
    expect(['kpis', 'defaultViewBy', 'defaultTimeScale'].every(isWidgetOptionName)).toBe(true)
    expect(['title', 'toString', '__proto__', 'KPIS'].some(isWidgetOptionName)).toBe(false)
  })

  it.each([
    [['SCHEMES_SUPPLYING_WATER'], true],
    [['CRITICAL_SCHEMES', 'QUANTITY_MLD', 'QUANTITY_LPCD', 'REGULARITY'], true],
    [[], false],
    [['REGULARITY', 'REGULARITY'], false],
    [['regularity'], false],
    ['REGULARITY', false],
  ])('kpis %j is valid: %s', (value, valid) => {
    expect(WIDGET_OPTION_SCHEMAS.kpis.safeParse(value).success).toBe(valid)
  })

  it.each([
    ['GEOGRAPHY', true],
    ['TIME', true],
    ['time', false],
    [null, false],
  ])('defaultViewBy %j is valid: %s', (value, valid) => {
    expect(WIDGET_OPTION_SCHEMAS.defaultViewBy.safeParse(value).success).toBe(valid)
  })

  it.each([
    ['DAY', true],
    ['WEEK', true],
    ['MONTH', true],
    ['QUARTER', true],
    ['YEAR', true],
    ['HOUR', false],
    ['day', false],
  ])('defaultTimeScale %j is valid: %s', (value, valid) => {
    expect(WIDGET_OPTION_SCHEMAS.defaultTimeScale.safeParse(value).success).toBe(valid)
  })
})
