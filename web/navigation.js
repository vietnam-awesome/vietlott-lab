import {routes, legacyRoute, pageMeta} from '../src/routes.js';

const canonical = 'link[rel="canonical"]';
const linkedData = 'script[type="application/ld+json"]';
const alternate = 'link[rel="alternate"][type="text/markdown"]';
const fields = {
  title: ['meta[property="og:title"]', 'meta[name="twitter:title"]'],
  description: [
    'meta[name="description"]',
    'meta[property="og:description"]',
    'meta[name="twitter:description"]',
  ],
  url: ['meta[property="og:url"]'],
};
let root, site, home;

export function startNavigation() {
  // A relative <base> would be re-resolved against the new URL after pushState.
  const base = document.querySelector('base') ?? document.head.appendChild(document.createElement('base'));
  base.href = new URL('./', document.baseURI).href;
  root = new URL(base.href);
  site = new URL('./', document.querySelector('link[rel="sitemap"]')?.href ?? root).href;
  if (location.pathname === root.pathname || location.pathname === root.pathname + 'index.html') {
    home = {
      title: document.title,
      url: site,
      description: document.querySelector('meta[name=description]').content,
      graph: document.querySelector(linkedData)?.textContent,
      markdown: document.querySelector(alternate),
    };
  }
}

function fromURL(url) {
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;
  const path = url.pathname.slice(root.pathname.length).replace(/index\.html$/, '');
  return routes.find((route) => route.path === path);
}

export function currentPage() {
  const legacy = legacyRoute(location.hash);
  if (legacy) history.replaceState(null, '', new URL(legacy.path, root));
  return fromURL(location);
}

export function listen(onChange) {
  const sync = () => onChange(currentPage());
  function follow(e) {
    if (e.defaultPrevented || e.button !== 0 || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const anchor = e.target.closest('a[href]');
    if (!anchor || anchor.target || anchor.hasAttribute('download')) return;
    const url = new URL(anchor.href);
    const next = fromURL(url);
    if (!next || url.hash || url.search) return;
    e.preventDefault();
    if (url.href === location.href) return;
    history.pushState(null, '', url);
    onChange(next);
  }
  document.addEventListener('click', follow);
  window.addEventListener('popstate', sync);
  window.addEventListener('hashchange', sync);
  return () => {
    document.removeEventListener('click', follow);
    window.removeEventListener('popstate', sync);
    window.removeEventListener('hashchange', sync);
  };
}

export function updateHead(page, data) {
  const meta = page ? pageMeta(page, site, data) : home;
  if (!meta) return;
  document.title = meta.title;
  for (const [field, selectors] of Object.entries(fields)) {
    for (const selector of selectors) document.querySelector(selector)?.setAttribute('content', meta[field]);
  }
  document.querySelector(canonical)?.setAttribute('href', meta.url);
  const schema = document.querySelector(linkedData);
  if (schema)
    schema.textContent = page
      ? JSON.stringify({'@context': 'https://schema.org', '@graph': meta.graph})
      : home.graph;
  if (page) document.querySelector(alternate)?.remove();
  else if (home.markdown) document.head.appendChild(home.markdown);
}
