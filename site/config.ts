// Name decided 2026-11-17: EmKit, npm package em-kit, at emkit.embeddable.com.
// "em" is the prefix of every theme variable (--em-*) and short for Embeddable.
// Who makes it. Every page says so (header, hero tag and footer), and so do
// llms.txt, the Markdown home page, the README and package.json.
const maker = { name: 'Embeddable', url: 'https://embeddable.com' };
// The hero: a short headline, its tags, then the sentence that says what every
// component handles (the designer's review, 2 Dec 2026: the headline had too much
// text; the owner's, 3 Dec 2026: open source belongs in the headline).
const headline = 'Fully open source charting components';
const tags = [`Built by ${maker.name}`, 'Robust', 'React', 'MIT licensed'];
const lede = 'EmKit’s charts, KPIs and tables handle loading, empty and error states, formatting, themes and export.';

export const BRAND = {
  name: 'EmKit',
  packageName: 'em-kit',
  // Where the site will be published: used for canonical links, llms.txt and the sitemap.
  url: 'https://emkit.embeddable.com',
  headline,
  tags,
  lede,
  // The description in the head, llms.txt and the Markdown home page: the hero's
  // headline and sentence, with the maker's tag folded into the first.
  tagline: `${headline} by ${maker.name}. ${lede}`,
  maker,
  // How EmKit relates to Embeddable and to Remarkable Pro, in one wording for
  // the Why page, llms.txt and the README. EmKit is the components on their
  // own; Remarkable Pro is their name inside Embeddable, and is only named there.
  relation:
    'EmKit is Embeddable’s chart components as a standalone React library: you bring the data. Inside Embeddable the same components are called Remarkable Pro.',
  // The way in to the platform, for teams that need what EmKit leaves out.
  platform: 'Embeddable adds the data layer, multi-tenant security and self-serve dashboards for your customers.',
  // Where the source and the package live. The footer, llms.txt, the Markdown
  // home page, the README and package.json link both.
  repository: 'https://github.com/embeddable-hq/em-kit',
  npm: 'https://www.npmjs.com/package/em-kit',
};

// Tracking as embeddable.com does it (public-website repo, src/lib/analytics.ts):
// Consent Mode denied by default, the Usercentrics banner, then GTM once the
// banner sends UC_CONSENT. Only on BRAND.url's host, so previews and local
// builds send nothing. Links to the maker carry `outboundEvent` as
// data-gtm-event, which the container's click trigger matches.
export const TRACKING = {
  host: new URL(BRAND.url).hostname,
  gtmId: 'GTM-5JVQ8XW',
  gtmScript: 'https://t.embeddable.com/gtm.js',
  usercentricsRuleset: 'hqENIjhi_48l7t',
  usercentricsLoader: 'https://web.cmp.usercentrics.eu/ui/loader.js',
  outboundEvent: 'emkit_to_embeddable',
};

// Amplitude, with embeddable.com's keys and loader (public-website repo,
// src/lib/analytics.ts), so an EmKit visit lands in the same project as
// embeddable.com and the product. Both are browser keys: they ship in the page
// by design. The browser picks the project: TRACKING.host reports to
// production, a Vercel preview to embeddable-dev, and any other host loads no
// Amplitude. It does not wait for the banner (embeddable.com's D9); GTM does.
export const AMPLITUDE = {
  apiKey: 'b2d53a5c210f08b1de5a2ce1490ed82',
  devApiKey: '4ee325c5f6f7666d39c65c52b6d179bf',
  previewHostSuffix: '.vercel.app',
  scriptBase: 'https://cdn.eu.amplitude.com/script/',
  readyEvent: 'emb:amplitude-ready',
  // Besides autocapture's Page Viewed. Every event carries page_path.
  events: {
    // A link that carries TRACKING.outboundEvent: link_text, href.
    toEmbeddable: 'emkit_to_embeddable_clicked',
    // An install command copied, by its button or from a selection: package_manager.
    installCopied: 'emkit_install_copied',
    // A link to BRAND.repository or BRAND.npm: destination (github or npm), href.
    outbound: 'emkit_outbound_clicked',
  },
};

/** A link's data-gtm-event: set on links to the maker only. */
export const gtmEventFor = (href?: string) => (href?.startsWith(BRAND.maker.url) ? TRACKING.outboundEvent : undefined);

/** The maker as a Markdown link, and the platform sentence with the maker linked. */
export const makerLink = `[${BRAND.maker.name}](${BRAND.maker.url})`;
export const platformMarkdown = BRAND.platform.replace(BRAND.maker.name, makerLink);

/** Where the source and the package are, as one Markdown sentence. */
export const sourceMarkdown = `The code is on [GitHub](${BRAND.repository}) and the package on [npm](${BRAND.npm}).`;
