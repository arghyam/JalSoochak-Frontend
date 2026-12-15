import { z } from 'zod'
import {
  DASHBOARD_DOCUMENT_LEVEL_KEYS,
  DASHBOARD_WIDGET_TYPES,
  type DashboardDocumentLevelKey,
  type DashboardLayoutColumns,
  type DashboardLayoutDocument,
  type DashboardLayoutRow,
  type DashboardLayoutWidget,
  type DashboardLevelKind,
  type DashboardLevelLayoutEntry,
  type DashboardWidgetOptionName,
  type DashboardWidgetType,
} from '../../../types/dashboard-layout'
import {
  type DashboardLevelScope,
  WIDGET_CATALOG,
  WIDGET_OPTION_SCHEMAS,
  getDashboardLevelKind,
  isInLevelScope,
  isWidgetAllowedAt,
  isWidgetOptionName,
} from '../../../utils/dashboard-layout/widget-catalog'

const SUPPORTED_VERSION = 1

const documentSchema = z.object({
  version: z.unknown().optional(),
  levels: z.record(z.string(), z.unknown()).nullish(),
})

const levelEntrySchema = z.object({
  useDefault: z.boolean().nullish(),
  rows: z.array(z.unknown()).nullish(),
})

const rowSchema = z.object({
  columns: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  widgets: z.array(z.unknown()),
})

const widgetSchema = z.object({
  type: z.string(),
  options: z.unknown().optional(),
})

const optionsSchema = z.record(z.string(), z.unknown())

type Warn = (path: string, problem: string) => void

type LevelContext = {
  levelKind: DashboardLevelKind
  warn: Warn
  /** The widget types already on the level: each may appear once. */
  placed: Set<DashboardWidgetType>
}

type ReadOptions = Partial<Record<DashboardWidgetOptionName, unknown>>

const isDocumentLevelKey = (key: string): key is DashboardDocumentLevelKey =>
  (DASHBOARD_DOCUMENT_LEVEL_KEYS as readonly string[]).includes(key)

const isWidgetType = (type: string): type is DashboardWidgetType =>
  (DASHBOARD_WIDGET_TYPES as readonly string[]).includes(type)

function normalizeOptions(
  type: DashboardWidgetType,
  raw: unknown,
  path: string,
  { levelKind, warn }: LevelContext
): ReadOptions {
  if (raw === undefined || raw === null) return {}

  const parsed = optionsSchema.safeParse(raw)
  if (!parsed.success) {
    warn(path, 'not an object; the widget uses its default options')
    return {}
  }

  const allowed: Partial<Record<DashboardWidgetOptionName, DashboardLevelScope>> =
    WIDGET_CATALOG[type].options
  const options: ReadOptions = {}
  for (const [name, value] of Object.entries(parsed.data)) {
    const optionPath = `${path}.${name}`
    const scope = isWidgetOptionName(name) ? allowed[name] : undefined
    if (!isWidgetOptionName(name) || !scope) {
      warn(optionPath, `not an option of ${type}; dropped`)
      continue
    }
    if (!isInLevelScope(scope, levelKind)) {
      warn(optionPath, 'not available at this level; dropped')
      continue
    }
    const option = WIDGET_OPTION_SCHEMAS[name].safeParse(value)
    if (!option.success) {
      warn(optionPath, `invalid value ${JSON.stringify(value)}; dropped`)
      continue
    }
    options[name] = option.data
  }
  return options
}

function normalizeWidget(
  raw: unknown,
  columns: DashboardLayoutColumns,
  path: string,
  context: LevelContext
): DashboardLayoutWidget | null {
  const parsed = widgetSchema.safeParse(raw)
  if (!parsed.success) {
    context.warn(path, 'not a widget with a type; skipped')
    return null
  }

  const { type } = parsed.data
  const typePath = `${path}.type`
  if (!isWidgetType(type)) {
    context.warn(typePath, `unknown widget type "${type}"; skipped`)
    return null
  }
  if (!isWidgetAllowedAt(type, context.levelKind)) {
    context.warn(typePath, `${type} can't be used at this level; skipped`)
    return null
  }
  if (WIDGET_CATALOG[type].fullWidth && columns !== 1) {
    context.warn(typePath, `${type} must be alone in a 1-column row; skipped`)
    return null
  }
  if (context.placed.has(type)) {
    context.warn(typePath, `${type} is already on this level; skipped`)
    return null
  }

  context.placed.add(type)
  const options = normalizeOptions(type, parsed.data.options, `${path}.options`, context)
  // Each option passed the type's allow-list and its schema.
  return { type, options } as DashboardLayoutWidget
}

function normalizeRow(
  raw: unknown,
  path: string,
  context: LevelContext
): DashboardLayoutRow | null {
  const parsed = rowSchema.safeParse(raw)
  if (!parsed.success) {
    context.warn(path, 'not a row of 1 to 3 columns with a widget list; skipped')
    return null
  }

  const { columns } = parsed.data
  const widgets = parsed.data.widgets.flatMap((rawWidget, index) => {
    const widgetPath = `${path}.widgets[${index}]`
    if (index >= columns) {
      context.warn(widgetPath, `a ${columns}-column row holds no more widgets; skipped`)
      return []
    }
    return normalizeWidget(rawWidget, columns, widgetPath, context) ?? []
  })
  return widgets.length > 0 ? { columns, widgets } : null
}

function normalizeLevelEntry(
  levelKey: DashboardDocumentLevelKey,
  raw: unknown,
  path: string,
  warn: Warn
): DashboardLevelLayoutEntry | null {
  const parsed = levelEntrySchema.safeParse(raw)
  if (!parsed.success) {
    warn(path, 'not a level layout; the level uses its built-in layout')
    return null
  }
  if (parsed.data.useDefault === true) return { useDefault: true }
  if (!parsed.data.rows) {
    warn(path, 'no rows; the level uses its built-in layout')
    return null
  }

  const context: LevelContext = {
    levelKind: getDashboardLevelKind(levelKey),
    warn,
    placed: new Set(),
  }
  const rows = parsed.data.rows.flatMap(
    (rawRow, index) => normalizeRow(rawRow, `${path}.rows[${index}]`, context) ?? []
  )
  if (rows.length === 0) {
    warn(path, 'nothing on the level can be drawn; the level uses its built-in layout')
    return null
  }
  return { rows }
}

/**
 * Reads a tenant's `DASHBOARD_LAYOUT` leniently, so a value from a newer or older release never blanks
 * the dashboard; tenant-service validates it strictly on write.
 *
 * - No value, a value that isn't a layout document, or an unknown `version`: `null`, so every level
 *   draws its built-in layout.
 * - An unknown level, or a level that can't be read or has nothing drawable: left out (built-in).
 * - A row that can't be read, an unknown widget type, a widget its level or row can't hold, or a
 *   repeated widget: skipped.
 * - An invalid option: dropped, so the widget uses its default for it.
 *
 * Each problem is reported with its path through `console.warn`.
 */
export function normalizeDashboardLayout(
  raw: unknown,
  tenantId: number
): DashboardLayoutDocument | null {
  if (raw === undefined || raw === null) return null

  const warn: Warn = (path, problem) =>
    console.warn(`[DashboardLayout] Tenant ${tenantId}: ${path}: ${problem}`)

  const parsed = documentSchema.safeParse(raw)
  if (!parsed.success) {
    warn('DASHBOARD_LAYOUT', 'not a layout document; every level uses its built-in layout')
    return null
  }
  if (parsed.data.version !== SUPPORTED_VERSION) {
    warn(
      'version',
      `unsupported version ${JSON.stringify(parsed.data.version)}; every level uses its built-in layout`
    )
    return null
  }

  const levels: Partial<Record<DashboardDocumentLevelKey, DashboardLevelLayoutEntry>> = {}
  for (const [key, rawEntry] of Object.entries(parsed.data.levels ?? {})) {
    const path = `levels.${key}`
    if (!isDocumentLevelKey(key)) {
      warn(path, 'unknown level; skipped')
      continue
    }
    const entry = normalizeLevelEntry(key, rawEntry, path, warn)
    if (entry) levels[key] = entry
  }
  return { version: SUPPORTED_VERSION, levels }
}
