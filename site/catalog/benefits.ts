import {
  IconClick,
  IconCurrencyDollar,
  IconDownload,
  IconLanguage,
  IconLoader,
  IconPalette,
  IconTable,
  IconTimeline,
} from '@tabler/icons-react';
import type { ComponentType } from 'react';

// What every component already does, as the landing page tells it: the
// reason to use this rather than a chart library. Each item says exactly what
// is handled, in one or two short sentences of about the same length as the
// others (the designer's review, 2 Dec 2026), and is only listed if the page proves it:
// `proof` is the place on the landing page where the visitor can see or try
// it, and is the item's one link. `path` is the guide that documents it; the
// landing does not link it (the docs do). The comparison with a chart
// library, need by need and in code, is on /docs/why.

export type Benefit = {
  title: string;
  text: string;
  /** Where on the landing page it can be seen: an anchor on the page, the link's words, and which way it is. */
  proof: { href: string; label: string; direction: 'above' | 'below' };
  /** The guide that documents it. */
  path: string;
  guide: string;
  icon: ComponentType<{ size?: number; stroke?: number; 'aria-hidden'?: boolean }>;
};

export const benefits: Benefit[] = [
  {
    title: 'Formatting',
    text: 'Set currency or decimals once per field. Ticks, labels, tooltips and exports follow.',
    proof: { href: '#live-card', label: 'Hover a bar on the card below', direction: 'below' },
    path: '/docs/describing-your-data',
    guide: 'Describing your data',
    icon: IconCurrencyDollar,
  },
  {
    title: 'Colours and themes',
    text: 'One theme styles every component. A value like “Enterprise” keeps its colour everywhere.',
    proof: { href: '#charts', label: 'Try the themes above', direction: 'above' },
    path: '/docs/theming',
    guide: 'Theming',
    icon: IconPalette,
  },
  {
    title: 'Time series',
    text: 'Missing periods show as gaps. A picker in the card switches weeks, months and quarters.',
    proof: { href: '#time-series', label: 'In the area chart above', direction: 'above' },
    path: '/docs/time-series',
    guide: 'Time series',
    icon: IconTimeline,
  },
  {
    title: 'Loading, empty and error states',
    text: 'Each card draws its own skeleton, empty state and error message from one `results` prop.',
    proof: { href: '#states', label: 'Try them on the card below', direction: 'below' },
    path: '/docs/loading-empty-and-errors',
    guide: 'Loading, empty and errors',
    icon: IconLoader,
  },
  {
    title: 'Export',
    text: 'Each card’s menu downloads CSV or Excel, saves a PNG and opens the chart full screen.',
    proof: { href: '#live-card', label: 'Open the menu on the card below', direction: 'below' },
    path: '/docs/tables',
    guide: 'Tables',
    icon: IconDownload,
  },
  {
    title: 'Translations',
    text: 'Titles, dates and numbers follow the provider’s language. EN, DE and FR are built in.',
    proof: { href: '#charts', label: 'Try DE or FR above', direction: 'above' },
    path: '/docs/localisation',
    guide: 'Localisation',
    icon: IconLanguage,
  },
  {
    title: 'Click events',
    text: 'A click hands your handler the clicked value or period, typed and ready to filter on.',
    proof: { href: '#clicks', label: 'Click a bar below', direction: 'below' },
    path: '/docs/events',
    guide: 'Events',
    icon: IconClick,
  },
  {
    title: 'Charts and tables from one description',
    text: 'Describe a field once. Those fields and rows drive bars, lines, pies, KPIs and tables.',
    proof: { href: '#charts', label: 'See eight of them above', direction: 'above' },
    path: '/docs/describing-your-data',
    guide: 'Describing your data',
    icon: IconTable,
  },
];
