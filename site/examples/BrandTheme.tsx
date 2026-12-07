import type { ReactNode } from 'react';
import { ChartsProvider } from '../../src';

const theme = {
  charts: {
    backgroundColors: ['#0b6e99', '#23a6d5', '#8fd3ee'], // the palette: any number of colours
  },
  styles: {
    '--em-sem-background': '#ffffff', // card background
    '--em-card-border-radius': '0.5rem', // one component's token
  },
};

export function BrandCharts({ children }: { children: ReactNode }) {
  return <ChartsProvider theme={theme}>{children}</ChartsProvider>;
}
