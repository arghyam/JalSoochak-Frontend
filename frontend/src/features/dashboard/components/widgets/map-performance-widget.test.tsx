import { describe, expect, it, jest } from '@jest/globals'
import type { ComponentProps } from 'react'
import { renderWithProviders } from '@/test/render-with-providers'
import type { DashboardMapPerformanceSection } from '../central-dashboard/dashboard-map-performance-section'
import { buildWidgetData } from './__fixtures__/widget-data'
import { MapPerformanceWidget } from './map-performance-widget'

type SectionProps = ComponentProps<typeof DashboardMapPerformanceSection>

const mockSection = jest.fn((_props: SectionProps) => <div data-testid="map-performance-section" />)

jest.mock('../central-dashboard/dashboard-map-performance-section', () => ({
  DashboardMapPerformanceSection: (props: SectionProps) => mockSection(props),
}))

describe('MapPerformanceWidget', () => {
  it('draws the map and Performance Summary section with the map data', () => {
    const data = buildWidgetData()

    renderWithProviders(<MapPerformanceWidget level="LGD_2" options={{}} data={data} />)

    expect(mockSection).toHaveBeenCalledTimes(1)
    expect(mockSection.mock.calls[0][0]).toEqual(data.mapPerformance)
  })
})
