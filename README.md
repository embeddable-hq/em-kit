# EmKit

An open-source (MIT) React library of 38 finished components (25 charts, KPIs and tables, and 13 controls) by [Embeddable](https://embeddable.com), for teams that already have a data layer. Docs: [emkit.embeddable.com](https://emkit.embeddable.com). The code is on [GitHub](https://github.com/embeddable-hq/em-kit) and the package on [npm](https://www.npmjs.com/package/em-kit).

EmKit is Embeddable’s chart components as a standalone React library: you bring the data. Inside Embeddable the same components are called Remarkable Pro. [Embeddable](https://embeddable.com) adds the data layer, multi-tenant security and self-serve dashboards for your customers.

## Install

```bash
npm install em-kit
```

React 19.1.1 or later is the only peer dependency. There is no stylesheet to import. The package is ESM only.

## Quick start

Wrap your app in `ChartsProvider` once, then describe your data and render a chart.

```tsx
import { BarChart, ChartsProvider, dimension, measure, results } from 'em-kit';

const region = dimension({ name: 'region', title: 'Region' });
const revenue = measure({ name: 'revenue', title: 'Revenue' });

// One row per bar. Each key is the `name` of a field above.
const rows = [
  { region: 'North America', revenue: 48200 },
  { region: 'Europe', revenue: 39500 },
  { region: 'Asia Pacific', revenue: 27800 },
];

export default function App() {
  return (
    <ChartsProvider>
      <div style={{ height: 360 }}>
        <BarChart title="Revenue by region" dimension={region} measures={[revenue]} results={results(rows)} />
      </div>
    </ChartsProvider>
  );
}
```

A chart fills its container, so give the container a height. In Next.js, put the provider and each chart in a file that starts with `'use client'`.

## What you get

- Bar, line, pie, funnel, scatter and heat-map charts, KPIs and tables, each in a card with loading, empty and error states.
- Controls: date range pickers, selects and filter builders.
- Theming with CSS variables, translations, number and date formatting, and CSV, XLSX and PNG export.
- `em-kit/ai`: a tool definition and JSON schema so a model can return a chart for `<ChartFromSpec>` to render.
- `em-kit/build`: the pieces the built-in charts are made from, for building your own.

## Docs

- [Quick start](https://emkit.embeddable.com/docs/quick-start)
- [Why EmKit](https://emkit.embeddable.com/docs/why), and [how it compares](https://emkit.embeddable.com/docs/compare) with Recharts, Chart.js, ECharts, Nivo and Tremor
- [Components](https://emkit.embeddable.com/docs/components), each with a live example and its props
- [Theming](https://emkit.embeddable.com/docs/theming)
- [Troubleshooting](https://emkit.embeddable.com/docs/troubleshooting)
- For coding agents: [llms.txt](https://emkit.embeddable.com/llms.txt)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report problems at [github.com/embeddable-hq/em-kit/issues](https://github.com/embeddable-hq/em-kit/issues).

## Licence

MIT, copyright Embeddable.com.
