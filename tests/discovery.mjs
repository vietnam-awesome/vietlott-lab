import {routes, routeFor} from '../src/routes.js';
import {checkPages, checkNavigation} from './pages.mjs';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {games} from '../src/catalog.js';

export async function checkDiscovery(browser, origin) {
  const get = async (path) => {
    const response = await fetch(origin + '/' + path);
    assert.equal(response.status, 200, path);
    return response.text();
  };
  const icon = await fetch(origin + '/favicon.svg');
  assert.equal(icon.headers.get('content-type'), 'image/svg+xml');
  assert.match(await icon.text(), /<svg/);
  const catalog = JSON.parse(await get('data/catalog.json'));
  const {site, products} = catalog;
  assert.deepEqual(
    products.map((d) => d.key),
    Object.keys(games),
  );
  const xml = load(await get('sitemap.xml'), {xml: true});
  assert.deepEqual(
    xml('loc')
      .toArray()
      .map((el) => xml(el).text()),
    [site, ...products.map((d) => d.url), ...routes.map((r) => site + r.path)],
  );
  assert.ok((await get('robots.txt')).includes('Sitemap: ' + site + 'sitemap.xml'));
  await checkPages(browser, origin, get, catalog);
  await checkNavigation(browser, origin);
  const llms = await get('llms.txt');
  const full = await get('llms-full.txt');
  assert.ok(llms.includes(site + 'agents.md'));
  assert.ok((await get('agents.md')).includes(site + 'data/catalog.json'));
  const page = await browser.newPage({javaScriptEnabled: false, viewport: {width: 320, height: 800}});
  try {
    for (const product of [null, ...products]) {
      const url = product?.url ?? site;
      assert.ok(url.startsWith(site) && !url.includes('#'));
      const path = url.slice(site.length);
      const $ = load(await get(path));
      assert.equal($('html').attr('lang'), 'vi');
      assert.equal($('link[rel=canonical]').length, 1);
      assert.equal($('link[rel=canonical]').attr('href'), url);
      assert.equal($('meta[property="og:url"]').attr('content'), url);
      assert.equal($('meta[property="og:title"]').attr('content'), $('title').text());
      assert.equal($('meta[property="og:image"]').attr('content'), site + 'share.jpg');
      assert.ok($('meta[name=description]').attr('content'));
      const md = product?.markdown ?? site + 'index.md';
      assert.equal($('link[rel=alternate]').attr('href'), md);
      assert.ok(llms.includes(md));
      const markdown = await get(md.slice(site.length));
      const graph = JSON.parse($('script[type="application/ld+json"]').text())['@graph'];
      await page.goto(origin + '/' + path);
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.locator('h1').isVisible(), path);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
      if (!product) {
        assert.equal(graph.find((g) => g['@type'] === 'DataCatalog').dataset.length, products.length);
        assert.equal(await page.locator('.archive-grid a').count(), products.length);
        assert.ok(!(await page.locator('.boot').isVisible()));
        for (const d of products) assert.ok(markdown.includes(d.markdown));
        assert.deepEqual(
          await page.evaluate(async () => {
            const img = new Image();
            img.src = 'share.jpg';
            await img.decode();
            return [img.naturalWidth, img.naturalHeight];
          }),
          [1200, 630],
        );
        continue;
      }
      assert.equal(await page.locator('a[href^="./#"]:visible').count(), 0);
      assert.equal(
        await page.locator('.hero a:visible').getAttribute('href'),
        routeFor(product.key, 'history').path,
      );
      assert.equal(await page.locator('.games a[aria-current="page"]').getAttribute('href'), path);
      await page.locator('details.play-guide > summary').click();
      assert.equal(await page.locator('details.play-guide[open] p:visible').count(), 2);
      const summary = JSON.parse(await get('data/' + product.key + '.json'));
      assert.deepEqual(product.lastDraw, summary.recent[0]);
      assert.equal(product.draws, summary.windows.at(-1).size);
      assert.equal(product.missing, summary.missing);
      assert.ok(
        $('h1')
          .text()
          .includes('#' + product.lastDraw.id),
      );
      assert.equal($('.archive-rows time').first().attr('datetime'), product.through);
      assert.ok(full.includes(markdown));
      const dataset = graph.find((g) => g['@type'] === 'Dataset');
      assert.deepEqual(
        dataset.distribution.map((d) => d.contentUrl),
        [product.csv, product.summary, product.insights],
      );
      const faq = graph.find((g) => g['@type'] === 'FAQPage');
      assert.equal(faq.mainEntity.length, 5);
      for (const [i, q] of faq.mainEntity.entries()) {
        assert.equal($('.faq h3').eq(i).text(), q.name);
        assert.equal($('.faq h3').eq(i).next().text(), q.acceptedAnswer.text);
        assert.ok(markdown.includes(q.acceptedAnswer.text));
      }
    }
    console.log('Passed SEO, Markdown, catalog and script-free product pages');
  } finally {
    await page.close();
  }
}
