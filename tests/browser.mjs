import {routeFor} from '../src/routes.js';
import {checkAccordion} from './accordion.mjs';
import {checkDiscovery} from './discovery.mjs';
import {checkBingoPlaceholder, checkNightSchedule, checkMirror, checkUpdates, checkScheduledDraw, checkRescheduledDraw} from './updates.mjs';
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
  await checkAccordion(browser, 'http://127.0.0.1:' + server.address().port);
  await checkDiscovery(browser, 'http://127.0.0.1:' + server.address().port);
  await checkNightSchedule(browser, 'http://127.0.0.1:' + server.address().port);
  await checkBingoPlaceholder(browser, "http://127.0.0.1:" + server.address().port);
  await checkMirror(browser, 'http://127.0.0.1:' + server.address().port);
  await checkUpdates(browser, 'http://127.0.0.1:' + server.address().port);
  await checkScheduledDraw(browser, 'http://127.0.0.1:' + server.address().port);
  await checkRescheduledDraw(browser, 'http://127.0.0.1:' + server.address().port);
  const page = await browser.newPage({reducedMotion: 'reduce'});
  const errors = [];
  const requests = [];
  page.on('request', (req) => {
    if (req.url().includes('/data/insights-')) requests.push(req.url());
  });
  await page.route('https://raw.githubusercontent.com/**', route => route.abort());
  await page.route('https://media.vietlott.vn/**', (route) => route.abort());
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (res) => {
    if (!res.ok()) errors.push(res.url());
  });
  await page.goto('http://127.0.0.1:' + server.address().port);
  // Compare a fresh direct visit (including the static archive) with the home shell.
  const layout = async () => {
    await page.waitForSelector('.hero .balls');
    return page.evaluate(async () => {
      await document.fonts.ready;
      return ['header .wrap', '.games', '.hero', '.hero .balls'].map(selector => {
        const {x, y, width, height} = document.querySelector(selector).getBoundingClientRect();
        return [x, y + scrollY, width, height].map(Math.round);
      });
    });
  };
  const origin = new URL(page.url()).origin;
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({width, height: 900});
    await page.goto(origin + '/');
    await page.waitForSelector('.matrix-grid');
    const home = await layout();
    for (const path of ['power-6-55.html', 'power-6-55/phan-tich/', 'power-6-55/lich-su/', 'power-6-55/du-lieu/']) {
      await page.goto(origin + '/' + path);
      if (path.endsWith('/')) await page.waitForSelector('.update-buttons');
      assert.deepEqual(await layout(), home, path + ' at ' + width);
    }
  }
  await page.goto(origin + '/');
  const grid = page.locator('.matrix-grid button');
  async function choose(name, index) {
    const trigger = page.getByRole('button', {name, exact:true});
    await trigger.click();
    const item = page.getByRole('listbox', {name}).getByRole('option').nth(index);
    const label = await item.textContent();
    await item.click();
    await page.locator('.be-menu').waitFor({state:'detached'});
    assert.equal(await trigger.textContent(), label);
    return label;
  }
  assert.equal(await page.locator('select').count(), 0);
  const sizes = {power655: 55, mega645: 45, lotto535: 35, keno: 80, bingo18: 16, max3d: 100, max3dpro: 100};
  for (const [game, size] of Object.entries(sizes)) {
    await page.locator('.games a[href="' + routeFor(game, 'analysis').path + '"]').click();
    await page.waitForSelector('[data-game="' + game + '"] .matrix-grid');
    const panel = page.locator('.eplus');
    await panel.locator('.simulation .be-trigger').click();
    assert.equal(await panel.locator('[data-model]').count(), 7);
    assert.doesNotMatch(await panel.textContent(), /\bv\d+\b/i);
    assert.match(await panel.locator('.simulation').innerText(), /Ngẫu nhiên/);
    if (await panel.locator('.pick-switch').count()) {
      const unique=new Set();
      for(const [index,key] of ['v5','second','third'].entries()){
        await panel.getByRole('radio',{name:'Top '+(index+1)}).click();
        unique.add(await panel.locator('.balls').innerText());
        assert.match(await panel.locator('.pick-reason').innerText(),/điểm/);
        assert.equal(await panel.locator('[data-model][aria-current=true]').getAttribute('data-model'),key);
      }
      assert.equal(unique.size,3);
      await panel.getByRole('radio',{name:'Top 1'}).click();
      await panel.locator('.method .be-trigger').click();
      assert.equal(await panel.locator('.simulation .be-trigger').getAttribute('aria-expanded'),'false');
      assert.equal(await panel.locator('.other-picks b').count(),2);
      await panel.locator('.method .be-trigger').click();
    }
    assert.doesNotMatch(await panel.innerText(), /undefined|NaN|Infinity/);
    if (await panel.locator('.simulation .be-trigger').getAttribute('aria-expanded') === 'true')
      await panel.locator('.simulation .be-trigger').click();
    const prizes = page.locator('.prize-panel');
    await prizes.locator('.be-trigger').click();
    const expectedRows = {power655:5, mega645:4, lotto535:7, keno:39, bingo18:17, max3d:4, max3dpro:8};
    assert.equal(await prizes.locator('.prize-pot, dd').count(), expectedRows[game]);
    assert.doesNotMatch(await prizes.innerText(), /trước thuế|tổng tiền trúng/i);
    if (game === 'power655' || game === 'mega645') {
      const {source} = await (await fetch(origin + '/data/' + game + '.json')).json();
      if (source.prizes) {
        const {amounts, counts} = source.prizes;
        assert.equal(await prizes.locator('.prize-pot').count(), game === 'power655' ? 2 : 1);
        assert.deepEqual(await prizes.locator('.prize-pot strong, dd').allTextContents(),
          amounts.map(n => n.toLocaleString('vi-VN') + ' ₫'));
        assert.deepEqual(await prizes.locator('.win-count').allTextContents(),
          counts.map(n => n.toLocaleString('vi-VN') + ' lượt trúng'));
      }
    }
    assert.match(await prizes.locator('dl').innerText(), /₫/);
    assert.doesNotMatch(await prizes.innerText(), /undefined|NaN/);
    await prizes.locator('.be-trigger').click();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await grid.count(), size);
    await choose('Khoảng thống kê', 0);
    await page.getByRole('radio', {name: 'Ngày vắng'}).click();
    await page.getByRole('radio', {name: 'Kỳ vắng'}).click();
    await page.getByRole('radio', {name: 'Tần suất'}).click();
    await choose('Sắp xếp', 1);
    await grid.first().click();
    assert.equal(await grid.first().getAttribute('aria-pressed'), 'true');
    if (game === 'power655') {
      await page.locator('.toolbar').getByRole('switch').click();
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
      await choose('Sắp xếp', 0);
      await choose('Trang bộ số', 9);
      assert.equal(await grid.last().locator('b').textContent(), '999');
    }

    const detailRequests = () => requests.filter((url) => url.endsWith('/insights-' + game + '.json')).length;
    assert.equal(detailRequests(), 0);
    for (const [i, section] of ['Xu hướng', 'Cặp số', 'Phân bố'].entries()) {
      await page.getByRole('link', {name: section, exact: true}).click();
      await page.waitForSelector('[data-insight="' + (i + 1) + '"]');
      assert.equal(new URL(page.url()).pathname, '/' + routeFor(game, 'analysis', i + 1).path);
      if (i === 0) {
        if (game === 'max3d') {
          const trigger = page.getByRole('button', {name:'Tra số'});
          await page.setViewportSize({width:320, height:640});
          await trigger.press('ArrowDown');
          const filter = page.getByRole('combobox', {name:'Lọc bộ số'});
          await filter.fill('007');
          assert.equal(await page.getByRole('option').count(),1);
          await filter.press('Enter');
          await page.waitForSelector('.be-menu',{state:'detached'});
          assert.equal(await trigger.textContent(), '007');
          await trigger.click();
          const box = await page.locator('.be-menu').boundingBox();
          assert.ok(box.x >= 0 && box.x + box.width <= 320);
          await filter.press('Escape');
          await page.waitForSelector('.be-menu',{state:'detached'});
          assert.ok(await trigger.evaluate(el => el === document.activeElement));
          await page.setViewportSize({width:1366, height:900});
        }
        const label = await choose('Tra số', 0);
        assert.equal(await page.locator('.compare-values .number-chip').textContent(), label);
        await choose('Khoảng thống kê', 4);
        assert.equal(await page.locator('.compare-values .number-chip').textContent(), label);
        const button = page.locator('.change-list button').first();
        if (await button.count()) {
          const choice = await button.locator('b').textContent();
          await button.click();
          assert.equal(await page.locator('.compare-values .number-chip').textContent(), choice);
        }
        await choose('Khoảng thống kê', 0);
      }
      if (i === 1) assert.equal(await page.locator('.repeat-stat').count(), 1);
      if (i === 2 && game.startsWith('max')) assert.equal(await page.locator('.digit-map td').count(), 30);
      for (const width of [320, 390, 768, 1366]) {
        await page.setViewportSize({width, height: 900});
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 0, [game, section, width, overflow].join(' '));
      }
    }
    assert.equal(detailRequests(), 1);
    await page.getByRole('link', {name: 'Ma trận', exact: true}).click();
    await page.waitForSelector('.matrix-grid');
    for (const view of ['analysis', 'history', 'data']) {
      await page.locator('nav a[href="' + routeFor(game, view).path + '"]').click();
      await page.waitForSelector({analysis: '.matrix-grid', history: '.draw', data: '.download'}[view]);
      if (view === 'history') {
        const draw = page.locator('.draw').first();
        const drawId = (await draw.locator('b').first().innerText()).slice(1);
        await draw.locator('.ticket-link').click();
        const checker = page.locator('.ticket-check');
        const picker = checker.getByRole('button', {name:'Chọn kỳ quay'});
        assert.equal(await picker.getAttribute('value'), drawId);
        await picker.click();
        const query = page.getByRole('combobox', {name:'Tìm kỳ quay'});
        await query.fill('#' + drawId);
        await query.press('Enter');
        await picker.waitFor({state:'visible'});
        if (game === 'power655') {
          await checker.locator('textarea').fill('01 02 03 04 05 06\n01 01 02 03 04 05');
          await checker.locator('.ticket-primary').click();
          const triggers = checker.locator('.ticket-rows .be-trigger');
          assert.equal(await triggers.count(), 2);
          await triggers.last().click();
          assert.equal(await triggers.last().getAttribute('aria-expanded'), 'true');
          assert.equal(await triggers.first().getAttribute('aria-expanded'), 'false');
          const previous = page.viewportSize();
          await page.emulateMedia({colorScheme:'dark'});
          await page.waitForSelector('html.dark');
          await page.setViewportSize({width:320, height:800});
          assert.ok(await checker.evaluate(el => el.scrollWidth <= el.clientWidth));
          await page.setViewportSize(previous);
          await page.emulateMedia({colorScheme:'light'});
          await page.waitForSelector('html:not(.dark)');
          assert.equal(await checker.locator('[role=alert]').count(), 1);
          await checker.getByText('Lưu vé', {exact:true}).click();
          await page.locator('.be-toast').waitFor();
          await checker.locator('textarea').fill('');
          await checker.getByText('Mở vé đã lưu').click();
          assert.match(await checker.locator('textarea').inputValue(), /05 06/);
          await checker.getByText('Xóa bản lưu').click();
        }
        await checker.getByText('Đóng', {exact:true}).click();
        const scores = page.locator('.eplus .scores');
        await scores.locator('.be-trigger').click();
        if (await scores.locator('article').count()) {
          assert.ok(await scores.locator('article').first().isVisible());
        } else {
          assert.match(await scores.innerText(), /Chưa có kỳ đủ điều kiện/);
        }
        await scores.locator('.be-trigger').click();
      }
      const guide = page.locator('.play-guide');
      if (await guide.getAttribute('data-state') !== 'open') await guide.locator('.be-trigger').click();
      assert.ok(await guide.locator('p').first().isVisible());
      assert.equal(await guide.locator('p').count(), 2);
      await guide.locator('.be-trigger').click();
      if (view !== 'data') {
        const count = {power655:7, mega645:6, lotto535:6, keno:10, bingo18:3, max3d:2, max3dpro:2};
        assert.equal(await page.locator('.eplus .balls b').count(), count[game]);
        assert.match(await page.locator('.eplus h2').innerText(), /Kỳ tiếp theo #\d+/);
      }
      for (const width of [320, 390, 768, 1366]) {
        await page.setViewportSize({width, height: 900});
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 0, [game, view, width, overflow].join(' '));
        if (width <= 390 && view === 'analysis') {
          await page.evaluate(() => scrollTo(0,0));
          const schedule = await page.locator('.draw-time').boundingBox();
          const picks = await page.locator('.eplus .balls').boundingBox();
          assert.ok(schedule.y + schedule.height <= picks.y);
          assert.ok(picks.y + picks.height < 844, game + ' mobile forecast');
        }
      }
      assert.equal(new URL(page.url()).pathname, '/' + routeFor(game, view).path);
      if (view === 'history') assert.equal(await page.locator('.draw').count(), 30);
      if (view === 'data') {
        assert.equal(await page.locator('.download').getAttribute('href'), 'data/' + game + '.csv');
        const check = await page.request.head(await page.locator('.download').evaluate((a) => a.href));
        assert.equal(check.status(), 200);
      }
    }
    await page.locator('nav a[href="' + routeFor(game, 'analysis').path + '"]').click();
    console.log('Passed', game);
  }
  await page.emulateMedia({colorScheme: 'dark'});
  const theme = page.getByRole('switch', {name: 'Chế độ tối'});
  await page.waitForSelector('html.dark');
  await theme.click();
  await page.waitForSelector('html:not(.dark)');
  await page.goto(origin + '/power-6-55.html');
  assert.equal(await theme.getAttribute('aria-checked'), 'false');
  await theme.click();
  await page.goto(origin + '/mega-6-45/lich-su/');
  await page.waitForSelector('.update-buttons');
  assert.equal(await theme.getAttribute('aria-checked'), 'true');
  assert.equal(await page.locator('.panel').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(28, 28, 28)');
  await theme.press('Space');
  await page.reload();
  await page.waitForSelector('html:not(.dark)');
  await page.waitForSelector('.update-buttons');
  assert.equal(await page.locator('html.theme-reveal').count(), 0);
  await page.emulateMedia({reducedMotion: 'no-preference'});
  for (const path of ['/power-6-55.html', '/mega-6-45/lich-su/']) {
    await page.goto(origin + path);
    if (path.endsWith('/')) await page.waitForSelector('.update-buttons');
    await page.evaluate(() => {
      document.addEventListener('animationstart', event => {
        if (event.animationName === 'theme-wave') window.waveStarted = true;
      });
    });
    await theme.click();
    await page.waitForFunction(() => window.waveStarted, null, {timeout: 4000});
    await page.waitForSelector('html:not(.theme-reveal)');
  }
  await page.emulateMedia({reducedMotion: 'reduce'});
  if (process.env.SCREENSHOTS) {
    await page.goto(origin + '/');
    await page.waitForSelector('.matrix-grid');
    await page.evaluate(() => document.fonts.ready);
    for (const mode of ['light', 'dark']) {
      if (mode === 'dark') await theme.click();
      for (const width of [390, 1366]) {
        await page.setViewportSize({width, height: width === 390 ? 844 : 960});
        await page.screenshot({path: process.env.SCREENSHOTS + '/' + mode + '-' + width + '.png', animations:'disabled'});
        const periods = page.getByRole('button', {name:'Khoảng thống kê'});
        await periods.evaluate(el => el.scrollIntoView({block:'center'}));
        await periods.click();
        await page.getByRole('listbox').waitFor();
        await page.screenshot({path: process.env.SCREENSHOTS + '/select-' + mode + '-' + width + '.png', animations:'disabled'});
        await page.keyboard.press('Escape');
        await page.waitForSelector('.be-menu',{state:'detached'});
        await page.evaluate(() => window.scrollTo(0,0));
      }
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.close();
}
