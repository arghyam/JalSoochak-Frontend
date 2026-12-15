import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type {
  DashboardLayoutRow,
  DashboardLevelKey,
  ResolvedLevelLayout,
} from '../../types/dashboard-layout'
import { buildWidgetData } from '../widgets/__fixtures__/widget-data'
import { DashboardLayoutRenderer } from './dashboard-layout-renderer'

// Stub widgets that show what they were given and count their clicks, so a remount is visible.
// SCHEME_STATUS and SCHEME_PERFORMANCE_TABLE have no component.
jest.mock('../widgets/widget-registry', () => {
  const { useState } = jest.requireActual<typeof import('react')>('react')
  const stub = (type: string) =>
    function StubWidget({ level, options }: { level: string; options: object }) {
      const [clicks, setClicks] = useState(0)
      return (
        <button type="button" onClick={() => setClicks((count) => count + 1)}>
          {`${type} at ${level} ${JSON.stringify(options)} clicked ${clicks}`}
        </button>
      )
    }
  return {
    WIDGET_REGISTRY: {
      KPI_SUMMARY: stub('KPI_SUMMARY'),
      REGULARITY_PERFORMANCE: stub('REGULARITY_PERFORMANCE'),
      QUANTITY_PERFORMANCE: stub('QUANTITY_PERFORMANCE'),
      SUPPLY_OUTAGE_DISTRIBUTION: stub('SUPPLY_OUTAGE_DISTRIBUTION'),
      SUPPLY_OUTAGE_REASONS: () => {
        throw new Error('widget failed')
      },
    },
  }
})

const ROWS: DashboardLayoutRow[] = [
  { columns: 1, widgets: [{ type: 'KPI_SUMMARY', options: { kpis: ['REGULARITY'] } }] },
  {
    columns: 2,
    widgets: [
      { type: 'REGULARITY_PERFORMANCE', options: {} },
      { type: 'QUANTITY_PERFORMANCE', options: { defaultViewBy: 'TIME' } },
    ],
  },
  { columns: 3, widgets: [{ type: 'SUPPLY_OUTAGE_DISTRIBUTION', options: {} }] },
]

const layoutOf = (
  levelKey: DashboardLevelKey,
  rows: readonly DashboardLayoutRow[] = ROWS
): ResolvedLevelLayout => ({ levelKey, rows, source: 'tenant' })

const renderLayout = (layout: ResolvedLevelLayout, selectionKey?: string) =>
  renderWithProviders(
    <DashboardLayoutRenderer layout={layout} data={buildWidgetData()} selectionKey={selectionKey} />
  )

const regularityButton = () => screen.getByRole('button', { name: /^REGULARITY_PERFORMANCE/ })

// Emotion inserts its rules through the CSSOM, so the <style> tags hold no text.
const stylesheetText = () =>
  Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText))
    .join('\n')

describe('DashboardLayoutRenderer', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('draws each row, with its widgets in order', () => {
    renderLayout(layoutOf('LGD_2'))

    const rows = screen.getAllByTestId('dashboard-row')
    expect(rows.map((row) => Array.from(row.children, (child) => child.textContent))).toEqual([
      ['KPI_SUMMARY at LGD_2 {"kpis":["REGULARITY"]} clicked 0'],
      [
        'REGULARITY_PERFORMANCE at LGD_2 {} clicked 0',
        'QUANTITY_PERFORMANCE at LGD_2 {"defaultViewBy":"TIME"} clicked 0',
      ],
      ['SUPPLY_OUTAGE_DISTRIBUTION at LGD_2 {} clicked 0'],
    ])
  })

  it('lays each row out in its own number of columns from the lg breakpoint', () => {
    renderLayout(layoutOf('LGD_2'))

    const styles = stylesheetText()
    expect(styles).toMatch(/min-width: ?62em/)
    expect(styles).toMatch(/repeat\(2,\s*minmax\(0,\s*1fr\)\)/)
    // A row keeps its column widths when it has fewer widgets than columns.
    expect(styles).toMatch(/repeat\(3,\s*minmax\(0,\s*1fr\)\)/)
  })

  it('skips a widget type with no component, and a row left with no widget', () => {
    renderLayout(
      layoutOf('LGD_3', [
        {
          columns: 2,
          widgets: [
            { type: 'SCHEME_STATUS', options: {} },
            { type: 'REGULARITY_PERFORMANCE', options: {} },
          ],
        },
        { columns: 1, widgets: [{ type: 'SCHEME_PERFORMANCE_TABLE', options: {} }] },
      ])
    )

    const rows = screen.getAllByTestId('dashboard-row')
    expect(rows).toHaveLength(1)
    expect(rows[0].children).toHaveLength(1)
    expect(regularityButton().textContent).toContain('at LGD_3')
  })

  it('draws an error card in place of a widget that throws, and the rest as usual', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)

    renderLayout(
      layoutOf('LGD_1', [
        {
          columns: 2,
          widgets: [
            { type: 'SUPPLY_OUTAGE_REASONS', options: {} },
            { type: 'REGULARITY_PERFORMANCE', options: {} },
          ],
        },
      ])
    )

    expect(screen.getByText('Failed to load data. Please reload the page.')).toBeTruthy()
    expect(regularityButton()).toBeTruthy()
  })

  it("keeps a widget's state while the level and the selection stay", () => {
    const layout = layoutOf('LGD_2')
    const { rerender } = renderLayout(layout, 'district-a')
    fireEvent.click(regularityButton())

    rerender(
      <DashboardLayoutRenderer layout={layout} data={buildWidgetData()} selectionKey="district-a" />
    )

    expect(regularityButton().textContent).toContain('clicked 1')
  })

  it('starts every widget afresh on another level', () => {
    const { rerender } = renderLayout(layoutOf('LGD_2'))
    fireEvent.click(regularityButton())

    rerender(<DashboardLayoutRenderer layout={layoutOf('LGD_3')} data={buildWidgetData()} />)

    expect(regularityButton().textContent).toBe('REGULARITY_PERFORMANCE at LGD_3 {} clicked 0')
  })

  it('starts every widget afresh on another selection', () => {
    const layout = layoutOf('LGD_5')
    const { rerender } = renderLayout(layout, 'village-a')
    fireEvent.click(regularityButton())

    rerender(
      <DashboardLayoutRenderer layout={layout} data={buildWidgetData()} selectionKey="village-b" />
    )

    expect(regularityButton().textContent).toContain('clicked 0')
  })
})
