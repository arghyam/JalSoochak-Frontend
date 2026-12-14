import type { ComponentType } from 'react'
import { Grid } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { ChartEmptyState, ErrorBoundary } from '@/shared/components/common'
import type {
  DashboardLayoutWidget,
  DashboardLevelKey,
  DashboardWidgetType,
  ResolvedLevelLayout,
} from '../../types/dashboard-layout'
import type { DashboardWidgetData, DashboardWidgetProps } from '../widgets/dashboard-widget-props'
import { WidgetCard } from '../widgets/widget-card'
import { getWidgetErrorMessage } from '../widgets/widget-labels'
import { WIDGET_REGISTRY } from '../widgets/widget-registry'

type DashboardLayoutRendererProps = {
  layout: ResolvedLevelLayout
  data: DashboardWidgetData
  /**
   * What the level shows, such as the state or the leaf's location. When it changes, every widget
   * starts afresh (view-by, error), as a new screen would.
   */
  selectionKey?: string
}

function WidgetErrorCard() {
  const { t } = useTranslation('dashboard')

  return (
    <WidgetCard>
      <ChartEmptyState minHeight="100%" message={getWidgetErrorMessage(t)} />
    </WidgetCard>
  )
}

type DashboardWidgetSlotProps<T extends DashboardWidgetType> = {
  widget: DashboardLayoutWidget<T>
  level: DashboardLevelKey
  data: DashboardWidgetData
}

/** One widget; if it throws, an error card takes its place and the rest of the dashboard draws. */
function DashboardWidgetSlot<T extends DashboardWidgetType>({
  widget,
  level,
  data,
}: DashboardWidgetSlotProps<T>) {
  const Widget: ComponentType<DashboardWidgetProps<T>> | undefined = WIDGET_REGISTRY[widget.type]
  if (!Widget) return null

  return (
    <ErrorBoundary fallback={<WidgetErrorCard />}>
      <Widget level={level} options={widget.options} data={data} />
    </ErrorBoundary>
  )
}

const isRegistered = (widget: DashboardLayoutWidget) => WIDGET_REGISTRY[widget.type] !== undefined

/**
 * Draws a level's rows: each row's widgets side by side in its `columns`, one column below `lg`. A
 * widget type with no component is skipped, and a row left with no widget isn't drawn.
 */
export function DashboardLayoutRenderer({
  layout,
  data,
  selectionKey = '',
}: DashboardLayoutRendererProps) {
  const { levelKey } = layout

  return (
    <>
      {layout.rows.map((row) => {
        const widgets = row.widgets.filter(isRegistered)
        if (widgets.length === 0) return null
        // A type appears at most once per level, so the types identify a row and a widget.
        const rowKey = row.widgets.map(({ type }) => type).join('+')

        return (
          <Grid
            key={rowKey}
            data-testid="dashboard-row"
            templateColumns={{ base: '1fr', lg: `repeat(${row.columns}, minmax(0, 1fr))` }}
            gap={6}
            mb={6}
          >
            {widgets.map((widget) => (
              <DashboardWidgetSlot
                key={`${levelKey}:${widget.type}:${selectionKey}`}
                widget={widget}
                level={levelKey}
                data={data}
              />
            ))}
          </Grid>
        )
      })}
    </>
  )
}
