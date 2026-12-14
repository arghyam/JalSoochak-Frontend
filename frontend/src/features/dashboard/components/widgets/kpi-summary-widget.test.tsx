import { describe, expect, it } from '@jest/globals'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import { buildWidgetData } from './__fixtures__/widget-data'
import { KpiSummaryWidget } from './kpi-summary-widget'

describe('KpiSummaryWidget', () => {
  it('draws a tile for each KPI with its value', () => {
    renderWithProviders(<KpiSummaryWidget level="LGD_2" options={{}} data={buildWidgetData()} />)

    expect(screen.getByText('Regularity')).toBeTruthy()
    expect(screen.getByText('82%')).toBeTruthy()
    expect(screen.getByText('Critical Schemes')).toBeTruthy()
    expect(screen.getByText('3')).toBeTruthy()
  })

  it('draws the tile icons only when the dashboard asks for them', () => {
    const data = buildWidgetData()
    const metrics = [{ label: 'Regularity', value: '82%', icon: <span>clock</span> }]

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
