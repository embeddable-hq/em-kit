// Lists the guides quote from the library, written out so a docs page does not
// load the library to print them. tests/guides.test.tsx fails when one drifts.
import { semanticTokens, tokenCount } from '../generated/tokenSummary';

export const dateRangePresetNames = ['Today', 'Yesterday', 'This week', 'Last week', 'Week to date', 'Last 7 days', 'Next 7 days', 'Last 30 days', 'Next 30 days', 'This month', 'Last month', 'Next month', 'This quarter', 'Last quarter', 'Next quarter', 'Quarter to date', 'Last 6 months', 'Last 12 months', 'This year', 'Last year', 'Next year', 'Year to date'];

export const comparisonPeriodNames = ['Previous period', 'Previous week', 'Previous month', 'Previous quarter', 'Previous year', 'Same period last week', 'Same period last month', 'Same period last quarter', 'Same period last year'];

// The theme tokens, generated from the library (scripts/tokens.mjs): the count
// and the semantic ones here, in every page; the full list is a chunk of its
// own (site/generated/tokens.ts), which hands itself in when it loads.
export { semanticTokens, tokenCount };

export type ThemeToken = [name: string, value: string];
export type ThemeTokenKind = 'core' | 'semantic' | 'component';

/** The default palette: the fallback when `theme.charts.backgroundColors` is not set. */
export const isChartColorToken = (name: string) => name.startsWith('--em-sem-chart-color--');

export const tokenKind = (name: string): ThemeTokenKind =>
  name.startsWith('--em-core-') ? 'core' : name.startsWith('--em-sem-') ? 'semantic' : 'component';

let loaded: ThemeToken[] | undefined;
export const provideThemeTokens = (tokens: ThemeToken[]) => {
  loaded = tokens;
};
/** The tokens of one kind: the theme tokens page loads them first (site/pages/guideChunks.ts). */
export const themeTokenRows = (kind: ThemeTokenKind): ThemeToken[] => {
  if (!loaded) throw new Error('The theme tokens are not loaded: import site/generated/tokens first.');
  return loaded.filter(([name]) => tokenKind(name) === kind);
};
