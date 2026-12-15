import type {
  DashboardDataNeed,
  DashboardLayoutWidget,
  DashboardLevelKind,
  DashboardWidgetType,
  ResolvedLevelLayout,
} from '../../types/dashboard-layout'
import { WIDGET_CATALOG, getDashboardLevelKind } from './widget-catalog'

/** No data at all: the layout is still resolving, so no tenant query may start. */
export const NO_DATA_NEEDS: ReadonlySet<DashboardDataNeed> = new Set()

const widgetDataNeeds = <T extends DashboardWidgetType>(
  widget: DashboardLayoutWidget<T>,
  levelKind: DashboardLevelKind
): readonly DashboardDataNeed[] => WIDGET_CATALOG[widget.type].dataNeeds(widget.options, levelKind)

/** Every piece of data the layout's widgets read with their options at its level. */
export function collectDataNeeds(layout: ResolvedLevelLayout): ReadonlySet<DashboardDataNeed> {
  const levelKind = getDashboardLevelKind(layout.levelKey)
  return new Set(
    layout.rows.flatMap((row) =>
      row.widgets.flatMap((widget) => widgetDataNeeds(widget, levelKind))
    )
  )
}
