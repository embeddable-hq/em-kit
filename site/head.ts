import { useEffect } from 'react';
import { AMPLITUDE, BRAND, TRACKING } from './config';
import { getVariant } from './catalog/registry';
import { markdownPath, sitePages } from './content/pages';
import { getEntryBySlug } from './content/routes';

// Per-page head tags: title, description, canonical URL, the Markdown twin and
// Open Graph. headFor() is pure so the prerender step can write the same
// values into static HTML.

export type Head = {
  title: string;
  description: string;
  canonical: string;
  markdown: string;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string;
  /** The social card: one image for the whole site (site/public/og.png, 1200 × 630). */
  ogImage: string;
  /** A page that should not be indexed (the not-found page): no canonical, no Markdown twin, `robots: noindex`. */
  noindex?: boolean;
};

// "Why EmKit" already names the site; every other title gets it once, at the end.
const withSite = (title: string) => (title.includes(BRAND.name) ? title : `${title} · ${BRAND.name}`);

/** The social card's size and its text, as og:image:* says them. */
export const OG_IMAGE = { path: '/og.png', width: 1200, height: 630, alt: `${BRAND.name}: React charts for your own data` };

export const headFor = (path: string, origin: string = BRAND.url): Head => {
  const abs = (p: string) => `${origin.replace(/\/+$/, '')}${p}`;
  const ogImage = abs(OG_IMAGE.path);
  const page = sitePages().find((p) => p.path === path);

  let title: string;
  let description: string;
  let markdown = markdownPath(path);
  const playground = path.match(/^\/docs\/components\/([\w-]+)\/playground(?:\/[\w-]+)?$/);
  const entry = playground ? getEntryBySlug(playground[1]!) : undefined;

  if (page) {
    title = path === '/' ? page.title : withSite(page.title);
    description = page.description;
  } else if (entry) {
    // A playground has no Markdown of its own: point at the component's page.
    const variant = getVariant(entry, path.split('/')[5]);
    title = withSite(`${variant?.name ?? entry.name} playground`);
    description = `Try ${entry.name} with live data, switch its options and copy the code.`;
    markdown = markdownPath(`/docs/components/${playground![1]}`);
  } else {
    title = withSite('Page not found');
    description = BRAND.tagline;
    return { title, description, canonical: '', markdown: '', ogTitle: title, ogDescription: description, ogUrl: '', ogImage, noindex: true };
  }

  return {
    title,
    description,
    canonical: abs(path),
    markdown: abs(markdown),
    ogTitle: title,
    ogDescription: description,
    ogUrl: abs(path),
    ogImage,
  };
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Amplitude loads as on embeddable.com (public-website repo,
// src/components/Analytics/Analytics.tsx): after the first contentful paint
// (at once without paint timing, after 5 s in a tab that never paints),
// without waiting for the banner, with the same init. Two differences, both
// for a docs site: page views follow the path only, so a link to a section of
// the same page is not a second view, and a plugin puts page_path on every
// event. A failed load clears the key, so nothing waits for it. The project
// loader registers session replay at a sample rate of 0, and capture is off
// in both projects' settings (9 Dec 2026), so nothing is recorded.
// The click and copy listeners register at once and load nothing: an event is
// sent only where Amplitude is in the page. A click on a link may leave the
// page, so it goes as a beacon, which the browser finishes. An SVG <a> has an
// object for href, and is not one of these links. A copy with nothing selected
// copies nothing, and is not counted.
//
// The CMP loader finds its ruleset on the script with id "usercentrics-cmp".
// GTM loads once, on the first UC_CONSENT (sent at start-up too, all denied,
// for a visitor who has not answered); Consent Mode holds its tags until then.
//
// A function, so the browser's bundle, which never calls it, leaves the script out.
const trackingScript = () => `<script>
(function () {
  var host = location.hostname;
  var live = host === ${JSON.stringify(TRACKING.host)};
  var preview = host.slice(-${AMPLITUDE.previewHostSuffix.length}) === ${JSON.stringify(AMPLITUDE.previewHostSuffix)};
  window.__embAmplitudeKey = live ? ${JSON.stringify(AMPLITUDE.apiKey)} : preview ? ${JSON.stringify(AMPLITUDE.devApiKey)} : '';

  function afterFirstPaint(fn) {
    var done = false, timer = null;
    function go() { if (done) return; done = true; if (timer) clearTimeout(timer); fn(); }
    function isFcp(e) { return e.name === 'first-contentful-paint'; }
    try {
      if (performance.getEntriesByType('paint').some(isFcp)) return go();
      if (!window.PerformanceObserver || (PerformanceObserver.supportedEntryTypes || []).indexOf('paint') === -1) return go();
      var po = new PerformanceObserver(function (list) {
        if (list.getEntries().some(isFcp)) { po.disconnect(); go(); }
      });
      po.observe({ type: 'paint', buffered: true });
      timer = setTimeout(go, 5000);
    } catch (e) { go(); }
  }

  if (window.__embAmplitudeKey) afterFirstPaint(function () {
    var key = window.__embAmplitudeKey;
    var script = document.createElement('script');
    script.src = ${JSON.stringify(AMPLITUDE.scriptBase)} + key + '.js';
    script.onload = function () {
      window.amplitude.add({
        name: 'emkit-page-path',
        type: 'enrichment',
        execute: function (event) {
          event.event_properties = Object.assign({ page_path: location.pathname }, event.event_properties);
          return Promise.resolve(event);
        }
      });
      window.amplitude.init(key, {
        serverZone: 'EU',
        fetchRemoteConfig: true,
        autocapture: {
          attribution: true,
          pageViews: { eventType: 'Page Viewed', trackHistoryChanges: 'pathOnly' },
          sessions: false,
          formInteractions: false,
          fileDownloads: false,
          elementInteractions: false
        }
      });
      window.dispatchEvent(new Event(${JSON.stringify(AMPLITUDE.readyEvent)}));
    };
    script.onerror = function () { window.__embAmplitudeKey = ''; };
    document.head.appendChild(script);
  });

  function track(name, props, leaving) {
    var amplitude = window.amplitude;
    if (!amplitude || !amplitude.track) return;
    try {
      if (leaving) amplitude.setTransport('beacon');
      amplitude.track(name, props);
      amplitude.flush();
    } catch (e) {}
  }
  function installCopied(event) {
    var panel = event.target && event.target.closest && event.target.closest('[data-package-manager]');
    if (panel) track(${JSON.stringify(AMPLITUDE.events.installCopied)}, { package_manager: panel.getAttribute('data-package-manager') });
  }
  document.addEventListener('copy', function (event) { if (String(window.getSelection())) installCopied(event); });
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest('[data-package-manager] button')) return installCopied(event);
    var a = target.closest('a[href]');
    if (!a || typeof a.href !== 'string') return;
    if (a.getAttribute('data-gtm-event') === ${JSON.stringify(TRACKING.outboundEvent)}) {
      track(${JSON.stringify(AMPLITUDE.events.toEmbeddable)}, { link_text: (a.innerText || '').trim() || a.getAttribute('aria-label') || undefined, href: a.href }, true);
    } else if (a.href.indexOf(${JSON.stringify(BRAND.repository)}) === 0) {
      track(${JSON.stringify(AMPLITUDE.events.outbound)}, { destination: 'github', href: a.href }, true);
    } else if (a.href.indexOf(${JSON.stringify(BRAND.npm)}) === 0) {
      track(${JSON.stringify(AMPLITUDE.events.outbound)}, { destination: 'npm', href: a.href }, true);
    }
  }, true);

  if (!live) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { dataLayer.push(arguments); };
  gtag('consent', 'default', { ad_user_data: 'denied', ad_personalization: 'denied', ad_storage: 'denied', analytics_storage: 'denied' });
  window.addEventListener('UC_CONSENT', function () {
    if (window.ucAlreadyLoaded) return;
    window.ucAlreadyLoaded = true;
    dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var gtm = document.createElement('script');
    gtm.async = true;
    gtm.src = ${JSON.stringify(`${TRACKING.gtmScript}?id=${TRACKING.gtmId}`)};
    document.head.appendChild(gtm);
  });
  var cmp = document.createElement('script');
  cmp.id = 'usercentrics-cmp';
  cmp.async = true;
  cmp.src = ${JSON.stringify(TRACKING.usercentricsLoader)};
  cmp.setAttribute('data-ruleset-id', ${JSON.stringify(TRACKING.usercentricsRuleset)});
  document.head.appendChild(cmp);
})();
</script>`;

/** The head tags as HTML, for static pages. A tag with no value is left out. */
export const headTags = (head: Head) =>
  [
    `<title>${escapeHtml(head.title)}</title>`,
    `<meta name="description" content="${escapeHtml(head.description)}" />`,
    head.noindex && `<meta name="robots" content="noindex" />`,
    head.canonical && `<link rel="canonical" href="${escapeHtml(head.canonical)}" />`,
    head.markdown && `<link rel="alternate" type="text/markdown" href="${escapeHtml(head.markdown)}" />`,
    `<meta property="og:title" content="${escapeHtml(head.ogTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(head.ogDescription)}" />`,
    head.ogUrl && `<meta property="og:url" content="${escapeHtml(head.ogUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(head.ogImage)}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(OG_IMAGE.alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    trackingScript(),
  ]
    .filter(Boolean)
    .join('\n    ');

/** Replaces the template's default title and tags with the page's own (no duplicates). */
export const applyHead = (template: string, head: Head) =>
  template
    .replace(/\s*<title>[\s\S]*?<\/title>/g, '')
    .replace(/\s*<meta name="description"[^>]*>/g, '')
    .replace(/\s*<meta property="og:(title|description|url|image(:\w+)?)"[^>]*>/g, '')
    .replace(/\s*<meta name="twitter:card"[^>]*>/g, '')
    .replace(/\s*<link rel="canonical"[^>]*>/g, '')
    .replace(/\s*<link rel="alternate" type="text\/markdown"[^>]*>/g, '')
    .replace(/\s*<meta name="robots"[^>]*>/g, '')
    .replace('</head>', () => `  ${headTags(head)}\n  </head>`);

const upsert = (selector: string, create: () => HTMLElement, attr: string, value: string) => {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
};

const meta = (key: 'name' | 'property', name: string, content: string) =>
  upsert(
    `meta[${key}="${name}"]`,
    () => {
      const el = document.createElement('meta');
      el.setAttribute(key, name);
      return el;
    },
    'content',
    content,
  );

const link = (rel: string, href: string, type?: string) =>
  upsert(
    `link[rel="${rel}"]${type ? `[type="${type}"]` : ''}`,
    () => {
      const el = document.createElement('link');
      el.setAttribute('rel', rel);
      if (type) el.setAttribute('type', type);
      return el;
    },
    'href',
    href,
  );

const remove = (selector: string) => document.head.querySelector(selector)?.remove();

export const useHead = (route: string) => {
  useEffect(() => {
    const head = headFor(route);
    document.title = head.title;
    meta('name', 'description', head.description);
    meta('property', 'og:title', head.ogTitle);
    meta('property', 'og:description', head.ogDescription);
    meta('property', 'og:image', head.ogImage);
    if (head.noindex) meta('name', 'robots', 'noindex');
    else remove('meta[name="robots"]');
    if (head.ogUrl) meta('property', 'og:url', head.ogUrl);
    else remove('meta[property="og:url"]');
    if (head.canonical) link('canonical', head.canonical);
    else remove('link[rel="canonical"]');
    if (head.markdown) link('alternate', head.markdown, 'text/markdown');
    else remove('link[rel="alternate"][type="text/markdown"]');
  }, [route]);
};
