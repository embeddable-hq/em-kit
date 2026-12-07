import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Layout } from '../site/components/Layout';
import { chartEntries, countWords } from '../site/catalog/registry';
import { BRAND, makerLink, platformMarkdown, sourceMarkdown } from '../site/config';
import { getGuide, guideMarkdown } from '../site/content/guides';
import { llmsFullTxt, llmsTxt } from '../site/content/llms';
import { pageForPath } from '../site/content/pages';

// EmKit is by Embeddable, and says so wherever a reader or a model first meets
// it: the header and footer of every page, the description in the head,
// llms.txt, the Markdown home page, the README and package.json. The way in to
// Embeddable (what EmKit leaves out) is on the Why page, in the footer and in
// llms.txt, in one wording from site/config.ts.

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

const layout = () => {
  const root = document.createElement('div');
  root.innerHTML = renderToString(<Layout route="/docs/why">x</Layout>);
  return root;
};

describe('who makes EmKit', () => {
  it('is named and linked in the header and the footer of every page', () => {
    const root = layout();
    // The header shows Embeddable's logo, linked and named for screen readers, beside the product name.
    const header = root.querySelector('header .nav__maker') as HTMLAnchorElement;
    expect(header.getAttribute('aria-label')).toBe(BRAND.maker.name);
    expect(header.getAttribute('href')).toBe('https://embeddable.com');
    expect(header.querySelectorAll('svg')).toHaveLength(2);
    expect(root.querySelector('header .nav__brand')!.textContent).toBe(BRAND.name);
    const footer = root.querySelector('footer')!;
    expect(footer.textContent).toContain(`${BRAND.name} is by ${BRAND.maker.name}, MIT licensed`);
    expect([...footer.querySelectorAll('a')].filter((a) => a.getAttribute('href') === BRAND.maker.url).length).toBeGreaterThanOrEqual(1);
  });

  it('is in the description, llms.txt, llms-full.txt and the Markdown home page', () => {
    expect(BRAND.tagline).toContain(`by ${BRAND.maker.name}`);
    expect(llmsTxt().split('\n')[2]).toContain(`> ${BRAND.name}, by ${makerLink}, is`);
    expect(llmsFullTxt().split('\n')[2]).toContain(`by ${BRAND.maker.name}`);
    const home = pageForPath('/')!.markdown();
    expect(home).toContain(`by ${BRAND.maker.name}`);
    expect(home).toContain(makerLink);
  });

  it('is in the README and package.json, with the licence and the links npm shows', () => {
    const readme = read('README.md');
    expect(readme.split('\n').slice(0, 4).join('\n')).toContain(makerLink);
    expect(readme).toContain('MIT');
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.description).toContain(BRAND.maker.name);
    expect(pkg.license).toBe('MIT');
    expect(pkg.homepage).toBe(BRAND.url);
    expect(pkg.repository.url).toContain('github.com/embeddable-hq/em-kit');
    expect(pkg.keywords).toEqual(expect.arrayContaining(['react', 'charts', 'dashboard', 'customer-facing analytics', 'embedded analytics', 'multi-tenant']));
  });
});

describe('the way in to Embeddable', () => {
  it('names what EmKit leaves out, in one wording, on the Why page, in the footer, llms.txt and the README', () => {
    for (const part of ['data layer', 'multi-tenant security', 'self-serve dashboards']) expect(BRAND.platform).toContain(part);
    const why = guideMarkdown(getGuide('why')!);
    expect(why).toContain('## If you need the data layer too');
    expect(why).toContain(platformMarkdown);
    expect(layout().querySelector('footer')!.textContent).toContain(BRAND.platform);
    expect(llmsTxt()).toContain(platformMarkdown);
    expect(read('README.md')).toContain(platformMarkdown);
  });

  it('says how EmKit relates to Remarkable Pro once per place, and never calls EmKit by that name', () => {
    expect(BRAND.relation).toContain('standalone React library');
    expect(BRAND.relation).toContain('Inside Embeddable the same components are called Remarkable Pro');
    for (const text of [guideMarkdown(getGuide('why')!), llmsTxt(), pageForPath('/')!.markdown()]) {
      expect(text).toContain(BRAND.relation);
      expect(text.match(/Remarkable Pro/g)).toHaveLength(1);
    }
  });
});

// Where a reader or a model finds the source, the package and the count: one
// wording each, from site/config.ts and site/catalog/registry.tsx.
describe('open source, the links and the count', () => {
  it('counts as the components page groups it, and the parts add up', () => {
    const [, total, cards, controls] = countWords().match(/^(\d+) finished components \((\d+) charts, KPIs and tables, and (\d+) controls\)$/)!;
    expect(Number(total)).toBe(chartEntries.length);
    expect(Number(controls)).toBe(chartEntries.filter((e) => e.group === 'Controls').length);
    expect(Number(cards) + Number(controls)).toBe(chartEntries.length);
  });

  it('llms.txt, the Markdown home page and the README say open source (MIT), the count, and link GitHub and npm', () => {
    const summary = llmsTxt().split('\n')[2]!;
    const home = pageForPath('/')!.markdown();
    const readme = read('README.md');
    for (const text of [summary, home, readme]) {
      expect(text).toContain('open-source (MIT)');
      expect(text).toContain(countWords());
      expect(text).toContain(sourceMarkdown);
    }
    expect(BRAND.repository).toBe('https://github.com/embeddable-hq/em-kit');
    expect(BRAND.npm).toBe(`https://www.npmjs.com/package/${BRAND.packageName}`);
    expect(llmsTxt()).toContain('/docs/compare.md');
  });

  it('the footer links GitHub and npm', () => {
    const links = [...layout().querySelectorAll('footer nav a')].map((a) => [a.textContent, a.getAttribute('href')]);
    expect(links).toEqual(expect.arrayContaining([['GitHub', BRAND.repository], ['npm', BRAND.npm]]));
  });

  it('package.json says the same, with the repository the site links', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.description).toContain('open-source (MIT)');
    expect(pkg.repository.url).toBe(`git+${BRAND.repository}.git`);
    expect(pkg.bugs).toBe(`${BRAND.repository}/issues`);
  });

  it('the comparison page sources every fact about another library with a link', () => {
    const compare = guideMarkdown(getGuide('compare')!);
    const facts = compare.split('\n').filter((line) => line.startsWith('- ') && !line.startsWith('- **Choose it**') && !line.startsWith(`- ${BRAND.name} `));
    expect(facts.length).toBeGreaterThanOrEqual(10);
    for (const line of facts) expect(line, line).toMatch(/\]\(https:\/\/[^)]+\)/);
  });
});
