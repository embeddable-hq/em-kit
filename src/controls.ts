import { results } from './data';
import type { DataResponse, Dimension, TimeRange } from './runtime/core';
import { useTheme } from './runtime/react';
import type { Theme } from './generated/theme/theme.types';
import { getComparisonPeriodDateRange } from './generated/components/utils/timeRange.utils';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/**
 * A select's options from rows you already hold: one row per distinct value of
 * the field, in first-seen order, and only values containing `search` when set.
 */
export const optionsOf = (rows: Row[] | undefined, field: Dimension, search = ''): DataResponse => {
  if (!rows) return results(undefined);
  const seen = new Map<unknown, Row>();
  const term = search.toLowerCase();
  for (const row of rows) {
    const value = row[field.name];
    if (value == null || seen.has(value) || !String(value).toLowerCase().includes(term)) continue;
    seen.set(value, { [field.name]: value });
  }
  return results([...seen.values()]);
};

/**
 * The dates a comparison period covers, worked out from the range it is
 * compared with (a preset or dates), in the provider's time zone and with the
 * provider's `defaults.comparisonPeriodsOptions`. `undefined` until both are set.
 */
export const useComparisonRange = (range: TimeRange | undefined, period: string | undefined): TimeRange | undefined => {
  const theme = useTheme() as Theme;
  const preset = range?.relativeTimeString;
  const presets = theme.defaults.dateRangesOptions.map((option) => option.value);
  // The helper below throws on a preset it cannot find, which blanks the page.
  if (preset && !presets.includes(preset)) {
    console.error(`em-kit: unknown date range preset "${preset}". The presets are: ${presets.join(', ')}.`);
    return undefined;
  }
  return range ? getComparisonPeriodDateRange(range, period, theme) : undefined;
};
