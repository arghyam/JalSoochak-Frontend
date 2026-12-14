import { describe, expect, it } from '@jest/globals'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { KpiSummaryOptions } from '../../types/dashboard-layout'
import { buildWidgetData } from './__fixtures__/widget-data'
import type { KpiSummaryMetric } from './dashboard-widget-props'
import { KpiSummaryWidget } from './kpi-summary-widget'

const METRICS: KpiSummaryMetric[] = [
  { id: 'SCHEMES_SUPPLYING_WATER', label: 'Schemes Supplying Water', value: '12' },
  { id: 'QUANTITY_MLD', label: 'Quantity in MLD', value: '4.2' },
  { id: 'QUANTITY_LPCD', label: 'Quantity in LPCD', value: '55' },
  { id: 'REGULARITY', label: 'Regularity', value: '82%' },
  { id: 'CRITICAL_SCHEMES', label: 'Critical Schemes', value: '3' },
]

const renderWidget = (options: KpiSummaryOptions, metrics: KpiSummaryMetric[] = METRICS) =>
  renderWithProviders(
    <KpiSummaryWidget
      level="LGD_2"
      options={options}
      data={{ ...buildWidgetData(), kpiSummary: { metrics, showIcons: false } }}
    />
  )

const TILE_TITLE = new RegExp(`^(${METRICS.map(({ label }) => label).join('|')})$`)

/** The tile titles, left to right. */
const readTiles = () => screen.queryAllByText(TILE_TITLE).map((title) => title.textContent)

describe('KpiSummaryWidget', () => {
  it('draws a tile for each KPI with its value', () => {
    renderWithProviders(<KpiSummaryWidget level="LGD_2" options={{}} data={buildWidgetData()} />)

    expect(screen.getByText('Regularity')).toBeTruthy()
    expect(screen.getByText('82%')).toBeTruthy()
    expect(screen.getByText('Critical Schemes')).toBeTruthy()
    expect(screen.getByText('3')).toBeTruthy()
  })

  it('draws every tile, in the default order, when no KPIs are chosen', () => {
    renderWidget({})

    expect(readTiles()).toEqual(METRICS.map(({ label }) => label))
  })

  it('draws only the chosen KPIs, in the chosen order', () => {
    renderWidget({ kpis: ['REGULARITY', 'QUANTITY_LPCD'] })

    expect(readTiles()).toEqual(['Regularity', 'Quantity in LPCD'])
    expect(screen.getByText('82%')).toBeTruthy()
    expect(screen.getByText('55')).toBeTruthy()
  })

  it('leaves out a chosen KPI the level has no tile for', () => {
    renderWidget({ kpis: ['CRITICAL_SCHEMES', 'QUANTITY_MLD'] }, METRICS.slice(1, 4))

    expect(readTiles()).toEqual(['Quantity in MLD'])
  })

  it('draws the tile icons only when the dashboard asks for them', () => {
    const data = buildWidgetData()
    const metrics: KpiSummaryMetric[] = [
      { id: 'REGULARITY', label: 'Regularity', value: '82%', icon: <span>clock</span> },
    ]

    const { rerender } = renderWithProviders(
      <KpiSummaryWidget
        level="NATIONAL"
        options={{}}
        data={{ ...data, kpiSummary: { metrics, showIcons: true } }}
      />
    )
    expect(screen.getByText('clock')).toBeTruthy()

    rerender(
      <KpiSummaryWidget
        level="LGD_1"
        options={{}}
        data={{ ...data, kpiSummary: { metrics, showIcons: false } }}
      />
    )
    expect(screen.queryByText('clock')).toBeNull()
  })
})
