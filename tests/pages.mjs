import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {routes} from '../src/routes.js';

export async function checkPages(browser, origin, get, catalog) {
  const {site, products} = catalog;
  const selectors = ['.matrix-grid', '.comparison', '.pair-list', '.insights'];
  const linked = new Set();
  const page = await browser.newPage({javaScriptEnabled: false, viewport: {width: 320, height: 850}});
  try {
    for (const route of routes) {
      const {game, id, path, view, section, heading} = route;
      const product = products.find((d) => d.key === game);
      const url = site + path;
      assert.equal(product.pages[id], url);
      const $ = load(await get(path));
      assert.equal($('link[rel=canonical]').attr('href'), url);
      assert.equal($('meta[property="og:url"]').attr('content'), url);
      assert.equal($('title').text(), heading + ' | Vietlott Lab');
      assert.ok($('h1').text().includes(heading));
      assert.equal($('.skeleton, .boot, a[href^="#"]').length, 0);
      assert.equal($('[data-game]').attr('data-game'), game);
      const graph = JSON.parse($('script[type="application/ld+json"]').text())['@graph'];
      assert.equal(graph[0].url, url);
      const root = new URL($('base').attr('href'), url);
      assert.equal(root.href, site);
      assert.equal(new URL($('link[rel=icon]').attr('href'), root).href, site + 'favicon.svg');
      assert.equal($('.games [role=tooltip]').length, products.length);
      assert.equal($('#tip-' + game + ' small').text(), product.draws.toLocaleString('vi-VN') + ' kỳ đã lưu');
      $('a').each((_, el) => linked.add(new URL($(el).attr('href'), root).href));
      if (id==='matrix'||view==='history') {
        assert.equal($('.simulation [data-model]').length,7);
        assert.doesNotMatch($('.eplus').text(), /\bv\d+\b/i);
        assert.ok($('.simulation').text().includes('Ngẫu nhiên'));
      }
      if (view === 'data') {
        const dataset = graph.find((g) => g['@type'] === 'Dataset');
        assert.equal(dataset.temporalCoverage, product.from + '/' + product.through);
        for (const [i, link] of [product.csv, product.summary, product.insights].entries()) {
          assert.equal(dataset.distribution[i].contentUrl, link);
          assert.equal(new URL($('.sources .archive-links a').eq(i).attr('href'), root).href, link);
        }
      } else if (view === 'history') assert.equal($('.draw').length, 30);
      else assert.ok($(selectors[section]).length, path);
      if (game === 'power655') {
        await page.goto(origin + '/' + path);
        assert.ok(await page.locator('h1').isVisible());
        if (id === 'matrix') {
          await page.locator('details.method > summary').click();
          assert.ok(await page.locator('details.method[open] p').first().isVisible());
          await page.locator('details.simulation > summary').click();
          assert.ok(await page.locator('details.simulation[open] table').isVisible());
          assert.equal(await page.locator('details.method[open]').count(), 0);
        }
        if (view === 'history') assert.ok(await page.locator('details.prizes[open] dl').isVisible());
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
      }
    }
    for (const r of routes) assert.ok(linked.has(site + r.path), r.path);
  } finally {
    await page.close();
  }
}

export async function checkNavigation(browser, origin) {
  const page = await browser.newPage({reducedMotion: 'reduce'});
  page.setDefaultTimeout(9000);
  await page.route('https://media.vietlott.vn/**', (r) => r.abort());
  const documents = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'document') documents.push(r.url());
  });
  try {
    await page.goto(origin + '/power-6-55/du-lieu');
    assert.equal(page.url(), origin + '/power-6-55/du-lieu/');
    documents.length = 0;
    await page.locator('.update-buttons button').first().waitFor();
    await page.locator('.warning').waitFor();
    assert.equal(
      await page.locator('.sources .download').evaluate((el) => el.href),
      origin + '/data/power655.csv',
    );
    await page.getByRole('link', {name: 'Lịch sử', exact: true}).click();
    await page.waitForURL(origin + '/power-6-55/lich-su/');
    await page.waitForSelector('.draw');
    await page.goBack();
    await page.waitForSelector('.sources');
    assert.equal(new URL(page.url()).pathname, '/power-6-55/du-lieu/');
    await page.goForward();
    await page.waitForSelector('.draw');
    assert.equal(documents.length, 0);
    await page.reload();
    await page.waitForSelector('.warning');
    await page.waitForSelector('.draw');
    await page.goto(origin + '/mega-6-45/xu-huong/');
    await page.waitForSelector('.warning');
    await page.waitForSelector('.comparison');
    await page.goto(origin + '/#analysis/mega645/pairs');
    await page.waitForURL(origin + '/mega-6-45/cap-so/');
    await page.waitForSelector('.pair-list');
    await page.goto(origin + '/#data/keno');
    await page.waitForURL(origin + '/keno/du-lieu/');
    await page.waitForSelector('.sources');
    assert.equal(
      await page.locator('link[rel=canonical]').getAttribute('href'),
      new URL('keno/du-lieu/', await page.locator('link[rel=sitemap]').getAttribute('href')).href,
    );
    assert.equal(await page.locator('link[rel=alternate]').count(), 0);
    await page.goto(origin + '/');
    await page.waitForSelector('.warning');
    const original = await page.title();
    await page.getByRole('link', {name: 'Dữ liệu', exact: true}).click();
    await page.waitForSelector('.sources');
    await page.goBack();
    await page.waitForSelector('.matrix-grid');
    assert.equal(await page.title(), original);
    assert.equal(await page.locator('link[rel=alternate]').count(), 1);
    for (const link of await page.locator('.games a').all()) {
      await link.hover();
      const tooltip = link.locator('[role=tooltip]');
      assert.ok(await tooltip.isVisible());
      assert.match(await tooltip.innerText(), /kỳ đã lưu/);
      const box = await tooltip.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= page.viewportSize().width);
      await page.keyboard.press('Escape');
      await tooltip.waitFor({state: 'hidden'});
    }
    await page.route('**/data/keno.json', (r) => r.abort(), {times: 1});
    await page.locator('.games a[aria-label="Keno"]').click();
    await page.locator('[data-game=keno] .matrix-grid').waitFor();
    assert.equal(await page.locator('.unavailable').count(), 0);
    let attempts = 0;
    await page.route('**/data/keno.json', (r) => (++attempts <= 2 ? r.abort() : r.continue()));
    await page.goto(origin + '/keno/du-lieu/');
    await page.locator('.check-status').filter({hasText: 'bản lưu'}).waitFor();
    assert.equal(
      await page.locator('.sources .download').evaluate((el) => el.href),
      origin + '/data/keno.csv',
    );
    const documentCount = documents.length;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForSelector('.update-buttons');
    assert.equal(attempts, 3);
    assert.equal(documents.length, documentCount);
    assert.equal(
      await page.locator('.sources .download').evaluate((el) => el.href),
      origin + '/data/keno.csv',
    );
  } finally {
    await page.close();
  }
}
