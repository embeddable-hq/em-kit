#!/usr/bin/env node
// Pulls remarkable-pro source at a git ref, strips the Embeddable layer, and
// rewrites Embeddable imports onto this package's own runtime. After a sync,
// the only @embeddable.com import left is the published remarkable-ui package.
//
//   REMARKABLE_PRO_DIR  path to a remarkable-pro checkout (default ../remarkable-pro)
//   REMARKABLE_PRO_REF  git ref to sync from (default origin/main, fetched first;
//                       uncommitted work is never synced)
//   SYNC_NO_FETCH=1     use the refs as they are locally, without fetching

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkManifest, discoverUpstreamComponents } from './components.manifest.mjs';
import {
  builderDefaults,
  extractDefinitionMetas,
  extractFieldInputs,
  writeBuilderDefaults,
  writeFieldInputs,
} from './extract-field-inputs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME_DIR = path.join(ROOT, 'src/runtime');

const EXCLUDE_PRO = [
  // Embeddable component registration and builder metadata
  /\.emb\.ts$/,
  /(^|\/)definition\.ts$/,
  /^editors\//,
  /^index\.ts$/,
  /^components\/component\.(sub)?inputs\.constants\.ts$/,
  /^components\/preview\.data\.constants\.ts$/,
  /\.loadData\.utils\.ts$/,
  // Tests run against Embeddable mocks upstream
  /\.test\.tsx?$/,
  /(^|\/)test-utils\//,
  /\.stories\.tsx?$/,
  /^vitest\.d\.ts$/,
];

// *.type.emb.ts files carry runtime option constants that chart code imports;
// keep them, minus the ".emb" suffix.
const KEEP_OVERRIDE_PRO = [/\.type\.emb\.ts$/];

const SOURCES = [
  {
    name: 'remarkable-pro',
    dir: path.resolve(ROOT, process.env.REMARKABLE_PRO_DIR ?? '../remarkable-pro'),
    ref: process.env.REMARKABLE_PRO_REF ?? 'origin/main',
    out: path.join(ROOT, 'src/generated'),
    exclude: EXCLUDE_PRO,
    keep: KEEP_OVERRIDE_PRO,
    importRewrites: {
      '@embeddable.com/core': path.join(RUNTIME_DIR, 'core'),
      '@embeddable.com/react': path.join(RUNTIME_DIR, 'react'),
    },
    // Targeted source edits that must keep applying; the sync fails when one
    // stops matching so upstream drift surfaces here instead of at runtime.
    contentRewrites: [
      {
        file: 'components/editors/filters/filters.utils.ts',
        from: "import { inputs } from '../../component.inputs.constants';\n\n/** Shared \"Track default filters\" input, used by both filter-builder metas. */\nexport const syncDefaultFiltersInput = {\n  ...inputs.boolean,\n  name: 'syncDefaultFilters',\n  label: 'Track default filters',\n  defaultValue: false,\n  category: 'Component Settings',\n  description:\n    'When on, the filter tracks changes to its bound Default filters after load — so the host can update or reset it at runtime. When off (default), Default filters only seeds the initial value.',\n} as const;\n",
        to: '',
        why: 'a builder input for the Embeddable metas, which are not synced',
      },
      {
        file: 'components/editors/filters/FilterBuilderPro/index.tsx',
        from: "import { FilterBuilderState } from './definition';",
        to: 'export type FilterBuilderState = { filters: FilterBuilderFilter[]; operator: FilterBuilderAndOrOperator };',
        why: 'the state type lives in definition.ts, which is not synced',
      },
      {
        file: 'components/charts/bars/bars.types.ts',
        from: 'export type BarChartProOptionsClickArg = {\n  dimensionValue: string | number | undefined;\n  dimensionTimeRange: TimeRange | undefined;\n};',
        to: 'export type BarChartProOptionsClickArg = {\n  dimensionValue: string | number | undefined;\n  dimensionTimeRange: TimeRange | undefined;\n  measureValues?: Record<string, unknown>;\n};',
        why: 'createSimpleClickHandler passes measureValues (each measure’s value at the click); the type left it out',
      },
      {
        file: 'components/charts/lines/lines.types.ts',
        from: '  dimensionTimeRange: TimeRange | undefined;\n  measureValue?: number;\n};',
        to: '  dimensionTimeRange: TimeRange | undefined;\n  measureValue?: number;\n  measureValues?: Record<string, unknown>;\n};',
        why: 'LineChart passes measureValues (createSimpleClickHandler); the comparison chart sets measureValue',
      },
      {
        file: 'components/charts/lines/AreaChartPro/AreaChartPro.utils.ts',
        from: '    interaction: { mode: \'index\' as const, intersect: false },\n    ...(theme.charts?.areaChartPro?.options || {}),\n  });',
        to: '    interaction: { mode: \'index\' as const, intersect: false },\n  }, theme.charts?.areaChartPro?.options || {});',
        why: 'spreading the theme options into the same literal let any theme scales replace `scales.y.stacked`, so a themed area chart stopped stacking; merge them as their own argument',
      },
      {
        file: 'components/charts/tables/PivotTablePro/index.tsx',
        from: '  expandedRowKeys: string[];\n  setExpandedRowKey: (expandedRowKeys: string) => void;\n} & ChartCardHeaderProps;',
        to: '  expandedRowKeys?: string[];\n  setExpandedRowKey?: (expandedRowKeys: string) => void;\n} & ChartCardHeaderProps;',
        why: 'without sub-rows the two props do nothing, so a pivot with no subRowDimension should not need them',
      },
      {
        file: 'components/charts/tables/PivotTablePro/index.tsx',
        from: 'const PivotTablePro = (props: PivotTableProProps) => {',
        to: 'const NO_EXPANDED_ROWS: string[] = [];\n\nconst PivotTablePro = (props: PivotTableProProps) => {',
        why: 'a stable default for expandedRowKeys (it is an effect dependency)',
      },
      {
        file: 'components/charts/tables/PivotTablePro/index.tsx',
        from: '    expandedRowKeys,\n    setExpandedRowKey,\n  } = props;',
        to: '    expandedRowKeys = NO_EXPANDED_ROWS,\n    setExpandedRowKey,\n  } = props;',
        why: 'defaults expandedRowKeys now that it is optional',
      },
      {
        file: 'components/charts/tables/PivotTablePro/index.tsx',
        from: '    setExpandedRowKey(rowKey);',
        to: '    setExpandedRowKey?.(rowKey);',
        why: 'setExpandedRowKey is optional now',
      },
      // Controls. The granularity select hands back a Granularity, so a
      // `useState<Granularity>` setter can be its onChange as it is.
      {
        file: 'components/editors/GranularitySelectFieldPro/index.tsx',
        from: "import { TimeRange } from",
        to: "import { Granularity, TimeRange } from",
        why: 'the Granularity type for onChange (next rewrite)',
      },
      {
        file: 'components/editors/GranularitySelectFieldPro/index.tsx',
        from: '  onChange: (newGranularity: string) => void;',
        to: '  onChange: (newGranularity: Granularity) => void;',
        why: 'onChange is only ever called with a granularity; typed as string, a Granularity state setter was a type error',
      },
      {
        file: 'components/editors/GranularitySelectFieldPro/index.tsx',
        from: '  const handleChange = (newGranularity: string) => {',
        to: '  const handleChange = (newGranularity: Granularity) => {',
        why: 'matches onChange (see above)',
      },
      {
        file: 'components/editors/GranularitySelectFieldPro/index.tsx',
        from: "import { TGranularityValue } from '../../../theme/defaults/defaults.GranularityOptions.constants';\n",
        to: '',
        why: 'the props use the exported Granularity type, the same union (next rewrite)',
      },
      {
        file: 'components/editors/GranularitySelectFieldPro/index.tsx',
        from: '  granularity?: TGranularityValue;\n  granularities?: TGranularityValue[];',
        to: '  granularity?: Granularity;\n  granularities?: Granularity[];',
        why: 'TGranularityValue is not exported; Granularity is the same union, and the type onChange reports',
      },
      // The selects resolved their title before pointing i18n at this
      // provider's theme, so under a second provider, or on a server, the title
      // came out in whichever language rendered last.
      ...['SingleSelectFieldPro', 'MultiSelectFieldPro'].flatMap((name) => [
        {
          file: `components/editors/${name}/index.tsx`,
          from: "import { i18n } from '../../../theme/i18n/i18n';",
          to: "import { i18n, i18nSetup } from '../../../theme/i18n/i18n';",
          why: 'i18nSetup for the select (next rewrite)',
        },
        {
          file: `components/editors/${name}/index.tsx`,
          from: '  const themeFormatter = getThemeFormatter(theme);\n',
          to: '  i18nSetup(theme);\n  const themeFormatter = getThemeFormatter(theme);\n',
          why: 'the title and labels resolve in this provider’s language, as the other controls do',
        },
      ]),
      {
        file: 'components/editors/TextFieldPro/index.tsx',
        from: '<TextField value={currentValue} placeholder={placeholder} onChange={handleChange} clearable />',
        to: '<TextField\n        value={currentValue}\n        placeholder={placeholder}\n        onChange={handleChange}\n        clearable\n        aria-label={title || placeholder || undefined}\n      />',
        why: 'the input had no accessible name: the title is a heading beside it, not its label',
      },
      // A cleared select reports `undefined`, the value its own prop takes for
      // "nothing chosen", so one `useState<string>()` holds it. Upstream
      // reports null, which the value prop does not accept.
      {
        file: 'components/editors/SingleSelectFieldPro/index.tsx',
        from: '  onChange?: (selectedValue: string | null) => void;',
        to: '  onChange?: (selectedValue: string | undefined) => void;',
        why: 'a cleared single select reports undefined (see above)',
      },
      {
        file: 'components/editors/SingleSelectFieldPro/index.tsx',
        from: '          onChange?.(newValue as string | null);',
        to: '          onChange?.((newValue as string | null) ?? undefined);',
        why: 'a cleared single select reports undefined (see above)',
      },
      {
        file: 'components/editors/ComparisonPeriodSelectFieldPro/index.tsx',
        from: '  onChange: (newComparisonPeriod?: string | null) => void;',
        to: '  onChange: (newComparisonPeriod: string | undefined) => void;',
        why: 'a cleared comparison select reports undefined (see above)',
      },
      {
        file: 'components/editors/ComparisonPeriodSelectFieldPro/index.tsx',
        from: '    onChange(newComparisonPeriod);\n',
        to: '    onChange(newComparisonPeriod ?? undefined);\n',
        why: 'a cleared comparison select reports undefined (see above)',
      },
      // The date pickers and the comparison select render nothing until their
      // dayjs locale has loaded, and started every time from "not loaded": so
      // nothing on a server render, and a card that popped in after the first
      // paint. English is built into dayjs and a loaded locale stays loaded,
      // so both are ready on the first render.
      {
        file: 'utils/date.utils.ts',
        from: 'export async function loadDayjsLocale(locale: string): Promise<void> {\n  const loader = locales[locale.toLowerCase()];\n  if (!loader) return;\n  try {\n    await loader();\n    dayjs.locale(locale);\n',
        to: "const loadedLocales = new Set(['en']);\n\n// True when dayjs can format in this locale now: dayjs has no such locale and\n// stays as it is, or the locale is loaded, and is then made the current one\n// (another provider, or another request on a server, may have switched it).\nexport const isDayjsLocaleReady = (locale: string): boolean => {\n  const key = locale.toLowerCase();\n  if (!locales[key]) return true;\n  if (!loadedLocales.has(key)) return false;\n  if (dayjs.locale() !== key) dayjs.locale(locale);\n  return true;\n};\n\nexport async function loadDayjsLocale(locale: string): Promise<void> {\n  const loader = locales[locale.toLowerCase()];\n  if (!loader) return;\n  try {\n    await loader();\n    loadedLocales.add(locale.toLowerCase());\n    dayjs.locale(locale);\n",
        why: 'remembers which locales are loaded, for the first render (see above)',
      },
      {
        file: 'utils/date.utils.ts',
        from: '  const [dayjsLocaleReady, setDayjsLocaleReady] = useState(false);\n  useEffect(() => {\n    const locale = theme.i18n.language ?? theme.formatter.locale;\n    const loadLocale = async () => {\n      setDayjsLocaleReady(false);\n',
        to: '  const [dayjsLocaleReady, setDayjsLocaleReady] = useState(() =>\n    isDayjsLocaleReady(theme.i18n.language ?? theme.formatter.locale),\n  );\n  useEffect(() => {\n    const locale = theme.i18n.language ?? theme.formatter.locale;\n    const loadLocale = async () => {\n      if (!isDayjsLocaleReady(locale)) setDayjsLocaleReady(false);\n',
        why: 'ready on the first render when the locale already is (see above)',
      },
      {
        file: 'components/editors/shared/GranularitySelectField/GranularitySelectField.tsx',
        from: '}, [primaryTimeRange, granularities]);',
        to: '}, [primaryTimeRange, granularities, theme.i18n.language]);',
        why: 'the option labels are translated inside this memo; without the language they stay in the first one',
      },
      {
        file: "components/charts/tables/TableChartPaginated/index.tsx",
        from: "  results: DataResponse;\n  showIndex?: boolean;\n  state?: TableChartPaginatedProState;\n",
        to: "  results: DataResponse;\n  /** Rows on a page. Left out, the table shows as many rows as fit its height. */\n  pageSize?: number;\n  showIndex?: boolean;\n  state?: TableChartPaginatedProState;\n",
        why: "a page size the app can choose; upstream only measures it from the card height",
      },
      {
        file: "components/charts/tables/TableChartPaginated/index.tsx",
        from: "  const pageSize = useTableGetRowsPerPage({\n    availableHeight: height,\n    headerHeight,\n    rowHeight,\n    footerHeight,\n  });\n",
        to: "  const measuredPageSize = useTableGetRowsPerPage({\n    availableHeight: height,\n    headerHeight,\n    rowHeight,\n    footerHeight,\n  });\n  const pageSize = props.pageSize ?? measuredPageSize;\n",
        why: "the pageSize prop wins over the measured one",
      },
      {
        file: "components/charts/tables/TableChartPaginated/index.tsx",
        from: "  useEffect(() => {\n    if (pageSize) {\n      handleUpdateEmbeddableState({ pageSize });\n    }\n  }, [pageSize, handleUpdateEmbeddableState]);",
        to: "  const reportedPageSize = useRef<number | undefined>(undefined);\n  useEffect(() => {\n    if (pageSize && reportedPageSize.current !== pageSize) {\n      reportedPageSize.current = pageSize;\n      handleUpdateEmbeddableState({ pageSize });\n    }\n  }, [pageSize, handleUpdateEmbeddableState]);",
        why: "report each page size once: with a setState that is a new function every render (an inline arrow), the effect ran on every render and never stopped",
      },
      {
        file: 'theme/styles/styles.utils.ts',
        from: "const STORAGE_KEY = 'embeddable';",
        to: "const STORAGE_KEY = 'emkit';",
        why: 'colour assignments persist under a neutral key',
      },
      {
        file: 'components/charts/scatter/ScatterChartPro/ScatterChartPro.utils.ts',
        from: "          value: {\n            display: 'auto',\n",
        to: '          value: {\n',
        why: "upstream forces value labels on, overriding showValueLabels; remove once fixed in remarkable-pro",
      },
      {
        file: 'components/charts/scatter/ScatterChartPro/ScatterChartPro.utils.ts',
        from: "          caption: {\n            display: 'auto',\n",
        to: '          caption: {\n',
        why: "upstream forces point labels on, overriding showPointLabels; remove once fixed in remarkable-pro",
      },
      // Export libraries load when an export is chosen, not with every chart:
      // xlsx is about 110 KB gzipped and dom-to-image-more about 9 KB, and most
      // visitors never export. The card menu already waits on the returned
      // promise (ChartCardMenuPro's startAction), with its spinner showing.
      {
        file: 'theme/utils/export.utils.ts',
        from: "import * as XLSX from 'xlsx';\nimport domtoimage from 'dom-to-image-more';\n",
        to: '',
        why: 'xlsx and dom-to-image-more are imported inside exportXLSX and exportPNG instead; remove once remarkable-pro loads them on demand',
      },
      {
        file: 'theme/utils/export.utils.ts',
        from: 'export function exportXLSX({',
        to: 'export async function exportXLSX({',
        why: 'exportXLSX awaits the xlsx import (see above)',
      },
      {
        file: 'theme/utils/export.utils.ts',
        from: '  const worksheet = XLSX.utils.aoa_to_sheet(xlsxData);',
        to: "  const XLSX = await import('xlsx');\n  const worksheet = XLSX.utils.aoa_to_sheet(xlsxData);",
        why: 'xlsx loads when an XLSX export is chosen (see above)',
      },
      {
        file: 'theme/utils/export.utils.ts',
        from: '    const dataUrl = await withChartsAtPixelRatio<string>(element, PNG_EXPORT_SCALE, () =>',
        to: "    const { default: domtoimage } = await import('dom-to-image-more');\n    const dataUrl = await withChartsAtPixelRatio<string>(element, PNG_EXPORT_SCALE, () =>",
        why: 'dom-to-image-more loads when a PNG export is chosen (see above)',
      },
      {
        file: 'theme/formatter/formatter.constants.ts',
        from: '  locale: navigator.language,\n',
        to: "  locale: typeof navigator === 'undefined' ? 'en-US' : navigator.language,\n",
        why: 'read at import; Node before 21 and some edge runtimes have no navigator; remove once remarkable-pro guards it',
      },
      // Funnel value labels format the count measure as the tooltip does, with
      // its prefix, currency, decimal places and the provider locale, instead
      // of value.toLocaleString(). Percentages keep remarkable-ui's formatter.
      {
        file: 'components/charts/funnel/FunnelChartPro/FunnelChartPro.utils.ts',
        from: '  (config: Partial<FunnelChartProProps>) => (value: number, context: Context) => {\n',
        to: '  (\n    config: Partial<FunnelChartProProps>,\n    formatValue: (value: number) => string = (value) => value.toLocaleString(),\n  ) =>\n  (value: number, context: Context) => {\n',
        why: 'the section-label formatter takes a value formatter; remove once remarkable-pro formats funnel labels',
      },
      {
        file: 'components/charts/funnel/FunnelChartPro/FunnelChartPro.utils.ts',
        from: '      : value.toLocaleString();\n',
        to: '      : formatValue(value);\n',
        why: 'section labels print the formatted value (see above)',
      },
      {
        file: 'components/charts/funnel/FunnelChartPro/FunnelChartPro.utils.ts',
        from: '  if (!options.showSectionLabels) return base;\n',
        to: "  // Value labels use the measure's formatting, as the tooltip does.\n  const formatValue = (value: number) => themeFormatter.data(countMeasure, value);\n  if (!options.showSectionLabels) {\n    if (options.displayPercentages) return base;\n    return { ...base, plugins: { ...base.plugins, datalabels: { formatter: formatValue } } };\n  }\n",
        why: 'value labels without section labels print the formatted value (see above)',
      },
      {
        file: 'components/charts/funnel/FunnelChartPro/FunnelChartPro.utils.ts',
        from: '        formatter: getFunnelOptionsDatalabelsFormatter(options),\n',
        to: '        formatter: getFunnelOptionsDatalabelsFormatter(options, formatValue),\n',
        why: 'section labels pass the formatter in (see above)',
      },
      // The funnel's gradient ended on the first of the ten --em-sem-chart-color
      // tokens whatever the theme's palette array said; every other chart
      // colours from theme.charts.backgroundColors first.
      {
        file: 'components/charts/funnel/FunnelChartPro/FunnelChartPro.utils.ts',
        from: '  const palette = resolveFunnelPalette(props.startColor, props.endColor);\n',
        to: '  const palette = resolveFunnelPalette(\n    props.startColor,\n    props.endColor ?? theme.charts.backgroundColors?.[0],\n  );\n',
        why: 'the gradient ends on the palette array’s first colour, as the other charts start from it; remove once remarkable-pro reads the palette',
      },
      // Accessible names. The card's ⋮ menu button had none, and each chart
      // canvas is role="img" with none. The button is named after the card
      // ("Chart menu: Revenue by region", translated through the provider's
      // i18n; the keys are in src/i18n). Each canvas is named after the title
      // and description, including canvases a chart mounts after the card
      // (a donut waits for its size), so a MutationObserver watches the card.
      {
        file: 'components/charts/shared/ChartCard/ChartCardMenuPro/ChartCardMenuPro.tsx',
        from: 'triggerComponent={isLoading ? <ChartCardLoading /> : <ActionIcon icon={IconDotsVertical} />}',
        to: "triggerComponent={\n        isLoading ? (\n          <ChartCardLoading />\n        ) : (\n          <ActionIcon\n            icon={IconDotsVertical}\n            aria-label={\n              props.title\n                ? i18n.t('charts.menuLabel', { title: props.title })\n                : i18n.t('charts.menuLabelUntitled')\n            }\n          />\n        )\n      }",
        why: 'the menu button needs an accessible name; remove once remarkable-pro names it',
      },
      // A menu entry whose onClick threw (rather than returning a rejected
      // promise) never reached .finally, so the spinner stayed in place of the
      // ⋮ button until the page was reloaded. The error itself still surfaces.
      {
        file: 'components/charts/shared/ChartCard/ChartCardMenuPro/ChartCardMenuPro.tsx',
        from: '    setTimeout(() => {\n      Promise.resolve(onClick()).finally(() => setIsLoading(false));\n    }, 100);\n',
        to: '    setTimeout(async () => {\n      try {\n        await onClick();\n      } finally {\n        setIsLoading(false);\n      }\n    }, 100);\n',
        why: 'the menu comes back after an entry throws; remove once remarkable-pro clears the spinner',
      },
      {
        file: 'components/charts/shared/ChartCard/ChartCard.tsx',
        from: '  const [showMaximizedDialog, setShowMaximizedDialog] = useState(false);\n',
        to: "  const [showMaximizedDialog, setShowMaximizedDialog] = useState(false);\n\n  const canvasLabel = [title, description].filter(Boolean).join('. ');\n  React.useEffect(() => {\n    const card = cardRef.current;\n    if (!card || !canvasLabel || typeof MutationObserver === 'undefined') return;\n    const nameCanvases = () =>\n      card.querySelectorAll('canvas').forEach((canvas) => {\n        if (canvas.getAttribute('aria-label') !== canvasLabel) canvas.setAttribute('aria-label', canvasLabel);\n      });\n    nameCanvases();\n    const observer = new MutationObserver(nameCanvases);\n    observer.observe(card, { childList: true, subtree: true });\n    return () => observer.disconnect();\n  }, [canvasLabel, showMaximizedDialog]);\n",
        why: 'each chart canvas needs an accessible name; remove once remarkable-ui passes one to the canvas',
      },
      // The comparison series reads "Customers (previous period)", not
      // "Compared Customers" ("Verglichen Kunden" in German).
      {
        file: 'components/charts/lines/LineChartComparisonDefaultPro/LineChartComparisonDefaultPro.utils.ts',
        from: "    label: (isPreviousPeriod ? `${i18n.t('common.compared')} ` : '') + rawLabel,\n",
        to: "    label: isPreviousPeriod ? i18n.t('charts.previousPeriodSeries', { label: rawLabel }) : rawLabel,\n",
        why: 'a translatable label template instead of a prefixed word; remove once remarkable-pro has one',
      },
      // Heat map default colours come from the theme object, following var()
      // references, instead of computed styles: a server has no DOM, so it
      // used the #FF5400 fallback while the browser used the theme colour, and
      // React kept the server's cell colours when it hydrated.
      {
        file: 'components/charts/tables/HeatMapPro/index.tsx',
        from: 'const HeatMapPro = (props: HeatMapProProps) => {\n',
        to: "const getThemeColor = (theme: Theme, name: string): string | undefined => {\n  const styles = theme.styles as Record<string, string | undefined>;\n  let value = styles[name];\n  for (let depth = 0; value?.startsWith('var(') && depth < 10; depth++) {\n    value = styles[value.slice(4, -1).split(',')[0]!.trim()];\n  }\n  return value || undefined;\n};\n\nconst HeatMapPro = (props: HeatMapProProps) => {\n",
        why: 'resolves a theme colour without the DOM (see above); remove once remarkable-pro does',
      },
      {
        file: 'components/charts/tables/HeatMapPro/index.tsx',
        from: "        midColor={midColor ?? getStyle('--em-tablechart-heatmap-color', '#FF5400')}\n",
        to: "        midColor={\n          midColor ??\n          getThemeColor(theme, '--em-tablechart-heatmap-color') ??\n          getStyle('--em-tablechart-heatmap-color', '#FF5400')\n        }\n",
        why: 'the default mid colour is the same on the server and in the browser (see above)',
      },
      // Percentages in value labels and tooltips follow the provider's locale
      // ("31,8 %" in German, not "31.8%"), and a measure's decimalPlaces is kept
      // exactly ("10.0%", not "10%"). Without decimalPlaces: up to two decimals.
      {
        file: 'components/charts/charts.utils.ts',
        from: "  decimalPlaces = 2,\n): string => {\n  // eslint-disable-next-line @typescript-eslint/no-explicit-any\n  const total = data.reduce((sum: number, v: any) => sum + Number.parseFloat(v), 0);\n  if (total === 0) return '0%';\n  return `${Number.parseFloat(((value / total) * 100).toFixed(decimalPlaces))}%`;\n};\n",
        to: "  decimalPlaces?: number,\n  locale?: string,\n): string => {\n  // eslint-disable-next-line @typescript-eslint/no-explicit-any\n  const total = data.reduce((sum: number, v: any) => sum + Number.parseFloat(v), 0);\n  const options: Intl.NumberFormatOptions = {\n    style: 'percent',\n    minimumFractionDigits: decimalPlaces ?? 0,\n    maximumFractionDigits: decimalPlaces ?? 2,\n  };\n  let format: Intl.NumberFormat;\n  try {\n    format = new Intl.NumberFormat(locale, options);\n  } catch {\n    format = new Intl.NumberFormat('en-US', options);\n  }\n  return format.format(total === 0 ? 0 : value / total);\n};\n",
        why: 'percentages are formatted in the theme locale; remove once remarkable-pro formats them',
      },
      {
        file: 'components/charts/pies/pies.utils.ts',
        from: 'context.dataset.data, decimalPlaces)',
        to: 'context.dataset.data, decimalPlaces, theme.formatter.locale)',
        why: 'pie percentages pass the theme locale (see above)',
      },
      {
        file: 'components/charts/bars/bars.utils.ts',
        from: 'context.dataset.data, measure.inputs?.decimalPlaces)',
        to: 'context.dataset.data, measure.inputs?.decimalPlaces, theme.formatter.locale)',
        why: 'bar percentages pass the theme locale (see above)',
      },
      {
        file: 'components/charts/bars/bars.utils.ts',
        from: '                  context.dataset.data,\n                  measure.inputs?.decimalPlaces,\n',
        to: '                  context.dataset.data,\n                  measure.inputs?.decimalPlaces,\n                  theme.formatter.locale,\n',
        why: 'bar percentages pass the theme locale (see above)',
      },
      {
        file: 'components/charts/combo/BarLineChartPro/BarLineChartPro.utils.ts',
        from: 'context.dataset.data, measure.inputs?.decimalPlaces)',
        to: 'context.dataset.data, measure.inputs?.decimalPlaces, theme.formatter.locale)',
        why: 'bar-line percentages pass the theme locale (see above)',
      },
      {
        file: 'components/charts/combo/BarLineChartPro/BarLineChartPro.utils.ts',
        from: '                  context.dataset.data,\n                  measure.inputs?.decimalPlaces,\n',
        to: '                  context.dataset.data,\n                  measure.inputs?.decimalPlaces,\n                  theme.formatter.locale,\n',
        why: 'bar-line percentages pass the theme locale (see above)',
      },
      // A pinned y range (yAxisRangeMin/Max) set clip: true on each line,
      // which clips all four sides, so the first and last point markers drew
      // cut in half. Lines are now clipped at the top and bottom only, where
      // the pinned range cuts off values; Chart.js takes false per side.
      {
        file: 'components/charts/lines/LineChartDefaultPro/LineChartDefaultPro.utils.ts',
        from: '        clip: props.hasMinMaxYAxisRange,\n',
        to: '        clip: props.hasMinMaxYAxisRange ? { left: false, right: false, top: 0, bottom: 0 } : false,\n',
        why: 'edge points draw whole with a pinned y range; remove once remarkable-pro clips the y axis only',
      },
      {
        file: 'components/charts/lines/LineChartComparisonDefaultPro/LineChartComparisonDefaultPro.utils.ts',
        from: '    clip: hasMinMaxYAxisRange,\n',
        to: '    clip: hasMinMaxYAxisRange ? { left: false, right: false, top: 0, bottom: 0 } : false,\n',
        why: 'edge points draw whole with a pinned y range (see above)',
      },
      {
        file: 'components/charts/lines/LineChartGroupedPro/LineChartGroupedPro.utils.ts',
        from: '      clip: hasMinMaxYAxisRange,\n',
        to: '      clip: hasMinMaxYAxisRange ? { left: false, right: false, top: 0, bottom: 0 } : false,\n',
        why: 'edge points draw whole with a pinned y range (see above)',
      },
    ],
    // definition.ts files are excluded above, but the per-field options they
    // declare (prefix, decimalPlaces, columnAggregation, …) are public API
    // here, and their input defaults become the components' defaults.
    afterExtract: async (srcRoot, errors) => {
      // Every upstream component must be exported or skipped in the manifest.
      errors.push(...checkManifest(discoverUpstreamComponents(walk(srcRoot))).map((e) => `remarkable-pro: ${e}`));
      const metas = await extractDefinitionMetas(srcRoot);
      writeFieldInputs(await extractFieldInputs(srcRoot, metas));
      writeBuilderDefaults(builderDefaults(metas));
    },
  },
];

const isExcluded = (source, rel) =>
  !source.keep.some((re) => re.test(rel)) && source.exclude.some((re) => re.test(rel));

const renameOutput = (rel) => rel.replace(/\.type\.emb\.ts$/, '.type.ts');

const toImportPath = (fromFile, target) => {
  let rel = path.relative(path.dirname(fromFile), target).split(path.sep).join('/');
  if (!rel.startsWith('.')) rel = `./${rel}`;
  return rel;
};

const applyContentRewrites = (source, code, relFile, errors) => {
  let result = code;
  for (const rewrite of source.contentRewrites) {
    if (rewrite.file !== relFile) continue;
    if (!result.includes(rewrite.from)) {
      errors.push(`${source.name}/${relFile}: content rewrite no longer matches (${rewrite.why}): ${rewrite.from}`);
      continue;
    }
    result = result.replaceAll(rewrite.from, rewrite.to);
  }
  return result;
};

const rewriteSource = (source, code, relFile, outFile, errors) => {
  let result = code;
  for (const [specifier, target] of Object.entries(source.importRewrites)) {
    const importPath = toImportPath(outFile, target);
    result = result.replaceAll(`'${specifier}'`, `'${importPath}'`).replaceAll(`"${specifier}"`, `"${importPath}"`);
  }
  result = applyContentRewrites(source, result, relFile, errors);
  return result.replace(/(['"])([^'"]+\.type)\.emb\1/g, '$1$2$1');
};

const walk = (dir, base = dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  });

const syncSource = async (source, errors) => {
  if (!process.env.SYNC_NO_FETCH && source.ref.startsWith('origin/')) {
    execSync(`git -C "${source.dir}" fetch --quiet origin`);
  }
  const sha = execSync(`git -C "${source.dir}" rev-parse ${source.ref}`).toString().trim();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'emkit-sync-'));
  execSync(`git -C "${source.dir}" archive ${sha} src | tar -x -C "${tmp}"`);
  const srcRoot = path.join(tmp, 'src');

  fs.rmSync(source.out, { recursive: true, force: true });

  let kept = 0;
  let skipped = 0;

  for (const rel of walk(srcRoot)) {
    if (isExcluded(source, rel)) {
      skipped++;
      continue;
    }
    const outFile = path.join(source.out, renameOutput(rel));
    fs.mkdirSync(path.dirname(outFile), { recursive: true });

    if (/\.(ts|tsx)$/.test(rel)) {
      const code = rewriteSource(source, fs.readFileSync(path.join(srcRoot, rel), 'utf8'), rel, outFile, errors);
      for (const match of code.matchAll(/['"](@embeddable\.com\/(?!remarkable-ui['"/])[^'"]+)['"]/g)) {
        errors.push(`${source.name}/${rel}: unmapped Embeddable import ${match[1]}`);
      }
      fs.writeFileSync(outFile, code);
    } else if (source.contentRewrites.some((rewrite) => rewrite.file === rel)) {
      const text = fs.readFileSync(path.join(srcRoot, rel), 'utf8');
      fs.writeFileSync(outFile, applyContentRewrites(source, text, rel, errors));
    } else {
      fs.copyFileSync(path.join(srcRoot, rel), outFile);
    }
    kept++;
  }

  for (const rewrite of source.contentRewrites) {
    if (!fs.existsSync(path.join(srcRoot, rewrite.file))) {
      errors.push(`${source.name}/${rewrite.file}: content rewrite target no longer exists (${rewrite.why})`);
    }
  }

  await source.afterExtract?.(srcRoot, errors);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`Synced ${source.name}@${sha.slice(0, 8)}: ${kept} files kept, ${skipped} excluded.`);
  return { ref: source.ref, sha, syncedAt: new Date().toISOString() };
};

const main = async () => {
  const errors = [];
  const state = {};
  for (const source of SOURCES) state[source.name] = await syncSource(source, errors);

  if (errors.length) {
    console.error(`Sync failed:\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }

  fs.writeFileSync(path.join(ROOT, 'sync-state.json'), `${JSON.stringify({ sources: state }, null, 2)}\n`);
};

await main();
