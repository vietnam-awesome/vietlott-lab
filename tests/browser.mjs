import {checkUpdates} from './updates.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {serve} from '../scripts/serve.js';

const server = serve();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch(
    process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'},
  );
  await checkUpdates(browser, 'http://127.0.0.1:' + server.address().port);
  const page = await browser.newPage({reducedMotion: 'reduce'});
  const errors = [];
  await page.route('https://media.vietlott.vn/**', (route) => route.abort());
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (res) => {
    if (!res.ok()) errors.push(res.url());
  });
  await page.goto('http://127.0.0.1:' + server.address().port);
  const grid = page.locator('.matrix-grid button');
  const sizes = {power655: 55, mega645: 45, lotto535: 35, keno: 80, bingo18: 16, max3d: 100, max3dpro: 100};
  for (const [game, size] of Object.entries(sizes)) {
    await page.locator('.games a[href$="/' + game + '"]').click();
    await page.waitForSelector('[data-game="' + game + '"] .matrix-grid');
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await grid.count(), size);
    await page.getByLabel('Khoảng thống kê').selectOption({index: 0});
    await page.getByRole('radio', {name: 'Ngày vắng'}).click();
    await page.getByRole('radio', {name: 'Kỳ vắng'}).click();
    await page.getByRole('radio', {name: 'Tần suất'}).click();
    await page.getByLabel('Sắp xếp').selectOption('count');
    await grid.first().click();
    assert.equal(await grid.first().getAttribute('aria-pressed'), 'true');
    if (game === 'power655') {
      await page.getByRole('switch').click();
      assert.equal(
        await grid.locator('small').evaluateAll((ns) => ns.reduce((s, n) => s + Number(n.textContent), 0)),
        70,
      );
    }
    if (game === 'lotto535' || game === 'bingo18') {
      await page.getByRole('radio', {name: game === 'lotto535' ? 'Số đặc biệt' : 'Mặt xúc xắc'}).click();
      assert.equal(await grid.count(), game === 'lotto535' ? 12 : 6);
    }
    if (game.startsWith('max')) {
      await page.getByRole('radio', {name: 'Tất cả giải'}).click();
      await page.getByLabel('Sắp xếp').selectOption('number');
      await page.getByLabel('Trang bộ số').selectOption('9');
      assert.equal(await grid.last().locator('b').textContent(), '999');
    }
    for (const view of ['analysis', 'history', 'data']) {
      await page.locator('nav a[href^="#' + view + '/"]').click();
      await page.waitForSelector({analysis: '.matrix-grid', history: '.draw', data: '.download'}[view]);
      for (const width of [320, 390, 768, 1366]) {
        await page.setViewportSize({width, height: 900});
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 0, [game, view, width, overflow].join(' '));
      }
      if (view === 'history') assert.equal(await page.locator('.draw').count(), 30);
      if (view === 'data') {
        assert.equal(await page.locator('.download').getAttribute('href'), 'data/' + game + '.csv');
        const check = await page.request.head(new URL('data/' + game + '.csv', page.url()).href);
        assert.equal(check.status(), 200);
      }
    }
    await page.locator('nav a[href^="#analysis/"]').click();
    console.log('Passed', game);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.close();
}
